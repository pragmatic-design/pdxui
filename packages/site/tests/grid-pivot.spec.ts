import { test, expect, hydrated } from './fixture';
import { readFile } from 'node:fs/promises';

test('pivot drill-down, measure change and complete CSV from a windowed report', async ({ page }) => {
    await page.goto('/components/pdx-data-grid', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-data-grid-pivot');
    await demo.getByRole('button', { name: 'Analyze 10,000 orders' }).click();
    const grid = demo.getByRole('grid', { name: 'Quarterly orders' });
    await expect(grid.getByText('Store 001', { exact: true })).toBeVisible();
    expect(await grid.getByRole('row').count()).toBeLessThan(35);
    const first = grid.getByRole('button', { name: /Store 001 Q1/ });
    await first.focus();
    await page.keyboard.press('Enter');
    await expect(demo.getByRole('grid', { name: 'Matching orders' })).toContainText('SO-00001');
    await demo.getByRole('radio', { name: 'Count' }).click();
    await expect(first).toHaveText('5');
    await first.click();
    await expect(demo.getByRole('grid', { name: 'Matching orders' }).getByRole('row')).toHaveCount(6);
    await grid.getByRole('columnheader', { name: /Store/ }).click();
    await grid.getByRole('columnheader', { name: /Store/ }).click();
    await expect(grid.getByText('Store 500', { exact: true })).toBeVisible();
    const pending = page.waitForEvent('download');
    await demo.getByRole('button', { name: 'Export CSV' }).click();
    const rows = (await readFile(await (await pending).path(), 'utf8')).trim().split('\r\n');
    expect(rows).toHaveLength(502);
    expect(rows[0]).toBe('Store,Q1,Q2,Q3,Q4,Total');
    expect(rows[1]).toBe('Store 001,5,5,5,5,20');
    expect(rows.at(-1)).toBe('All stores,2500,2500,2500,2500,10000');
});

test('a remote slice can keep full pivot margins even with a single store loaded', async ({ page }) => {
    await page.goto('/components/pdx-data-grid', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-data-grid-pivot');
    await demo.getByRole('button', { name: 'Analyze 10,000 orders' }).click();
    const grid = demo.getByRole('grid', { name: 'Quarterly orders' });
    await expect(grid.getByText('Store 001', { exact: true })).toBeVisible();
    // Simulate the response of a grouped endpoint. The footer came from
    // the whole query and cannot be calculated from this one visible row.
    await demo.locator('pdx-data-grid').evaluate(el => {
        Object.assign(el, {
            data: [{ id: 'Vienna', c0: 0, c2: 12, total: 12 }],
            pinnedBottom: [{ id: 'All stores', c0: 3, c1: 6, c2: 12, c3: 7, total: 28 }],
        });
    });
    const row = grid.getByRole('row').filter({ hasText: 'Vienna' });
    await expect(row.getByRole('gridcell').nth(1)).toHaveText('0');
    await expect(row.getByRole('gridcell').nth(2)).toHaveText('—');
    await expect(row.getByRole('gridcell').last()).toHaveText('12');
    await expect(grid.getByRole('row').filter({ hasText: 'All stores' }).getByRole('gridcell').last()).toHaveText('28');
});
