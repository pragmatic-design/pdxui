import { test, expect, hydrated } from './fixture';

test('organization chart, search and outline follow the same reporting path', async ({ page }) => {
    await page.goto('/components/pdx-tree', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-tree-organization');
    const chart = demo.locator('.org');
    const current = demo.locator('p[role="status"]');
    await chart.getByRole('button', { name: /Mira Patel/ }).press('Enter');
    await expect(current).toContainText('Mira Patel · Product');
    await expect(chart.getByRole('button', { name: /Ken Ito/ })).toBeVisible();
    await chart.getByRole('button', { name: 'Hide reports' }).click();
    await expect(chart.getByRole('button', { name: /Ken Ito/ })).toHaveCount(0);
    await chart.getByRole('button', { name: 'Show reports' }).click();
    const search = demo.locator('input').first();
    await search.fill('nobody');
    await expect(demo.getByText('No matches', { exact: true })).toBeVisible();
    await search.fill('ITO');
    await demo.locator('.matches').getByRole('button', { name: /Ken Ito/ }).click();
    await expect(current).toContainText('Ken Ito · Research');
    await expect(chart.getByRole('button', { name: /Mira Patel/ })).toBeVisible();
    await demo.getByRole('radio', { name: 'Outline' }).click();
    const outline = demo.getByRole('tree');
    await expect(outline.getByRole('treeitem', { name: /Ken Ito/ }).last()).toHaveAttribute('aria-selected', 'true');
    await outline.getByText('Elena Ruiz', { exact: true }).click();
    await demo.getByRole('radio', { name: 'Chart' }).click();
    await expect(current).toContainText('Elena Ruiz · Operations');
});

test('missing revenue, zero and a positive measurement have distinct accessible summaries', async ({ page }) => {
    await page.goto('/components/pdx-statistic', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-statistic-comparison');
    const status = demo.getByRole('status');
    await expect(status).toContainText('€82,500');
    await demo.getByRole('radio', { name: 'Missing' }).click();
    await expect(status).toContainText('No reading for June');
    await expect(demo.getByRole('progressbar')).toHaveCount(0);
    await expect(demo.locator('pdx-sparkline')).toHaveCount(0);
    await demo.getByRole('radio', { name: 'Zero' }).click();
    await expect(status).toContainText('€0');
    await expect(demo.getByRole('progressbar')).toHaveAttribute('value', '0');
    await expect(demo.locator('[data-part="trend"]')).toContainText('-100%');
    await demo.getByRole('radio', { name: 'Reported' }).click();
    await demo.getByRole('button', { name: 'Deutsch' }).click();
    await expect(status).toContainText('82.500 €');
    await expect(demo.getByRole('progressbar')).toHaveAccessibleName('Ziel 90.000 €');
});
