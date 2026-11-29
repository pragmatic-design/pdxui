// pdx-data-grid draws each selection mode as what it is (#1526).
//
// `selection="single"` drew a checkbox per row, as `multiple` does: a column of checkboxes says "pick
// any number", and choosing a second row unchecked the first, which a checkbox never does. Single
// selection draws a radio per row now, one name per grid, and no select-all; multiple keeps its
// checkboxes and says `aria-multiselectable="true"`; every row says whether it is selected.
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/data-grid/pdx-data-grid.pdx';

const ROWS = [{ id: 1, name: 'Ada' }, { id: 2, name: 'Grace' }, { id: 3, name: 'Katherine' }];
const frame = () => new Promise((r) => requestAnimationFrame(() => r(undefined)));
const settle = async () => { await tick(20); await frame(); await frame(); await tick(20); };

async function mount(selection: string): Promise<HTMLElement> {
    const grid = document.createElement('pdx-data-grid') as HTMLElement & Record<string, unknown>;
    grid.setAttribute('selection', selection);
    grid.columns = [{ field: 'name', header: 'Name' }];
    grid.data = ROWS.map((r) => ({ ...r }));
    document.body.appendChild(grid);
    await settle();
    await settle();
    return grid;
}

const inputs = (grid: Element) => [...grid.querySelectorAll<HTMLInputElement>('.pdx-dg-body .pdx-dg-checkbox input')];
const rows = (grid: Element) => [...grid.querySelectorAll('.pdx-dg-body [role="row"]')];

beforeEach(cleanup);

describe('selection="single"', () => {
    it('draws a radio per row, one name for the grid, and no select-all', async () => {
        const grid = await mount('single');
        const boxes = inputs(grid);
        expect(boxes.length).toBe(3);
        expect(boxes.every((b) => b.type === 'radio')).toBe(true);
        expect(new Set(boxes.map((b) => b.name)).size).toBe(1);
        expect(boxes[0].name).not.toBe('');
        expect(grid.querySelector('.pdx-dg-header .pdx-dg-checkbox input')).toBeNull();
    });

    it('the grid allows one: no aria-multiselectable, and choosing row 2 leaves row 1 unselected', async () => {
        const grid = await mount('single');
        expect(grid.querySelector('[role="grid"]')!.hasAttribute('aria-multiselectable')).toBe(false);
        inputs(grid)[0].click();
        await settle();
        inputs(grid)[1].click();
        await settle();
        expect(rows(grid).map((r) => r.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false']);
        expect(inputs(grid).map((b) => b.checked)).toEqual([false, true, false]);
    });

    it('two single-selection grids do not share a radio group', async () => {
        await mount('single');
        const second = document.createElement('div');
        document.body.appendChild(second);
        const grid2 = document.createElement('pdx-data-grid') as HTMLElement & Record<string, unknown>;
        grid2.setAttribute('selection', 'single');
        grid2.columns = [{ field: 'name', header: 'Name' }];
        grid2.data = ROWS.map((r) => ({ ...r }));
        second.appendChild(grid2);
        await settle();
        await settle();
        const [first, other] = [...document.querySelectorAll('pdx-data-grid')];
        expect(inputs(first)[0].name).not.toBe(inputs(other)[0].name);
    });
});

describe('selection="multiple"', () => {
    it('keeps its checkboxes and a select-all, and says aria-multiselectable', async () => {
        const grid = await mount('multiple');
        expect(inputs(grid).every((b) => b.type === 'checkbox')).toBe(true);
        expect(grid.querySelector('.pdx-dg-header .pdx-dg-checkbox input')).not.toBeNull();
        expect(grid.querySelector('[role="grid"]')!.getAttribute('aria-multiselectable')).toBe('true');
        expect(rows(grid).every((r) => r.getAttribute('aria-selected') === 'false')).toBe(true);
    });
});
