import { test, expect } from './fixture';

test.use({ javaScriptEnabled: false, viewport: { width: 375, height: 812 } });

test('the public cover and scrolling guide remain readable without animation scripts', async ({ page }) => {
    await page.goto('/infra/motion', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'The last ferry home' })).toBeVisible();
    const guide = page.getByRole('region', { name: 'Walking guide' });
    await expect(guide.getByRole('heading', { name: 'First light on the ridge' })).toBeVisible();
    await expect(guide.locator('img')).toHaveCSS('translate', 'none');
    await guide.focus();
    await guide.press('End');
    await expect(guide.getByRole('heading', { name: 'Beyond the tree line' })).toBeInViewport();
});
