import { test, expect, hydrated } from './fixture';
import { readFile } from 'node:fs/promises';

test.beforeEach(async ({ page }) => {
    await page.goto('/components/pdx-pivot-grid', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
});

test('both axes can be regrouped and exported with their original detail keys', async ({ page }) => {
    const demo = page.locator('app-demo-comp-pivot-grid-basic');
    const report = demo.getByRole('grid', { name: 'Regional sales' });
    const first = report.getByRole('button', { name: /^North · Q1 · Revenue/ });
    await first.click();
    await expect(demo.getByRole('status').last()).toContainText('SO-45');
    const branch = report.getByRole('rowheader').getByRole('button', { name: /North/ });
    await branch.press('Enter');
    await expect(report.getByText('North / Lyon', { exact: true })).toHaveCount(0);
    await expect(branch).toBeFocused();
    const download = page.waitForEvent('download');
    await demo.getByRole('button', { name: 'Export CSV' }).click();
    const csv = await readFile(await (await download).path(), 'utf8');
    expect(csv).toContain('North,2500,2,900,1,3400,3');
    expect(csv).not.toContain('North / Lyon');
    expect(csv).toContain('Total,3750,3,900,2,4650,5');
    await demo.getByRole('button', { name: 'Arrange fields' }).click();
    await demo.getByRole('button', { name: 'Move to columns store' }).click();
    await expect(report.getByRole('columnheader').filter({ hasText: 'Q1 / Lyon · Revenue' })).toBeVisible();
    await report.getByRole('columnheader').getByRole('button', { name: /Q1 · Revenue/, expanded: true }).click();
    await expect(report.getByText('Q1 / Lyon · Revenue', { exact: true })).toHaveCount(0);
});

test('a live source distinguishes paged amounts from full amounts and updates both views', async ({ page }) => {
    const demo = page.locator('app-demo-comp-pivot-grid-source');
    const pivot = demo.getByRole('grid', { name: 'Invoice report' });
    await expect(pivot.getByRole('button', { name: 'Total · Total · Amount · 480' })).toHaveText('480');
    await demo.getByRole('button', { name: 'Add 30 to invoice 1' }).click();
    await expect(pivot.getByRole('button', { name: 'Studio · May · Average · 115' })).toHaveText('115');
    await expect(demo.getByRole('grid', { name: 'Invoice detail' }).getByText('120', { exact: true })).toBeVisible();
    await demo.getByRole('button', { name: 'Show two invoices' }).click();
    await expect(pivot.getByRole('button', { name: 'Loaded · Loaded · Amount · 230' })).toHaveText('230');
    await demo.getByRole('button', { name: 'Show all invoices' }).click();
    await demo.getByRole('button', { name: 'Reset amounts' }).click();
    await expect(pivot.getByRole('button', { name: 'Total · Total · Amount · 480' })).toHaveText('480');
});

for (const dir of ['ltr', 'rtl']) {
    test('a narrow ' + dir + ' viewport can reach the last depot and the last column', async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 812 });
        const demo = page.locator('app-demo-comp-pivot-grid-wide');
        await demo.evaluate((element, value) => element.setAttribute('dir', value), dir);
        await demo.getByRole('button', { name: 'Analyze 20,000 deliveries' }).click();
        const table = demo.getByRole('grid', { name: 'Warehouse deliveries' });
        await expect(table).toHaveAttribute('aria-rowcount', '5002');
        await expect(table).toHaveAttribute('aria-colcount', '132');
        await table.scrollIntoViewIfNeeded();
        await table.evaluate(el => {
            el.scrollTop = el.scrollHeight;
            el.scrollLeft = getComputedStyle(el).direction === 'rtl' ? -el.scrollWidth : el.scrollWidth;
        });
        await expect(table.getByText('Depot 5000', { exact: true })).toBeInViewport();
        await expect(table.getByRole('columnheader', { name: 'Total · Units' })).toBeInViewport();
        // Let a virtualizer add its overscan cells before counting what it mounted.
        await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
        expect(await table.getByRole('gridcell').count()).toBeLessThan(150);
        expect(await table.evaluate(el => el.getBoundingClientRect().width)).toBeLessThanOrEqual(375);
    });
}

test('sort direction and Shift priorities survive a subtotal collapse and CSV follows visible order', async ({ page }) => {
    const demo = page.locator('app-demo-comp-pivot-grid-basic');
    const table = demo.getByRole('grid');
    const header = table.getByRole('columnheader').filter({ hasText: 'Total · Revenue' });
    const sales = header.getByRole('button');
    await sales.click();
    await expect(header).toHaveAttribute('aria-sort', 'ascending');
    await expect(table.getByRole('rowheader').first()).toHaveText('South');
    await table.getByRole('columnheader').first().getByRole('button').click({ modifiers: ['Shift'] });
    await expect(sales).toHaveAttribute('data-order', '↑1');
    await table.getByRole('button', { name: 'South', exact: true }).click();
    await expect(table.getByRole('rowheader').nth(1)).toHaveText('North');
    const pending = page.waitForEvent('download');
    await demo.getByRole('button', { name: 'Export CSV' }).click();
    const csv = await readFile(await (await pending).path(), 'utf8');
    expect(csv.trim().split('\r\n')[1]).toBe('South,1250,1,0,1,1250,2');
    await sales.press('Enter');
    await expect(header).toHaveAttribute('aria-sort', 'descending');
    await expect(table.getByRole('rowheader').first()).toHaveText('North');
    await sales.press('Enter');
    await expect(header).toHaveAttribute('aria-sort', 'none');
});

