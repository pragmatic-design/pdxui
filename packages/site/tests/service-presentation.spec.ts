import { test, expect } from './fixture';

test('price previews share a quantity while keeping their own locales', async ({ page }) => {
    await page.goto('/infra/presentation', { waitUntil: 'networkidle' });
    const quote = page.locator('app-demo-infra-presentation-price');
    await quote.getByRole('button', { name: 'Add seat' }).click();
    await expect(quote.locator('output')).toContainText('3 ×');
    await expect(quote.locator('[lang="en-US"]')).toContainText('149.85');
    await expect(quote.locator('[lang="it-IT"]')).toContainText('149,85');
    await quote.getByRole('button', { name: 'Remove seat' }).click();
    await expect(quote.locator('[lang="it-IT"]')).toContainText('99,90');
});

for (const width of [360, 1280]) {
    test('invoice settings stay local across language and theme changes at ' + width, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/infra/presentation', { waitUntil: 'networkidle' });
        const sheet = page.locator('[data-invoice]');
        const outer = () => page.evaluate(() => ['lang', 'dir', 'pdx-theme', 'pdx-scheme'].map(name =>
            document.documentElement.getAttribute(name)));
        const initial = await outer();
        const trigger = sheet.getByRole('button', { name: 'Preview settings' });
        const grid = sheet.locator('pdx-data-grid');
        const panel = sheet.getByRole('dialog');
        await expect(grid).toContainText('12,500.50');
        const original = await grid.elementHandle();
        const surface = () => sheet.evaluate(el => getComputedStyle(el).backgroundColor);
        const light = await surface();
        await trigger.click();
        await expect(panel).toBeVisible();
        const popup = await panel.elementHandle();
        if (!original || !popup) throw new Error('Expected both invoice views to be mounted');
        await panel.getByRole('switch', { name: 'Material theme' }).click();
        await panel.getByRole('switch', { name: 'Dark preview' }).click();
        await expect(sheet).toHaveAttribute('pdx-theme', 'material');
        await expect(sheet).toHaveAttribute('pdx-scheme', 'dark');
        await expect.poll(surface).not.toBe(light);
        for (const [choice, locale, direction, header, units] of [
            ['Italian', 'it-IT', 'ltr', 'Voce', '3 articoli'],
            ['Arabic', 'ar-EG', 'rtl', 'البند', '٣ قطع'],
            ['English', 'en-US', 'ltr', 'Item', '3 pieces'],
        ]) {
            const button = panel.getByRole('button', { name: choice });
            await button.click();
            await expect(button).toBeFocused();
            await expect(sheet).toHaveAttribute('lang', locale);
            await expect(sheet).toHaveAttribute('dir', direction);
            await expect(panel).toHaveCSS('direction', direction);
            await expect(grid).toHaveCSS('direction', direction);
            await expect(grid).toContainText(header);
            const values = await page.evaluate(loc => [
                new Intl.NumberFormat(loc, { style: 'currency', currency: 'EUR' }).format(12500.5),
                new Intl.DateTimeFormat(loc, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date('2026-03-01T00:30:00Z')),
            ], locale);
            for (const text of [...values, units]) {
                await expect(grid).toContainText(text);
                await expect(panel.locator('[data-summary]')).toContainText(text);
            }
            expect(await outer()).toEqual(initial);
            expect(await original.evaluate(node => node.isConnected)).toBe(true);
            expect(await popup.evaluate(node => node.isConnected)).toBe(true);
            await expect.poll(() => panel.evaluate(node => {
                const r = node.getBoundingClientRect();
                return r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1;
            })).toBe(true);
        }
        await page.keyboard.press('Escape');
        await expect(panel).toBeHidden();
        await expect(trigger).toBeFocused();
    });
}

test('the generated invoice keeps its date and local theme through hydration', async ({ page }) => {
    let release!: () => void;
    const available = new Promise<void>(resolve => { release = resolve; });
    await page.route(/\/assets\/.+\.js$/, async route => {
        await available;
        await route.continue();
    });
    const sheet = page.locator('[data-invoice]');
    const state = () => sheet.evaluate(node => [
        ...['lang', 'dir', 'pdx-theme', 'pdx-scheme'].map(name => node.getAttribute(name)),
        node.querySelector('output')?.textContent,
    ]);
    const initial = ['en-US', 'ltr', 'neutral', 'light', 'Due · Mar 1, 2026'];
    try {
        await page.goto('/infra/presentation', { waitUntil: 'commit' });
        await expect(sheet.locator('pdx-data-grid[data-pdx-ssr]')).toHaveCount(1);
        expect(await state()).toEqual(initial);
    } finally {
        release();
    }
    await expect(sheet.locator('pdx-data-grid')).toContainText('12,500.50');
    expect(await state()).toEqual(initial);
});

test('a pasted payment preserves the amount and civil date across languages', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 860 });
    await page.goto('/infra/presentation', { waitUntil: 'domcontentloaded' });
    const panel = page.locator('app-demo-infra-presentation-payment');
    const amount = panel.getByRole('spinbutton');
    const date = panel.getByRole('combobox');
    const raw = panel.locator('[data-payment]');
    await expect(amount).toHaveValue(await page.evaluate(() => new Intl.NumberFormat('it-IT').format(1234.56)));
    await expect(date).toHaveValue('29/02/2024');
    await amount.fill('3.456,78');
    await amount.blur();
    await expect(raw).toHaveText('3456.78 · 2024-02-29');
    await panel.getByRole('button', { name: 'Arabic' }).click();
    await expect(amount).toHaveValue('٣٬٤٥٦٫٧٨');
    await amount.fill('١٢٣٫٤٥');
    await amount.blur();
    await expect(raw).toHaveText('123.45 · 2024-02-29');
    await panel.getByRole('button', { name: 'Thai' }).click();
    await expect(date).toHaveValue('29/02/2024');
    await date.fill('28/02/2025');
    await date.press('Enter');
    await expect(raw).toHaveText('123.45 · 2025-02-28');
    await panel.getByRole('button', { name: 'Italian' }).click();
    await expect(amount).toHaveValue('123,45');
    await expect(date).toHaveValue('28/02/2025');
    const record = panel.getByRole('textbox', { name: 'Payment record' });
    await record.fill('1.23,7 | 30/02/2025');
    await expect(panel.getByRole('button', { name: 'Apply record' })).toBeDisabled();
    await expect(raw).toHaveText('123.45 · 2025-02-28');
    await record.fill('1.250,75 | 28/02/2025');
    await panel.getByRole('button', { name: 'Apply record' }).click();
    await expect(raw).toHaveText('1250.75 · 2025-02-28');
    expect(await panel.locator('section').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});
