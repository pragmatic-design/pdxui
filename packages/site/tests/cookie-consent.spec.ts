import { test, expect, hydrated } from './fixture';

const key = 'gallery-privacy-v1';

test('consent stays off until saved and can be restored, revoked and invalidated', async ({ page, context }) => {
    await page.goto('/blocks/legal', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const banner = page.locator('app-cookie-consent').first();
    const button = (name: string) => banner.getByRole('button', { name, exact: true });
    await expect(button('Reject optional')).toBeVisible();
    await banner.evaluate(el => el.addEventListener('pdx-consent', e => {
        el.setAttribute('data-event', JSON.stringify((e as CustomEvent).detail));
    }));
    await button('Manage choices').click();
    const analytics = banner.getByRole('switch', { name: /Analytics/ });
    await expect(analytics).not.toBeChecked();
    await analytics.click();
    await expect(analytics).toBeChecked();
    expect(await page.evaluate(k => localStorage.getItem(k), key)).toBeNull();
    await button('Save choices').click();
    const detail = async () => JSON.parse((await banner.getAttribute('data-event'))!);
    expect(await detail()).toMatchObject({ allowed: ['analytics'], persisted: true });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await button('Privacy settings').click();
    await expect(analytics).toBeChecked();
    await analytics.click();
    await button('Cancel').click();
    await button('Privacy settings').click();
    await expect(analytics).toBeChecked();
    const other = await context.newPage();
    await other.goto('/blocks/legal', { waitUntil: 'domcontentloaded' });
    await hydrated(other);
    await banner.evaluate(el => el.addEventListener('pdx-consent', e => {
        el.setAttribute('data-event', JSON.stringify((e as CustomEvent).detail));
    }));
    await button('Reject optional').click();
    expect(await detail()).toMatchObject({ allowed: [], revoked: ['analytics'] });
    await expect(other.locator('app-cookie-consent').first()).toContainText('Essential only');
    await other.evaluate(k => localStorage.removeItem(k), key);
    await expect(button('Accept all')).toBeVisible();
    await button('Accept all').click();
    await other.evaluate(k => {
        const record = JSON.parse(localStorage.getItem(k)!);
        localStorage.setItem(k, JSON.stringify({ ...record, version: 'prior' }));
    }, key);
    await expect(button('Accept all')).toBeVisible();
    expect((await detail()).allowed).toEqual([]);
});

test('blocked storage keeps choices in memory and custom purposes fit a phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
        get() { throw new DOMException('Denied', 'SecurityError'); },
    }));
    await page.goto('/blocks/legal', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const blocks = page.locator('app-cookie-consent');
    await expect(blocks).toHaveCount(2);
    await blocks.first().getByRole('button', { name: 'Accept all' }).click();
    await expect(blocks.first()).toContainText('Only saved in this tab');
    await expect(blocks.last().getByRole('switch', { name: /Embedded videos/ })).not.toBeChecked();
    await expect(blocks.last().getByRole('switch')).toHaveCount(1);
    for (const dir of ['ltr', 'rtl']) {
        await page.locator('html').evaluate((el, d) => el.setAttribute('dir', d), dir);
        for (const frame of await page.locator('[data-block] .block-frame').all()) {
            expect(await frame.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        }
    }
});