test('filter on the shared source recalculates both views, then restores all invoices', async ({ page }) => {
    const demo = page.locator('app-demo-comp-pivot-grid-source');
    const grid = demo.getByRole('grid', { name: 'Invoice detail' });
    await demo.getByRole('button', { name: 'Filters', exact: true }).click();
    await demo.locator('pdx-filter-builder [data-part=add]').click();
    await page.getByRole('dialog', { name: 'Add filter' }).getByRole('button', { name: 'Team' }).click();
    const filter = page.getByRole('dialog', { name: 'Team', exact: true });
    await filter.getByLabel('Sales').check();
    await filter.getByRole('button', { name: 'Apply' }).click();
    await expect(grid.getByRole('row')).toHaveCount(2);
    await expect(demo.getByRole('button', { name: 'Total · Total · Amount · 220' })).toHaveText('220');
    await expect(demo.getByRole('button', { name: 'Filters (1)' })).toBeVisible();
    const adjust = demo.getByRole('button', { name: 'Add 30 to invoice 1' });
    await expect(adjust).toBeDisabled();
    await demo.locator('pdx-filter-builder [data-part=remove]').click();
    await expect(grid.getByRole('row')).toHaveCount(5);
    await expect(adjust).toBeEnabled();
    await expect(demo.getByRole('button', { name: 'Total · Total · Average · 120' })).toHaveText('120');
});

test('keyboard crosses unmounted axes and returns to the first heading', async ({ page }) => {
    const demo = page.locator('app-demo-comp-pivot-grid-wide');
    await demo.getByRole('button', { name: 'Analyze 20,000 deliveries' }).click();
    const grid = demo.locator('[data-part=viewport]');
    await grid.scrollIntoViewIfNeeded();
    const first = grid.getByRole('columnheader').first().locator('.pdx-pivot-sort');
    await first.focus();
    await page.keyboard.press('Control+End');
    const end = grid.locator('[aria-rowindex="5002"] [aria-colindex="132"] button');
    await expect(end).toBeFocused();
    await expect(end).toBeInViewport();
    await page.keyboard.press('ArrowUp');
    await expect(grid.locator('[aria-rowindex="5001"] [aria-colindex="132"] button')).toBeFocused();
    await page.keyboard.press('PageUp');
    await expect(grid.locator('[aria-rowindex="4991"] [aria-colindex="132"] button')).toBeFocused();
    await page.keyboard.press('Control+Home');
    await expect(first).toBeFocused();
});

test('Shift selection copies a formatted rectangle, with no fabricated values for missing cells', async ({ page }) => {
    const grid = page.locator('app-demo-comp-pivot-grid-basic [data-part=viewport]');
    await page.context().grantPermissions(['clipboard-write', 'clipboard-read']);
    await grid.evaluate(el => {
        el.closest('pdx-pivot-grid')!.addEventListener('pdx-copy', event => {
            const { rows, columns } = (event as CustomEvent).detail;
            el.setAttribute('data-copy-size', rows + 'x' + columns);
        });
    });
    const first = grid.locator('[aria-rowindex="3"] [aria-colindex="2"] button');
    await first.focus();
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('Shift+ArrowDown');
    await expect(grid.locator('[aria-selected=true]')).toHaveCount(4);
    await page.keyboard.press('Control+c');
    await expect(grid).toHaveAttribute('data-copy-size', '2x2');
    // The Windows clipboard converts line feeds to CRLF.
    await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).split(/\r?\n/)).toEqual(['2,500\t2', '\t']);
    await page.keyboard.press('Escape');
    await expect(grid.locator('[aria-selected=true]')).toHaveCount(0);
});

test('drag and Shift-click extend a rectangle without opening a record detail', async ({ page }) => {
    const demo = page.locator('app-demo-comp-pivot-grid-basic');
    const grid = demo.getByRole('grid', { name: 'Regional sales' });
    await grid.scrollIntoViewIfNeeded();
    const first = grid.locator('[aria-rowindex="2"] [aria-colindex="2"] button');
    const last = grid.locator('[aria-rowindex="3"] [aria-colindex="3"] button');
    await first.hover();
    await page.mouse.down();
    await last.hover();
    await page.mouse.up();
    await expect(grid.locator('[aria-selected=true]')).toHaveCount(4);
    await expect(grid).not.toHaveAttribute('data-ranging');
    await grid.locator('[aria-rowindex="4"] [aria-colindex="4"] button').click({ modifiers: ['Shift'] });
    await expect(grid.locator('[aria-selected=true]')).toHaveCount(9);
    await expect(demo.getByRole('status').last()).toBeEmpty();
});

