// Rows pinned to the top and bottom of a pdx-data-grid (#1707): a totals row the app computes, a
// "current user" row. They are drawn outside the body, in a row group of their own, and take no part
// in sort, filter, paging or selection; the keyboard walks from them into the body and on.

import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, tick } from './helpers';
import { createDataSource } from '@pdxui/core';
import '../../src/data-grid/pdx-data-grid.pdx';

interface Row extends Record<string, unknown> { id: number; name: string; qty: number }

const ROWS: Row[] = [
    { id: 1, name: 'Bolts', qty: 30 },
    { id: 2, name: 'Anchors', qty: 10 },
    { id: 3, name: 'Clamps', qty: 20 },
];
const COLUMNS = [
    { field: 'name', header: 'Name', sortable: true },
    { field: 'qty', header: 'Quantity', type: 'number' },
];

type Grid = HTMLElement & Record<string, unknown>;

async function mount(extra: Record<string, unknown> = {}): Promise<Grid> {
    const el = document.createElement('pdx-data-grid') as Grid;
    el.columns = COLUMNS;
    el.source = createDataSource<Row>({ data: ROWS.map(r => ({ ...r })), pageSize: 0 });
    el.pinnedTop = [{ id: 'me', name: 'My order', qty: 5 }];
    el.pinnedBottom = [{ id: 'total', name: 'Total', qty: 60 }];
    Object.assign(el, extra);
    document.body.appendChild(el);
    await tick(40);
    await tick(20);
    return el;
}

const texts = (rows: Iterable<Element>) =>
    [...rows].map(r => r.querySelector('[data-field="name"]')?.textContent?.trim());

describe('pdx-data-grid: pinned rows (#1707)', () => {
    afterEach(() => cleanup());

    it('draws them outside the body, in a named row group above and below it', async () => {
        const el = await mount();
        const top = el.querySelector('.pdx-dg-pinned-top')!;
        const body = el.querySelector('.pdx-dg-body')!;
        const bottom = el.querySelector('.pdx-dg-pinned-bottom')!;
        expect(top, 'no top section').toBeTruthy();
        expect(bottom, 'no bottom section').toBeTruthy();
        expect(top.getAttribute('role')).toBe('rowgroup');
        expect(bottom.getAttribute('role')).toBe('rowgroup');
        expect(top.getAttribute('aria-label')).toBeTruthy();
        expect(bottom.getAttribute('aria-label')).toBeTruthy();
        expect(body.contains(top) || body.contains(bottom)).toBe(false);
        // Document order: top, body, bottom.
        expect(top.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(body.compareDocumentPosition(bottom) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(texts(top.querySelectorAll('[role="row"]'))).toEqual(['My order']);
        expect(texts(bottom.querySelectorAll('[role="row"]'))).toEqual(['Total']);
        expect(texts(body.querySelectorAll('[role="row"]'))).toEqual(['Bolts', 'Anchors', 'Clamps']);
    });

    it('a pinned row has a cell per column, with the column\'s width', async () => {
        const el = await mount();
        const bodyCells = [...el.querySelectorAll<HTMLElement>('.pdx-dg-body [role="row"]:first-child [role="gridcell"]')];
        const pinnedCells = [...el.querySelectorAll<HTMLElement>('.pdx-dg-pinned-top [role="row"] [role="gridcell"]')];
        expect(pinnedCells.map(c => c.dataset.field)).toEqual(bodyCells.map(c => c.dataset.field));
        expect(pinnedCells.map(c => c.style.width)).toEqual(bodyCells.map(c => c.style.width));
    });

    it('sorting the body does not move them', async () => {
        const el = await mount();
        (el.source as { setSort(s: unknown): void }).setSort([{ field: 'name', dir: 'asc' }]);
        await tick(40);
        await tick(20);
        expect(texts(el.querySelectorAll('.pdx-dg-body [role="row"]'))).toEqual(['Anchors', 'Bolts', 'Clamps']);
        expect(texts(el.querySelectorAll('.pdx-dg-pinned-top [role="row"]'))).toEqual(['My order']);
        expect(texts(el.querySelectorAll('.pdx-dg-pinned-bottom [role="row"]'))).toEqual(['Total']);
    });

    it('a filter does not hide them, and they are not counted as data', async () => {
        const el = await mount();
        (el.source as { setFilter(f: unknown): void }).setFilter([{ field: 'name', operator: 'eq', value: 'Bolts' }]);
        await tick(40);
        await tick(20);
        expect(texts(el.querySelectorAll('.pdx-dg-body [role="row"]'))).toEqual(['Bolts']);
        expect(texts(el.querySelectorAll('.pdx-dg-pinned-top [role="row"]'))).toEqual(['My order']);
        // header (1) + pinned top (1) + one data row + pinned bottom (1)
        expect(el.querySelector('[role="grid"]')!.getAttribute('aria-rowcount')).toBe('4');
    });

    it('Arrow Down goes from the last pinned-top row into the first body row, and on to the pinned bottom', async () => {
        const el = await mount();
        const pinnedCell = el.querySelector<HTMLElement>('.pdx-dg-pinned-top [role="row"] [data-field="name"]')!;
        pinnedCell.focus();
        pinnedCell.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
        await tick(10);
        expect((document.activeElement as HTMLElement).closest('[role="row"]')?.getAttribute('data-row-id')).toBe('1');
        const lastBody = el.querySelector<HTMLElement>('.pdx-dg-body [data-row-id="3"] [data-field="name"]')!;
        lastBody.focus();
        lastBody.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
        await tick(10);
        expect((document.activeElement as HTMLElement).closest('.pdx-dg-pinned-bottom'), 'focus did not reach the pinned bottom').toBeTruthy();
    });

    it('takes no part in selection: no checkbox, no aria-selected', async () => {
        const el = await mount({ selection: 'multiple' });
        const pinned = el.querySelector('.pdx-dg-pinned-top [role="row"]')!;
        expect(pinned.hasAttribute('aria-selected')).toBe(false);
        expect(pinned.querySelector('input[type="checkbox"]')).toBeNull();
        // The leading cell is there, empty, so the columns stay aligned with the body's.
        expect(pinned.firstElementChild?.classList.contains('pdx-dg-checkbox')).toBe(true);
    });

    it('a pinned row is not editable', async () => {
        const el = await mount({ editable: true });
        el.querySelector<HTMLElement>('.pdx-dg-pinned-top [data-field="name"]')!
            .dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        await tick(30);
        expect(el.querySelector('.pdx-dg-cell-editing')).toBeNull();
    });

    it('new pinned rows are drawn without rebuilding the body', async () => {
        const el = await mount();
        const body = el.querySelector('.pdx-dg-body');
        el.pinnedBottom = [{ id: 'total', name: 'Total', qty: 61 }, { id: 'avg', name: 'Average', qty: 20 }];
        await tick(40);
        expect(texts(el.querySelectorAll('.pdx-dg-pinned-bottom [role="row"]'))).toEqual(['Total', 'Average']);
        expect(el.querySelector('.pdx-dg-body')).toBe(body);
        el.pinnedTop = [];
        await tick(40);
        expect(el.querySelector('.pdx-dg-pinned-top')).toBeNull();
    });
});
