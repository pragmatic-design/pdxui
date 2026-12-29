// pdx-data-grid's "select all" says what it selected (#1917).
//
// The header checkbox selects the rows on screen: on a paginated source that is one page, and a user
// who believes every row is selected runs a bulk action on a page of them. After the header checkbox
// the grid says so, inside the grid, in a polite status: "2 selected on this page. Select all 5". That
// action selects every row the source matches (its `getAllIds()`), and the message then reads "All 5
// selected. Clear selection".

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import { createDataSource } from '@pdxui/core';
import '../../src/data-grid/pdx-data-grid.pdx';

interface Row extends Record<string, unknown> { id: number; name: string }

const ROWS: Row[] = [1, 2, 3, 4, 5].map((id) => ({ id, name: `Row ${id}` }));
const COLUMNS = [{ field: 'name', header: 'Name' }];

type Grid = HTMLElement & { columns: unknown; source: unknown; selection: string; getSelectedIds(): unknown[] };

async function mountGrid(pageSize: number) {
    const source = createDataSource<Row>({ data: ROWS.map((r) => ({ ...r })), pageSize, selection: { mode: 'multiple' } });
    const el = document.createElement('pdx-data-grid') as Grid;
    el.columns = COLUMNS;
    el.source = source;
    el.selection = 'multiple';
    document.body.appendChild(el);
    await tick(40);
    return { el, source };
}

const headerBox = (el: Element) => el.querySelector<HTMLInputElement>('.pdx-dg-header input[type="checkbox"]');
const scope = (el: Element) => el.querySelector<HTMLElement>('[data-part="select-scope"]');
const shown = (part: HTMLElement | null) => part !== null && !part.hidden;
const scopeButton = (el: Element) => scope(el)!.querySelector<HTMLButtonElement>('button')!;
// The message is drawn by a chunk loaded the first time there is something to say: wait for what it draws.
const until = (check: () => void) => vi.waitFor(check, { timeout: 2000 });
const saysPage = (el: Element) => until(() => expect(scope(el)?.querySelector('button')?.textContent?.trim()).toBe('Select all 5'));
const saysAll = (el: Element) => until(() => expect(scope(el)?.querySelector('button')?.textContent?.trim()).toBe('Clear selection'));
const saysNothing = (el: Element) => until(() => expect(shown(scope(el))).toBe(false));

async function pendingSelection() {
    const { el, source } = await mountGrid(2);
    headerBox(el)!.click();
    await saysPage(el);
    let resolve!: (ids: number[]) => void;
    let reject!: (error: Error) => void;
    const pending = new Promise<number[]>((yes, no) => { resolve = yes; reject = no; });
    const read = vi.spyOn(source, 'getAllIds').mockReturnValueOnce(pending);
    const changed = vi.fn();
    const failed = vi.fn();
    el.addEventListener('pdx-selection-change', changed);
    el.addEventListener('pdx-load-error', failed);
    scopeButton(el).click();
    expect(read).toHaveBeenCalledOnce();
    async function finish() {
        resolve(ROWS.map(row => row.id));
        await pending;
    }
    return { el, source, read, changed, failed, finish, reject };
}