test('search intersects the Team filter, updates detail rows and clears without removing the chip', async ({ page }) => {
    const demo = page.locator('app-demo-comp-pivot-grid-source');
    const search = demo.getByRole('searchbox', { name: 'Search' });
    const grid = demo.getByRole('grid', { name: 'Invoice detail' });
    await demo.getByRole('button', { name: 'Filters', exact: true }).click();
    await demo.locator('pdx-filter-builder [data-part=add]').click();
    await page.getByRole('dialog', { name: 'Add filter' }).getByRole('button', { name: 'Team' }).click();
    const filter = page.getByRole('dialog', { name: 'Team', exact: true });
    await filter.getByLabel('Studio').check();
    await filter.getByRole('button', { name: 'Apply' }).click();
    await expect(grid.getByRole('row')).toHaveCount(4);
    await search.fill('june');
    await search.press('Enter');
    await expect(grid.getByRole('row')).toHaveCount(2);
    await expect(demo.getByRole('button', { name: 'Total · Total · Amount · 60' })).toBeVisible();
    await expect(search).toBeFocused();
    await search.press('Escape');
    await expect(grid.getByRole('row')).toHaveCount(4);
    await expect(demo.getByRole('button', { name: 'Total · Total · Amount · 260' })).toBeVisible();
    await expect(demo.getByRole('button', { name: 'Filters (1)' })).toBeVisible();
    await demo.locator('pdx-filter-builder [data-part=remove]').click();
    await expect(grid.getByRole('row')).toHaveCount(5);
});

