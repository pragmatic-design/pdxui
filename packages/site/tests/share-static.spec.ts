import { test, expect } from './fixture';

test.use({ javaScriptEnabled: false });
test('generated share links work without JavaScript and copy-only controls expose their address', async ({ page }) => {
    await page.goto('/components/pdx-share', { waitUntil: 'domcontentloaded' });
    const bar = page.locator('app-demo-comp-share-basic pdx-share');
    await expect(bar.getByRole('link', { name: 'Email' })).toHaveAttribute('href', /^mailto:/);
    const rail = page.locator('app-demo-comp-share-rail');
    await expect(rail.locator('article')).toContainText('Before the first ferry');
    const all = rail.getByRole('group', { name: 'All destinations' });
    await expect(all.getByRole('link')).toHaveCount(14);
    await expect(all.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', /^https:\/\/t\.me\/share\/url\?/);
    await expect(page.getByRole('navigation', { name: 'Follow the publisher' }).getByRole('link')).toHaveCount(17);
    const footer = page.locator('app-demo-comp-share-footer pdx-share');
    await expect(footer.getByRole('link')).toHaveCount(4);
    await expect(footer.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('href',
        'https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fexample.org%2Fjournal%2Fcoast');
    await expect(page.locator('app-demo-comp-share-product pdx-share input')).toHaveValue('https://example.org/shop/mug');
});
