import { test, expect, hydrated } from './fixture';

test('invoice report previews the selection across pages and leaves a stable copy until the next export', async ({ page }) => {
    await page.goto('/components/pdx-data-grid', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-data-grid-report');
    const grid = demo.locator('pdx-data-grid');
    const pdf = async () => {
        await grid.locator('[data-grid-export]').click();
        await page.getByRole('menuitem', { name: 'PDF', exact: true }).click();
    };
    await expect(grid.getByText('INV-1001', { exact: true })).toBeVisible();
    await expect(demo.locator('iframe')).toHaveCount(0);
    const choose = (invoice: string) => grid.getByRole('row').filter({ hasText: invoice }).getByRole('checkbox').check();
    await choose('INV-1001');
    await grid.getByRole('button', { name: 'Last page' }).click();
    await choose('INV-1200');
    await pdf();
    const sheet = demo.frameLocator('iframe');
    const ids = sheet.locator('tbody td:first-child:not([colspan])');
    await expect(ids).toHaveText(['INV-1001', 'INV-1200']);
    await expect(sheet.locator('thead th')).toHaveText(['Invoice', 'Customer', 'Status', 'Balance']);
    await expect(sheet.locator('tbody tr').first().locator('td').last()).toHaveText('$125.00');
    await grid.evaluate(el => (el as HTMLElement & { clearSelection(): void }).clearSelection());
    await expect(ids).toHaveCount(2);
    await pdf();
    await expect(ids).toHaveCount(200);
    await demo.getByRole('button', { name: 'Right to left' }).click();
    await expect(sheet.locator('html')).toHaveAttribute('dir', 'rtl');
    await demo.getByRole('button', { name: 'Close preview' }).click();
    await expect(demo.locator('iframe')).toHaveCount(0);
});
