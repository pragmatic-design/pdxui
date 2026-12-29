import { galleryExtensions } from '../../compiler/demo/showcase-new/gallery-aliases';
import { test, expect, hydrated } from './fixture';

test('component search updates a persistent live region on the first input', async ({ page }) => {
    await page.goto('/components/pdx-chip', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const nav = page.locator('#cmp-nav-list');
    const status = nav.getByRole('status');
    await expect(status).toHaveCount(1);
    const region = await status.elementHandle();
    await nav.getByRole('searchbox').fill('button');
    await expect(status).toHaveText(/^[1-9]\d* matches$/);
    expect(await region!.evaluate(el => el.isConnected)).toBe(true);
    await nav.getByRole('searchbox').clear();
    await expect(status).toHaveText('');
});

test('API tables remain available when a gallery chunk fails during navigation', async ({ page }) => {
    let blocked = 0;
    await page.route(/\/comp-button-[\w-]+\.js$/, route => {
        blocked++;
        return route.abort();
    });
    await page.goto('/components/pdx-chip', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await page.locator('#cmp-nav-list a[href="/components/pdx-button"]').click();
    await expect.poll(() => blocked).toBeGreaterThan(0);
    await expect(page.locator('.cmp [role=alert]')).toContainText('Examples could not be loaded');
    await expect(page.locator('#api app-api-tables')).toContainText('click');
    await expect(page.locator('#api app-api-tables')).toContainText('variant');
});

test('a stale API chunk leaves the heading, navigation and examples usable', async ({ page }) => {
    let blocked = 0;
    await page.route(/\/pdx-button-[\w-]{8}\.js$/, route => {
        blocked++;
        return route.abort();
    });
    await page.goto('/components/pdx-chip', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await page.locator('#cmp-nav-list a[href="/components/pdx-button"]').click();
    await expect.poll(() => blocked).toBeGreaterThan(0);
    await expect(page.locator('.cmp-title')).toHaveText('Button');
    await expect(page.locator('#api [role=alert]')).toContainText('Reload');
    await expect(page.locator('#demos app-comp-button')).toBeVisible();
    await expect(page.locator('#cmp-nav-list')).toBeVisible();
});

test('a stale API chunk still leaves the header its summary', async ({ page }) => {
    // Badge has no hand-written summary (src/content/components), so the header can only take the
    // manifest's. Abort the one chunk that carries its declaration, not the component's own code.
    let blocked = 0;
    await page.route(/\/pdx-badge-[\w-]{8}\.js$/, async route => {
        const response = await route.fetch();
        if (!(await response.text()).includes('tagName:"pdx-badge"')) return route.fulfill({ response });
        blocked++;
        return route.abort();
    });
    await page.goto('/components/pdx-chip', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await page.locator('#cmp-nav-list a[href="/components/pdx-badge"]').click();
    await expect.poll(() => blocked).toBeGreaterThan(0);
    await expect(page.locator('#api [role=alert]')).toBeVisible();
    await expect(page.locator('.cmp-summary')).toBeVisible();
    await expect(page.locator('.cmp-summary')).not.toBeEmpty();
});

test('the selected feature labels a visible tab panel after switching examples', async ({ page }) => {
    await page.goto('/components/pdx-data-grid', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const tabs = page.locator('.cmp-examples');
    const target = tabs.getByRole('tab', { name: 'Virtual', exact: true });
    await target.click();
    await expect(target).toHaveAttribute('aria-controls', 'demos');
    await expect(page.locator('#demos')).toHaveRole('tabpanel');
    await expect(page.locator('#demos')).toHaveAccessibleName('Virtual');
    await expect(page.locator('#demos')).toBeVisible();
});

for (const [extension, parent] of Object.entries(galleryExtensions)) {
    test('the site links the ' + extension + ' extension from its parent', async ({ page }) => {
        await page.goto('/components/pdx-' + parent, { waitUntil: 'domcontentloaded' });
        await hydrated(page);
        await expect(page.locator('.cmp-gallery a[href="/components/pdx-' + extension + '"]').first()).toBeVisible();
    });
}
