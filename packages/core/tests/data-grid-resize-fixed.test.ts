// A column the reader resizes becomes fixed; the others keep their flex (#1493).
//
// The grid fills its width: when every visible column is fixed, each takes a flex-grow in proportion to
// its width, and so did a column the reader had just dragged — its width was a basis the free room was
// shared out on again, and the drag did not follow the pointer. A column with an explicit `flex` kept it
// after a resize, too. A resized column is fixed now, out of that share, saved as such and restored by a
// reload; resetting its width returns it to auto.
import { describe, it, expect } from 'vitest';
import { useDataGrid } from '../src/data/data-grid';

const DATA = [{ id: 1, n: 1, when: '2022-03-15', on: true, role: 'a' }];
const TYPED = [
    { field: 'n', type: 'number' as const },
    { field: 'when', type: 'date' as const },
    { field: 'on', type: 'boolean' as const },
    { field: 'role', type: 'enum' as const },
];

const col = (grid: ReturnType<typeof useDataGrid>, field: string) => grid.columns().find((c) => c.field === field)!;

describe('a resized column is fixed', () => {
    it('among typed columns: the resized one has no flex, the others still share the room', () => {
        const grid = useDataGrid({ source: DATA, columns: TYPED });
        expect(col(grid, 'n').flex).toBeGreaterThan(0);
        grid.resize('n', 100);
        expect(col(grid, 'n').flex).toBe(0);
        expect(col(grid, 'n').width).toBe(100);
        for (const f of ['when', 'on', 'role']) expect(col(grid, f).flex, f).toBeGreaterThan(0);
    });

    it('a column with an explicit flex is fixed by a resize', () => {
        const grid = useDataGrid({ source: DATA, columns: [{ field: 'n', flex: 2 }, { field: 'role' }] });
        grid.resize('n', 120);
        expect(col(grid, 'n').flex).toBe(0);
    });

    it('is saved as fixed, and a reload restores it fixed', () => {
        const grid = useDataGrid({ source: DATA, columns: TYPED });
        grid.resize('n', 100);
        const state = grid.saveState();
        expect(state.columnWidths.n).toBe(100);
        expect(state.fixedColumns).toEqual(['n']);
        const again = useDataGrid({ source: DATA, columns: TYPED });
        again.loadState(JSON.parse(JSON.stringify(state)));
        expect(col(again, 'n').flex).toBe(0);
        expect(col(again, 'n').width).toBe(100);
    });

    it('an auto column takes the least width its content was measured to need; a resized one does not', () => {
        // The owner's comment on #1493: "Active" read "Act…" in an 88px column whose header needs 92,
        // its least width the boolean type's 70, while the Email column had width to spare.
        const grid = useDataGrid({ source: DATA, columns: TYPED });
        expect(col(grid, 'on').minWidth).toBe(70);
        grid.fitMinWidth('on', 92);
        expect(col(grid, 'on').minWidth).toBe(92);
        grid.fitMinWidth('on', 80);
        expect(col(grid, 'on').minWidth, 'a smaller measure does not lower it').toBe(92);
        grid.resize('on', 75);
        expect(col(grid, 'on').minWidth, 'a column the reader narrowed may cut its text').toBe(70);
        expect(col(grid, 'on').width).toBe(75);
    });

    it('resetting its width returns it to auto: its flex and its basis', () => {
        const grid = useDataGrid({ source: DATA, columns: TYPED });
        const { flex, width } = col(grid, 'n');
        grid.resize('n', 100);
        grid.resetWidth('n');
        expect(col(grid, 'n').flex).toBe(flex);
        expect(col(grid, 'n').width).toBe(width);
        expect(grid.saveState().fixedColumns).toEqual([]);
    });
});

it('resolves weighted and content tracks and restores their definitions after resizing', () => {
    const grid = useDataGrid({ source: DATA, columns: [
        { field: 'n', width: 'content' }, { field: 'role', width: '2*' }, { field: 'when', width: '*' },
    ] });
    grid.fitMinWidth('n', 115);
    expect(col(grid, 'n')).toMatchObject({ width: 115, flex: 0 });
    expect(col(grid, 'role')).toMatchObject({ width: 0, flex: 2 });
    expect(col(grid, 'when')).toMatchObject({ width: 0, flex: 1 });
    grid.resize('role', 200);
    grid.resize('n', 140);
    grid.resetWidths();
    expect(grid.saveState().columnWidths).toEqual({});
    expect(col(grid, 'n')).toMatchObject({ width: 115, flex: 0 });
    expect(col(grid, 'role')).toMatchObject({ width: 0, flex: 2 });
});
