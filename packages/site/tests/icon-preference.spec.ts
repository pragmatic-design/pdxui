import { test, expect } from './fixture';

test('a local icon preference follows the theme until the reader chooses a set', async ({ page }) => {
    await page.goto('/components/pdx-icon', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-icon-icon-sets');
    const control = demo.getByLabel('Icon preference');
    const home = demo.getByRole('img', { name: 'Home' }).locator('svg');
    const theme = page.locator('.theme-select');
    await theme.selectOption('neutral');
    await expect(home).toHaveAttribute('fill', 'none');
    await theme.selectOption('material');
    await expect(home).toHaveAttribute('fill', 'currentColor');
    await control.selectOption('pragmatic');
    await expect(home).toHaveAttribute('fill', 'none');
    await control.selectOption('solid');
    await theme.selectOption('neutral');
    await expect(home).toHaveAttribute('fill', 'currentColor');
    await control.selectOption('auto');
    await expect(home).toHaveAttribute('fill', 'none');
    await expect(demo.locator('.set-row').first().locator('svg').first()).toHaveAttribute('fill', 'none');
});
