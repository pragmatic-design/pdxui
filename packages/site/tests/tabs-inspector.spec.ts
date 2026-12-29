import { test, expect } from './fixture';

test('rotated inspector stays on the inline end, navigates vertically and leaves the content horizontal', async ({ page }) => {
    await page.goto('/components/pdx-tabs', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-tabs-vertical');
    const strip = demo.getByRole('tablist', { name: 'Inspector' });
    const tabs = strip.getByRole('tab');
    const panel = demo.getByRole('tabpanel', { name: 'Layers' });
    await expect(strip).toBeVisible();
    for (const dir of ['ltr', 'rtl']) {
        await demo.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
        await expect(strip).toHaveAttribute('aria-orientation', 'vertical');
        await expect(tabs.first().locator('span')).toHaveCSS('writing-mode', 'vertical-rl');
        await expect(panel).toHaveCSS('writing-mode', 'horizontal-tb');
        const edge = await strip.boundingBox();
        const body = await panel.boundingBox();
        expect(edge!.width).toBeLessThan(96);
        expect(dir === 'ltr' ? edge!.x >= body!.x + body!.width - 1 : edge!.x + edge!.width <= body!.x + 1).toBe(true);
        await tabs.first().focus();
        await page.keyboard.press('ArrowDown');
        await expect(tabs.last()).toBeFocused();
        await expect(panel).toBeHidden();
        await page.keyboard.press('ArrowUp');
        await expect(panel).toBeVisible();
    }
});
