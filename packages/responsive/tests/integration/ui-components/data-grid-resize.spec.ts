// Dragging a column's edge makes it follow the pointer (#1493).
//
// An auto-width column is a flex item; the drag changed its flex basis only, and the free room was
// shared out again among the flexible columns: the dragged column ended wider or narrower than the
// pointer, the others moved too, and on the last columns the drag could seem to do nothing. The owner's
// decision (2026-11-28), as AG Grid and MUI do: the dragged column becomes fixed at its rendered width
// plus the drag, and the other columns keep their flex and fill what is left. Measured in Chromium.
import { test, expect, type Page } from './contracts/fixture';
import { openPage, loadMarkup } from './contracts/measure';

const DATA = JSON.stringify([
    { id: 1, a: 'Ada', b: 'engineer', c: 'London', d: 'Analytical engine', n: 95000, when: '2022-03-15', on: true },
    { id: 2, a: 'Grace', b: 'admiral', c: 'New York', d: 'Compiler', n: 105000, when: '2021-11-02', on: false },
]);
/** Four text columns, every one auto: 4 × 150px of basis in a 600px grid, no free room. */
const AUTO = JSON.stringify([
    { field: 'a', header: 'Name' }, { field: 'b', header: 'Role' },
    { field: 'c', header: 'City' }, { field: 'd', header: 'Project' },
]);
/** Typed columns only, each fixed by type: the grid shares the free room out in proportion. */
const TYPED = JSON.stringify([
    { field: 'n', header: 'Salary', type: 'number' }, { field: 'when', header: 'Hired', type: 'date' },
    { field: 'on', header: 'Active', type: 'boolean' }, { field: 'b', header: 'Role', type: 'enum' },
]);

async function mount(page: Page, columns: string, width: number): Promise<void> {
    const html = `<div style="width: ${width}px"><pdx-data-grid label="People" columns='${columns}' data='${DATA}'></pdx-data-grid></div>`;
    await loadMarkup(page, html);
    await page.evaluate((markup) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.innerHTML = markup;
        document.body.appendChild(f);
    }, html);
    await expect(page.locator('#f [role="columnheader"]')).toHaveCount(4);
    // Laid out, not only drawn: each header has its resize handle on screen, and the widths hold across
    // two frames, past the least-width fit the grid writes after its first paint (#1493). Measuring as
    // the headers appeared, CI once found no box for the last handle (#1563).
    await expect(page.locator('#f [role="columnheader"] .pdx-dg-resize-handle')).toHaveCount(4);
    for (const h of await page.locator('#f [role="columnheader"] .pdx-dg-resize-handle').all()) await expect(h).toBeVisible();
    await expect.poll(() => page.evaluate(() => new Promise<boolean>((r) => {
        const read = () => [...document.querySelectorAll('#f [role="columnheader"]')].map((th) => th.getBoundingClientRect().width).join();
        const first = read();
        requestAnimationFrame(() => requestAnimationFrame(() => r(read() === first)));
    }))).toBe(true);
}

/** Every header's width, in order. */
const widths = (page: Page) => page.locator('#f [role="columnheader"]').evaluateAll((ths) => ths.map((th) => th.getBoundingClientRect().width));

