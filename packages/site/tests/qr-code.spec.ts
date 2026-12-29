import { test, expect, hydrated } from './fixture';

const url = '/components/pdx-qr-code';
const pass = 'app-demo-comp-qr-code-basic';
const message = 'app-demo-comp-qr-code-text';
const poster = 'app-demo-comp-qr-code-poster';

test.describe('server artwork', () => {
    test.use({ javaScriptEnabled: false });
    test('opens the museum guide without scripts or a scanner', async ({ page }) => {
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        const demo = page.locator(poster);
        await expect(demo.getByRole('link', { name: 'Open the audio guide' })).toHaveAttribute('href', 'https://example.org/guide/shore');
        await expect(demo.getByRole('img')).toHaveAttribute('aria-label', 'Scan for the audio guide');
        await expect(demo.locator('svg path')).toHaveAttribute('d', /^M0 0h7/);
        await expect(demo.locator('svg path')).toHaveAttribute('transform', 'translate(4 4.5)');
    });
});

test.describe('touch', () => {
    test.use({ hasTouch: true });
    test('swaps admission codes on touch, keeps RTL artwork square and opens the playground', async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 800 });
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        await hydrated(page);
        const demo = page.locator(pass);
        await demo.evaluate(el => el.setAttribute('dir', 'rtl'));
        const path = demo.locator('pdx-qr-code path');
        await expect(path).toHaveAttribute('d', /^M0 0h7/);
        const old = await path.getAttribute('d');
        await demo.getByRole('button', { name: 'Evening' }).tap();
        await expect(demo.getByRole('img')).toHaveAttribute('aria-label', 'Evening entry pass');
        await expect(path).not.toHaveAttribute('d', old!);
        for (const host of await page.locator('app-comp-qr-code .demo-section pdx-qr-code svg').all()) {
            const rect = (await host.boundingBox())!;
            expect(rect.x).toBeGreaterThanOrEqual(0);
            expect(rect.width).toBeGreaterThan(100);
            expect(Math.abs(rect.width - rect.height)).toBeLessThan(1);
            expect(rect.x + rect.width).toBeLessThanOrEqual(360);
        }
        await page.getByRole('button', { name: 'Open playground' }).tap();
        await expect(page.locator('.pp-stage pdx-qr-code svg')).toBeVisible();
        await expect(page.locator('.pp-source app-code')).toContainText('https://example.org/visit');
    });
});

test('changes correction level, recovers from overflow and never interprets entered text as markup', async ({ page }) => {
    const traffic: string[] = [];
    await page.route('https://example.org/**', route => {
        traffic.push(route.request().url());
        return route.abort();
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(message);
    const input = demo.getByRole('textbox');
    await input.fill('x'.repeat(1400));
    const code = demo.getByRole('img');
    await expect(code).toBeVisible();
    await demo.getByRole('button', { name: 'High' }).press('Enter');
    await expect(code).toHaveCount(0);
    await expect(demo.getByRole('status')).toContainText('Cannot encode');
    await input.fill('<img src="https://example.org/path"> 東京 🐳');
    await expect(code).toBeVisible();
    await expect(demo.locator('img')).toHaveCount(0);
    await expect(demo.locator('svg')).not.toContainText('東京');
    await input.fill('');
    await expect(demo.locator('svg,[role=status]')).toHaveCount(0);
    expect(traffic).toEqual([]);
});

test('exports vector artwork at its physical print dimensions', async ({ page }) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(poster);
    const [download] = await Promise.all([page.waitForEvent('download'), demo.getByRole('button', { name: 'Save SVG' }).click()]);
    expect(download.suggestedFilename()).toBe('shore-guide.svg');
    const xml = Buffer.concat(await (await download.createReadStream()).toArray()).toString();
    const geometry = await demo.locator('pdx-qr-code svg').evaluate((el, source) => {
        const saved = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement;
        return [saved.localName, saved.getAttribute('width'), saved.getAttribute('height'),
            saved.querySelector('path')?.getAttribute('d') === el.querySelector('path')?.getAttribute('d')];
    }, xml);
    const mm = await demo.locator('pdx-qr-code svg').evaluate(el => (el as SVGSVGElement).viewBox.baseVal.width * 1.5);
    expect(geometry).toEqual(['svg', mm + 'mm', mm + 'mm', true]);
    await page.emulateMedia({ media: 'print' });
    const width = await demo.locator('pdx-qr-code svg').evaluate(el => el.getBoundingClientRect().width);
    expect(Math.abs(width - mm * 96 / 25.4)).toBeLessThan(0.1);
});
