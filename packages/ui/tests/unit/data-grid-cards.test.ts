// pdx-data-grid's card layout (#1614): below a width of its own, the same rows drawn as cards.
//
// A card is a row restyled, so each cell says what it is: the grid writes its column's header on it as
// `data-label`, which the card draws before the value. A card has no header to sort from, so with
// `mobile-layout="cards"` the grid offers a «Sort» menu of its sortable columns, each ascending and
// descending. Whether the grid IS narrow enough is measured in a browser (the certification scenario);
// here, what the grid writes and offers.
import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/data-grid/pdx-data-grid.pdx';
import '../../src/pagination/pdx-pagination.pdx';

type Grid = HTMLElement & Record<string, unknown> & { grid: { sortState(): { field: string; dir: string }[] } };

const ROWS = [
    { id: 1, name: 'Ada', city: 'Torino', total: 120 },
    { id: 2, name: 'Grace', city: 'Milano', total: 80 },
];
const COLS = [
    { field: 'name', header: 'Name' },
    { field: 'city', header: 'City', sortable: false },
    { field: 'total', header: 'Total', type: 'number' },
];

async function mountGrid(props: Record<string, unknown> = {}): Promise<Grid> {
    const el = document.createElement('pdx-data-grid') as Grid;
    el.data = ROWS;
    el.columns = COLS;
    for (const [k, v] of Object.entries(props)) el[k] = v;
    document.body.appendChild(el);
    await tick(40);
    await vi.waitFor(() => expect(el.querySelector('.pdx-dg-body [role="gridcell"]')).not.toBeNull());
    return el;
}

const sortButton = (el: Element) => el.querySelector('button.pdx-dg-sort-menu-btn') as HTMLButtonElement | null;
const menuItems = () => [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((i) => i.textContent?.trim());

beforeAll(() => import('../../src/data-grid/grid-menu'));
beforeEach(cleanup);

describe('data-grid cards', () => {
    it('every body cell carries its column\'s header as data-label', async () => {
        const el = await mountGrid();
        const cells = [...el.querySelectorAll('.pdx-dg-body [role="gridcell"][data-field]')];
        expect(cells.length).toBe(ROWS.length * COLS.length);
        for (const cell of cells) {
            const col = COLS.find((c) => c.field === cell.getAttribute('data-field'))!;
            expect(cell.getAttribute('data-label')).toBe(col.header);
        }
    });

    it('the virtual rows carry data-label too', async () => {
        const el = await mountGrid({ virtualScroll: true });
        const cell = el.querySelector('.pdx-dg-body [role="gridcell"][data-field="total"]');
        expect(cell?.getAttribute('data-label')).toBe('Total');
    });

    it('a table grid offers no sort menu', async () => {
        const el = await mountGrid({ showToolbar: true });
        expect(sortButton(el)).toBeNull();
    });

    it('with mobile-layout="cards", a Sort menu lists the sortable columns, ascending and descending', async () => {
        const el = await mountGrid({ mobileLayout: 'cards' });
        const btn = sortButton(el)!;
        expect(btn, 'no sort button').not.toBeNull();
        expect(btn.getAttribute('aria-haspopup')).toBe('menu');
        expect(btn.textContent?.trim()).toBe('Sort');
        btn.click();
        await tick();
        // City is not sortable: it is not offered.
        expect(menuItems()).toEqual(['Name, Ascending', 'Name, Descending', 'Total, Ascending', 'Total, Descending']);
    });

    it('choosing an entry sorts the grid by it', async () => {
        const el = await mountGrid({ mobileLayout: 'cards', showToolbar: true });
        sortButton(el)!.click();
        await tick();
        const item = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')]
            .find((i) => i.textContent?.trim() === 'Total, Descending') as HTMLElement;
        item.click();
        await tick();
        expect(el.grid.sortState()).toEqual([{ field: 'total', dir: 'desc' }]);
    });
});
