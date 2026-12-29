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

async function mount(page: Page, columns: string, width: number, count = 4, mode: 'flex' | 'fit' | '' = ''): Promise<void> {
    const html = `<div style="width: ${width}px"><pdx-data-grid label="People" ${mode ? 'resize-mode="' + mode + '"' : ''} columns='${columns}' data='${DATA}'></pdx-data-grid></div>`;
    await loadMarkup(page, html);
    await page.evaluate((markup) => {
        document.getElementById('f')?.remove();
        const f = document.createElement('div');
        f.id = 'f';
        f.innerHTML = markup;
        document.body.appendChild(f);
    }, html);
    await expect(page.locator('#f [role="columnheader"]')).toHaveCount(count);
    await waitForLayout(page, mode === 'flex' ? count : count - 1);
}

async function waitForLayout(page: Page, count: number): Promise<void> {
    // Laid out, not only drawn: each header has its resize handle on screen, and the widths hold across
    // two frames, past the least-width fit the grid writes after its first paint (#1493). Measuring as
    // the headers appeared, CI once found no box for the last handle (#1563).
    await expect(page.locator('#f [role="columnheader"] .pdx-dg-resize-handle')).toHaveCount(count);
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
            await mount(page, columns, 600, 4, 'flex');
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
    await mount(page, TYPED, 600, 4, 'flex');
    const before = await widths(page);
    await drag(page, 3, -DX);
    await page.locator('#f [role="columnheader"] .pdx-dg-resize-handle').nth(3).dblclick();
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const after = await widths(page);
    after.forEach((w, i) => expect(Math.abs(w - before[i]), `column ${i + 1}: ${before[i]} → ${w}`).toBeLessThanOrEqual(1));
});

test('RTL puts the handle on the inline end and dragging left grows a column', async ({ page }) => {
    await mount(page, AUTO, 600);
    await page.locator('#f').evaluate(el => { el.setAttribute('dir', 'rtl'); });
    const first = page.locator('#f [role=columnheader]').first();
    const offset = await first.evaluate(th => th.querySelector('.pdx-dg-resize-handle')!.getBoundingClientRect().left - th.getBoundingClientRect().left);
    expect(offset).toBeLessThan(3);
    const before = await widths(page);
    await drag(page, 0, -DX);
    expect((await widths(page))[0] - before[0]).toBeCloseTo(DX, 0);
});

for (const end of ['pointercancel', 'lostpointercapture', 'unmount']) {
    test('resize ignores another pointer and restores page styles on ' + end, async ({ page }) => {
        await mount(page, AUTO, 600);
        const first = page.locator('#f .pdx-dg-resize-handle').first();
        const before = await widths(page);
        await page.evaluate(() => {
            document.body.style.cursor = 'crosshair';
            document.body.style.userSelect = 'text';
        });
        await first.hover();
        await page.mouse.down();
        await page.evaluate(async () => {
            document.dispatchEvent(new PointerEvent('pointermove', { pointerId: 99, clientX: 440 }));
            document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 99 }));
            await new Promise(resolve => requestAnimationFrame(resolve));
        });
        expect(await widths(page)).toEqual(before);
        expect(await page.evaluate(() => document.body.style.cursor)).toBe('col-resize');
        if (end === 'unmount') await page.locator('#f').evaluate(el => el.remove());
        else await first.dispatchEvent(end, { pointerId: 1, bubbles: true });
        await expect.poll(() => page.evaluate(() => [document.body.style.cursor, document.body.style.userSelect])).toEqual(['crosshair', 'text']);
        await page.mouse.up();
    });
}

for (const dir of ['ltr', 'rtl']) {
    test(dir + ' resize of a mixed, frozen 100-column grid keeps the header and cells mounted', async ({ page }) => {
        const columns = Array.from({ length: 100 }, (_, i) => ({
            field: 'v' + i, header: 'V' + i, width: 120, minWidth: 100,
            flex: i === 99 ? 1 : 0, frozen: i === 0 ? 'left' : undefined,
        }));
        await mount(page, JSON.stringify(columns), 680, columns.length, 'flex');
        const grid = page.locator('#f pdx-data-grid');
        await grid.evaluate((el, direction) => el.setAttribute('dir', direction), dir);
        const watch = await grid.evaluateHandle(el => {
            const nodes = [...el.querySelectorAll('[role=gridcell], [role=columnheader]')];
            const edge = () => {
                const rect = el.querySelectorAll('[role=columnheader]')[1].getBoundingClientRect();
                return el.getAttribute('dir') === 'rtl' ? rect.left : rect.right;
            };
            const start = edge();
            let updates = 0;
            el.addEventListener('pdx-column-resize', () => updates++);
            return () => ({ removed: nodes.filter(n => !n.isConnected).length, updates, delta: edge() - start });
        });
        const dx = dir === 'rtl' ? -DX : DX;
        await drag(page, 1, dx);
        const result = await watch.evaluate(read => read());
        expect(result.delta).toBeCloseTo(dx, 0);
        expect(result.updates).toBeGreaterThan(0);
        expect(result.updates).toBeLessThanOrEqual(8);
        expect(result.removed, JSON.stringify(result)).toBe(0);
    });
}

