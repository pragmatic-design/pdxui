import { test, expect, hydrated } from './fixture';

test.beforeEach(async ({ page }) => {
    await page.goto('/components/pdx-whiteboard', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await expect(page.locator('app-demo-comp-whiteboard-basic [data-part=note]')).toBeEnabled();
});

const quick = 'app-demo-comp-whiteboard-basic pdx-whiteboard';
test('the dot pattern survives late common canvas styles, resizing and pan on empty space', async ({ page }) => {
    const board = page.locator(quick);
    const canvas = board.locator('[data-part=canvas]');
    const svg = canvas.locator('svg').first();
    // Load the shared canvas background last, as when navigating from a different gallery.
    await page.addStyleTag({ content: ':is(pdx-diagram, pdx-whiteboard) [data-part=canvas] { background:var(--pdx-color-surface); }' });
    for (const width of [1280, 360]) {
        await page.setViewportSize({ width, height: 800 });
        await canvas.evaluate(el => el.style.setProperty('--pdx-color-surface', 'rgb(35, 40, 48)'));
        await expect(svg).toHaveCSS('background-image', /radial-gradient/);
        await expect(svg).toHaveCSS('cursor', 'grab');
        await svg.scrollIntoViewIfNeeded();
        const b = (await svg.boundingBox())!;
        const box = await svg.getAttribute('viewBox');
        await page.mouse.move(b.x + 30, b.y + 44);
        await page.mouse.down();
        await page.mouse.move(b.x + 95, b.y + 90);
        await page.mouse.up();
        expect(await svg.getAttribute('viewBox')).not.toBe(box);
    }
});

test('editing follows the actual note, grows and saves its size in one undo step', async ({ page }) => {
    const board = page.locator(quick);
    const input = board.locator('textarea');
    await board.locator('[data-part=note]').click();
    await expect(input).toBeFocused();
    const shape = board.locator('[data-node] > rect').first();
    // SVG boundingBox includes the outer stroke, while the editable area is the fill.
    const fill = () => shape.evaluate(el => el.getBoundingClientRect().toJSON() as DOMRect);
    const initial = await fill();
    const start = (await input.boundingBox())!;
    expect(start.width).toBeCloseTo(initial.width, 0);
    expect(start.height).toBeCloseTo(initial.height, 0);
    await input.fill('Early draft');
    await input.press('Enter');
    await board.getByRole('button', { name: 'Zoom in' }).click();
    const before = (await fill());
    const note = board.locator('[data-node]').first();
    await note.press('F2');
    expect((await input.boundingBox())!.width).toBeCloseTo(before.width, 0);
    await input.fill('First\nSecond\nThird\nFourth\nFifth\nSixth');
    const expanded = (await input.boundingBox())!;
    expect(expanded.height).toBeGreaterThan(before.height);
    await input.press('Enter');
    await expect.poll(async () => (await fill()).height).toBeCloseTo(expanded.height, 0);
    await board.getByRole('button', { name: 'Undo' }).click();
    await expect(note).toContainText('Early draft');
    expect((await fill()).height).toBeCloseTo(before.height, 0);
    await note.press('F2');
    await input.fill('Do not keep\n'.repeat(10));
    await input.press('Escape');
    await expect(note).toContainText('Early draft');
    expect((await fill()).height).toBeCloseTo(before.height, 0);
});
