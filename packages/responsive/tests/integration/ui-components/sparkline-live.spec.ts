import { test, expect } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

test('a live sparkline follows its container, paints once per burst and erases stale history', async ({ page }) => {
    await openPage(page, '/gotchas.html?case=sparkline-live');
    const markup = '<div id="metric" style="width:300px"><pdx-sparkline data="1,2,3" width="100%" height="40px"></pdx-sparkline></div>';
    await loadMarkup(page, markup);
    await page.evaluate(html => document.body.insertAdjacentHTML('beforeend', html), markup);
    const canvas = page.locator('#metric canvas');
    const pixels = () => canvas.evaluate((el: HTMLCanvasElement) =>
        el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data.some(x => x > 0));
    await expect.poll(pixels).toBe(true);
    await page.locator('#metric').evaluate(el => { el.style.width = '172px'; });
    await expect.configure({ soft: true }).poll(() => canvas.evaluate((el: HTMLCanvasElement) =>
        Math.abs(el.width - el.clientWidth * devicePixelRatio))).toBeLessThanOrEqual(1);
    const writes = await canvas.evaluate(async (el: HTMLCanvasElement) => {
        let count = 0;
        const ctx = el.getContext('2d')!;
        const stroke = ctx.stroke.bind(ctx);
        ctx.stroke = () => { count++; stroke(); };
        for (let i = 0; i < 20; i++) {
            Object.assign(el.parentElement!, { data: '1,2,' + i });
            await Promise.resolve();
        }
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        ctx.stroke = stroke;
        return count;
    });
    expect.soft(writes).toBe(1);
    await page.locator('#metric pdx-sparkline').evaluate(el => Object.assign(el, { data: '' }));
    await expect.poll(pixels).toBe(false);
});