test('column commands sort, keep a month and intersect a typed filter without losing the detail rows', async ({ page }) => {
    const demo = page.locator('app-demo-comp-pivot-grid-source');
    const report = demo.getByRole('grid', { name: 'Invoice report' });
    const details = demo.getByRole('grid', { name: 'Invoice detail' }).getByRole('row');
    const june = report.getByRole('columnheader').filter({ hasText: 'June · Amount' });
    const menu = page.getByRole('menu', { name: 'June · Amount' });
    const trigger = june.getByRole('button', { name: 'Column menu for June · Amount' });
    await june.locator('.pdx-pivot-sort').press('Alt+ArrowDown');
    await expect(menu.getByRole('menuitemradio', { name: 'Sort ascending' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(june).toHaveAttribute('aria-sort', 'ascending');
    await expect(report.getByRole('rowheader').first()).toHaveText('Studio');
    await june.click({ button: 'right' });
    await expect(menu.getByRole('menuitemradio', { name: 'Sort ascending' })).toBeChecked();
    await menu.getByRole('menuitem', { name: 'Keep only June' }).click();
    await expect(details).toHaveCount(3);
    await expect(report.getByRole('button', { name: 'Total · Total · Amount · 280' })).toBeVisible();
    const team = report.getByRole('button', { name: 'Column menu for Team' });
    await team.click();
    await page.getByRole('menuitem', { name: 'Filter Team' }).click();
    const filter = page.getByRole('dialog', { name: 'Team', exact: true });
    await filter.getByLabel('Studio').check();
    await filter.getByRole('button', { name: 'Apply' }).click();
    await expect(details).toHaveCount(2);
    await expect(report.getByRole('button', { name: 'Total · Total · Amount · 60' })).toBeVisible();
    await trigger.click();
    await menu.getByRole('menuitem', { name: 'Clear column filters' }).click();
    await expect(details).toHaveCount(4);
    await expect(report.getByRole('button', { name: 'Total · Total · Amount · 260' })).toBeVisible();
    await team.click();
    await page.getByRole('menuitem', { name: 'Clear column filters' }).click();
    await expect(details).toHaveCount(5);
    await expect(report.getByRole('button', { name: 'Total · Total · Amount · 480' })).toBeVisible();
});

test('column actions stay within a narrow RTL viewport and Escape restores the opener', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const demo = page.locator('app-demo-comp-pivot-grid-source');
    await demo.evaluate(el => el.setAttribute('dir', 'rtl'));
    const grid = demo.getByRole('grid', { name: 'Invoice report' });
    await grid.scrollIntoViewIfNeeded();
    await grid.locator('.pdx-pivot-sort').first().press('Shift+F10');
    const menu = page.getByRole('menu', { name: 'Team', exact: true });
    await expect(menu).toHaveAttribute('dir', 'rtl');
    await expect(menu).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(grid.getByRole('button', { name: 'Column menu for Team' })).toBeFocused();
});

test('Keep only preserves the typed selection when a value contains a separator', async ({ page }) => {
    const report = page.locator('app-demo-comp-pivot-grid-source pdx-pivot-grid');
    await report.evaluate(grid => Object.assign(grid, {
        source: null,
        data: ['a|b', 'a', 'b'].map((month, id) => ({ id, team: 'Studio', amount: 10, month })),
    }));
    const trigger = report.getByRole('button', { name: 'Column menu for a|b · Amount' });
    await trigger.click();
    await page.getByRole('menuitem', { name: 'Keep only a|b' }).click();
    await expect(report.getByRole('button', { name: 'Total · Total · Amount · 10' })).toBeVisible();
    await trigger.click();
    await page.getByRole('menuitem', { name: 'Filter Month' }).click();
    const editor = page.getByRole('dialog', { name: 'Month', exact: true });
    await expect(editor).toBeVisible();
    await expect(editor.getByLabel('a|b', { exact: true })).toBeChecked();
    await expect(editor.getByLabel('a', { exact: true })).not.toBeChecked();
    await expect(editor.getByLabel('b', { exact: true })).not.toBeChecked();
});

test('secondary sort commands update priorities and clearing affects only the report order', async ({ page }) => {
    const report = page.getByRole('grid', { name: 'Invoice report' });
    const details = page.getByRole('grid', { name: 'Invoice detail' }).getByRole('row');
    const may = report.getByRole('columnheader').filter({ hasText: 'May · Average' });
    const team = report.getByRole('columnheader').first();
    await team.locator('.pdx-pivot-sort').click();
    await may.locator('.pdx-pivot-trigger').click();
    await page.getByRole('menuitem', { name: 'Then sort descending' }).click();
    await expect(team.locator('.pdx-pivot-sort')).toHaveAttribute('data-order', '↑1');
    await expect(may.locator('.pdx-pivot-sort')).toHaveAttribute('data-order', '↓2');
    await team.locator('.pdx-pivot-trigger').click();
    await page.getByRole('menuitem', { name: 'Remove sort' }).click();
    await expect(may).toHaveAttribute('aria-sort', 'descending');
    await team.locator('.pdx-pivot-trigger').click();
    await page.getByRole('menuitem', { name: 'Then sort ascending' }).click();
    await team.locator('.pdx-pivot-trigger').click();
    await page.getByRole('menuitem', { name: 'Clear sorting' }).click();
    await expect(report.locator('[data-order]')).toHaveCount(0);
    await expect(details).toHaveCount(5);
    await expect(details.nth(1).getByText('90', { exact: true })).toBeVisible();
});

test('a measure threshold filters groups, recalculates the CSV and leaves invoice queries alone', async ({ page }) => {
    const demo = page.locator('app-demo-comp-pivot-grid-source');
    const report = demo.getByRole('grid', { name: 'Invoice report' });
    const details = demo.getByRole('grid', { name: 'Invoice detail' }).getByRole('row');
    const trigger = report.getByRole('button', { name: 'Column menu for June · Amount', exact: true });
    const label = 'Filter groups by June · Amount';
    const editor = page.getByRole('dialog', { name: label });
    const value = editor.locator('pdx-number-input input:visible').first();
    await trigger.click();
    await page.getByRole('menuitem', { name: label }).click();
    await expect(editor.locator('pdx-select').first()).toContainText('Greater than');
    await expect(editor.getByRole('combobox').first()).toHaveAccessibleName(label + ' filter operator 1');
    await value.fill('100');
    await editor.getByRole('button', { name: 'Apply' }).click();
    await expect(details).toHaveCount(5);
    await expect(report.getByRole('rowheader')).toHaveText(['Sales', 'Total']);
    await expect(report.getByRole('button', { name: 'Total · Total · Amount · 220' })).toBeVisible();
    const pending = page.waitForEvent('download');
    await demo.getByRole('button', { name: 'Export CSV' }).click();
    const csv = await readFile(await (await pending).path(), 'utf8');
    expect(csv).not.toContain('Studio');
    expect(csv.trim().split(/\r?\n/).slice(1)).toEqual(['Sales,,,220,220,220,220', 'Total,,,220,220,220,220']);
    await trigger.click();
    await page.getByRole('menuitem', { name: label }).click();
    await expect(value).toHaveValue('100');
    await value.fill('500');
    await editor.getByRole('button', { name: 'Apply' }).click();
    await expect(demo.locator('pdx-pivot-grid [role=status]')).toHaveText('No records');
    await expect(details).toHaveCount(5);
    await demo.getByRole('button', { name: 'Clear group filters (1)' }).click();
    await expect(report.getByRole('button', { name: 'Total · Total · Amount · 480' })).toBeVisible();
});

for (const dir of ['ltr', 'rtl']) {
    test('resize previews, cancels and commits the same divider in ' + dir, async ({ page }) => {
        const demo = page.locator('app-demo-comp-pivot-grid-wide');
        await demo.evaluate((element, value) => element.setAttribute('dir', value), dir);
        await demo.getByRole('button', { name: 'Analyze 20,000 deliveries' }).click();
        const grid = demo.getByRole('grid');
        await grid.scrollIntoViewIfNeeded();
        const heading = (i: number) => grid.locator('[role=columnheader][aria-colindex="' + i + '"]');
        const width = (i: number) => heading(i).evaluate(el => el.getBoundingClientRect().width);
        const first = heading(2);
        const grip = first.locator('.pdx-pivot-grip');
        await expect(grip).toBeVisible();
        const originalTop = await grid.evaluate(el => el.getBoundingClientRect().top);
        const start = await width(2);
        const next = await width(3);
        const total = await grid.evaluate(el => el.scrollWidth);
        const bounds = await grip.boundingBox();
        const x = bounds!.x + bounds!.width / 2;
        const y = bounds!.y + bounds!.height / 2;
        const dx = dir === 'rtl' ? -18 : 18;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + dx, y);
        await expect.poll(() => width(2)).toBe(start + 18);
        const reset = demo.getByRole('button', { name: 'Reset column widths' });
        await expect(reset).toBeDisabled();
        expect(await demo.locator('pdx-pivot-grid').evaluate(el => Reflect.get(el, 'columnWidths'))).toEqual({});
        await page.keyboard.press('Escape');
        await page.mouse.up();
        await expect.poll(() => width(2)).toBe(start);
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + dx, y);
        await expect.poll(() => width(3)).toBe(next - 18);
        await page.mouse.up();
        await expect(reset).toBeEnabled();
        expect(await grid.evaluate(el => el.getBoundingClientRect().top)).toBe(originalTop);
        expect(await width(2)).toBe(start + 18);
        expect(await width(3)).toBe(next - 18);
        expect(await grid.evaluate(el => el.scrollWidth)).toBe(total);
        expect(await grid.locator('[role=gridcell][aria-colindex="2"]').first()
            .evaluate(el => el.getBoundingClientRect().width)).toBe(start + 18);
        await expect(first).toHaveAttribute('aria-sort', 'none');
        await first.locator('.pdx-pivot-sort').focus();
        await page.keyboard.press('Control+End');
        await expect(heading(132)).toBeInViewport();
        await expect(heading(132).locator('.pdx-pivot-grip')).toHaveCount(0);
        await page.keyboard.press('Control+Home');
        await expect.poll(() => width(2)).toBe(start + 18);
        await grip.dblclick();
        await expect.poll(() => width(2)).toBe(start);
        await first.locator('.pdx-pivot-sort').focus();
        await page.keyboard.press(dir === 'rtl' ? 'Alt+ArrowLeft' : 'Alt+ArrowRight');
        await expect.poll(() => width(2)).toBe(start + 10);
        await reset.click();
        await expect.poll(() => width(2)).toBe(start);
    });
}

