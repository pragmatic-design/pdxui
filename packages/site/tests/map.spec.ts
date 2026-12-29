import { test, expect, hydrated } from './fixture';

const url = '/components/pdx-map';
const basic = 'app-demo-comp-map-basic';
const tiles = 'https://tile.openstreetmap.org/**';
const image = { contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>' };

test.describe('server markup', () => {
    test.use({ javaScriptEnabled: false });
    test('places and directions are available without a map SDK', async ({ page }) => {
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        await expect(page.locator(basic + ' [data-place]')).toHaveCount(3);
        await expect(page.locator(basic + ' a[href*="maps/dir"]')).toBeVisible();
        await expect(page.locator('[data-tiles]')).toHaveCount(0);
    });
});

test('map gesture enables only visible tiles, selection works both ways and closing releases the map', async ({ page }) => {
    const requests: string[] = [];
    await page.route(tiles, route => {
        requests.push(route.request().url());
        return route.fulfill(image);
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(basic);
    const toggle = demo.locator('[data-part=toggle]');
    await expect(toggle).toBeVisible();
    const directions = demo.locator('a[href*="maps/dir"]');
    await expect(directions).toHaveCSS('color', await directions.evaluate(a => getComputedStyle(a.parentElement!).color));
    await expect(demo.locator('[data-part=surface]')).toHaveCount(0);
    expect(requests).toEqual([]);
    await toggle.click();
    const surface = demo.locator('[data-tiles]');
    await expect(surface.locator('[data-marker]')).toHaveCount(3);
    await expect.poll(() => requests.length).toBeGreaterThan(0);
    expect(requests.every(link => /\/\d+\/\d+\/\d+\.png$/.test(link))).toBe(true);
    await expect(demo.getByRole('link', { name: /OpenStreetMap contributors/ })).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');
    await demo.locator('[data-marker=brera]').click();
    await expect(demo.locator('[data-place=brera]')).toHaveAttribute('aria-pressed', 'true');
    await expect(demo.locator('a[href*="maps/dir"]')).toHaveAttribute('href', /45\.47194%2C9\.18806/);
    await demo.locator('[data-place=castle]').click();
    const pin = demo.locator('[data-marker=castle]');
    await expect(pin).toHaveAttribute('aria-pressed', 'true');
    const offset = () => pin.evaluate(node => {
        const rect = node.getBoundingClientRect();
        const parent = node.parentElement!.getBoundingClientRect();
        return Math.round(rect.left + rect.width / 2 - parent.left - parent.width / 2);
    });
    await expect.poll(async () => Math.abs(await offset())).toBe(0);
    await surface.press('ArrowRight');
    await expect.poll(offset).toBe(-64);
    const scroll = (ctrlKey: boolean) => surface.evaluate((el, ctrl) => {
        const rect = el.getBoundingClientRect();
        return el.dispatchEvent(new WheelEvent('wheel', { ctrlKey: ctrl, deltaY: -90, cancelable: true,
            clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }));
    }, ctrlKey);
    expect(await scroll(false)).toBe(true);
    expect(await scroll(true)).toBe(false);
    await expect.poll(offset).toBe(-80);
    await surface.press('Home');
    await expect(surface.locator('[data-marker]')).toHaveCount(3);
    await toggle.click();
    await expect(surface).toHaveCount(0);
    await expect(demo.locator('[data-place=castle]')).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Open playground' }).click();
    await expect(page.locator('.pp-stage pdx-map [data-place]')).toHaveCount(2);
});

test('pan and pinch move pins relative to the gesture and Home fits the directory', async ({ page }) => {
    await page.route(tiles, route => route.fulfill(image));
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(basic);
    await demo.locator('[data-part=toggle]').click();
    const surface = demo.locator('[data-tiles]');
    const pin = surface.locator('[data-marker=duomo]');
    await expect(pin).toHaveAccessibleName('1 · Duomo di Milano');
    await demo.locator('[data-place=duomo]').click();
    // Keep the drag origin below the sticky site navigation.
    await surface.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const x = () => pin.evaluate(node => Math.round(node.getBoundingClientRect().x));
    const box = (await surface.boundingBox())!;
    const mid = box.x + box.width / 2;
    const top = box.y + 35;
    await expect.poll(async () => Math.abs((await pin.boundingBox())!.x + (await pin.boundingBox())!.width / 2 - mid)).toBeLessThan(1);
    const start = await x();
    await page.mouse.move(mid, top);
    await page.mouse.down();
    await page.mouse.move(mid + 40, top, { steps: 4 });
    await page.mouse.up();
    await expect.poll(x).toBe(start + 40);
    await surface.evaluate(el => {
        const rect = el.getBoundingClientRect();
        const touch = (type: string, id: number, x: number) => el.dispatchEvent(new PointerEvent(type, {
            bubbles: true, pointerId: id, pointerType: 'touch',
            clientX: rect.left + rect.width / 2 + x, clientY: rect.top + rect.height / 2,
        }));
        touch('pointerdown', 1, -30);
        touch('pointerdown', 2, 30);
        touch('pointermove', 1, -60);
        touch('pointermove', 2, 60);
        touch('pointerup', 1, -60);
        touch('pointerup', 2, 60);
    });
    await expect.poll(x).toBeGreaterThan(start + 50);
    await surface.press('Home');
    await expect(surface.locator('[data-marker]')).toHaveCount(3);
});

test('one missing tile leaves the remaining tiles and markers usable', async ({ page }) => {
    let count = 0;
    await page.route(tiles, route => ++count === 1 ? route.fulfill({ status: 503 }) : route.fulfill(image));
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(basic);
    await demo.locator('[data-part=toggle]').click();
    await expect.poll(() => count).toBeGreaterThan(1);
    await expect(demo.locator('[data-tiles] img[data-missing]')).toHaveCount(1);
    await demo.locator('[data-marker=castle]').click();
    await expect(demo.locator('[data-place=castle]')).toHaveAttribute('aria-pressed', 'true');
});

test('preserves a manually panned camera after refreshing place labels', async ({ page }) => {
    await page.route(tiles, route => route.fulfill(image));
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(basic);
    await demo.locator('[data-part=toggle]').click();
    const pin = demo.locator('[data-marker=castle]');
    const x = () => pin.evaluate(node => Math.round(node.getBoundingClientRect().left));
    const initial = await x();
    await demo.locator('[data-tiles]').press('ArrowRight');
    await expect.poll(x).toBe(initial - 64);
    await demo.locator('pdx-map').evaluate(el => {
        const host = el as HTMLElement & { items: { id: string; label: string }[] };
        host.items = host.items.map(place => ({ ...place, label: place.label + ' updated' }));
    });
    await expect(pin).toHaveAttribute('aria-label', /updated/);
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    expect(await x()).toBe(initial - 64);
});

test('tile failure leaves a usable directory, retry works on a narrow RTL screen', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    let offline = true;
    await page.route(tiles, route => offline ? route.fulfill({ status: 503 }) : route.fulfill(image));
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(basic);
    await demo.evaluate(el => el.setAttribute('dir', 'rtl'));
    const toggle = demo.locator('[data-part=toggle]');
    // On a narrow screen the map can open below the fold. Tiles load only when visible.
    await toggle.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await toggle.click();
    await expect(demo.getByRole('alert')).toContainText('Map unavailable');
    await demo.locator('[data-place=castle]').click();
    offline = false;
    await toggle.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await toggle.click();
    await expect(demo.locator('[data-marker=castle]')).toHaveAttribute('aria-pressed', 'true');
    await expect(demo.getByRole('alert')).toHaveCount(0);
    await page.setViewportSize({ width: 940, height: 700 });
    await expect(demo.locator('[data-marker]')).toHaveCount(3);
});

test('local maps filter the DataSource and synchronize an indoor plan without any tile requests', async ({ page }) => {
    let calls = 0;
    await page.route(tiles, route => { calls++; return route.fulfill(image); });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const search = page.locator('app-demo-comp-map-nearby');
    await search.getByRole('textbox').fill('park');
    await expect(search.locator('[data-place]')).toHaveCount(1);
    await search.getByRole('textbox').fill('');
    await expect(search.locator('[data-place]')).toHaveCount(4);
    const plan = page.locator('app-demo-comp-map-venue');
    await plan.locator('[data-part=toggle]').click();
    await plan.locator('[data-room=studio]').click();
    await expect(plan.locator('[data-place=studio]')).toHaveAttribute('aria-pressed', 'true');
    await plan.locator('[data-place=hall]').click();
    await expect(plan.locator('[data-room=hall]')).toHaveAttribute('aria-pressed', 'true');
    expect(calls).toBe(0);
});
