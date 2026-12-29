import { test, expect, hydrated } from './fixture';

test('the service guide covers the catalogue in order on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/infra');
    await hydrated(page);
    const topics = await page.locator('.problems a').evaluateAll(nodes => nodes.map(n => n.getAttribute('href')));
    expect(topics.length).toBeGreaterThanOrEqual(19);
    await page.goto('/docs/components');
    await page.locator('.doc-body a[href="/docs/composables#shared-services"]').click();
    const heading = page.locator('.doc-body #shared-services');
    await expect(heading).toBeInViewport();
    const table = page.locator('.doc-body table').filter({ has: page.locator('a[href="/infra/commands"]') });
    const links = table.locator('a[href^="/infra/"]');
    await expect(links).toHaveCount(topics.length);
    expect(await links.evaluateAll(nodes => nodes.map(n => n.getAttribute('href')))).toEqual(topics);
    expect(await table.evaluate(el => el.getBoundingClientRect().right)).toBeLessThanOrEqual(375);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await links.filter({ hasText: 'File transfers' }).click();
    await expect(page.getByRole('navigation', { name: 'Related components' }).getByRole('link', { name: 'File Upload' })).toBeVisible();
});

test('the guide links directly to the grid example on the toolbar tab', async ({ page }) => {
    await page.goto('/docs/components');
    await page.getByRole('link', { name: 'frozen columns example' }).click();
    await expect(page.getByRole('tab', { name: 'Toolbar', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('app-demo-comp-data-grid-toolbar-frozen-columns h2').first()).toBeInViewport();
});
