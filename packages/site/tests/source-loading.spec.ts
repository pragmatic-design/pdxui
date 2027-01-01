import { test, expect, hydrated } from './fixture';

for (const name of ['data-grid', 'form', 'auto-form']) {
    test('skeleton loading is discoverable in ' + name, async ({ page }) => {
        // The demo's grid is behind `@defer (viewport)`, whose code is asked for at idle on an ordinary
        // connection. That the grid is not loaded with the page is held where nothing is asked for ahead
        // of time: a connection that saves data.
        await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
        await page.setViewportSize({ width: 1100, height: 480 });
        await page.goto('/components/pdx-' + name, { waitUntil: 'domcontentloaded' });
        await hydrated(page);
        const demo = page.locator('app-demo-comp-skeleton-source');
        await expect(demo.getByRole('heading', { name: /Skeleton loading/ })).toBeVisible();
        await expect(demo.locator('pdx-data-grid')).toHaveCount(0);
        if (name !== 'data-grid') {
            expect(await page.evaluate(() => !!customElements.get('pdx-data-grid'))).toBe(false);
        }
        await demo.scrollIntoViewIfNeeded();
        await expect(demo.locator('[data-loading="skeleton"]')).toHaveCount(3);
        await demo.getByRole('button', { name: 'Show data' }).click();
        await expect(demo.getByRole('grid')).toContainText('Lyon');
        await expect(demo.getByRole('textbox').last()).toHaveValue('Milan');
        await demo.getByRole('button', { name: 'Restart demo' }).click();
        await expect(demo.locator('[data-loading="skeleton"]')).toHaveCount(3);
    });
}

for (const width of [1152, 375]) {
    test(`one DataSource drives the grid and two editors at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto('/components/pdx-spinner', { waitUntil: 'domcontentloaded' });
        await hydrated(page);
        await page.locator('.cmp-examples').getByRole('tab', { name: 'Skeleton' }).click();
        const demo = page.locator('app-demo-comp-skeleton-source');
        const click = (name: string) => demo.getByRole('button', { name, exact: true }).click();
        await demo.scrollIntoViewIfNeeded();
        const pending = demo.locator('[data-loading="skeleton"]');
        const grid = demo.getByRole('grid', { name: 'Dispatch orders' });
        await expect(pending).toHaveCount(3);
        await expect(grid).toHaveAttribute('aria-busy', 'true');
        await expect(grid.getByRole('gridcell')).toHaveCount(0);
        const row = grid.locator('[data-loading="skeleton"] .pdx-dg-row');
        await expect(row).toHaveCount(2);
        await expect(row.first()).toBeVisible();
        await expect(pending.locator('input')).toHaveCount(2);
        await expect(pending.locator('input').first()).toHaveCSS('visibility', 'hidden');
        await expect(grid.locator('[data-loading]')).toHaveCSS('animation-name', 'none');
        const boxes = () => demo.locator('.pdx-dg-row, .pdx-form-field-input').evaluateAll(elements =>
            elements.map(el => {
                const { x, y, width, height } = el.getBoundingClientRect();
                return [x, y - elements[0].getBoundingClientRect().y, width, height].map(Math.round);
            }));
        const before = await boxes();
        expect(before).toHaveLength(4);
        const widths = () => grid.locator('.pdx-dg-row').first().locator('[data-field]').evaluateAll(cells =>
            cells.map(el => el.getBoundingClientRect().width));
        const tracks = await widths();
        await click('Show data');
        await expect(grid).toContainText('Lyon');
        await expect(pending).toHaveCount(0);
        const editor = demo.getByRole('textbox').first();
        await expect(editor).toHaveValue('Lyon');
        await expect(demo.getByRole('textbox').last()).toHaveValue('Milan');
        expect(await widths()).toEqual(tracks);
        expect(await boxes()).toEqual(before);
        await editor.fill('Paris');
        await click('Refresh data');
        await expect(demo.locator('[data-loading="refresh"]')).toHaveCount(3);
        await expect(grid).toContainText('Lyon');
        await expect(editor).toBeEditable();
        await editor.focus();
        await demo.getByRole('button', { name: 'Show data' }).evaluate(el => (el as HTMLElement).click());
        await expect(grid).toContainText('Nice');
        await expect(editor).toBeFocused();
        await expect(editor).toHaveValue('Paris');
        await expect(demo.getByRole('textbox').last()).toHaveValue('Turin');
        await click('Refresh data');
        await click('Simulate error');
        await expect(demo.getByRole('alert')).toBeVisible();
        await expect(demo.locator('[data-loading]')).toHaveCount(0);
        await click('Retry request');
        await click('Show data');
        await expect(grid).toContainText('Lyon');
        await expect(editor).toHaveValue('Paris');
    });
}