test('saved widths stay with collapsed months and reset from the column menu', async ({ page }) => {
    const demo = page.locator('app-demo-comp-pivot-grid-wide');
    await demo.getByRole('button', { name: 'Analyze 20,000 deliveries' }).click();
    const pivot = demo.locator('pdx-pivot-grid');
    await pivot.evaluate(el => {
        Object.assign(el, { columnMenu: true, columnWidths: { '0:[2017,"01"]': 217, '0:[2017,"02"]': 122, '0:[2018]': 190 } });
    });
    const heading = (i: number) => pivot.locator('[role=columnheader][aria-colindex="' + i + '"]');
    const width = (i: number) => heading(i).evaluate(el => el.getBoundingClientRect().width);
    await expect.poll(() => width(3)).toBe(217);
    const fold = heading(2).locator('.pdx-pivot-fold');
    await fold.click();
    await expect.poll(() => width(3)).toBe(190);
    await fold.click();
    await expect.poll(() => width(3)).toBe(217);
    await heading(3).click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Reset these two columns' }).click();
    await expect.poll(() => width(3)).toBe(152);
    expect(await width(4)).toBe(152);
    expect(await pivot.evaluate(el => Reflect.get(el, 'columnWidths'))).toEqual({ '0:[2018]': 190 });
});

test('a report with more totals than visible columns reaches the last measure', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const demo = page.locator('app-demo-comp-pivot-grid-wide');
    await demo.getByRole('button', { name: 'Analyze 20,000 deliveries' }).click();
    const pivot = demo.locator('pdx-pivot-grid');
    await pivot.evaluate(el => {
        Object.assign(el, { layout: { rows: ['warehouse'], columns: ['year'], measures: Array(12).fill('units') } });
    });
    const grid = demo.getByRole('grid');
    await expect(grid).toHaveAttribute('aria-colcount', '133');
    await grid.getByRole('columnheader').first().locator('.pdx-pivot-sort').focus();
    await page.keyboard.press('Control+End');
    const last = grid.locator('[aria-rowindex="5002"] [aria-colindex="133"] button');
    await expect(last).toBeFocused();
    await expect(last).toBeInViewport();
});

for (const dir of ['ltr', 'rtl']) {
    test('a pinned month follows the row labels through scrolling and mobile reflow in ' + dir, async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        const demo = page.locator('app-demo-comp-pivot-grid-wide');
        await demo.evaluate((element, value) => element.setAttribute('dir', value), dir);
        await demo.getByRole('button', { name: 'Analyze 20,000 deliveries' }).click();
        const grid = demo.getByRole('grid');
        await grid.scrollIntoViewIfNeeded();
        const header = (i: number) => grid.locator('[role=columnheader][aria-colindex="' + i + '"]');
        const month = header(3);
        await month.locator('.pdx-pivot-sort').focus();
        await page.keyboard.press('Alt+ArrowDown');
        await page.getByRole('menuitem', { name: 'Freeze column', exact: true }).click();
        const fixed = header(2);
        await expect(fixed).toHaveAttribute('title', '2017 / 01 · Units');
        await expect(fixed.locator('.pdx-pivot-sort')).toBeFocused();
        const edge = () => fixed.evaluate((el, direction) => {
            const label = el.parentElement!.firstElementChild!.getBoundingClientRect();
            const r = el.getBoundingClientRect();
            return Math.round(direction === 'rtl' ? label.left - r.right : r.left - label.right);
        }, dir);
        await page.keyboard.press('Control+End');
        await expect(header(132)).toBeInViewport();
        await expect(fixed).toBeInViewport();
        await expect.poll(edge).toBe(0);
        const bottom = grid.locator('[aria-rowindex="5002"] [aria-colindex="2"]');
        await expect(bottom).toBeInViewport();
        expect((await bottom.boundingBox())!.x).toBe((await fixed.boundingBox())!.x);
        await expect(fixed.locator('.pdx-pivot-grip')).toHaveCount(0);
        await page.setViewportSize({ width: 375, height: 812 });
        await grid.scrollIntoViewIfNeeded();
        await grid.evaluate(el => { el.scrollLeft = el.scrollWidth * (getComputedStyle(el).direction === 'rtl' ? -1 : 1); });
        await expect(header(132)).toBeInViewport();
        await expect(fixed).not.toBeInViewport();
        await page.setViewportSize({ width: 1280, height: 900 });
        await grid.scrollIntoViewIfNeeded();
        await expect.poll(edge).toBe(0);
        await fixed.locator('.pdx-pivot-trigger').click();
        await page.getByRole('menuitem', { name: 'Unfreeze column' }).click();
        await expect(grid.locator('.pdx-pivot-sort:focus')).toBeInViewport();
        await grid.evaluate(el => { el.scrollLeft = 0; });
        await expect(month).toHaveAttribute('title', '2017 / 01 · Units');
    });
}