/** Drag column `index`'s resize handle by `dx` pixels, in steps as a pointer moves. */
async function drag(page: Page, index: number, dx: number): Promise<void> {
    const handle = page.locator('#f [role="columnheader"] .pdx-dg-resize-handle').nth(index);
    await expect(handle).toBeVisible();
    const box = await handle.boundingBox();
    if (!box) throw new Error(`column ${index + 1}'s resize handle has no box`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(x + (dx * i) / 8, y);
    await page.mouse.up();
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

test.beforeEach(async ({ page }) => { await openPage(page, '/gotchas.html?case=data-grid-resize'); });

// 60px: a sortable column's least width is 70px, and 80px off a 150px column would meet it.
const DX = 60;

for (const [kind, columns] of [['auto', AUTO], ['typed', TYPED]] as const) {
    for (const index of [3, 2]) {
        test(`${kind} columns: dragging column ${index + 1}'s edge ${DX}px left narrows it by ${DX}px, the others take them`, async ({ page }) => {
            await mount(page, columns, 600);
            const before = await widths(page);
            await drag(page, index, -DX);
            const after = await widths(page);
            expect(Math.abs(after[index] - (before[index] - DX)), `column ${index + 1}: ${before[index]} → ${after[index]}`).toBeLessThanOrEqual(1);
            const othersBefore = before.reduce((s, w, i) => (i === index ? s : s + w), 0);
            const othersAfter = after.reduce((s, w, i) => (i === index ? s : s + w), 0);
            expect(Math.abs(othersAfter - othersBefore - DX), `the others gained ${othersAfter - othersBefore}`).toBeLessThanOrEqual(1);
        });
    }
}

// The owner's comment on #1493: on the editing page, "Active" read "Act…" and a Salary cell
// "105.000,0…" while the Email column kept spare width. A column's text is cut only where no other
// column has room to give.
// The editing page's "Cell Edit" columns, as it declares them.
const EDIT = JSON.stringify([
    { field: 'a', header: 'Name', width: 180, editable: true },
    { field: 'mail', header: 'Email', width: 220, editable: true },
    { field: 'n', header: 'Salary', type: 'currency', currency: 'EUR', width: 130, editable: true },
    { field: 'on', header: 'Active', type: 'boolean', width: 80, editable: true },
]);
const EDIT_DATA = JSON.stringify([
    { id: 1, a: 'Ada', mail: 'ada@example.com', n: 105000, on: true },
    { id: 2, a: 'Grace', mail: 'grace@example.com', n: 95000, on: false },
]);

// 685px is the width the editing page gives the grid at 1280.
for (const width of [560, 685, 800]) {
    test(`at ${width}px no column cuts its header or its cells while the others have the room`, async ({ page }) => {
        const html = `<div style="width: ${width}px"><pdx-data-grid label="People" editable edit-mode="cell" columns='${EDIT}' data='${EDIT_DATA}'></pdx-data-grid></div>`;
        await loadMarkup(page, html);
        await page.evaluate((markup) => {
            document.getElementById('f')?.remove();
            const f = document.createElement('div');
            f.id = 'f';
            f.innerHTML = markup;
            document.body.appendChild(f);
        }, html);
        await expect(page.locator('#f [role="columnheader"]')).toHaveCount(4);
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        const report = await page.evaluate(() => {
            const fields = [...document.querySelectorAll('#f [role="columnheader"]')].map((th) => th.getAttribute('data-field')!);
            return fields.map((field) => {
                const texts = [
                    ...document.querySelectorAll<HTMLElement>(`#f [role="columnheader"][data-field="${field}"] .pdx-dg-th-label`),
                    ...document.querySelectorAll<HTMLElement>(`#f .pdx-dg-body [data-field="${field}"] .pdx-dg-td-text`),
                ];
                const cut = texts.filter((t) => t.scrollWidth > t.clientWidth + 0.5).map((t) => t.textContent);
                // Room to spare: how much narrower the column could be with every text still whole — the
                // cell's width less its padding, its other children and the text's natural width. (The
                // text's own box is only as wide as its content: comparing it with itself measured 0.)
                const spareOf = (t: HTMLElement): number => {
                    const cell = t.closest<HTMLElement>('[role="gridcell"], [role="columnheader"]')!;
                    const cs = getComputedStyle(cell);
                    let used = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + t.scrollWidth;
                    for (const child of cell.children) {
                        if (child.contains(t)) {
                            // The text's ancestors inside the cell: their own padding and siblings count.
                            for (let n: HTMLElement | null = t.parentElement; n && n !== cell; n = n.parentElement) {
                                const ns = getComputedStyle(n);
                                used += parseFloat(ns.paddingLeft) + parseFloat(ns.paddingRight);
                                for (const sib of n.children) if (!sib.contains(t)) used += (sib as HTMLElement).getBoundingClientRect().width;
                            }
                        } else if (getComputedStyle(child).position !== 'absolute') {
                            used += (child as HTMLElement).getBoundingClientRect().width;
                        }
                    }
                    return cell.clientWidth - used;
                };
                const spare = Math.min(...texts.map(spareOf));
                return { field, cut, spare };
            });
        });
        // A column cuts while the others, together, could give it the width: the room is misallotted.
        const room = report.filter((r) => r.cut.length === 0).reduce((s, r) => s + Math.max(0, r.spare), 0);
        const misallotted = report.filter((r) => r.cut.length > 0 && -r.spare <= room);
        expect(misallotted.length ? report : [], 'text cut while the other columns have the room').toEqual([]);
    });
}

test('a double click on the handle returns the column to auto', async ({ page }) => {
    await mount(page, TYPED, 600);
    const before = await widths(page);
    await drag(page, 3, -DX);
    await page.locator('#f [role="columnheader"] .pdx-dg-resize-handle').nth(3).dblclick();
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const after = await widths(page);
    after.forEach((w, i) => expect(Math.abs(w - before[i]), `column ${i + 1}: ${before[i]} → ${w}`).toBeLessThanOrEqual(1));
});