test('a fresh plain-text snapshot changes one text node and preserves every cell', async ({ page }) => {
    await mount(page, AUTO, 700);
    const grid = page.locator('#f pdx-data-grid');
    const cells = grid.getByRole('gridcell');
    await expect(cells).toHaveCount(8);
    const watch = await grid.evaluateHandle((el, data) => {
        const original = [...el.querySelectorAll('[role=gridcell]')];
        const writes: MutationRecord[] = [];
        const observer = new MutationObserver(batch => writes.push(...batch));
        for (const cell of original) observer.observe(cell, { childList: true, characterData: true, subtree: true });
        const rows = JSON.parse(data);
        rows[1].c = 'Arlington';
        Object.assign(el, { data: rows });
        return () => {
            observer.disconnect();
            return {
                detached: original.filter(cell => !cell.isConnected).length,
                writes: writes.map(change => [change.type, change.target.textContent]),
            };
        };
    }, DATA);
    await expect(cells.nth(6)).toHaveText('Arlington');
    expect(await watch.evaluate(read => read())).toEqual({
        detached: 0, writes: [['characterData', 'Arlington']],
    });
    await watch.dispose();
});

for (const dir of ['ltr', 'rtl']) {
    test(dir + ' frozen headers and cells stay at both edges through the full horizontal scroll', async ({ page }) => {
        const start = dir === 'rtl' ? 'right' : 'left';
        const end = dir === 'rtl' ? 'left' : 'right';
        await mount(page, JSON.stringify([
            { field: 'a', width: 110, minWidth: 110, frozen: start }, { field: 'b', width: 340, minWidth: 340 },
            { field: 'c', width: 320, minWidth: 320 }, { field: 'd', width: 120, minWidth: 120, frozen: end },
        ]), 420);
        const scroller = page.locator('#f .pdx-dg-scroll');
        await page.locator('#f').evaluate((el, direction) => el.setAttribute('dir', direction), dir);
        for (const fraction of [0, 0.5, 1]) {
            const result = await scroller.evaluate((el, { fraction, dir }) => {
                const span = el.scrollWidth - el.clientWidth;
                el.scrollLeft = (dir === 'rtl' ? -1 : 1) * fraction * span;
                const view = el.getBoundingClientRect();
                const sides = ['left', 'right'] as const;
                return {
                    span, position: Math.abs(el.scrollLeft),
                    offsets: sides.map(side => Array.from(el.querySelectorAll('.pdx-dg-frozen-' + side),
                        cell => Math.round(cell.getBoundingClientRect()[side] - view[side]))),
                };
            }, { fraction, dir });
            expect(result.span).toBeGreaterThan(300);
            expect(result.position).toBeCloseTo(result.span * fraction, 0);
            expect(result.offsets).toEqual([[0, 0, 0], [0, 0, 0]]);
        }
    });
}

for (const dir of ['ltr', 'rtl']) {
    test(dir + ' the last edge follows the pointer during resize, before releasing the free space', async ({ page }) => {
        await mount(page, AUTO, 600, 4, 'flex');
        await page.locator('#f').evaluate((node, direction) => node.setAttribute('dir', direction), dir);
        const handle = page.locator('#f [role="columnheader"] .pdx-dg-resize-handle').last();
        const rect = (await handle.boundingBox())!;
        const x = rect.x + rect.width / 2;
        const y = rect.y + rect.height / 2;
        const dx = dir === 'rtl' ? DX : -DX;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + dx, y, { steps: 5 });
        await expect.poll(async () => Math.abs((await handle.boundingBox())!.x - rect.x - dx), { timeout: 1800 }).toBeLessThanOrEqual(1);
        await page.mouse.up();
        expect(Math.abs((await widths(page))[3] - (150 - DX))).toBeLessThanOrEqual(1);
    });
}

