// A filter chip says the values as the column says them (#1957).
//
// An `in` filter's value is a list: written with `String()` it read «open,waiting», the stored codes
// joined with a bare comma, where the column's options say «Open» and «Waiting».
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/data-grid/pdx-data-grid.pdx';

type Grid = HTMLElement & Record<string, any>;

const ROWS = [
    { id: 1, status: 'open', done: true },
    { id: 2, status: 'waiting', done: false },
    { id: 3, status: 'closed', done: false },
];
const STATUS = [{ label: 'Open', value: 'open' }, { label: 'Waiting', value: 'waiting' }, { label: 'Closed', value: 'closed' }];

async function mount(columns: unknown[]): Promise<Grid> {
    const el = document.createElement('pdx-data-grid') as Grid;
    el.setAttribute('show-toolbar', '');
    el.columns = columns;
    el.data = ROWS;
    document.body.appendChild(el);
    await el.whenReady();
    await tick(30);
    return el;
}

const chipText = (el: Grid) => el.querySelector<HTMLElement>('.pdx-dg-toolbar-chip-filter')?.textContent ?? '';

beforeEach(cleanup);

describe('filter chip labels', () => {
    it('a list of values reads each option label, joined', async () => {
        const el = await mount([{ field: 'status', header: 'Status', filterOptions: STATUS, filterMultiple: true }]);
        el.grid.source.setFilter([{ field: 'status', operator: 'in', value: ['open', 'waiting'] }]);
        await tick(40);
        expect(chipText(el)).toContain('Open, Waiting');
        expect(chipText(el)).not.toContain('open,waiting');
    });

    it('a list of values goes through the column format one value at a time', async () => {
        const format = (v: unknown) => `#${String(v).toUpperCase()}`;
        const el = await mount([{ field: 'status', header: 'Status', format }]);
        el.grid.source.setFilter([{ field: 'status', operator: 'in', value: ['open', 'closed'] }]);
        await tick(40);
        expect(chipText(el)).toContain('#OPEN, #CLOSED');
    });

    it('one value reads its option label when the column has options and no format', async () => {
        const el = await mount([{ field: 'status', header: 'Status', filterOptions: STATUS }]);
        el.grid.source.setFilter([{ field: 'status', operator: 'eq', value: 'waiting' }]);
        await tick(40);
        expect(chipText(el)).toContain('"Waiting"');
    });

    it('a boolean reads yes or no, as a group row does', async () => {
        const el = await mount([{ field: 'done', header: 'Done', type: 'boolean' }]);
        el.grid.source.setFilter([{ field: 'done', operator: 'eq', value: true }]);
        await tick(40);
        expect(chipText(el)).not.toContain('"true"');
    });
});
