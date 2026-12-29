import { test, expect, hydrated } from './fixture';

const pageUrl = '/components/pdx-barcode';
const bin = 'app-demo-comp-barcode-basic';
const retail = 'app-demo-comp-barcode-retail';
const paper = 'app-demo-comp-barcode-print';

test.describe('printed identifiers before hydration', () => {
    test.use({ javaScriptEnabled: false });
    test('server renders a complete label, check digit and bars', async ({ page }) => {
        await page.goto(pageUrl, { waitUntil: 'domcontentloaded' });
        const svg = page.locator(retail + ' svg[role=img]');
        await expect(svg).toHaveAttribute('aria-label', '4006381333931');
        await expect(svg.locator('path')).toHaveAttribute('d', /^M11 2h1/);
        expect(await svg.locator('text').allTextContents()).toEqual(['4', '006381', '333931']);
    });
});

test('picking a different shelf updates the visible bars and label on a narrow screen', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(pageUrl, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(bin);
    const symbol = demo.getByRole('img');
    await expect(symbol).toHaveAttribute('aria-label', 'A-07-14');
    const before = await symbol.locator('path').getAttribute('d');
    await demo.getByRole('button', { name: 'B-12-03 Linen towels' }).press('Enter');
    await expect(symbol).toHaveAttribute('aria-label', 'B-12-03');
    await expect(symbol.locator('text')).toHaveText('B-12-03');
    expect(await symbol.locator('path').getAttribute('d')).not.toBe(before);
    await demo.evaluate(el => el.setAttribute('dir', 'rtl'));
    for (const host of await page.locator('app-comp-barcode .demo-section pdx-barcode').all()) {
        const geometry = await host.evaluate(el => {
            const svg = el.querySelector('svg')!;
            const box = svg.getBoundingClientRect();
            return [box.left, box.right, svg.viewBox.baseVal.width, svg.querySelector('text')?.getBoundingClientRect().width || 0];
        });
        expect(geometry[0]).toBeGreaterThanOrEqual(0);
        expect(geometry[1]).toBeLessThanOrEqual(375);
        expect(geometry[2]).toBeGreaterThan(80);
        expect(geometry[3]).toBeGreaterThan(0);
    }
    await page.getByRole('button', { name: 'Open playground' }).click();
    await expect(page.locator('.pp-stage pdx-barcode svg')).toBeVisible();
    await expect(page.locator('.pp-source app-code')).toContainText('RACK-0724');
});

test('rejects an incorrect check digit and switches formats without retaining stale bars', async ({ page }) => {
    await page.goto(pageUrl, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(retail);
    const input = demo.getByRole('textbox');
    await input.fill('4006381333938');
    await expect(demo.getByRole('status')).toContainText('Invalid barcode');
    await expect(demo.getByRole('img')).toHaveCount(0);
    await demo.getByRole('button', { name: 'UPC-A' }).click();
    await expect(demo.getByRole('img')).toHaveAttribute('aria-label', '036000291452');
    await demo.getByRole('button', { name: 'EAN-8' }).click();
    await expect(demo.getByRole('img')).toHaveAttribute('aria-label', '96385074');
    await expect(input).toHaveValue('9638507');
});

test('exports a standalone vector label and preserves its width on print media', async ({ page }) => {
    await page.goto(pageUrl, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(paper);
    await demo.getByRole('button', { name: '0.40 mm' }).click();
    const [download] = await Promise.all([page.waitForEvent('download'), demo.getByRole('button', { name: 'Save SVG' }).click()]);
    expect(download.suggestedFilename()).toBe('label-96385074.svg');
    const svg = await (await download.createReadStream()).toArray();
    const xml = Buffer.concat(svg).toString();
    const result = await page.evaluate(source => {
        const root = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement;
        return [root.localName, root.getAttribute('width'), root.querySelector('path')?.getAttribute('d')];
    }, xml);
    expect(result).toEqual(['svg', '32.4mm', await demo.locator('path').getAttribute('d')]);
    await page.emulateMedia({ media: 'print' });
    const width = await demo.getByRole('img').evaluate(el => el.getBoundingClientRect().width);
    expect(Math.abs(width - 32.4 * 96 / 25.4)).toBeLessThan(0.1);
});
