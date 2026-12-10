import { test, expect, type Page } from '@playwright/test';
import { statSync } from 'node:fs';

// pdx-pdf-viewer over the pdf.js engine, on the three-page fixture (fixtures/three-pages.ts), in the dev
// server and in a production build: what the pages look like, where their text lies, what is drawn
// and what is not, and what a keyboard and a screen reader get. The logic without a browser is
// packages/ui/tests/unit/pdf-viewer.test.ts.

async function open(page: Page, height: number, attrs: Record<string, string> = {}): Promise<void> {
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
    await page.evaluate(async ([h, a]) => { await window.pdfTest.viewer(h, a); }, [height, attrs] as const);
}

const pageBox = (page: Page, n: number) => page.locator(`pdx-pdf-viewer [data-part="page"][data-page="${n}"]`);

/** Whether the canvas of page `n` is drawn: its pixel at (x, y) points from the top left, at `scale`. */
function pixel(page: Page, n: number, x: number, y: number, scale: number): Promise<number[] | null> {
    return page.evaluate(([n, x, y, scale]) => {
        const canvas = document.querySelector(`pdx-pdf-viewer [data-page="${n}"] canvas`) as HTMLCanvasElement | null;
        if (!canvas) return null;
        const ratio = canvas.width / parseFloat(canvas.style.width);
        return [...canvas.getContext('2d')!.getImageData(x * scale * ratio, y * scale * ratio, 1, 1).data];
    }, [n, x, y, scale] as const);
}

test('every page has a box of its size and an accessible name; page 2 draws its square', async ({ page }) => {
    await open(page, 900, { zoom: '1' });
    const names = await page.locator('pdx-pdf-viewer [data-part="page"]').evaluateAll((els) => els.map((e) => [e.getAttribute('role'), e.getAttribute('aria-label')]));
    expect(names).toEqual([['group', 'Page 1 of 3'], ['group', 'Page 2 of 3'], ['group', 'Page 3 of 3']]);
    await expect(page.getByRole('region', { name: 'PDF document' })).toBeVisible();

    await page.evaluate(() => (document.querySelector('pdx-pdf-viewer') as HTMLElement & { goToPage(n: number): void }).goToPage(2));
    await expect(pageBox(page, 2).locator('canvas')).toHaveCount(1);
    const box = await pageBox(page, 2).boundingBox();
    expect([Math.round(box!.width), Math.round(box!.height)]).toEqual([792, 612]);
    // The square spans (100,100)–(300,300) in PDF space: its centre is 200 from the left and 412 from the top.
    await expect.poll(() => pixel(page, 2, 200, 412, 1)).toEqual([0, 0, 0, 255]);
    expect(await pixel(page, 2, 600, 100, 1)).toEqual([255, 255, 255, 255]);
});

test('the text layer lies over the drawn text, and is what is selected', async ({ page }) => {
    await open(page, 900, { zoom: '1.5' });
    const span = pageBox(page, 1).locator('[data-part="text"] span', { hasText: 'First page' });
    await expect(span).toHaveCount(1);
    const [p, s] = await Promise.all([pageBox(page, 1).boundingBox(), span.boundingBox()]);
    // Set at x 72, 24 pt, baseline 96 pt down; at 150%: from 108 px in, its top above 144 px and its
    // bottom near it, as wide as the drawn words (a little over 100 pt).
    expect(s!.x - p!.x).toBeCloseTo(108, -1);
    expect(s!.y - p!.y).toBeGreaterThan(144 - 36);
    expect(s!.y - p!.y).toBeLessThan(144);
    expect(s!.width).toBeGreaterThan(150);
    expect(s!.width).toBeLessThan(220);
    // A dark pixel of the drawn "F" lies inside the span's box.
    const inside = await pixel(page, 1, 72 + 3, 96 - 8, 1.5);
    expect(inside![0]).toBeLessThan(128);

    const selected = await page.evaluate(() => {
        const layer = document.querySelector('pdx-pdf-viewer [data-page="1"] [data-part="text"]')!;
        getSelection()!.selectAllChildren(layer);
        return getSelection()!.toString();
    });
    expect(selected).toContain('First page');
});

test('only the pages near the viewport are drawn; the others hold no canvas until they come near', async ({ page }) => {
    await open(page, 300, { zoom: '1' });
    await expect(pageBox(page, 1).locator('canvas')).toHaveCount(1);
    expect(await pageBox(page, 3).locator('canvas').count()).toBe(0);
    await page.evaluate(() => (document.querySelector('pdx-pdf-viewer') as HTMLElement & { goToPage(n: number): void }).goToPage(3));
    await expect(pageBox(page, 3).locator('canvas')).toHaveCount(1);
    await expect(pageBox(page, 1).locator('canvas')).toHaveCount(0);
});

