import { test, expect, hydrated } from './fixture';

test('Source uses a single outer frame and highlights all three parts of a component', async ({ page }) => {
    await page.goto('/components/pdx-button');
    await hydrated(page);
    const source = page.locator('details.source-block').first();
    await source.locator('summary').click();
    const viewer = source.locator('pdx-code-viewer');
    await expect(viewer.locator('[data-token=tag]').first()).toBeVisible();
    for (const selector of ['.pdx-cv-panel', 'pre', 'code']) {
        const panel = viewer.locator(selector);
        await expect.soft(panel).toHaveCSS('border-top-left-radius', '0px');
        await expect.soft(panel).toHaveCSS('border-inline-start-width', '0px');
    }
    await expect.soft(viewer.locator('code')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    for (const [kind, value] of [['directive', '@click'], ['string', '"primary"'], ['keyword', 'import'], ['function', 'useButtonConsole'],
        ['selector', '.btn-row'], ['property', 'display'], ['variable', '--pdx-space-sm']]) {
        expect.soft(await viewer.locator('[data-token=' + kind + ']').allTextContents(), kind).toContain(value);
    }
    expect(await viewer.locator('code').textContent()).toBe(await source.locator(':scope > pre code').first().textContent());
});

test('the example index follows the reader through a long section and back without changing history', async ({ page }) => {
    await page.setViewportSize({ width: 1680, height: 780 });
    await page.goto('/components/pdx-icon');
    await hydrated(page);
    const toc = page.locator('.cmp-toc');
    const active = toc.locator('a[aria-current]');
    const link = toc.locator('a[href="#sec-comp-icon-built-in"]');
    await link.click();
    await expect(page).toHaveURL(/#sec-comp-icon-built-in$/);
    await expect(active).toHaveAttribute('href', '#sec-comp-icon-built-in');
    await page.evaluate(() => window.scrollBy({ top: 2200, behavior: 'instant' }));
    await expect(active).toHaveAttribute('href', '#sec-comp-icon-built-in');
    await page.locator('#sec-comp-icon-sizes').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    await expect(active).toHaveAttribute('href', '#sec-comp-icon-sizes');
    await expect(active).toHaveCSS('border-inline-start-width', '2px');
    await expect(active).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(page).toHaveURL(/#sec-comp-icon-built-in$/);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(active).toHaveAttribute('href', '#sec-comp-icon-icon-sets');
});

test('guide outline tracks deep headings and scrolls the active link into its own viewport', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 650 });
    await page.goto('/docs/components');
    await hydrated(page);
    const toc = page.locator('.doc-toc');
    const link = toc.locator('a').nth(23);
    const href = (await link.getAttribute('href'))!;
    await page.locator(href).evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    await expect(link).toHaveAttribute('aria-current', 'location');
    await expect(link).toBeInViewport();
    await expect(toc.locator('a[aria-current]')).toHaveCount(1);
    expect(await page.evaluate(() => location.hash)).toBe('');
    await toc.locator('a[href="#script-the-logic"]').click();
    await expect(page).toHaveURL(/#script-the-logic$/);
    await expect(toc.locator('a[aria-current]')).toHaveAttribute('href', '#script-the-logic');
});