test('hide a month, collapse its year and restore it from the toolbar', async ({ page }) => {
    const demo = page.locator('app-demo-comp-pivot-grid-wide');
    await demo.getByRole('button', { name: 'Analyze 20,000 deliveries' }).click();
    const grid = demo.getByRole('grid');
    const month = grid.locator('[role=columnheader][aria-colindex="3"]');
    await month.click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Hide column' }).click();
    await expect(grid).toHaveAttribute('aria-colcount', '131');
    await expect(month).toHaveAttribute('title', '2017 / 02 · Units');
    await expect(month.locator('.pdx-pivot-sort')).toBeFocused();
    const year = grid.locator('[aria-colindex="2"] .pdx-pivot-fold');
    await year.click();
    await year.click();
    await expect(month).toHaveAttribute('title', '2017 / 02 · Units');
    await demo.getByRole('button', { name: 'Show all columns (1)' }).click();
    await expect(grid).toHaveAttribute('aria-colcount', '132');
    await expect(month).toHaveAttribute('title', '2017 / 01 · Units');
});

test('copy and CSV use the visible order even when totals come first', async ({ page }) => {
    await page.context().grantPermissions(['clipboard-write', 'clipboard-read']);
    const demo = page.locator('app-demo-comp-pivot-grid-basic');
    const pivot = demo.locator('pdx-pivot-grid');
    await pivot.evaluate(el => {
        Object.assign(el, { frozenColumns: ['0:[]'], hiddenColumns: ['0:["Q1"]', '1:["Q2"]'] });
        el.addEventListener('pdx-copy', () => el.setAttribute('data-copied', 'true'));
    });
    const grid = demo.getByRole('grid');
    await expect(grid).toHaveAttribute('aria-colcount', '5');
    const first = grid.locator('[aria-rowindex="2"] [aria-colindex="2"] button');
    await expect(first).toHaveText('3,400');
    await first.focus();
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('Control+c');
    await expect(pivot).toHaveAttribute('data-copied', 'true');
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('3,400\t2');
    const pending = page.waitForEvent('download');
    await demo.getByRole('button', { name: 'Export CSV' }).click();
    const csv = await readFile(await (await pending).path(), 'utf8');
    expect(csv.trim().split('\r\n')[1]).toBe('North,3400,2,900,3');
    expect(csv).not.toContain('Q1 · Revenue');
    expect(csv).not.toContain('Q2 · Orders');
});

test('inspect from the keyboard, edit, duplicate and remove original invoices without changing the report query', async ({ page }) => {
    const demo = page.locator('app-demo-comp-pivot-grid-source');
    const report = demo.getByRole('grid', { name: 'Invoice report' });
    const amount = (value: number) => report.getByRole('button', { name: 'Studio · May · Amount · ' + value, exact: true });
    const total = (value: number) => report.getByRole('button', { name: 'Total · Total · Amount · ' + value, exact: true });
    const details = demo.getByRole('region', { name: 'Contributing records' });
    await amount(200).focus();
    await page.keyboard.press('Shift+F10');
    await page.getByRole('menuitem', { name: 'View records' }).click();
    await expect(details).toBeVisible();
    await expect(details.locator('pdx-inline-edit')).toHaveCount(2);
    const editor = details.locator('pdx-inline-edit').first();
    await editor.getByText('90', { exact: true }).click();
    const input = editor.locator('input').first();
    await input.fill('140');
    await input.press('Enter');
    await expect(amount(250)).toBeVisible();
    await expect(report.getByRole('button', { name: 'Studio · May · Average · 125' })).toBeVisible();
    await expect(total(530)).toBeVisible();
    await details.getByRole('button', { name: 'Duplicate invoice 1' }).click();
    await expect(details.locator('pdx-inline-edit')).toHaveCount(3);
    await expect(total(670)).toBeVisible();
    await expect(amount(390)).toBeVisible();
    await details.getByRole('button', { name: 'Remove invoice 5' }).click();
    await expect(amount(250)).toBeVisible();
    await expect(total(530)).toBeVisible();
    await expect(demo.getByRole('grid', { name: 'Invoice detail' }).getByText('140', { exact: true })).toBeVisible();
    await details.getByRole('button', { name: 'Close details' }).click();
    await expect(details).toHaveCount(0);
    await expect(amount(250)).toBeFocused();
    await demo.getByRole('button', { name: 'Reset amounts' }).click();
    await expect(total(480)).toBeVisible();
});