for (const dir of ['ltr', 'rtl']) {
    test(dir + ' fit mode keeps the released edge and the outer edges still, including at a limit', async ({ page }) => {
        await mount(page, AUTO, 700, 4, 'flex');
        const grid = page.locator('#f pdx-data-grid');
        await grid.evaluate((el, direction) => {
            el.setAttribute('dir', direction);
            el.setAttribute('resize-mode', 'fit');
        }, dir);
        const handles = grid.locator('.pdx-dg-resize-handle');
        // Changing resize mode replaces the header. Wait for the new handles
        // and the content measurement before recording the drag origin.
        await waitForLayout(page, 3);
        const before = await widths(page);
        const rect = (await handles.nth(1).boundingBox())!;
        expect(rect.width).toBeGreaterThanOrEqual(10);
        expect(await handles.nth(1).evaluate(el => getComputedStyle(el, '::after').content)).not.toBe('none');
        const x = rect.x + rect.width / 2;
        const y = rect.y + rect.height / 2;
        const sign = dir === 'rtl' ? -1 : 1;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + sign * 40, y);
        await expect.poll(async () => Math.abs((await widths(page))[1] - before[1] - 40)).toBeLessThan(1);
        await page.mouse.move(x + sign * 300, y);
        await expect.poll(async () => (await widths(page))[2]).toBe(70);
        const preview = await widths(page);
        await page.mouse.up();
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        expect(await widths(page)).toEqual(preview);
        expect(preview[0]).toBe(before[0]);
        expect(preview[3]).toBe(before[3]);
        expect(preview[1] + preview[2]).toBeCloseTo(before[1] + before[2], 1);
        await handles.nth(1).dblclick();
        await expect.poll(() => widths(page)).toEqual(before);
    });
}

test('star tracks yield to the available space while a content track fits the rendered values', async ({ page }) => {
    await mount(page, JSON.stringify([
        { field: 'a', header: 'Name', width: '*' },
        { field: 'd', header: 'Project', width: '2*' },
        { field: 'c', header: 'City', width: 'content' },
    ]), 650, 3);
    const before = await widths(page);
    expect(before[1]).toBeGreaterThan(before[0] * 1.65);
    const values = page.locator('#f [role=gridcell][data-field=c] .pdx-dg-td-text');
    await expect(values).toHaveCount(2);
    expect(await values.evaluateAll(els => els.every(el => el.scrollWidth <= el.clientWidth + 1))).toBe(true);
    // Re-measure with the narrow container already in place, as on first load on a phone.
    await mount(page, JSON.stringify([
        { field: 'a', header: 'A', width: '*' },
        { field: 'd', header: 'B', width: '*' },
    ]), 250, 2);
    const small = await widths(page);
    expect(small[0] + small[1]).toBeLessThanOrEqual(250);
    expect(Math.abs(small[0] - small[1])).toBeLessThanOrEqual(1);
});

for (const dir of ['ltr', 'rtl']) {
    test(dir + ' default last divider resizes the last pair and never moves at release', async ({ page }) => {
        await mount(page, AUTO, 720);
        await page.locator('#f').evaluate((el, direction) => el.setAttribute('dir', direction), dir);
        const headers = page.locator('#f [role=columnheader]');
        await expect(headers.last().locator('.pdx-dg-resize-handle')).toHaveCount(0);
        const before = await widths(page);
        const handle = headers.nth(2).locator('.pdx-dg-resize-handle');
        await handle.hover();
        const rect = (await handle.boundingBox())!;
        const dx = dir === 'ltr' ? 45 : -45;
        await page.mouse.down();
        await page.mouse.move(rect.x + rect.width / 2 + dx, rect.y + rect.height / 2, { steps: 4 });
        await expect.poll(async () => (await widths(page))[3]).toBeCloseTo(before[3] - 45, 0);
        const preview = await widths(page);
        await page.mouse.up();
        await waitForLayout(page, 3);
        expect(await widths(page)).toEqual(preview);
        expect(preview.slice(0, 2)).toEqual(before.slice(0, 2));
        expect(preview[2]).toBeCloseTo(before[2] + 45, 0);
    });
}

