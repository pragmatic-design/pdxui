import { test, expect } from './fixture';

test('OTP shapes use the same keyboard model and the playground stays on demand', async ({ page }) => {
    await page.goto('/components/pdx-otp-input', { waitUntil: 'networkidle' });
    const panel = page.locator('#playground');
    await expect(panel.getByRole('heading', { name: 'Playground', exact: true })).toBeVisible();
    await expect(panel.locator('app-props-playground')).toHaveCount(0);
    const demo = page.locator('app-demo-comp-otp-shapes');
    const codes = demo.locator('pdx-otp-input');
    await expect(codes).toHaveCount(3);
    const radius = (i: number) => codes.nth(i).locator('input').first().evaluate(el => getComputedStyle(el).borderTopLeftRadius);
    expect(await radius(0)).toBe('50%');
    expect(parseFloat(await radius(1))).toBeGreaterThan(0);
    expect(await radius(2)).toBe('0px');
    await codes.first().locator('input').first().focus();
    await page.keyboard.type('1234');
    await expect(codes.first()).toHaveJSProperty('value', '1234');
    await expect(demo.locator('details.source-block')).toContainText('--pdx-otp-radius');
});

test('the Material label moves up and stays there when filled, even in the default theme', async ({ page }) => {
    await page.goto('/components/pdx-form-field', { waitUntil: 'networkidle' });
    const field = page.locator('app-demo-comp-form-field-floating pdx-form-field').first();
    await field.scrollIntoViewIfNeeded();
    const top = () => field.evaluate(el => el.querySelector('.pdx-field-label')!.getBoundingClientRect().top - el.getBoundingClientRect().top);
    const before = await top();
    const input = field.locator('input');
    await input.focus();
    // A real label lift exceeds the 4px spacing step, unlike border rounding.
    await expect.poll(top).toBeLessThan(before - 4);
    await input.fill('Bologna');
    await input.blur();
    await expect.poll(top).toBeLessThan(before - 4);
});

test('the square view switch works horizontally on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/components/pdx-tabs', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-tabs-square');
    const tabs = demo.getByRole('tab');
    await expect(tabs).toHaveCount(3);
    const top = await tabs.evaluateAll(items => items.map(item => item.getBoundingClientRect().top));
    expect(new Set(top).size).toBe(1);
    await expect(tabs.first()).toHaveCSS('border-top-left-radius', '0px');
    await tabs.nth(1).click();
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(demo.getByText('The board view.', { exact: true })).toBeVisible();
});

test('Neutral distinguishes the selected tab, strip and panel in both schemes', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/pdx-tabs', { waitUntil: 'networkidle' });
    for (const scheme of ['dark', 'light']) {
        await page.evaluate(mode => {
            document.documentElement.setAttribute('pdx-scheme', mode);
            document.documentElement.setAttribute('pdx-theme', 'neutral');
        }, scheme);
        for (const name of ['basic', 'bordered', 'card']) {
            const host = page.locator('app-demo-comp-tabs-' + name + ' pdx-tabs');
            const colors = await host.evaluate(el => {
                const style = (selector: string) => getComputedStyle(el.querySelector(selector)!);
                const selected = style('[aria-selected=true]');
                const strip = style('[role=tablist]');
                return {
                    active: selected.backgroundColor,
                    panel: style('[role=tabpanel]:not([hidden])').backgroundColor,
                    track: strip.backgroundColor,
                    surface: getComputedStyle(document.body).backgroundColor,
                    divider: selected.borderInlineEndStyle,
                };
            });
            expect(colors.panel, name + ' panel').not.toBe('rgba(0, 0, 0, 0)');
            expect(colors.active).not.toBe(colors.surface);
            expect(colors.active).not.toBe(colors.track);
            if (name === 'bordered') {
                expect(colors.divider).toBe('solid');
                expect(colors.active).not.toBe(colors.panel);
            } else {
                expect(colors.active).toBe(colors.panel);
            }
        }
    }
});