test('context copy and drill on a narrow RTL report keep the page scope explicit', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.context().grantPermissions(['clipboard-write', 'clipboard-read']);
    const demo = page.locator('app-demo-comp-pivot-grid-source');
    await demo.evaluate(el => el.setAttribute('dir', 'rtl'));
    await demo.getByRole('button', { name: 'Show two invoices' }).click();
    const amount = demo.getByRole('button', { name: 'Studio · May · Amount · 200', exact: true });
    await amount.click({ button: 'right' });
    const menu = page.getByRole('menu');
    await expect(menu).toBeInViewport({ ratio: 1 });
    await menu.getByRole('menuitem', { name: 'Copy value' }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('200');
    await expect(amount).toBeFocused();
    await amount.click();
    const detail = demo.getByRole('region', { name: 'Contributing records' });
    await expect(detail).toContainText('Loaded invoices only');
    await expect(detail.getByRole('button', { name: /Remove invoice/ })).toHaveCount(0);
    expect(await detail.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await demo.getByRole('button', { name: 'Show all invoices' }).click();
    await expect(detail.getByRole('button', { name: 'Remove invoice 1' })).toBeVisible();
    await detail.getByRole('button', { name: 'Remove invoice 1' }).click();
    await detail.getByRole('button', { name: 'Remove invoice 2' }).click();
    await expect(detail).toHaveCount(0);
    await expect(demo.getByRole('button', { name: 'Total · Total · Amount · 280' })).toBeVisible();
});

test('a range menu copies both values and returns keyboard focus on Escape', async ({ page }) => {
    await page.context().grantPermissions(['clipboard-write', 'clipboard-read']);
    const demo = page.locator('app-demo-comp-pivot-grid-basic');
    const pivot = demo.locator('pdx-pivot-grid');
    await pivot.evaluate(el => { Object.assign(el, { cellMenu: true }); });
    const first = pivot.locator('[aria-rowindex="2"] [aria-colindex="2"] button');
    await first.focus();
    await page.keyboard.press('Shift+ArrowRight');
    const next = pivot.locator('[aria-rowindex="2"] [aria-colindex="3"] button');
    await page.keyboard.press('Shift+F10');
    const copy = page.getByRole('menuitem', { name: 'Copy selection' });
    await expect(copy).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(next).toBeFocused();
    await next.click({ button: 'right' });
    await copy.click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('2,500\t2');
    await expect(next).toBeFocused();
    await expect(pivot.locator('[aria-selected=true]')).toHaveCount(2);
});

test('keyboard editing retains a focus target when the detail list changes', async ({ page }) => {
    const demo = page.locator('app-demo-comp-pivot-grid-source');
    const amount = demo.getByRole('button', { name: 'Studio · May · Amount · 200', exact: true });
    await amount.click();
    const detail = demo.getByRole('region', { name: 'Contributing records' });
    const remove = detail.getByRole('button', { name: 'Remove invoice 1' });
    await remove.focus();
    await page.keyboard.press('Enter');
    await expect(detail.locator('pdx-inline-edit')).toHaveCount(1);
    await expect.poll(() => detail.evaluate(el => el.contains(document.activeElement))).toBe(true);
    await detail.getByRole('button', { name: 'Remove invoice 2' }).click();
    await expect(detail).toHaveCount(0);
    await expect(demo.getByRole('grid', { name: 'Invoice report' }).locator(':focus')).toBeVisible();
});

test('the first load follows the actual header tracks without advertising empty totals', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const pivot = page.locator('app-demo-comp-pivot-grid-source pdx-pivot-grid');
    const grid = pivot.getByRole('grid', { name: 'Invoice report' });
    await expect(grid.getByText('480', { exact: true })).toBeVisible();
    await pivot.evaluate(el => {
        const { source } = el as HTMLElement & { source: object };
        Object.assign(el, { source: { ...source, data: () => [], isLoading: () => true } });
    });
    await expect(grid).toHaveAttribute('aria-busy', 'true');
    await expect(grid.getByRole('gridcell')).toHaveCount(0);
    await expect(pivot.getByRole('button', { name: 'Export CSV' })).toBeDisabled();
    const skeleton = grid.locator('.pdx-pivot-placeholder');
    await expect(skeleton).toHaveCSS('animation-name', 'none');
    for (const width of [1280, 375]) {
        await page.setViewportSize({ width, height: 812 });
        await expect.poll(() => grid.evaluate(el => {
            const tracks = (selector: string) => Array.from(el.querySelectorAll(selector), cell => {
                const { x, width } = cell.getBoundingClientRect();
                return [x, width];
            });
            const header = tracks('[role=columnheader]');
            const bars = tracks('.pdx-pivot-placeholder > :not([aria-hidden])');
            return header.length === 3 && JSON.stringify(header) === JSON.stringify(bars);
        })).toBe(true);
    }
});