test('zooming keeps the page shown, and rotating turns the page and its text together', async ({ page }) => {
    await open(page, 600, { zoom: '1' });
    const viewer = page.locator('pdx-pdf-viewer');
    await page.evaluate(() => (document.querySelector('pdx-pdf-viewer') as HTMLElement & { goToPage(n: number): void }).goToPage(2));
    await viewer.locator('[data-part="zoomInButton"]').click();
    await expect.poll(() => viewer.evaluate((el) => (el as HTMLElement & { zoom: unknown }).zoom)).toBe(1.25);
    expect(await viewer.evaluate((el) => (el as HTMLElement & { page: number }).page)).toBe(2);
    await expect.poll(async () => Math.round((await pageBox(page, 2).boundingBox())!.width)).toBe(990);

    await viewer.locator('[data-part="rotateButton"]').click();
    await expect.poll(async () => { const b = await pageBox(page, 1).boundingBox(); return [Math.round(b!.width), Math.round(b!.height)]; })
        .toEqual([Math.round(842 * 1.25), Math.round(595 * 1.25)]);
    // Turned a quarter clockwise, page 1's line reads downwards near the right edge.
    await viewer.evaluate((el) => (el as HTMLElement & { goToPage(n: number): void }).goToPage(1));
    const span = pageBox(page, 1).locator('[data-part="text"] span', { hasText: 'First page' });
    await expect(span).toHaveCount(1);
    const [p, s] = await Promise.all([pageBox(page, 1).boundingBox(), span.boundingBox()]);
    expect(s!.height).toBeGreaterThan(s!.width);
    expect(s!.x - p!.x).toBeGreaterThan(p!.width * 0.8);
});

test('the keyboard: N and P page, + zooms, R turns; going to a page is announced', async ({ page }) => {
    await open(page, 600, { zoom: '1' });
    const viewer = page.locator('pdx-pdf-viewer');
    await viewer.getByRole('region', { name: 'PDF document' }).focus();
    await page.keyboard.press('n');
    await expect(viewer.locator('[data-part="status"]')).toHaveText('Page 2 of 3');
    expect(await viewer.evaluate((el) => (el as HTMLElement & { page: number }).page)).toBe(2);
    await expect(viewer.getByRole('spinbutton', { name: 'Page number' })).toHaveValue('2');
    await page.keyboard.press('p');
    await expect(viewer.locator('[data-part="status"]')).toHaveText('Page 1 of 3');
    await page.keyboard.press('+');
    await expect.poll(() => viewer.evaluate((el) => (el as HTMLElement & { zoom: unknown }).zoom)).toBe(1.25);
    await page.keyboard.press('r');
    await expect.poll(() => viewer.evaluate((el) => (el as HTMLElement & { rotation: unknown }).rotation)).toBe(90);
});

test('the thumbnails: each page drawn small, page 2 with its square; a click goes to the page', async ({ page }) => {
    await open(page, 600, { zoom: '1', panel: 'thumbnails' });
    const viewer = page.locator('pdx-pdf-viewer');
    const thumbs = viewer.getByRole('group', { name: 'Thumbnails' }).getByRole('button');
    await expect(thumbs).toHaveText(['1', '2', '3']);
    await expect(thumbs.nth(0)).toHaveAttribute('aria-current', 'page');
    await expect(thumbs.nth(1).locator('canvas')).toHaveCount(1);
    // 112 px wide over page 2's 792 points: the square's centre (200, 412) lands at (28.3, 58.3).
    const dark = await thumbs.nth(1).locator('canvas').evaluate((c: HTMLCanvasElement) => {
        const ratio = c.width / parseFloat(c.style.width);
        return [...c.getContext('2d')!.getImageData(28 * ratio, 58 * ratio, 1, 1).data];
    });
    expect(dark[0]).toBeLessThan(64);
    await thumbs.nth(2).click();
    await expect.poll(() => viewer.evaluate((el) => (el as HTMLElement & { page: number }).page)).toBe(3);
    await expect(thumbs.nth(2)).toHaveAttribute('aria-current', 'page');
});

test('the outline pdf.js reads: an entry goes to its page', async ({ page }) => {
    await open(page, 600, { zoom: '1', panel: 'outline' });
    const tree = page.locator('pdx-pdf-viewer').getByRole('tree', { name: 'Outline' });
    await expect(tree.getByRole('treeitem')).toHaveText(['Introduction', 'Figures', 'The square', 'Appendix', 'Website']);
    await tree.getByRole('treeitem', { name: 'Appendix' }).click();
    await expect.poll(() => page.locator('pdx-pdf-viewer').evaluate((el) => (el as HTMLElement & { page: number }).page)).toBe(3);
});

