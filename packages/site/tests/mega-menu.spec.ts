import { test, expect, hydrated } from './fixture';

const path = '/components/pdx-navigation-menu';
const main = 'app-demo-comp-navigation-menu-mega pdx-navigation-menu';

test.describe('static navigation', () => {
    test.use({ javaScriptEnabled: false });
    for (const width of [390, 1250]) {
        test(`all navigation destinations remain available without scripts at ${width}px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await page.goto(path, { waitUntil: 'domcontentloaded' });
            const menu = page.locator(main);
            await expect(menu.locator('a[href]')).toHaveCount(10);
            await expect(menu.getByRole('link')).toHaveCount(10);
            await expect(menu.getByRole('button')).toHaveCount(0);
            const journal = page.locator('app-demo-comp-navigation-menu-journal');
            await expect(journal.getByRole('link', { name: 'Coast walk' })).toHaveAttribute('href', '#coast-walk');
            await expect(journal.locator('img[src*="forest"]')).toHaveCount(0);
            await expect(journal.locator('pdx-share a')).toHaveAttribute('href', /^mailto:/);
            const source = journal.locator('details.source-block');
            await expect(source).toContainText("import { parallax } from '@pdxui/core/motion'");
            await expect(source).not.toContainText("import '@pdxui/ui/share'");
            for (const link of await menu.getByRole('link').all()) {
                const b = (await link.boundingBox())!;
                expect(b.x).toBeGreaterThanOrEqual(0);
                expect(b.x + b.width).toBeLessThanOrEqual(width);
            }
        });
    }
});

test('an RTL panel follows the right edge of its trigger and stays in the window on resize', async ({ page }) => {
    await page.setViewportSize({ width: 1250, height: 900 });
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const menu = page.locator(main);
    await menu.evaluate(el => el.setAttribute('dir', 'rtl'));
    const button = menu.getByRole('button', { name: 'Products' });
    await button.press('ArrowDown');
    const panel = menu.locator('[data-part=content]:visible');
    await expect(panel.getByRole('link').first()).toBeFocused();
    for (const width of [1250, 900, 1180]) {
        await page.setViewportSize({ width, height: 900 });
        await expect.poll(async () => {
            const b = (await button.boundingBox())!;
            const p = (await panel.boundingBox())!;
            return Math.abs(Math.max(8, b.x + b.width - p.width) - p.x);
        }).toBeLessThan(1.5);
    }
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
    await expect(panel).toHaveCount(0);
});

test('ArrowDown transfers focus before the next paint without stealing a later focus change', async ({ page }) => {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const menu = page.locator(main);
    const button = menu.getByRole('button', { name: 'Products' });
    await button.focus();
    expect(await button.evaluate(el => new Promise<boolean>(resolve => {
        requestAnimationFrame(() => resolve(!!document.activeElement?.closest('[data-part=content]')));
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    }))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
    const next = menu.getByRole('button', { name: 'Solutions' });
    await button.evaluate(el => {
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
        el.closest('pdx-navigation-menu')!.querySelectorAll('button')[1].focus();
    });
    await expect(next).toBeFocused();
});

test('the journal panel spans its bar and loads its illustration only when opened', async ({ page }) => {
    const images: string[] = [];
    page.on('request', request => {
        if (request.url().includes('/demo-images/forest.svg')) images.push(request.url());
    });
    await page.setViewportSize({ width: 1360, height: 900 });
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const journal = page.locator('app-demo-comp-navigation-menu-journal');
    const nav = journal.getByRole('navigation', { name: 'Field journal' });
    const button = nav.getByRole('button', { name: 'Routes' });
    await expect(button).toBeVisible();
    await expect(journal.locator('pdx-share a')).toHaveAttribute('href', /^mailto:/);
    await expect(journal.locator('img[alt=""]')).toHaveCount(1);
    expect(images).toEqual([]);
    await button.press('Enter');
    const panel = nav.locator('[data-part=content]:visible');
    await expect(panel.getByRole('link').first()).toBeFocused();
    await expect.poll(() => images.length).toBe(1);
    const aligned = async () => {
        const a = (await nav.boundingBox())!;
        const b = (await panel.boundingBox())!;
        return Math.abs(a.x - b.x) + Math.abs(a.width - b.width);
    };
    await expect.poll(aligned).toBeLessThan(1.5);
    await page.setViewportSize({ width: 1150, height: 900 });
    await expect.poll(aligned).toBeLessThan(1.5);
    await panel.getByRole('link', { name: 'Coast walk' }).click();
    await expect(panel).toHaveCount(0);
    await expect(page).toHaveURL(/#coast-walk$/);
});

test.describe('phone navigation', () => {
    test.use({ hasTouch: true, viewport: { width: 375, height: 800 } });
    test('a touch disclosure opens in place and switches back to the full bar when widened', async ({ page }) => {
        await page.goto(path, { waitUntil: 'domcontentloaded' });
        await hydrated(page);
        const menu = page.locator('app-demo-comp-navigation-menu-journal pdx-navigation-menu');
        await menu.evaluate(el => el.setAttribute('dir', 'rtl'));
        const button = menu.getByRole('button', { name: 'Routes' });
        await button.tap();
        const panel = menu.locator('[data-part=content]:visible');
        await expect(panel).toHaveCSS('position', 'static');
        expect(await menu.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        await page.setViewportSize({ width: 1180, height: 850 });
        await expect(panel).toHaveCSS('position', 'absolute');
        await expect.poll(async () => Math.abs((await panel.boundingBox())!.width - (await menu.boundingBox())!.width)).toBeLessThan(1);
        await button.tap();
        await expect(panel).toHaveCount(0);
    });
});
