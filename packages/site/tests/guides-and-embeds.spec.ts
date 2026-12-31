import { test, expect, hydrated } from './fixture';

test('Reactivity shows the signal readers and one complete, searchable live search example', async ({ page }) => {
    await page.goto('/docs/concepts');
    await hydrated(page);
    const flow = page.locator('.doc-body pdx-diagram');
    await page.locator('#how-an-update-flows').scrollIntoViewIfNeeded();
    await expect(flow.locator('[data-link]')).toHaveCount(4);
    await page.getByRole('button', { name: 'Increment count' }).click();
    await expect(flow.locator('[data-node="doubleText"]')).toContainText('2');
    for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await expect.poll(() => flow.locator('[data-node] text').evaluateAll(nodes =>
            Math.min(...nodes.map(node => node.getBoundingClientRect().height)))).toBeGreaterThan(12);
        if (width === 390) {
            // The vertical link runs through the gap between the two side nodes.
            const path = flow.locator('[data-link="signal-derived"]');
            await expect.poll(() => path.evaluate(el => el.getBoundingClientRect().width)).toBeLessThan(1);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    const viewer = page.locator('.doc-body pdx-code-viewer').filter({ hasText: 'LiveSearch.pdx' });
    await page.locator('.doc-body h2').filter({ hasText: 'live search' }).scrollIntoViewIfNeeded();
    await expect(viewer.locator('[data-token=tag]').first()).toBeVisible();
    await expect(viewer.locator('code')).toContainText('const results = $derived');
    await expect(viewer.locator('code')).toContainText('effect(() =>');
    await expect(viewer.locator('pdx-copy-button')).toHaveCount(1);
    await viewer.locator('[data-command="find"]').click();
    await viewer.locator('[data-part="toolbar"] + .pdx-cv-find input').fill('Coffee');
    await expect(viewer.locator('.pdx-cv-find output')).toHaveText('1 / 1');
});

test('same-origin demos follow the site scheme on load, framework change and toggle without a reload', async ({ page }) => {
    // The standalone npm apps are built separately from site CI. Exercise the host with their light defaults.
    await page.route('**/integrations/*/index.html', route => route.fulfill({
        contentType: 'text/html',
        body: '<html pdx-theme="default" pdx-scheme="light"><body><input></body></html>',
    }));
    await page.goto('/integrations');
    await hydrated(page);
    const frame = page.frameLocator('.int-frame');
    const toggle = page.locator('.scheme-toggle');
    for (const framework of ['React', 'Vue 3', 'Angular']) {
        await page.getByRole('tab', { name: framework }).click();
        await expect(frame.locator('html')).toHaveAttribute('pdx-scheme', 'dark');
        await frame.locator('input').fill(framework);
        await toggle.click();
        await expect(frame.locator('html')).toHaveAttribute('pdx-scheme', 'light');
        await expect(frame.locator('input')).toHaveValue(framework);
        await toggle.click();
        await expect(frame.locator('html')).toHaveAttribute('pdx-scheme', 'dark');
    }
});
