// A column's least width measured from its content is applied to the cells already drawn (#1493).
//
// After every render the grid measures what a column cuts and raises its least width
// (`grid.fitMinWidth`). That changes `columns()`, and the grid's effect rebuilt the header and every
// row for it: a second full render right after the first paint, and a row a reader (or a test) held
// left the document — the showcase's customers spec read `cursor: ""` off a detached cell. Only the
// least widths changed, so only `min-width` on the cells changes.
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/data-grid/pdx-data-grid.pdx';

type Grid = HTMLElement & Record<string, any>;

const PEOPLE = [{ id: 1, name: 'Ada', city: 'Torino' }, { id: 2, name: 'Bob', city: 'Milano' }];
const COLS = [
    { field: 'name', header: 'Name' },
    { field: 'city', header: 'City' },
];

async function mountGrid(): Promise<Grid> {
    const el = document.createElement('pdx-data-grid') as Grid;
    el.columns = COLS;
    el.data = PEOPLE;
    document.body.appendChild(el);
    await tick(40);
    await tick(20);
    return el;
}

beforeEach(cleanup);

describe('a measured least width', () => {
    it('is applied to the drawn cells, and the rows and the header stay the same nodes', async () => {
        const el = await mountGrid();
        const row = el.querySelector('.pdx-dg-body [role="row"]')!;
        const header = el.querySelector('[role="columnheader"][data-field="name"]')!;
        expect(row, 'the grid drew a row').not.toBeNull();

        el.grid.fitMinWidth('name', 180);
        await tick(40);
        await tick(20);

        expect(row.isConnected, 'the row was rebuilt for a least width').toBe(true);
        expect(header.isConnected, 'the header was rebuilt for a least width').toBe(true);
        expect((header as HTMLElement).style.minWidth).toBe('180px');
        const cell = row.querySelector<HTMLElement>('[role="gridcell"][data-field="name"]')!;
        expect(cell.style.minWidth).toBe('180px');
    });

    it('a resize updates both the existing header and its cells', async () => {
        const el = await mountGrid();
        const header = el.querySelector('[role="columnheader"][data-field="name"]')!;
        const cell = el.querySelector<HTMLElement>('[role="gridcell"][data-field="name"]')!;
        el.grid.resize('name', 240);
        await tick(40);
        await tick(20);
        const now = el.querySelector<HTMLElement>('[role="columnheader"][data-field="name"]')!;
        expect(now.style.width).toBe('240px');
        expect(now).toBe(header);
        expect(cell.isConnected).toBe(true);
        expect(cell.style.width).toBe('240px');
    });
});
