import { test, expect, hydrated } from './fixture';

test('invoice query groups the filtered rows and drills into the chosen client or status', async ({ page }) => {
    await page.goto('/components/pdx-filter-builder', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-filter-builder-query');
    const summaries = demo.locator('.report-row');
    const query = demo.locator('details[open] pre code').first();
    const rows = demo.locator('[role="gridcell"][data-field="code"]');
    await demo.getByRole('radio', { name: 'By client' }).click();
    await expect(summaries).toHaveCount(3);
    const client = summaries.filter({ hasText: 'Northwind' });
    await expect(client).toContainText('360.00');
    await expect(query).toContainText('"aggregate": "sum"');
    await demo.getByRole('radio', { name: 'Average' }).click();
    await expect(client).toContainText('180.00');
    await demo.getByRole('button', { name: 'Unpaid over €100' }).click();
    await expect(summaries).toHaveCount(2);
    await expect(client).toContainText('320.00');
    await client.getByRole('button').click();
    await expect(rows).toHaveText(['00125']);
    await expect(query).toContainText('"value": "Northwind"');
    await expect(query).toContainText('"value": 100');
    await demo.getByRole('button', { name: 'All invoices' }).click();
    await demo.getByRole('radio', { name: 'By status' }).click();
    await expect(summaries).toHaveCount(2);
    await summaries.filter({ hasText: 'Unpaid' }).getByRole('button').click();
    await expect(query).toContainText('"value": false');
    await expect(rows).toHaveText(['00123', '123', '00125']);
});

test('drilling a filtered status keeps one editable chip and returns to the same report', async ({ page }) => {
    await page.goto('/components/pdx-filter-builder', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-filter-builder-query');
    await demo.getByRole('button', { name: 'Unpaid over €100' }).click();
    await demo.getByRole('radio', { name: 'By status' }).click();
    await demo.getByRole('radio', { name: 'Average' }).click();
    const group = demo.locator('.report-row').filter({ hasText: 'Unpaid' });
    await expect(group).toContainText('252.50');
    await group.getByRole('button').press('Enter');
    await expect(demo.locator('[role="gridcell"][data-field="code"]')).toHaveText(['123', '00125']);
    await expect(demo.locator('.pdx-fb-chip')).toHaveCount(2);
    const back = demo.getByRole('button', { name: /Back to report/ });
    await expect(back).toBeFocused();
    await back.press('Enter');
    await expect(group).toContainText('252.50');
    await expect(group.getByRole('button')).toBeFocused();
});

test('RTL keeps the serialized query readable from left to right', async ({ page }) => {
    await page.goto('/components/pdx-filter-builder', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-filter-builder-query');
    await demo.evaluate(el => el.setAttribute('dir', 'rtl'));
    await demo.getByRole('button', { name: 'Reference 00123' }).click();
    const code = demo.locator('details[open] pre code').first();
    await expect(code).toContainText('"value": "00123"');
    await expect(code).toHaveCSS('direction', 'ltr');
});
