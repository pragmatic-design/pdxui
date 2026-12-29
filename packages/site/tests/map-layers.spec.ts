import { test, expect, hydrated } from './fixture';

test('route and area are independent, zoom with the camera and share a selection with the consented frame', async ({ page }) => {
    const google: URL[] = [];
    await page.route('https://www.google.com/**', route => {
        google.push(new URL(route.request().url()));
        return route.fulfill({ contentType: 'text/html', body: '<p>Provider fixture</p>' });
    });
    await page.route('https://tile.openstreetmap.org/**', route => route.fulfill({
        contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>',
    }));
    await page.goto('/components/pdx-map', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator('app-demo-comp-map-layers');
    const map = demo.locator('pdx-map').first();
    const provider = demo.locator('pdx-map').last();
    await expect(provider.locator('[data-part=toggle]')).toHaveCount(0);
    await map.locator('[data-part=toggle]').click();
    const route = map.locator('[data-object=path]');
    await expect(route).toHaveAttribute('d', /^M/);
    const before = await route.getAttribute('d');
    await map.locator('[data-tiles]').press('+');
    await expect(route).not.toHaveAttribute('d', before!);
    await demo.getByRole('switch', { name: 'Delivery area' }).click();
    await expect(map.locator('[data-object=district]')).toHaveCount(0);
    await expect(route).toHaveCount(1);
    await demo.getByRole('switch', { name: 'Courier route' }).click();
    await expect(route).toHaveCount(0);
    await expect(map.locator('[data-place]')).toHaveCount(3);
    await map.locator('[data-place=market]').click();
    const key = demo.locator('input[type=password]');
    await key.fill('fixture-only');
    await expect(provider.locator('[data-part=toggle]')).toBeVisible();
    expect(google).toEqual([]);
    await provider.locator('[data-part=toggle]').click();
    await expect.poll(() => google[0]?.searchParams.get('q')).toBe('45.464,9.191');
    expect(google[0].pathname).toBe('/maps/embed/v1/place');
    await provider.locator('[data-place=gallery]').click();
    await expect.poll(() => google.at(-1)?.searchParams.get('q')).toBe('45.4719,9.188');
    await expect(map.locator('[data-place=gallery]')).toHaveAttribute('aria-pressed', 'true');
    await key.fill('');
    await expect(provider.locator('iframe')).toHaveCount(0);
});
