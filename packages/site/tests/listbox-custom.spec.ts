import { test, expect } from './fixture';

test('customer cards preserve the listbox interaction', async ({ page }) => {
    await page.goto('/components/pdx-listbox', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-listbox-custom');
    const box = demo.getByRole('listbox', { name: 'Customer directory' });
    await expect(box.getByRole('option', { name: /Ada Leone.*Design/ })).toBeVisible();
    await expect(box.getByRole('option', { name: /Max Rossi/ })).toHaveAttribute('aria-disabled', 'true');
    await box.press('Home');
    await box.press('ArrowDown');
    await expect(box).toBeFocused();
    await expect(demo.locator('strong')).toHaveText('103');
    await demo.locator('input').fill('Ada');
    await expect(box.getByRole('option')).toHaveCount(1);

    const list = page.locator('app-demo-comp-listbox-virtual [role=listbox]');
    await list.press('End');
    await expect(page.locator('app-demo-comp-listbox-virtual strong')).toHaveText('c5000');
    expect(await list.getByRole('option').count()).toBeLessThan(100);
});
