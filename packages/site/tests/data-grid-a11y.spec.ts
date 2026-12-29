/**
 * The data-grid page as a grid, measured with getByRole in Chromium: a named grid, one tab stop that
 * the arrows and Ctrl+End move whether or not the grid is editable, a sortable header that Enter
 * sorts and aria-sort reports (not a div with a click handler), a paginated grid that counts all its
 * rows, and an empty grid that says so rather than reading "1–0 of 0" with an active page 1.
 */
import { test, expect } from './fixture';

test('the arrows move the one tab stop, and Enter on a header sorts it', async ({ page }) => {
    await page.goto('/components/pdx-data-grid', { waitUntil: 'networkidle' });
    const grid = page.getByRole('grid', { name: 'Employees', exact: true });
    const name = grid.locator('[role="columnheader"][data-field="name"]');
    const sort = name.getByRole('button', { name: 'Name', exact: true });
    await expect(name).toHaveAttribute('aria-sort', 'none');
    await expect(grid.locator('[role="row"] [tabindex="0"]')).toHaveCount(1);

    await sort.focus();
    await page.keyboard.press('Enter');
    await expect(name).toHaveAttribute('aria-sort', 'ascending');
    await expect(sort, 'focus survives the header rebuild').toBeFocused();

    await page.keyboard.press('ArrowDown');
    await expect(grid.getByRole('gridcell', { name: 'Alice Johnson' })).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(grid.getByRole('gridcell', { name: 'alice@acme.com' })).toBeFocused();
    await page.keyboard.press('Control+End');
    const lastRow = grid.getByRole('row').last();
    await expect(lastRow).toContainText('Henry Wilson');
    await expect(lastRow.getByRole('gridcell').last()).toBeFocused();
    await expect(grid.locator('[role="row"] [tabindex="0"]')).toHaveCount(1);
});

test('a paginated grid counts every row, and the second page knows where it starts', async ({ page }) => {
    await page.goto('/components/pdx-data-grid', { waitUntil: 'networkidle' });
    const grid = page.getByRole('grid', { name: 'Products' });
    await expect(grid).toHaveAttribute('aria-rowcount', '101');
    await expect(grid.getByRole('row').nth(1)).toHaveAttribute('aria-rowindex', '2');
    const host = page.locator('pdx-data-grid').filter({ has: grid });
    await host.getByRole('button', { name: 'Next page' }).click();
    await expect(grid.getByRole('row').nth(1)).toContainText('Product 11');
    await expect(grid.getByRole('row').nth(1)).toHaveAttribute('aria-rowindex', '12');
});

test('an empty grid is a status, and its pager offers no page', async ({ page }) => {
    await page.goto('/components/pdx-data-grid', { waitUntil: 'networkidle' });
    const grid = page.getByRole('grid', { name: 'Archived employees' });
    const host = page.locator('pdx-data-grid').filter({ has: grid });
    await expect(host.getByRole('status')).toContainText('No records found');
    await expect(host.locator('.pdx-pagination-info')).toHaveText('0 of 0');
    await expect(host.locator('[aria-current="page"]')).toHaveCount(0);
});

