import { describe, expect, it } from 'vitest';
import { createDataSource } from '../src/data/data-source';
import { nextSort } from '../src/data/data-utils';
import { pivotView } from '../src/data/pivot-view';
import { toCsv } from '../src/data/csv';
import { createPivotUpdater, pivotMatrix, type PivotLayout } from '../src/data/pivot-matrix';

const orders = [
    { id: 1, region: 'EU', city: 'Rome', year: 2026, quarter: 'Q1', net: 8 },
    { id: 2, region: 'US', city: 'Rome', year: 2025, quarter: 'Q1', net: 0 },
    { id: 3, region: 'EU', city: 'Rome', year: 2026, quarter: 'Q1', net: null },
    { id: 4, region: 'EU', city: 'Paris', year: 2026, quarter: 'Q2', net: 24 },
    { id: 5, region: 'EU', city: 'Rome', year: 2026, quarter: 'Q1', net: 4 },
];
const layout = {
    rows: ['region', 'city'], columns: ['year', 'quarter'],
    measures: ['net', { field: 'net', aggregate: 'avg' }, { aggregate: 'count' },
        { field: 'net', aggregate: 'min' }, { field: 'net', aggregate: 'max' }],
} as const satisfies PivotLayout<typeof orders[number]>;

describe('pivotMatrix', () => {
    it('updates only affected paths for immutable replacements and matches a full aggregation', () => {
        const update = createPivotUpdater<typeof orders[number]>();
        let rows = orders.slice();
        let current = update(rows, layout);
        const untouched = current.values('["US"]', '[2025]');
        const stable = current.rows;
        for (const net of [null, 90, 0, 0.1, -3, 5]) {
            rows = rows.map(o => o.id === 1 ? { ...o, net } : o);
            current = update(rows, layout);
            expect(current.rows).toBe(stable);
            expect(current.values('["US"]', '[2025]')).toBe(untouched);
            expect(pivotView(current).slice()).toEqual(pivotView(pivotMatrix(rows, layout)).slice());
            expect(current.records('["EU"]', '[2026]')[0]).toBe(rows[0]);
        }
        rows = rows.map(o => o.id === 1 ? { ...o, region: 'UK' } : o);
        const changed = update(rows, layout);
        expect(changed.rows).not.toBe(stable);
        expect(pivotView(changed).slice()).toEqual(pivotView(pivotMatrix(rows, layout)).slice());
        const rules = [{ field: '0:[]', operator: 'gt', value: 10 }] as const;
        expect(pivotView(update(rows, layout, [...rules])).slice()).toEqual(pivotView(pivotMatrix(rows, layout, [...rules])).slice());
        expect(update([], layout).records()).toEqual([]);
    });
    it('keeps both hierarchies, weighted subtotals and original detail order', () => {
        const p = pivotMatrix(orders, layout);
        expect(p.rows.map(r => r.path)).toEqual([['EU'], ['EU', 'Rome'], ['EU', 'Paris'], ['US'], ['US', 'Rome'], []]);
        expect(p.columns.map(c => c.path)).toEqual([[2026], [2026, 'Q1'], [2026, 'Q2'], [2025], [2025, 'Q1'], []]);
        const [eu, rome, , us] = p.rows;
        const [year, q1, , prior] = p.columns;
        expect(eu.hasChildren).toBe(true);
        expect(rome.hasChildren).toBe(false);
        expect(p.values(rome.id, q1.id)).toEqual([12, 6, 3, 4, 8]);
        expect(p.values(eu.id, year.id)).toEqual([36, 12, 4, 4, 24]);
        expect(p.values(us.id, prior.id)).toEqual([0, 0, 1, 0, 0]);
        expect(p.values(us.id, q1.id)).toBeUndefined();
        expect(p.values()).toEqual([36, 9, 5, 0, 24]);
        expect(p.records(eu.id)).toEqual([orders[0], orders[2], orders[3], orders[4]]);
        expect(p.records(undefined, q1.id)[1]).toBe(orders[2]);
        expect(p.records(us.id, q1.id)).toEqual([]);
        expect(p.records('missing')).toEqual([]);
        expect(p.records()).toEqual(orders);
    });

    it('filters leaf aggregates before folding, preserving weighted margins, row order and drill records', () => {
        const input = [...orders, { ...orders[0], id: 6, region: 'APAC', net: 5 }];
        const p = pivotMatrix(input, layout, [{ field: '0:[]', operator: 'gt', value: 10 }]);
        expect(p.rows.map(row => row.path)).toEqual([['EU'], ['EU', 'Rome'], ['EU', 'Paris'], []]);
        expect(p.records().map(row => row.id)).toEqual([1, 3, 4, 5]);
        expect(p.values()).toEqual([36, 12, 4, 4, 24]);
        expect(p.values('["EU"]', '[2026,"Q1"]')).toEqual([12, 6, 3, 4, 8]);
        const slice = pivotView(p, { collapsedRows: ['["EU"]'] }).slice();
        expect(slice.rows).toHaveLength(1);
        expect(slice.rows[0]).toMatchObject({ t0: 36, t1: 12, t2: 4, t3: 4, t4: 24 });
        expect(toCsv([...slice.rows, slice.totals], slice.columns)).toContain(',36,12,4,4,24');
        expect(p.records('["APAC"]')).toEqual([]);
    });

    it('tests a particular band, keeps the full matching group and prunes empty parents', () => {
        const key = '1:[2026,"Q1"]';
        const p = pivotMatrix(orders, layout, [{ logic: 'and', filters: [
            { field: key, operator: 'gte', value: 5 }, { field: key, operator: 'lt', value: 7 },
        ] }]);
        expect(p.rows.map(r => r.path)).toEqual([['EU'], ['EU', 'Rome'], []]);
        expect(p.values()).toEqual([12, 6, 3, 4, 8]);
        expect(p.records().map(row => row.id)).toEqual([1, 3, 5]);
        expect(p.records(undefined, '[2025]')).toEqual([]);
        expect(p.columns.map(c => c.id)).toEqual(pivotMatrix(orders, layout).columns.map(c => c.id));
        const grouped = pivotMatrix(orders, { ...layout, rows: ['region'] }, [
            { field: '0:[2026,"Q1"]', operator: 'eq', value: 12 },
        ]);
        expect(grouped.values()).toEqual([36, 12, 4, 4, 24]);
    });

    it('distinguishes zeros from missing observations, including an empty report and a partial page', async () => {
        const ds = createDataSource({ data: orders, pageSize: 3, autoLoad: false });
        await ds.refresh();
        const field = '0:[]';
        const byOrder = { ...layout, rows: ['id'] } as const;
        const p = pivotMatrix(ds, byOrder, [{ field, operator: 'lte', value: 0 }]);
        expect(p.scope).toBe('loaded');
        expect(p.records().map(row => row.id)).toEqual([2]);
        expect(ds.data()).toHaveLength(3);
        expect(ds.filter()).toEqual([]);
        const blanks = pivotMatrix(ds, byOrder, [{ field, operator: 'isnull', value: null }]);
        expect(blanks.records().map(row => row.id)).toEqual([3]);
        const empty = pivotMatrix(ds, byOrder, [{ field, operator: 'gt', value: 100 }]);
        expect(empty.records()).toEqual([]);
        expect(empty.rows.map(r => r.path)).toEqual([[]]);
        expect(empty.values()).toEqual([null, null, 0, null, null]);
        expect(pivotView(empty).slice().totals).toMatchObject({ label: 'Loaded', t2: 0 });
    });

    it('preserves typed path identity across input reorder without interpreting field values', () => {
        const items = [1, '1', null, false, 'a/b', '__proto__', '[]'].map(key => ({ key }));
        const a = pivotMatrix(items, { rows: ['key'] });
        const b = pivotMatrix([...items].reverse(), { rows: ['key'] });
        expect(new Set(a.rows.map(r => r.id)).size).toBe(8);
        expect(a.columns.map(c => c.path)).toEqual([[]]);
        for (const [i, item] of items.entries()) expect(b.records(a.rows[i].id)).toEqual([item]);
        expect(a.values()).toEqual([7]);
        expect(pivotMatrix([], {}).values()).toEqual([0]);
        expect(pivotMatrix(orders, { columns: ['region'], measures: [] }).values()).toEqual([5]);
    });

    it('keeps absent and nonnumeric observations distinct from zero', () => {
        const p = pivotMatrix([orders[2], { ...orders[0], net: NaN }], layout);
        expect(p.values()).toEqual([null, null, 2, null, null]);
        expect(() => pivotMatrix([{ key: {} }], { rows: ['key'] })).toThrow(/key/);
        expect(() => pivotMatrix([{ key: Infinity }], { rows: ['key'] })).toThrow(/key/);
    });

    it('does not materialize 100 million empty intersections or reread source fields for detail', () => {
        let reads = 0;
        const rows = Array.from({ length: 10000 }, (_, i) => ({
            get city() { reads++; return i; }, year: i, get net() { reads++; return i; },
        }));
        const p = pivotMatrix(rows, { rows: ['city'], columns: ['year'], measures: ['net'] });
        expect(p.rows).toHaveLength(10001);
        expect(p.columns).toHaveLength(10001);
        expect(p.values(p.rows[42].id, p.columns[42].id)).toEqual([42]);
        expect(p.records(p.rows[42].id)[0]).toBe(rows[42]);
        expect(reads).toBe(20000);
    });

    it('holds a consistent detail snapshot if the caller reorders its array and reads repeated measures once', () => {
        let reads = 0;
        const rows = [1, 2].map(id => ({ id, get price() { reads++; return id * 3; } }));
        const p = pivotMatrix(rows, { rows: ['id'], measures: ['price', { field: 'price', aggregate: 'max' }] });
        rows.reverse();
        expect(p.records(p.rows[0].id)[0]).toBe(rows[1]);
        expect(reads).toBe(2);
        expect(p.values()).toEqual([9, 6]);
    });

    it('projects disjoint tracks without materialising hidden measures or reordering their values', () => {
        const view = pivotView(pivotMatrix(orders, { ...layout, measures: ['net', { aggregate: 'count' }] }));
        const page = view.slice({ columnIndices: [11, 4, 1, 4, -1, 12, 0.1], rowCount: 1 });
        expect(page.columns.map(c => c.index)).toEqual([1, 13, 6, 3]);
        expect(page.columns.map(c => c.field)).toEqual(['label', 't1', 'c4', 'c1']);
        expect(page.rows[0]).toEqual({ id: '["EU"]', label: 'EU', expandable: true, t1: 4, c4: 24, c1: 4 });
        expect(page.totals).toEqual({ id: '[]', label: 'Total', t1: 5, c4: 24, c1: 4 });
        expect(view.slice({ columnIndices: [] }).columns).toHaveLength(1);
    });

    it('slices a collapsed hierarchy without losing the global margins or detail keys', () => {
        const matrix = pivotMatrix(orders, { ...layout, measures: ['net', { aggregate: 'count' }] });
        const view = pivotView(matrix, {
            collapsedRows: [matrix.rows[0].id], collapsedColumns: [matrix.columns[0].id],
            labels: ['Sales', 'Orders'], header: 'Area',
        });
        expect(view.rowCount).toBe(3);
        expect(view.columnCount).toBe(6);
        const counted = pivotView(matrix, { countLabel: 'Invoices' }).slice({ columnCount: 2 });
        expect(counted.columns[2].header).toBe('2026 · Invoices');
        const first = view.slice({ rowCount: 1, columnCount: 2 });
        expect(first.rows).toEqual([{ id: '["EU"]', label: 'EU', expandable: true, c0: 36, c1: 4, t0: 36, t1: 4 }]);
        expect(first.totals).toEqual({ id: '[]', label: 'Total', c0: 36, c1: 4, t0: 36, t1: 5 });
        expect(first.columns.map(c => c.header)).toEqual(['Area', '2026 · Sales', '2026 · Orders', 'Total · Sales', 'Total · Orders']);
        const last = view.slice({ rowStart: 2, columnStart: 4 });
        expect(first.columns.map(c => c.index)).toEqual([1, 2, 3, 8, 9]);
        expect(first.columns.filter(c => c.expandable).map(c => c.index)).toEqual([2]);
        expect(last.columns.map(c => c.index)).toEqual([1, 6, 7, 8, 9]);
        expect(last.rows[0].expandable).toBeUndefined();
        expect(last.rows[0]).toMatchObject({ label: 'US / Rome', c4: 0, c5: 1 });
        expect(matrix.records(last.rows[0].id, last.columns[1].bandId)).toEqual([orders[1]]);
        expect(last.columns[1].field).toBe('c4');
        expect(first.columns[1].path).toEqual([2026]);
        expect(last.columns[1].path).toEqual([2025, 'Q1']);
        expect(last.columns.at(-1)?.path).toBeUndefined();
        expect(last.columns[1].measure).toBe(0);
        const all = view.slice();
        expect(toCsv([...all.rows, all.totals], all.columns)).toContain('US / Rome,,,0,1,0,1,0,1');
        expect(JSON.parse(JSON.stringify(first))).toEqual(first);
    });

    it('has a bounded window even for very wide reports and retains the loaded scope on the wire', () => {
        const data = Array.from({ length: 3000 }, (_, i) => ({ id: i }));
        const view = pivotView(pivotMatrix(data, { rows: ['id'], columns: ['id'] }));
        const slice = view.slice({ rowStart: 2601, rowCount: 4, columnStart: 2602, columnCount: 8 });
        expect(slice.columns).toHaveLength(10);
        expect(slice.rows).toHaveLength(4);
        expect(slice.rows[0]).not.toHaveProperty('c2602');
        expect(slice.rows[1]).toHaveProperty('c2602', 1);
        expect(slice.totals.t0).toBe(3000);
        expect(slice.rowCount).toBe(3000);
        expect(slice.columnCount).toBe(3000);
        const unloaded = createDataSource({ data, autoLoad: false });
        const partial = pivotView(pivotMatrix(unloaded, {})).slice();
        expect(partial.scope).toBe('loaded');
        expect(partial.totals.label).toBe('Loaded');
        expect(partial.columns.map(c => c.header)).toEqual(['Group', 'Loaded · Count']);
    });

    it('sorts siblings by typed labels or stable measure ids without detaching descendants', () => {
        const p = pivotMatrix(orders, layout);
        const first = pivotView(p).slice();
        const keys = pivotView(p);
        expect(first.columns.slice(1).map((_, i) => keys.columnKey(i))).toEqual(first.columns.slice(1).map(c => c.sortKey));
        expect(keys.columnKey(-1)).toBeUndefined();
        expect(keys.columnKey(first.columns.length - 1)).toBeUndefined();
        const field = first.columns[1].sortKey;
        const byName = nextSort([], 'label');
        const bySales = nextSort([], field);
        const view = (sort: typeof bySales) => pivotView(p, { sort }).slice().rows.map(r => r.label);
        expect(view(byName)).toEqual(['EU', 'EU / Paris', 'EU / Rome', 'US', 'US / Rome']);
        expect(view(bySales)).toEqual(['EU', 'EU / Rome', 'EU / Paris', 'US', 'US / Rome']);
        const desc = nextSort(bySales, field);
        expect(view(desc)).toEqual(['EU', 'EU / Paris', 'EU / Rome', 'US', 'US / Rome']);
        expect(view(nextSort(desc, field))).toEqual(first.rows.map(r => r.label));
        expect(pivotView(p, { sort: desc, collapsedRows: [p.rows[0].id] }).slice().totals).toEqual(first.totals);
        const reversed = pivotMatrix([...orders].reverse(), layout);
        expect(pivotView(reversed, { sort: bySales }).slice().rows[1].label).toBe('EU / Rome');
        const other = pivotMatrix(orders.slice(1, 2), layout);
        expect(pivotView(other, { sort: bySales }).slice().rows[0].label).toBe('US');
    });

    it('breaks equal totals with a second criterion and cycles its direction like Data Grid', () => {
        const p = pivotMatrix([{ id: 12 }, { id: 2 }, { id: 8 }], { rows: ['id'] });
        const count = pivotView(p).slice().columns[1].sortKey;
        const primary = nextSort([], count);
        const asc = nextSort(primary, 'label', undefined, true);
        const desc = nextSort(asc, 'label', undefined, true);
        expect(pivotView(p, { sort: asc }).slice().rows.map(r => r.label)).toEqual(['2', '8', '12']);
        expect(pivotView(p, { sort: desc }).slice().rows.map(r => r.label)).toEqual(['12', '8', '2']);
        expect(nextSort(desc, 'label', undefined, true)).toEqual(primary);
        expect(primary).toEqual([{ field: count, dir: 'asc' }]);
    });

    it('does not promote a page, unknown total or stale result to a complete query', async () => {
        let total = 5;
        let requests = 0;
        let fail = false;
        const source = createDataSource<typeof orders[number]>({
            autoLoad: false, pageSize: 4,
            transport: { async read() {
                requests++;
                if (fail) throw new Error('offline');
                return { data: orders.slice(0, 4), total };
            } },
        });
        expect(pivotMatrix(source, layout).scope).toBe('loaded');
        await source.refresh();
        source.add(orders[4]);
        expect(source.data()).toHaveLength(5);
        expect(pivotMatrix(source, layout).scope).toBe('loaded');
        expect(requests).toBe(1);
        total = -1;
        await source.refresh();
        expect(pivotMatrix(source, layout).scope).toBe('loaded');
        total = 4;
        const pending = source.refresh();
        expect(pivotMatrix(source, layout).scope).toBe('loaded');
        await pending;
        expect(pivotMatrix(source, layout).scope).toBe('complete');
        fail = true;
        await source.refresh();
        expect(source.error()).toBeTruthy();
        expect(pivotMatrix(source, layout).scope).toBe('loaded');
        expect(requests).toBe(4);
    });
});