test('square tabs can hug the labels without full or stretch', async ({ page }) => {
    await page.goto('/components/pdx-tabs', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-tabs-compact pdx-tabs');
    expect(await demo.count()).toBe(1);
    const tabs = demo.getByRole('tab');
    await expect(tabs.first()).toHaveCSS('border-top-left-radius', '0px');
    await expect(tabs.last()).toHaveCSS('border-top-right-radius', '0px');
    const strip = await demo.getByRole('tablist').boundingBox();
    expect(strip!.width).toBeLessThan((await demo.boundingBox())!.width - 10);
    await tabs.nth(1).click();
    await expect(demo.getByRole('tabpanel')).toHaveText('Tasks grouped by status.');
});

test('horizontal tabs can fill just the strip or divide the width equally', async ({ page }) => {
    await page.goto('/components/pdx-tabs', { waitUntil: 'networkidle' });
    for (const width of [1200, 390]) {
        await page.setViewportSize({ width, height: 840 });
        for (const dir of ['ltr', 'rtl']) {
            for (const mode of ['square', 'stretch']) {
                const host = page.locator('app-demo-comp-tabs-' + mode + ' pdx-tabs');
                await host.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
                const geometry = await host.evaluate(el => {
                    const strip = el.querySelector('[role=tablist]')!.getBoundingClientRect();
                    const widths = Array.from(el.querySelectorAll('[role=tab]'), tab => tab.getBoundingClientRect().width);
                    return { strip: strip.width, host: el.getBoundingClientRect().width, widths };
                });
                expect(Math.abs(geometry.strip - geometry.host)).toBeLessThan(2);
                const { widths } = geometry;
                expect(widths).toHaveLength(3);
                const occupied = widths.reduce((a, b) => a + b);
                if (mode === 'square') {
                    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(2);
                    expect(occupied).toBeGreaterThan(geometry.strip - 5);
                } else {
                    expect(occupied).toBeLessThan(geometry.strip - 8);
                }
            }
        }
    }
});

test('the grid demo commits one divider change and restores weighted and content widths', async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/components/pdx-data-grid', { waitUntil: 'networkidle' });
    await page.getByRole('tab', { name: 'Selection', exact: true }).click();
    const demo = page.locator('app-demo-comp-data-grid-selection-resize');
    const grid = demo.locator('pdx-data-grid');
    const headers = grid.getByRole('columnheader');
    await expect(headers).toHaveCount(4);
    const widths = () => headers.evaluateAll(els => els.map(el => el.getBoundingClientRect().width));
    const divider = grid.locator('.pdx-dg-resize-handle').first();
    await divider.scrollIntoViewIfNeeded();
    const rect = (await divider.boundingBox())!;
    const before = await widths();
    await grid.evaluate(el => {
        el.addEventListener('pdx-column-resize', event => {
            el.dataset.resizes = String(Number(el.dataset.resizes ?? 0) + 1);
            el.dataset.widths = JSON.stringify((event as CustomEvent).detail.columnWidths);
        });
    });
    const x = rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 24, y, { steps: 4 });
    await expect.poll(async () => (await widths())[0]).toBeCloseTo(before[0] + 24, 0);
    await expect(grid).not.toHaveAttribute('data-resizes');
    const preview = await widths();
    await page.mouse.up();
    await expect(grid).toHaveAttribute('data-resizes', '1');
    const saved = JSON.parse((await grid.getAttribute('data-widths'))!);
    expect(saved.name).toBeCloseTo(preview[0], 1);
    expect(saved.email).toBeCloseTo(preview[1], 1);
    expect(await widths()).toEqual(preview);
    await demo.getByRole('button', { name: 'Reset column widths' }).click();
    await expect.poll(widths).toEqual(before);
});

for (const kind of ['tabs', 'localized-input']) {
    test(kind + ' language rail keeps edits, follows direction and leaves room for the editor', async ({ page }) => {
        await page.goto('/components/pdx-' + kind, { waitUntil: 'networkidle' });
        const demo = page.locator('app-demo-comp-' + kind + '-languages');
        expect(await demo.count()).toBe(1);
        const list = demo.getByRole('tablist');
        await expect(list).toHaveAttribute('aria-orientation', 'vertical');
        const panel = demo.getByRole('tabpanel');
        const tabs = list.getByRole('tab');
        for (const width of [1200, 360]) {
            await page.setViewportSize({ width, height: 800 });
            for (const dir of ['ltr', 'rtl']) {
                await demo.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
                const box = (await list.boundingBox())!;
                const edit = (await panel.boundingBox())!;
                expect(box.width).toBeLessThan(80);
                expect(edit.height).toBeGreaterThan(200);
                expect(edit.width).toBeGreaterThan(150);
                expect(dir === 'ltr' ? box.x - edit.x - edit.width : edit.x - box.x - box.width).toBeGreaterThanOrEqual(-1);
                expect(await demo.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
            }
        }
        await tabs.first().click();
        const text = panel.locator('textarea');
        await text.fill('A new translation');
        await tabs.first().focus();
        await page.keyboard.press('ArrowDown');
        await expect(tabs.nth(1)).toBeFocused();
        await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
        await expect(text).not.toHaveValue('A new translation');
        await page.keyboard.press('End');
        await expect(tabs.last()).toBeFocused();
        if (kind === 'localized-input') {
            await expect(text).toHaveAttribute('dir', 'rtl');
            await text.fill('نص جديد');
            await expect(tabs.last().locator('[data-part=marker]')).toHaveCount(0);
            await tabs.last().focus();
        }
        await page.keyboard.press('Home');
        await expect(text).toHaveValue('A new translation');
    });
}

test('the flag and rotation controls preserve the selected translation on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 840 });
    await page.goto('/components/pdx-localized-input', { waitUntil: 'networkidle' });
    const compact = page.locator('app-demo-comp-localized-input-languages');
    await expect(compact.getByRole('tablist').locator('pdx-flag img')).toHaveCount(4);
    const demo = page.locator('app-demo-comp-localized-input-rotated');
    const rail = demo.getByRole('tablist');
    const flags = rail.locator('pdx-flag img');
    const it = rail.locator('[lang=it]');
    await expect(flags).toHaveCount(3);
    await it.click();
    await expect(it).toHaveText('italiano');
    await expect(it.getByText('italiano', { exact: true })).toHaveCSS('writing-mode', 'vertical-rl');
    const text = demo.getByRole('textbox');
    await text.fill('A domani!');
    const rotate = demo.getByRole('switch', { name: 'Rotate names' });
    const show = demo.getByRole('switch', { name: 'Show flags' });
    await show.click();
    await expect(flags).toHaveCount(0);
    await rotate.click();
    await expect(it).toHaveText('IT');
    await show.click();
    await expect(flags).toHaveCount(3);
    await rotate.click();
    await expect(it).toHaveText('italiano');
    await expect(it).toHaveAttribute('aria-selected', 'true');
    await expect(text).toHaveValue('A domani!');
    expect(await rail.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});
