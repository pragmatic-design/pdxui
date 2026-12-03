// pdx-data-grid aligns a number or currency column right when the column says nothing: the digits of
// different magnitudes line up. A boolean is centred, every other type stays left, and an explicit
// `align` always wins. Core resolves it once (`defaultAlign`, in useDataGrid's resolved columns), and
// the header, the cells, the summary row and the virtual rows read that one value.
//
// A guard (#1613): the issue took the default to be missing. It was there, and no test held it.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/data-grid/pdx-data-grid.pdx';
import '../../src/pagination/pdx-pagination.pdx';

type Grid = HTMLElement & Record<string, unknown>;

const ROWS = [
    { id: 1, total: 1200.5, qty: 3, due: '2026-12-01', paid: true },
    { id: 2, total: 80, qty: 12, due: '2026-12-15', paid: false },
];
const COLS = [
    { field: 'total', header: 'Total', type: 'currency', currency: 'EUR', aggregate: 'sum' },
    { field: 'qty', header: 'Qty', type: 'number', align: 'left' },
    { field: 'due', header: 'Due', type: 'date' },
    { field: 'paid', header: 'Paid', type: 'boolean' },
];

async function mountGrid(props: Record<string, unknown> = {}): Promise<Grid> {
    const el = document.createElement('pdx-data-grid') as Grid;
    el.data = ROWS;
    el.columns = COLS;
    for (const [k, v] of Object.entries(props)) el[k] = v;
    document.body.appendChild(el);
    await tick(40);
    // The rows come after the header: the body is drawn once the source has answered.
    await vi.waitFor(() => expect(el.querySelector('.pdx-dg-body [role="gridcell"][data-field="total"]')).not.toBeNull());
    return el;
}

/** The alignment classes of the header, a body cell and the summary cell of `field`. */
function aligned(el: Element, field: string): Record<'header' | 'cell' | 'summary', string> {
    const cls = (node: Element | null) => {
        if (!node) return 'missing';
        if (node.classList.contains('pdx-dg-td-right')) return 'right';
        if (node.classList.contains('pdx-dg-td-center')) return 'center';
        return 'left';
    };
    return {
        header: cls(el.querySelector(`[role="columnheader"][data-field="${field}"]`)),
        cell: cls(el.querySelector(`.pdx-dg-body [role="gridcell"][data-field="${field}"]`)),
        summary: cls(el.querySelector(`.pdx-dg-summary-cell[data-field="${field}"]`)),
    };
}

describe('data-grid column alignment by type', () => {
    beforeEach(cleanup);

    it('a currency column with no align is right-aligned in its header, cells and summary', async () => {
        const el = await mountGrid();
        expect(aligned(el, 'total')).toEqual({ header: 'right', cell: 'right', summary: 'right' });
    });

    it('a number column with align: left stays left', async () => {
        const el = await mountGrid();
        expect(aligned(el, 'qty')).toEqual({ header: 'left', cell: 'left', summary: 'left' });
    });

    it('a date column with no align stays left', async () => {
        const el = await mountGrid();
        expect(aligned(el, 'due')).toEqual({ header: 'left', cell: 'left', summary: 'left' });
    });

    it('a boolean column with no align is centred', async () => {
        const el = await mountGrid();
        expect(aligned(el, 'paid')).toEqual({ header: 'center', cell: 'center', summary: 'center' });
    });

    it('the virtual rows align as the plain ones do', async () => {
        const el = await mountGrid({ virtualScroll: true });
        expect(aligned(el, 'total').cell).toBe('right');
        expect(aligned(el, 'qty').cell).toBe('left');
        expect(aligned(el, 'due').cell).toBe('left');
    });
});
