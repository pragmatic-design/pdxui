import { test, expect, hydrated } from './fixture';

for (const width of [360, 1280]) {
    test('public pages remain interactive at ' + width, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/blocks/public-sites', { waitUntil: 'domcontentloaded' });
        await hydrated(page);
        const hero = page.locator('app-release-hero');
        await hero.getByRole('button', { name: 'Digital' }).click();
        await expect(hero.getByRole('link')).toHaveAttribute('href', '/shop/atlas/digital');
        await expect(hero.locator('output')).toContainText('Download');
        const library = page.locator('app-resource-library');
        await library.getByRole('searchbox').fill('PDF');
        await expect(library.getByRole('link')).toHaveCount(2);
        await library.getByRole('searchbox').fill('missing');
        await library.getByRole('button', { name: 'Clear search' }).click();
        await expect(library.getByRole('link')).toHaveCount(4);
        const nav = page.locator('app-site-masthead');
        await nav.locator('summary').press('Enter');
        await expect(nav.getByRole('link', { name: 'Ferries' })).toBeVisible();
        const story = page.locator('app-story-page');
        await expect(story.locator('pdx-share article, pdx-share .copy')).toContainText('quay');
        await expect(story.getByRole('link', { name: 'Email' })).toHaveAttribute('href', /stories%2Fferry/);
        for (const dir of ['ltr', 'rtl']) {
            await page.locator('html').evaluate((el, d) => el.setAttribute('dir', d), dir);
            const frames = page.locator('[data-block] .block-frame');
            await expect(frames).toHaveCount(4);
            for (const frame of await frames.all()) {
                expect(await frame.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
            }
        }
    });
}
