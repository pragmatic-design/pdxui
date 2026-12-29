import { test, expect, hydrated } from './fixture';

test('move a workflow node and both arrows, then undo the whole drag', async ({ page }) => {
    await page.goto('/infra/drag', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-infra-drag-drawing');
    const card = demo.locator('[data-node="review"] rect');
    await expect(card).toBeVisible();
    await card.scrollIntoViewIfNeeded();
    const before = (await card.boundingBox())!;
    const tips = () => demo.locator('[data-link]').evaluateAll(lines => lines.map((node, i) => {
        const path = node as SVGPathElement;
        return path.getPointAtLength(i ? 0 : path.getTotalLength()).matrixTransform(path.getScreenCTM()!).y;
    }));
    const first = await tips();
    expect(first).toHaveLength(2);
    const x = before.x + before.width / 2, y = before.y + before.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (const delta of [30, -22]) {
        await page.mouse.move(x, y + delta, { steps: 3 });
        const now = (await card.boundingBox())!;
        expect(Math.sign(now.y - before.y)).toBe(Math.sign(delta));
        for (const tip of await tips()) expect(tip).toBeCloseTo(now.y + now.height / 2, 1);
    }
    await page.mouse.up();
    const undo = demo.getByRole('button', { name: 'Undo', exact: true });
    await undo.click();
    await expect(undo).toBeDisabled();
    await expect.poll(tips).toEqual(first);
    await demo.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect.poll(async () => (await card.boundingBox())!.y).toBeLessThan(before.y);
});