test('command cells follow the page, both pagers keep their focus and overflow returns to its row', async ({ page }) => {
    await page.goto('/components/pdx-data-grid', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-data-grid-toolbar-command-column');
    const pagers = demo.locator('pdx-pagination');
    await expect(pagers).toHaveCount(2);
    const next = pagers.first().getByRole('button', { name: 'Next page' });
    await next.press('Enter');
    const current = pagers.locator('button[aria-current=page]');
    await expect(current).toHaveText(['2', '2']);
    await expect(current.first()).toBeFocused();
    const trigger = demo.getByRole('button', { name: 'Actions for Eve Davis' });
    await trigger.press('Enter');
    const review = page.getByRole('menuitem', { name: 'Review salary' });
    await expect(review).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await trigger.click();
    await review.click();
    await expect(demo.getByRole('status')).toContainText('Eve Davis · 91000 EUR');
    await pagers.last().getByRole('button', { name: 'Previous page' }).press('Enter');
    await expect(current).toHaveText(['1', '1']);
    await expect(current.last()).toBeFocused();
    await demo.getByRole('button', { name: 'Include salary review' }).click();
    await demo.getByRole('button', { name: 'Start date for Alice Johnson' }).click();
    await expect(demo.getByRole('status')).toContainText('Alice Johnson · 2022-03-15');
    const cell = demo.locator('.pdx-dg-td-command').first();
    expect(await cell.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('wide invoices scroll between two frozen edges, including in RTL', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/components/pdx-data-grid', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-data-grid-toolbar-frozen-columns');
    const grid = demo.getByRole('grid', { name: 'Monthly billing' });
    const headers = grid.getByRole('columnheader');
    await expect(headers).toHaveCount(10);
    const firstMonth = headers.nth(2);
    const edge = firstMonth.locator('.pdx-dg-resize-handle');
    await edge.hover();
    const box = (await edge.boundingBox())!;
    const trackWidths = () => headers.evaluateAll(cells => cells.slice(2, 4).map(el => el.clientWidth));
    const [jan, feb] = await trackWidths();
    const keyboardTarget = firstMonth.locator('[aria-keyshortcuts*="ArrowRight"]');
    await keyboardTarget.press('Alt+Shift+ArrowRight');
    await expect.poll(trackWidths).toEqual([jan + 10, feb]);
    await keyboardTarget.press('Alt+Shift+ArrowLeft');
    await expect.poll(trackWidths).toEqual([jan, feb]);
    await edge.hover();
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 95, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect.poll(trackWidths).toEqual([jan + 95, feb]);
    await edge.dblclick();
    await expect.poll(trackWidths).toEqual([jan, feb]);
    const choose = async (label: string, value: string) => {
        const group = demo.getByRole('radiogroup', { name: label, exact: true });
        const option = group.getByRole('radio', { name: value, exact: true });
        await option.click();
        await expect(option).toHaveAttribute('aria-checked', 'true');
    };
    for (const count of [30, 50, 100]) {
        await choose('Columns', String(count));
        await expect(headers).toHaveCount(count);
    }
    await expect.poll(() => headers.evaluateAll(cells => cells.every(cell => {
        const label = cell.querySelector('.pdx-dg-th-label')!;
        const text = document.createRange();
        text.selectNodeContents(label);
        return text.getBoundingClientRect().width <= label.getBoundingClientRect().width;
    }))).toBe(true);
    await choose('Frozen left', '2');
    await choose('Frozen right', '2');
    for (const dir of ['ltr', 'rtl']) {
        await choose('Direction', dir.toUpperCase());
        await expect(grid).toHaveCSS('direction', dir);
        await expect(grid.locator('.pdx-dg-th.pdx-dg-frozen-left')).toHaveCount(2);
        await expect(grid.locator('.pdx-dg-th.pdx-dg-frozen-right')).toHaveCount(2);
        await expect.poll(() => grid.evaluate(el => {
            const pins = () => [...el.querySelectorAll('.pdx-dg-th:is(.pdx-dg-frozen-left, .pdx-dg-frozen-right)')]
                .map(cell => cell.getBoundingClientRect()).sort((a, b) => a.left - b.left);
            el.scrollLeft = 0;
            const start = pins();
            el.scrollLeft = (getComputedStyle(el).direction === 'rtl' ? -1 : 1) * el.scrollWidth;
            const end = pins();
            // With 100 columns the far end must be multiple screens away,
            // even if the sheet compresses the tracks to about 100px each.
            return Math.abs(el.scrollLeft) > 8000 && end.every((box, i) =>
                Math.abs(box.x - start[i].x) < 1 && (!i || box.left >= end[i - 1].right - 1));
        })).toBe(true);
    }
    await choose('Frozen left', '0');
    await expect(grid.locator('.pdx-dg-th.pdx-dg-frozen-left')).toHaveCount(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(grid.locator('.pdx-dg-th.pdx-dg-frozen-right')).toHaveCount(0);
    await expect.poll(() => demo.locator('.billing').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(grid.locator('.pdx-dg-th.pdx-dg-frozen-right')).toHaveCount(2);
    await choose('Columns', '10');
    await expect(headers).toHaveCount(10);
    const paid = headers.last();
    await paid.locator('.pdx-dg-sort-btn').press('Enter');
    await expect(paid).toHaveAttribute('aria-sort', 'ascending');
    const arrows = () => paid.locator('.pdx-dg-sort').evaluate(el =>
        ['::before', '::after'].map(pseudo => Number(getComputedStyle(el, pseudo).opacity)));
    await expect.poll(arrows).toEqual([1, 0.15]);
    await paid.locator('.pdx-dg-sort-btn').press('Enter');
    await expect(paid).toHaveAttribute('aria-sort', 'descending');
    await expect.poll(arrows).toEqual([0.15, 1]);
    await paid.locator('.pdx-dg-filter-icon').click();
    await expect(page.getByRole('dialog', { name: 'Paid' })).toBeVisible();
});
