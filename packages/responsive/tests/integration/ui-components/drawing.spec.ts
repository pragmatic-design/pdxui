import { test, expect, type Page } from './contracts/fixture';

test.use({ hasTouch: true });

async function geometry(page: Page) {
    return page.locator('#scene').evaluate(root => {
        const nodes = [...root.querySelectorAll('rect')].map(rect => rect.getBoundingClientRect());
        const errors = [...root.querySelectorAll('path')].flatMap((path, i) => {
            const start = path.getPointAtLength(0).matrixTransform(path.getScreenCTM()!);
            const end = path.getPointAtLength(path.getTotalLength()).matrixTransform(path.getScreenCTM()!);
            const a = nodes[i], b = nodes[i + 1];
            return [start.x - a.right, start.y - (a.top + a.bottom) / 2, end.x - b.left, end.y - (b.top + b.bottom) / 2];
        });
        return {
            x: nodes[1].left, y: nodes[1].top, other: nodes[2].top,
            maxError: Math.max(...errors.map(Math.abs)),
            paths: [...root.querySelectorAll('path')].map(p => p.getAttribute('d')),
        };
    });
}

for (const dir of ['ltr', 'rtl']) {
    test('drawing keeps arrows on moving ports through reversal, group snap and undo in ' + dir, async ({ page }) => {
        await page.goto('/drawing.html');
        await page.locator('#scene[data-ready]').waitFor();
        await page.locator('html').evaluate((el, d) => el.setAttribute('dir', d), dir);
        const box = (await page.locator('[data-node=b] rect').boundingBox())!;
        const x = box.x + box.width / 2, y = box.y + box.height / 2;
        const before = await geometry(page);
        expect(before.maxError).toBeLessThan(0.01);
        const unrelated = page.locator('[data-link="cd"]');
        await unrelated.evaluate(path => {
            const observer = new MutationObserver(() => path.setAttribute('data-repainted', ''));
            observer.observe(path, { attributes: true, attributeFilter: ['d'] });
        });
        await page.mouse.move(x, y);
        await page.mouse.down();
        for (const distance of [21, 54, -32]) {
            await page.mouse.move(x + 19, y + distance);
            const current = await geometry(page);
            expect(current.x - before.x).toBeCloseTo(16.5, 1);
            expect(current.y - before.y).toBeCloseTo(Math.round(distance / 16.5) * 16.5, 1);
            expect(current.maxError).toBeLessThan(0.01);
            expect(current.paths[2]).toBe(before.paths[2]);
            await expect(page.locator('output')).toHaveText('0');
        }
        expect(await unrelated.getAttribute('data-repainted')).toBeNull();
        await page.keyboard.press('Escape');
        expect(await geometry(page)).toEqual(before);
        await page.mouse.up();
        await page.mouse.move(x, y);
        await page.keyboard.down('Shift');
        await page.mouse.down();
        await page.mouse.move(x, y + 34, { steps: 4 });
        const moved = await geometry(page);
        expect(moved.other - before.other).toBeCloseTo(33, 1);
        expect(moved.y - before.y).toBeCloseTo(33, 1);
        expect(moved.maxError).toBeLessThan(0.01);
        await page.mouse.up();
        await page.keyboard.up('Shift');
        await expect(page.locator('output')).toHaveText('1');
        await page.locator('#undo').click();
        expect(await geometry(page)).toEqual(before);
        await page.locator('#redo').click();
        expect(await geometry(page)).toEqual(moved);
        await page.locator('[data-node=b]').press('ArrowLeft');
        expect((await geometry(page)).x - moved.x).toBeCloseTo(-16.5, 1);
        expect((await geometry(page)).maxError).toBeLessThan(0.01);
    });
}

test('drawing rolls back interrupted touch and releases a captured drag on dispose', async ({ page }) => {
    await page.goto('/drawing.html');
    await page.locator('#scene[data-ready]').waitFor();
    const box = (await page.locator('[data-node=b] rect').boundingBox())!;
    const x = box.x + 40, y = box.y + 35;
    const before = await geometry(page);
    const session = await page.context().newCDPSession(page);
    try {
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + 50 }] });
        await expect.poll(async () => (await geometry(page)).y - before.y).toBeCloseTo(49.5, 1);
        expect((await geometry(page)).maxError).toBeLessThan(0.01);
        await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
        await expect.poll(() => geometry(page)).toEqual(before);
    } finally {
        await session.detach();
    }
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 32);
    expect((await geometry(page)).y).toBeLessThan(before.y);
    await page.locator('#stop').evaluate(el => (el as HTMLButtonElement).click());
    await page.mouse.up();
    await page.locator('[data-node=b]').press('ArrowDown');
    expect(await geometry(page)).toEqual(before);
    await expect(page.locator('output')).toHaveText('0');
});