test('width menu resets one pair or every width, preserves sorting and releases the menu', async ({ page }) => {
    await mount(page, AUTO, 720, 4, 'fit');
    const before = await widths(page);
    const headers = page.locator('#f [role=columnheader]');
    const handle = page.locator('#f .pdx-dg-resize-handle').last();
    const menu = page.getByRole('menu', { name: 'Column widths' });
    await drag(page, 0, 25);
    await drag(page, 2, -35);
    const changed = await widths(page);
    await handle.click({ button: 'right' });
    await expect(menu).toBeVisible();
    await menu.getByRole('menuitem', { name: 'Reset these two columns' }).click();
    await expect.poll(() => widths(page)).toEqual([...changed.slice(0, 2), ...before.slice(2)]);
    const sort = headers.nth(2).locator('.pdx-dg-sort-btn');
    await sort.press('Shift+F10');
    await expect(menu).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sort).toBeFocused();
    await sort.press('Shift+F10');
    await menu.getByRole('menuitem', { name: 'Reset all column widths' }).click();
    await expect.poll(() => widths(page)).toEqual(before);
    await handle.dblclick();
    await expect(headers.nth(2)).toHaveAttribute('aria-sort', 'none');
    await handle.click({ button: 'right' });
    await expect(menu).toBeVisible();
    await page.locator('#f').evaluate(el => el.remove());
    await expect(menu).toHaveCount(0);
});

test('flex keeps its outer handle and its menu restores that column alone', async ({ page }) => {
    await mount(page, AUTO, 720, 4, 'flex');
    await drag(page, 0, 20);
    const before = await widths(page);
    await drag(page, 3, -40);
    await page.locator('#f .pdx-dg-resize-handle').last().click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Reset this column' }).click();
    await expect.poll(() => widths(page)).toEqual(before);
});

test.describe('touch dividers', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 840 } });
    test('a tap on the last divider opens an on-screen reset menu without sorting', async ({ page }) => {
        await mount(page, AUTO, 365);
        const handle = page.locator('#f .pdx-dg-resize-handle').last();
        await handle.tap();
        const reset = page.getByRole('menuitem', { name: 'Reset all column widths' });
        await expect(reset).toBeInViewport({ ratio: 1 });
        await reset.tap();
        await expect(reset).toHaveCount(0);
        await expect(page.locator('#f [aria-sort=ascending]')).toHaveCount(0);
    });
});

test('the first drag can grow the last column when the neighbour fits its text', async ({ page }) => {
    await mount(page, JSON.stringify([
        { field: 'a', width: '*' },
        { field: 'd', header: 'Project', width: 'content', minWidth: 75 },
        { field: 'c', header: 'City', width: '*' },
    ]), 650, 3);
    const before = await widths(page);
    expect(before[1]).toBeGreaterThan(100);
    await drag(page, 1, -24);
    const after = await widths(page);
    expect(after[0]).toBeCloseTo(before[0], 0);
    expect(after[1]).toBeCloseTo(before[1] - 24, 0);
    expect(after[2]).toBeCloseTo(before[2] + 24, 0);
    await page.locator('#f .pdx-dg-resize-handle').last().dblclick();
    await expect.poll(() => widths(page)).toEqual(before);
});

for (const dir of ['ltr', 'rtl']) {
    test(dir + ' multiple frozen columns share an edge without stacking over each other', async ({ page }) => {
        const start = dir === 'rtl' ? 'right' : 'left';
        const end = dir === 'rtl' ? 'left' : 'right';
        await page.evaluate(dir => { document.documentElement.dir = dir; }, dir);
        const cols = Array.from({ length: 32 }, (_, i) => ({
            field: ['a', 'account.paid', 'c', 'd'][i] ?? 'field' + i,
            header: 'Part ' + i,
            width: 140,
            minWidth: 120,
            frozen: i < 2 ? start : i >= 30 ? end : undefined,
        }));
        await mount(page, JSON.stringify(cols), 720, cols.length);
        const scroller = page.locator('#f .pdx-dg-scroll');
        const metrics = () => scroller.evaluate(el => {
            const view = el.getBoundingClientRect();
            const groups = Array.from(el.querySelectorAll('.pdx-dg-header, .pdx-dg-row')).map(row => {
                const pins = [...row.querySelectorAll('.pdx-dg-frozen-left, .pdx-dg-frozen-right')]
                    .map(cell => cell.getBoundingClientRect()).sort((a, b) => a.left - b.left);
                return pins.map(pin => [Math.round(pin.left - view.left), Math.round(pin.right - view.left)]);
            });
            return { span: el.scrollWidth - el.clientWidth, width: Math.round(view.width), groups };
        });
        for (const fraction of [0, 0.5, 1]) {
            await scroller.evaluate((el, fraction) => { el.scrollLeft = fraction * (el.scrollWidth - el.clientWidth); },
                dir === 'rtl' ? -fraction : fraction);
            const { span, width, groups } = await metrics();
            expect(span).toBeGreaterThan(2500);
            expect(groups).toHaveLength(3);
            for (const pins of groups) {
                expect(pins).toHaveLength(4);
                expect(pins[0][0]).toBe(0);
                expect(pins[0][1]).toBe(pins[1][0]);
                expect(pins[2][1]).toBe(pins[3][0]);
                expect(pins[3][1]).toBe(width);
                expect(pins).toEqual(groups[0]);
            }
        }
    });
}