test('find: Ctrl+F, a word found on page 3, marked over the drawn word and brought into view', async ({ page }) => {
    await open(page, 400, { zoom: '1' });
    const viewer = page.locator('pdx-pdf-viewer');
    await viewer.getByRole('region', { name: 'PDF document' }).focus();
    await page.keyboard.press('Control+f');
    const field = viewer.getByRole('searchbox', { name: 'Find in document' });
    await expect(field).toBeFocused();
    await field.fill('ZEPHYR');
    await expect(viewer.locator('[data-part="searchCount"]')).toHaveText('1 of 1');
    await expect.poll(() => viewer.evaluate((el) => (el as HTMLElement & { page: number }).page)).toBe(3);
    const mark = pageBox(page, 3).locator('mark[data-current]');
    await expect(mark).toHaveText('zephyr');
    // Inside the pages' viewport, and over the span that holds the word.
    const [m, area, span] = await Promise.all([
        mark.boundingBox(),
        viewer.locator('[data-part="pages"]').boundingBox(),
        pageBox(page, 3).locator('[data-part="text"] span', { hasText: 'zephyr' }).boundingBox(),
    ]);
    expect(m!.y).toBeGreaterThanOrEqual(area!.y);
    expect(m!.y + m!.height).toBeLessThanOrEqual(area!.y + area!.height);
    expect(m!.x).toBeGreaterThanOrEqual(span!.x - 1);
    expect(m!.y + m!.height).toBeLessThanOrEqual(span!.y + span!.height + 1);
    await field.press('Escape');
    await expect(viewer.locator('mark')).toHaveCount(0);
});

test('print: every page as an image at 150 dpi in a sheet printed alone, taken away after', async ({ page }) => {
    await open(page, 600, { zoom: '1' });
    // The dialog is the browser's; what is measured is the page it is asked to print.
    await page.evaluate(() => {
        window.print = () => {
            const sheet = document.querySelector('.pdx-pdf-print');
            (window as unknown as { printed: unknown }).printed = {
                printing: document.documentElement.classList.contains('pdx-pdf-printing'),
                images: [...(sheet?.querySelectorAll('img') ?? [])].map((i) => [i.naturalWidth, i.naturalHeight]),
                last: document.body.lastElementChild === sheet,
            };
        };
    });
    await page.locator('pdx-pdf-viewer [data-part="printButton"]').click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { printed?: unknown }).printed)).toEqual({
        printing: true,
        // Points × 150 / 72, whole pixels down (595 pt is 1239.6): page 3 as a reader sees it, its
        // /Rotate applied.
        images: [[1239, 1754], [1650, 1275], [1754, 1239]],
        last: true,
    });
    await page.emulateMedia({ media: 'print' });
    expect(await page.locator('pdx-pdf-viewer').isVisible()).toBe(false);
    await page.emulateMedia({ media: 'screen' });
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await expect(page.locator('.pdx-pdf-print')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.classList.contains('pdx-pdf-printing'))).toBe(false);
});

test('download saves the document\'s bytes, under the filename given', async ({ page }) => {
    await open(page, 600, { zoom: '1', filename: 'agreement' });
    const [saved] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('pdx-pdf-viewer [data-part="downloadButton"]').click(),
    ]);
    expect(saved.suggestedFilename()).toBe('agreement.pdf');
    const bytes = await page.evaluate(() => window.pdfTest.threePagesPdf().length);
    expect(statSync(await saved.path()).size).toBe(bytes);
});

test('a narrow viewer lays the panel over the pages instead of beside them', async ({ page }) => {
    await open(page, 600, { zoom: 'fit-width', panel: 'thumbnails', style: 'block-size: 600px; inline-size: 360px' });
    const viewer = page.locator('pdx-pdf-viewer');
    const [panel, pages] = await Promise.all([
        viewer.locator('[data-part="sidePanel"]').boundingBox(),
        viewer.locator('[data-part="pages"]').boundingBox(),
    ]);
    // Over: the pages keep the whole width under it.
    expect(pages!.width).toBeGreaterThan(340);
    expect(panel!.x).toBeLessThan(pages!.x + 2);
});

test('scrolling through the pages moves the page shown, and the field follows', async ({ page }) => {
    await open(page, 600, { zoom: '1' });
    const viewer = page.locator('pdx-pdf-viewer');
    await viewer.locator('[data-part="pages"]').evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await expect.poll(() => viewer.evaluate((el) => (el as HTMLElement & { page: number }).page)).toBe(3);
    await expect(viewer.getByRole('spinbutton', { name: 'Page number' })).toHaveValue('3');
});

type FieldRect = { x: number; y: number; width: number; height: number };
const fieldsOf = (page: Page) => page.locator('pdx-pdf-viewer').evaluate((el) => (el as HTMLElement & { fields: { rect: FieldRect }[] }).fields);
/** A field's box from its page's top left, in CSS pixels. */
async function fieldOnPage(page: Page, n: number): Promise<FieldRect> {
    const [p, f] = await Promise.all([pageBox(page, n).boundingBox(), pageBox(page, n).locator('[data-part="field"]').first().boundingBox()]);
    return { x: f!.x - p!.x, y: f!.y - p!.y, width: f!.width, height: f!.height };
}