describe('pdx-data-grid select-all scope', () => {
    beforeEach(cleanup);

    it.each(['deselect', 'page', 'unmount'])('aborts the all-ids transport on %s', async change => {
        const { el, source, read, finish } = await pendingSelection();
        const signal = read.mock.calls[0][0];
        if (change === 'deselect') headerBox(el)!.click();
        if (change === 'page') source.setPage(2);
        if (change === 'unmount') el.remove();
        await until(() => expect(signal?.aborted).toBe(true));
        await finish();
    });

    it('does not undo a manual deselection while all matching ids are loading', async () => {
        const { el, source, changed, finish } = await pendingSelection();
        el.querySelector<HTMLInputElement>('.pdx-dg-row .pdx-dg-checkbox input')!.click();
        await finish();
        expect(el.getSelectedIds()).toEqual([2]);
        expect([...source.selected()]).toEqual([2]);
        expect(changed).toHaveBeenCalledOnce();
    });

    it.each(['filter', 'search', 'fields', 'page', 'unmount'])('ignores a late reply after %s', async change => {
        const { el, source, changed, finish } = await pendingSelection();
        if (change === 'filter') source.setFilter([{ field: 'id', operator: 'gt', value: 2 }]);
        if (change === 'search') source.setSearch('3', ['name']);
        if (change === 'fields') {
            source.setSearch('row', ['name']);
            source.setSearch('', []);
        }
        if (change === 'page') source.setPage(2);
        if (change === 'unmount') el.remove();
        await finish();
        expect(changed).not.toHaveBeenCalled();
        expect(source.selectedCount()).toBeLessThanOrEqual(2);
    });

    it('never applies an old selection to a replacement source', async () => {
        const { el, finish } = await pendingSelection();
        const next = createDataSource<Row>({ data: [{ id: 8, name: 'Other' }], selection: { mode: 'multiple' } });
        el.source = next;
        await until(() => expect(el.textContent).toContain('Other'));
        await finish();
        expect(next.selectedCount()).toBe(0);
        expect(el.getSelectedIds()).toEqual([]);
    });

    it('shares one request across repeated clicks and can retry a reported read failure', async () => {
        const { el, read, failed, reject, source } = await pendingSelection();
        scopeButton(el).click();
        expect(read).toHaveBeenCalledOnce();
        const error = new Error('offline');
        reject(error);
        await until(() => expect(failed).toHaveBeenCalledOnce());
        expect(failed.mock.calls[0][0].detail.error).toBe(error);
        expect(scope(el)!.textContent).toContain('The data could not be loaded.');
        expect(source.selectedCount()).toBe(2);
        scopeButton(el).click();
        await saysAll(el);
        expect(read).toHaveBeenCalledTimes(2);
    });

    it('after the header checkbox, says it selected the page and offers every row', async () => {
        const { el } = await mountGrid(2);
        expect(headerBox(el), 'no header checkbox').not.toBeNull();
        headerBox(el)!.click();
        await saysPage(el);

        expect(shown(scope(el)), 'no scope message after selecting a page').toBe(true);
        expect(scope(el)!.getAttribute('role')).toBe('status');
        expect(scope(el)!.textContent).toContain('2 selected on this page.');
        expect(scopeButton(el).textContent!.trim()).toBe('Select all 5');
    });

    it('"Select all 5" selects every row of the source, and the message says so', async () => {
        const { el, source } = await mountGrid(2);
        headerBox(el)!.click();
        await saysPage(el);

        scopeButton(el).click();
        await saysAll(el);

        expect(source.selectedCount(), 'the source does not hold every row').toBe(5);
        expect(el.getSelectedIds().length, 'the grid does not hold every row').toBe(5);
        expect(scope(el)!.textContent).toContain('All 5 selected.');
        expect(scopeButton(el).textContent!.trim()).toBe('Clear selection');
    });

    it('"Clear selection" clears it, and the message goes', async () => {
        const { el, source } = await mountGrid(2);
        headerBox(el)!.click();
        await saysPage(el);
        scopeButton(el).click();
        await saysAll(el);

        scopeButton(el).click();
        await saysNothing(el);

        expect(source.selectedCount()).toBe(0);
        expect(shown(scope(el)), 'the message stays with nothing selected').toBe(false);
    });

    it('a row unticked by hand drops the message: the selection is no longer "the page"', async () => {
        const { el } = await mountGrid(2);
        headerBox(el)!.click();
        await saysPage(el);
        el.querySelector<HTMLInputElement>('.pdx-dg-row .pdx-dg-checkbox input')!.click();
        await saysNothing(el);

        expect(shown(scope(el))).toBe(false);
    });

    it('the focus stays on the action, and Clear selection hands it to the header checkbox', async () => {
        const { el } = await mountGrid(2);
        headerBox(el)!.click();
        await saysPage(el);

        scopeButton(el).focus();
        scopeButton(el).click();
        await saysAll(el);
        expect(document.activeElement, `the focus is on ${document.activeElement?.tagName} after Select all`).toBe(scopeButton(el));

        scopeButton(el).click();
        await saysNothing(el);
        expect(document.activeElement, `the focus is on ${document.activeElement?.tagName} after Clear selection`).toBe(headerBox(el));
    });

    it('control: a source whose rows are all on screen has nothing more to offer', async () => {
        const { el } = await mountGrid(0);
        headerBox(el)!.click();
        await tick(40);

        expect(el.getSelectedIds().length).toBe(5);
        expect(shown(scope(el))).toBe(false);
    });
});