test('automatic headers keep fractional text widths even when scrollWidth rounds down', async ({ page }) => {
    // Make the advance 47.25px regardless of the platform font. An integer
    // scrollWidth reports no overflow in 47px even when the browser draws an ellipsis.
    const spacing = await page.evaluate(() => {
        const sample = document.createElement('span');
        sample.style.cssText = 'font: 13px monospace; position: absolute; letter-spacing: 0';
        sample.textContent = 'Title';
        document.body.appendChild(sample);
        const width = sample.getBoundingClientRect().width;
        sample.remove();
        return (47.25 - width) / 5;
    });
    await page.addStyleTag({ content: '#f .pdx-dg-th-label { font: 13px monospace; letter-spacing: ' + spacing + 'px; }' });
    await mount(page, JSON.stringify([
        { field: 'a', header: 'Title', width: 'content', frozen: 'left' },
        { field: 'on', header: 'Title', type: 'boolean', width: 80 },
        { field: 'c', header: 'City' },
    ]), 520, 3);
    const freeSpace = await page.locator('#f .pdx-dg-th-label').evaluateAll(labels => labels.slice(0, 2).map(label => {
        const range = document.createRange();
        range.selectNodeContents(label);
        return label.getBoundingClientRect().width - range.getBoundingClientRect().width;
    }));
    expect(Math.min(...freeSpace)).toBeGreaterThanOrEqual(0);
});

for (const dir of ['ltr', 'rtl']) {
    test(dir + ' flex: frozen columns resize from the centre without covering it', async ({ page }) => {
        await page.evaluate(dir => { document.documentElement.dir = dir; }, dir);
        const start = dir === 'rtl' ? 'right' : 'left';
        const end = dir === 'rtl' ? 'left' : 'right';
        const columns = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((field, i) => ({
            field, width: 120, minWidth: 120, frozen: i < 2 ? start : i >= 6 ? end : undefined,
        }));
        await mount(page, JSON.stringify(columns), 760, columns.length, 'flex');
        const grid = page.locator('#f .pdx-dg-scroll');
        const handles = grid.locator('.pdx-dg-resize-handle');
        await grid.evaluate((el, sign) => { el.scrollLeft = sign * 80; }, dir === 'ltr' ? 1 : -1);
        const sign = dir === 'ltr' ? -1 : 1;
        const before = await widths(page);
        const grip = handles.last();
        const edge = (await grip.boundingBox())!;
        const label = (await grid.locator('.pdx-dg-th').last().boundingBox())!;
        expect(dir === 'ltr' ? edge.x - label.x : label.x + label.width - edge.x - edge.width).toBeCloseTo(0, 0);
        await grip.hover();
        await page.mouse.down();
        await page.mouse.move(edge.x + edge.width / 2 + sign * 75, edge.y + edge.height / 2, { steps: 4 });
        await expect.poll(async () => (await grip.boundingBox())!.x - edge.x).toBeCloseTo(sign * 75, 0);
        await page.mouse.up();
        const after = await widths(page);
        expect(after.slice(0, -1)).toEqual(before.slice(0, -1));
        expect(after[7] - before[7]).toBeCloseTo(75, 0);
        await grip.dblclick();
        await expect.poll(() => widths(page)).toEqual(before);
        // Growing the opposite bank must leave at least one moving column visible.
        await drag(page, 1, -sign * 360);
        const final = await widths(page);
        expect(final[1]).toBeGreaterThan(before[1] + 90);
        const fixed = final[0] + final[1] + final[6] + final[7];
        expect(await grid.evaluate(el => el.clientWidth) - fixed).toBeGreaterThanOrEqual(120);
        const rows = await grid.locator('.pdx-dg-row').first().locator('[role=gridcell]').evaluateAll(cells =>
            cells.map(el => el.getBoundingClientRect().width));
        expect(rows).toEqual(final);
    });
}