test('save and restore a collapsed layout with a reordered average', async ({ page }) => {
    const demo = page.locator('app-demo-comp-pivot-grid-basic');
    const report = demo.getByRole('grid', { name: 'Regional sales' });
    await demo.getByRole('button', { name: 'Arrange fields' }).click();
    const add = demo.getByRole('combobox', { name: 'Add measure' });
    await add.selectOption({ label: 'sales · Average' });
    await demo.getByRole('button', { name: 'Move earlier sales (Average)' }).click();
    await report.getByRole('button', { name: 'North', exact: true }).click();
    await demo.getByRole('button', { name: 'Save view' }).click();
    await demo.getByRole('button', { name: 'Remove measure sales (Average)' }).click();
    await report.getByRole('button', { name: 'North', exact: true }).click();
    await expect(report.getByText('North / Lyon')).toBeVisible();
    await demo.getByRole('button', { name: 'Restore view' }).click();
    await expect(report.getByText('North / Lyon')).toHaveCount(0);
    await expect(report.locator('[aria-rowindex="2"] [aria-colindex="3"]')).toHaveText('1,250');
    await expect(report.locator('[aria-rowindex="1"] [aria-colindex="4"]')).toHaveText('Q1 · Orders');
});

for (const dir of ['ltr', 'rtl']) {
    test('aggregate windows keep the global margin after scrolling in ' + dir, async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 812 });
        const demo = page.locator('app-demo-comp-pivot-grid-wide');
        await demo.evaluate((el, value) => el.setAttribute('dir', value), dir);
        await demo.getByRole('button', { name: 'Analyze 20,000 deliveries' }).click();
        const table = demo.getByRole('grid', { name: 'Warehouse deliveries' });
        // Depot 1 has two January 2017 deliveries, at offsets 0 and 15000.
        await expect(table.locator('[aria-rowindex="2"] [aria-colindex="2"]')).toHaveText('47');
        await demo.getByRole('button', { name: 'Add a unit to Depot 1' }).click();
        await expect(table.locator('[aria-rowindex="2"] [aria-colindex="2"]')).toHaveText('48');
        await demo.getByRole('switch', { name: 'Simulate an aggregate endpoint' }).click();
        await expect(demo.getByText(/Received .* of 5000 warehouses/)).toBeVisible();
        await table.scrollIntoViewIfNeeded();
        await table.evaluate(el => {
            el.scrollTop = el.scrollHeight;
            el.scrollLeft = getComputedStyle(el).direction === 'rtl' ? -el.scrollWidth : el.scrollWidth;
        });
        await expect(table.getByText('Depot 5000', { exact: true })).toBeInViewport();
        const total = table.locator('[aria-rowindex="5002"] [aria-colindex="132"] button');
        await expect(total).toBeInViewport();
        const units = Array.from({ length: 20000 }, (_, i) => 10 + i % 31).reduce((a, b) => a + b, 1);
        await expect(total).toHaveText(units.toLocaleString('en-US'));
        await total.click();
        await expect(demo.getByText('20000 matching deliveries in the source.')).toBeVisible();
        // Let a virtualizer add its overscan cells before counting what it mounted.
        await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
        expect(await table.getByRole('gridcell').count()).toBeLessThan(150);
    });
}

test.describe('narrow pivot column headers', () => {
    test.use({ hasTouch: true, viewport: { width: 375, height: 812 } });

    for (const dir of ['ltr', 'rtl']) {
        test('the group name fits beside the menu and grip in ' + dir, async ({ page }) => {
            const demo = page.locator('app-demo-comp-pivot-grid-wide');
            await demo.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
            await demo.getByRole('button', { name: 'Analyze 20,000 deliveries' }).click();
            const grid = demo.getByRole('grid');
            const head = grid.locator('[role=columnheader][aria-colindex="2"]');
            const sort = head.locator('.pdx-pivot-sort');
            // Scrolling the whole header into view would slide its leading control under the frozen column.
            await grid.scrollIntoViewIfNeeded();
            await page.evaluate(() => document.fonts.ready);
            const lines = await sort.evaluate(el => {
                const range = document.createRange();
                range.selectNodeContents(el.querySelector('span') ?? el);
                const box = el.getBoundingClientRect();
                // An RTL line can contain several bidirectional text runs.
                const runs = Array.from(range.getClientRects());
                return {
                    count: new Set(runs.map(r => r.top)).size,
                    inside: runs.every(r => r.top >= box.top - 1 && r.bottom <= box.bottom + 1
                        && r.left >= box.left - 1 && r.right <= box.right + 1),
                };
            });
            expect(lines.count).toBeGreaterThan(0);
            expect(lines.count).toBeLessThanOrEqual(2);
            expect(lines.inside).toBe(true);
            await expect(sort).toHaveText('2017 · Units');
            await sort.tap();
            await expect(head).toHaveAttribute('aria-sort', /ascending|descending/);
            await demo.locator('pdx-pivot-grid').evaluate(el => {
                Object.assign(el, { columnWidths: { '0:[2017]': 106 } });
            });
            await expect.poll(() => head.evaluate(el => el.getBoundingClientRect().width)).toBe(106);
            const targets = await head.locator('button, .pdx-pivot-grip').evaluateAll(elements => elements.map(el => {
                const b = el.getBoundingClientRect();
                return b.width >= 24 && el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
            }));
            expect(targets).toEqual([true, true, true, true]);
            await expect(sort).toHaveAccessibleName(/2017 · Units/);
            await head.locator('.pdx-pivot-trigger').tap();
            await expect(page.getByRole('menuitem', { name: 'Freeze column', exact: true })).toBeVisible();
        });
    }
});