test('design: a field drawn on page 1 is dragged and resized in points, and keeps its rect at another zoom', async ({ page }) => {
    await open(page, 900, { zoom: '1', mode: 'design' });
    const viewer = page.locator('pdx-pdf-viewer');
    await viewer.locator('[data-part="addSignature"]').click();
    const field = pageBox(page, 1).locator('[data-part="field"]');
    await expect(field).toHaveCount(1);

    // Dragged 60 px right and 40 px down at 100%: 60 and 40 points.
    const before = (await fieldsOf(page))[0].rect;
    const box = (await field.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 30, box.y + box.height / 2 + 20, { steps: 4 });
    await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 40, { steps: 4 });
    await page.mouse.up();
    // The mouse moves by whole pixels from a centre that may not be one: within a pixel.
    await expect.poll(async () => Math.abs((await fieldsOf(page))[0].rect.x - (before.x + 60))).toBeLessThanOrEqual(1);
    const moved = (await fieldsOf(page))[0].rect;
    expect(Math.abs(moved.y - (before.y + 40))).toBeLessThanOrEqual(1);
    expect([moved.width, moved.height]).toEqual([before.width, before.height]);

    // Resized from the keyboard: Alt+ArrowRight widens it.
    await field.focus();
    await page.keyboard.press('Alt+ArrowRight');
    await expect.poll(async () => (await fieldsOf(page))[0].rect.width).toBeGreaterThan(before.width);
    const drawn = (await fieldsOf(page))[0].rect;

    // At 150% the same points: the model does not move, and the box is the points at 1.5.
    await viewer.evaluate((el) => { (el as HTMLElement & { zoom: unknown }).zoom = 1.5; });
    await expect.poll(async () => Math.round((await fieldOnPage(page, 1)).width)).toBe(Math.round(drawn.width * 1.5));
    expect((await fieldsOf(page))[0].rect).toEqual(drawn);
    const at = await fieldOnPage(page, 1);
    for (const [got, want] of [[at.x, drawn.x], [at.y, drawn.y], [at.width, drawn.width], [at.height, drawn.height]]) {
        expect(Math.abs(got / 1.5 - want)).toBeLessThanOrEqual(0.5);
    }
});

test('sign: a field over the page\'s words stays over them when the page turns', async ({ page }) => {
    await open(page, 900, { zoom: '1', mode: 'sign' });
    const viewer = page.locator('pdx-pdf-viewer');
    // «First page» is set at x 72, 24 pt, its baseline 96 pt down: a field around it.
    await viewer.evaluate((el) => {
        (el as HTMLElement & { fields: unknown }).fields = [{ id: 'f', page: 1, kind: 'text', required: true, rect: { x: 66, y: 68, width: 140, height: 34 } }];
    });
    const span = pageBox(page, 1).locator('[data-part="text"] span', { hasText: 'First page' });
    const field = pageBox(page, 1).locator('[data-part="field"]');
    // A turn draws the text layer again: until its span is back there is nothing to measure.
    const centreInside = () => page.evaluate(() => {
        const box = document.querySelector('pdx-pdf-viewer [data-part="page"][data-page="1"]')!;
        const s = [...box.querySelectorAll('[data-part="text"] span')].find((e) => e.textContent?.includes('First page'))?.getBoundingClientRect();
        const f = box.querySelector('[data-part="field"]')?.getBoundingClientRect();
        if (!s || !f) return false;
        const cx = s.x + s.width / 2;
        const cy = s.y + s.height / 2;
        return cx > f.x && cx < f.right && cy > f.y && cy < f.bottom;
    });
    await expect(field).toHaveCount(1);
    await expect(span).toHaveCount(1);
    await expect.poll(centreInside).toBe(true);
    for (const turns of [1, 2, 3]) {
        await viewer.locator('[data-part="rotateButton"]').click();
        await expect.poll(() => viewer.evaluate((el) => (el as HTMLElement & { rotation: number }).rotation)).toBe(turns * 90);
        // Laid out at the new turn (page 1 is 595 × 842 points) before anything is measured.
        await expect.poll(async () => Math.round((await pageBox(page, 1).boundingBox())!.width)).toBe(turns % 2 ? 842 : 595);
        await expect.poll(centreInside, { message: `at ${turns * 90}°` }).toBe(true);
    }
    // A quarter turn makes the field as tall as it was wide.
    await viewer.locator('[data-part="rotateButton"]').click();
    await viewer.locator('[data-part="rotateButton"]').click();
    await expect.poll(async () => { const f = (await field.boundingBox())!; return f.height > f.width; }).toBe(true);
});
