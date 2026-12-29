import { describe, expect, it } from 'vitest';
import { pivotTable } from '../src/data/pivot';
import { toCsv } from '../src/data/csv';

const sales = [
    { shop: 1, month: 'Jan', net: 5 },
    { shop: 2, month: 'Feb', net: 0 },
    { shop: 1, month: 'Feb', net: 10 },
    { shop: 1, month: 'Jan', net: 0 },
];
const fields = {
    row: (x: typeof sales[number]) => x.shop,
    column: (x: typeof sales[number]) => x.month,
    value: (x: typeof sales[number]) => x.net,
};

describe('pivotTable', () => {
    it('keeps empty cells distinct from zero and exports sparse rows', () => {
        const { rows, columns, totals, records } = pivotTable(sales, { ...fields, header: 'Shop' });
        expect(rows).toEqual([{ id: 1, c0: 5, c1: 10, total: 15 }, { id: 2, c1: 0, total: 0 }]);
        expect(totals).toEqual({ c0: 5, c1: 10, total: 15 });
        expect(records(1, 'Jan')).toEqual([sales[0], sales[3]]);
        expect(records(1, 'Jan')[0]).toBe(sales[0]);
        expect(records(2, 'Jan')).toEqual([]);
        expect(records(99, 'Feb')).toEqual([]);
        expect(toCsv(rows, columns)).toContain('Shop,Jan,Feb,Total\r\n1,5,10,15\r\n2,,0,0');
    });
    it('computes margins from records rather than averaging averages', () => {
        const p = pivotTable(sales, { ...fields, aggregate: 'avg' });
        expect(p.rows[0]).toEqual({ id: 1, c0: 2.5, c1: 10, total: 5 });
        expect(p.totals).toEqual({ c0: 2.5, c1: 5, total: 3.75 });
        expect(pivotTable(sales, { ...fields, aggregate: 'min' }).totals.total).toBe(0);
        expect(pivotTable(sales, { ...fields, aggregate: 'max' }).totals.total).toBe(10);
    });
    it('counts by default without a measure and isolates untrusted keys from column fields', () => {
        const pairs = [[1, '__proto__'], ['1', 'a.b'], [1, 'total'], [1, 'total']] as const;
        const p = pivotTable(pairs, { row: x => x[0], column: x => x[1] });
        expect(p.keys).toEqual(['__proto__', 'a.b', 'total']);
        expect(p.rows).toEqual([{ id: 1, c0: 1, c2: 2, total: 3 }, { id: '1', c1: 1, total: 1 }]);
        expect(p.totals.total).toBe(4);
    });
    it('supports empty and single-use iterables and visits each input only once', () => {
        expect(pivotTable([], fields).totals).toEqual({ total: 0 });
        const n = 10000;
        let calls = 0;
        const p = pivotTable(Array.from({ length: n }, (_, i) => i).values(), {
            row: i => Math.floor(i / 2), column: i => i % 1000, value: () => { calls++; return 1; },
        });
        expect(calls).toBe(n);
        expect(p.rows).toHaveLength(5000);
        expect(p.keys).toHaveLength(1000);
        expect(Object.keys(p.rows[0])).toHaveLength(4);
        expect(p.totals.total).toBe(n);
    });
});
