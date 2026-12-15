// A number or a date in pdx-data-grid is never cut (#1929).
//
// "€105,000.…" read on the docs' Typed Columns demo, whose Salary column declares 120px: a cell's
// measured need counted up to the column's declared width and no further (#1493), so a currency
// column narrower than its longest value cut it with an ellipsis, as a text column cuts a long name.
// A cut name can be read on hover; a cut amount is a wrong amount. A number, currency or date column
// now grows to its longest formatted value; a text column keeps its width and its ellipsis.
import { test, expect } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

// The docs' Typed Columns demo, as it declares its columns.
const COLUMNS = JSON.stringify([
    { field: 'name', header: 'Name', width: 180 },
    { field: 'email', header: 'Email', type: 'email', width: 220 },
    { field: 'role', header: 'Role', width: 120 },
    { field: 'salary', header: 'Salary', type: 'currency', currency: 'EUR', width: 120 },
    { field: 'n', header: 'Count', type: 'number', width: 60 },
    { field: 'isActive', header: 'Active', type: 'boolean', width: 80 },
    { field: 'joinedAt', header: 'Joined', type: 'date', width: 80 },
]);
const DATA = JSON.stringify([
    { id: 1, name: 'Alice Johnson', email: 'alice@acme.com', role: 'Engineer', salary: 95000, n: 12345678, isActive: true, joinedAt: '2022-03-15' },
    { id: 3, name: 'Carol White', email: 'carol@acme.com', role: 'PM', salary: 105000, n: 7, isActive: false, joinedAt: '2020-01-10' },
    { id: 7, name: 'Grace Lee', email: 'grace@acme.com', role: 'Engineer', salary: 102000, n: 1234567890, isActive: true, joinedAt: '2021-02-28' },
]);

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=data-grid-numbers'); });

for (const width of [700, 1100]) {
    test(`at ${width}px no number, currency or date cell is cut`, async ({ page }) => {
        const html = `<div style="width: ${width}px"><pdx-data-grid label="Employees" columns='${COLUMNS}' data='${DATA}'></pdx-data-grid></div>`;
        await loadMarkup(page, html);
        await page.evaluate((markup) => {
            document.getElementById('f')?.remove();
            const f = document.createElement('div');
            f.id = 'f';
            f.innerHTML = markup;
            document.body.appendChild(f);
        }, html);
        await expect(page.locator('#f [role="columnheader"]')).toHaveCount(7);
        // Past the least-width fit the grid writes after its first paint: the widths hold across two frames.
        await expect.poll(() => page.evaluate(() => new Promise<boolean>((r) => {
            const read = () => [...document.querySelectorAll('#f [role="columnheader"]')].map((th) => th.getBoundingClientRect().width).join();
            const first = read();
            requestAnimationFrame(() => requestAnimationFrame(() => r(read() === first)));
        }))).toBe(true);

        const cut = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(
            '#f .pdx-dg-body [data-field="salary"] .pdx-dg-td-text, #f .pdx-dg-body [data-field="n"] .pdx-dg-td-text, #f .pdx-dg-body [data-field="joinedAt"] .pdx-dg-td-text',
        )].filter((t) => t.scrollWidth > t.clientWidth + 0.5).map((t) => t.textContent));
        expect(cut, 'number, currency and date cells cut with an ellipsis').toEqual([]);

        // A header label is shown whole; one that is still cut names itself in full, in a title.
        const unnamed = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#f [role="columnheader"] .pdx-dg-th-label')]
            .filter((l) => l.scrollWidth > l.clientWidth + 0.5)
            .filter((l) => {
                const name = l.textContent?.trim() ?? '';
                const titled = l.closest('[title]')?.getAttribute('title') ?? l.title;
                return !titled.includes(name);
            })
            .map((l) => l.textContent));
        expect(unnamed, 'header labels cut with no title naming them').toEqual([]);
    });
}
