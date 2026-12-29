// The inline filter row honours `filterMultiple: false` (#1957).
//
// Its enum editor was always a multiple select sending `in`: a column that takes one value got a
// list, and an API that reads one value per field got an operator it may not know.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/data-grid/pdx-data-grid.pdx';

type Grid = HTMLElement & Record<string, any>;
type Select = HTMLElement & { multiple: boolean; value: unknown };

const ROWS = [
    { id: 1, status: 'open' },
    { id: 2, status: 'waiting' },
    { id: 3, status: 'closed' },
];
const STATUS = [{ label: 'Open', value: 'open' }, { label: 'Waiting', value: 'waiting' }, { label: 'Closed', value: 'closed' }, { label: 'All', value: 'all' }];

async function mount(filterMultiple?: boolean): Promise<Grid> {
    const el = document.createElement('pdx-data-grid') as Grid;
    el.columns = [{ field: 'status', header: 'Status', filterOptions: STATUS, filterMultiple }];
    el.data = ROWS;
    el.filterable = true;
    document.body.appendChild(el);
    await tick(40);
    await tick(20);
    return el;
}

async function filterSelect(el: Grid): Promise<Select> {
    const find = () => el.querySelector<Select>('.pdx-dg-filter-row pdx-select');
    await vi.waitFor(() => expect(find(), 'no select in the filter row').toBeTruthy(), { timeout: 3000 });
    await customElements.whenDefined('pdx-select');
    await tick(20);
    return find()!;
}

function choose(sel: Select, value: unknown): void {
    sel.value = value;
    sel.dispatchEvent(new CustomEvent('value-change', { detail: { value } }));
}

beforeEach(cleanup);

describe('inline enum filter', () => {
    it('with filterMultiple: false, one value and the operator eq', async () => {
        const el = await mount(false);
        const sel = await filterSelect(el);
        expect(sel.multiple, 'a single-value column got a multiple select').toBe(false);
        choose(sel, 'waiting');
        await tick(40);
        expect(el.grid.source.filter()).toEqual([{ field: 'status', operator: 'eq', value: 'waiting' }]);
    });

    it('cleared, the single filter is gone', async () => {
        const el = await mount(false);
        const sel = await filterSelect(el);
        choose(sel, 'waiting');
        await tick(40);
        choose(sel, null);
        await tick(40);
        expect(el.grid.source.filter()).toEqual([]);
    });

    it('by default, a list and the operator in, as before', async () => {
        const el = await mount();
        const sel = await filterSelect(el);
        expect(sel.multiple).toBe(true);
        choose(sel, ['open', 'closed']);
        await tick(40);
        expect(el.grid.source.filter()).toEqual([{ field: 'status', operator: 'in', value: ['open', 'closed'] }]);
    });
});

it('retains the scalar types of lookup keys even on numeric columns', async () => {
    const el = document.createElement('pdx-data-grid') as Grid;
    el.columns = [{ field: 'id', type: 'number', filterOptions: [
        { label: 'Number', value: 1 }, { label: 'Text', value: '1' }, { label: 'Zero', value: 0 },
    ] }];
    el.data = ROWS;
    el.filterable = true;
    document.body.appendChild(el);
    const sel = await filterSelect(el) as Select & { options: { value: string }[] };
    const keys = sel.options.map(o => o.value);
    expect(new Set(keys).size).toBe(3);
    choose(sel, keys);
    await tick(40);
    expect(el.grid.source.filter()).toEqual([{ field: 'id', operator: 'in', value: [1, '1', 0] }]);
});

it('treats a literal "all" as a lookup key', async () => {
    const el = await mount(false);
    choose(await filterSelect(el), 'all');
    await tick(40);
    expect(el.grid.source.filter()).toEqual([{ field: 'status', operator: 'eq', value: 'all' }]);
});
