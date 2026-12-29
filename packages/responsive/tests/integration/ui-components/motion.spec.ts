import { test, expect } from './contracts/fixture';
import { openPage } from './contracts/measure';

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    test(`reordering, navigation and overlays keep the same outcome with ${reducedMotion}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion });
        await openPage(page, '/motion.html');
        await expect(page.locator('motion-first')).toBeAttached();
        const reduced = reducedMotion === 'reduce';
        const rows = page.locator('li');
        const counts = await page.evaluate(() => {
            const reverse = document.querySelector<HTMLButtonElement>('#reverse')!;
            const moving = () => document.querySelectorAll('li')[0].getAnimations().length;
            reverse.click();
            const first = moving();
            // Reverse midway. Reversing at t=0 would already be at the desired position.
            for (const row of document.querySelectorAll('li')) {
                for (const animation of row.getAnimations()) animation.currentTime = 110;
            }
            reverse.click();
            return [first, moving()];
        });
        expect(counts).toEqual(reduced ? [0, 0] : [1, 1]);
        await expect(rows.first()).toHaveText('Item 0');
        await page.getByLabel('Filter').fill('still live');
        await expect(page.getByLabel('Filter')).toHaveValue('still live');
        await expect.poll(() => rows.evaluateAll(els => els.flatMap(el => el.getAnimations()).length)).toBe(0);
        await expect(rows.first()).toHaveCSS('transform', 'matrix(0.98, 0, 0, 0.98, 0, 0)');
        await page.locator('#add').click();
        const toast = page.locator('.pdx-toast');
        await expect(toast).toContainText('Saved');
        await page.locator('#clear').click();
        await expect(toast).toHaveCount(0);
        await page.locator('#open').click();
        const drawer = page.getByRole('dialog', { name: 'Options' });
        await expect(drawer).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(drawer).toBeHidden();
        await expect(page.locator('#open')).toBeFocused();
        await page.locator('#go').click();
        await expect(page.locator('motion-second')).toBeAttached();
        await expect(page.locator('motion-first')).toHaveCount(0);
        await expect.poll(() => page.locator('pdx-router-outlet').evaluate(el =>
            (el as HTMLElement).style.getPropertyValue('view-transition-name'))).toBe('');
    });
}
