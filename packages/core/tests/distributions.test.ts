import { expect, expectTypeOf, it } from 'vitest';
import { createDataSource } from '../src/data/data-source';
import { histogram, pareto } from '../src/data/distributions';

it('assigns exact boundaries to the interval on their right and preserves empty bins', () => {
    const data = [-20, 0, 0, 9.99, 20, Number.NaN, Infinity, null, undefined];
    expect(histogram(data, [0, 10, 20])).toEqual([
        { from: null, to: 0, count: 1 },
        { from: 0, to: 10, count: 3 },
        { from: 10, to: 20, count: 0 },
        { from: 20, to: null, count: 1 },
    ]);
    expect(histogram([], [])).toEqual([{ from: null, to: null, count: 0 }]);
});

it('rejects invalid limits before consuming the stream', () => {
    for (const bounds of [[2, 1], [1, 1], [NaN], [Infinity]]) {
        expect(() => histogram([], bounds)).toThrow(RangeError);
    }
});

it('aggregates repeat categories and orders ties by first appearance without losing scalar keys', () => {
    const rows = [{ code: '0', n: 1 }, { code: 0, n: 2 }, { code: '0', n: 1 }, { code: 'A', n: 4 }];
    expect(pareto(rows, r => r.code, r => r.n)).toEqual([
        { key: 'A', value: 4, cumulative: 50 },
        { key: '0', value: 2, cumulative: 75 },
        { key: 0, value: 2, cumulative: 100 },
    ]);
    expect(pareto(rows, r => r.code)[0].value).toBe(2);
    expect(pareto([0], String, n => n)[0].cumulative).toBe(0);
    expect(pareto([], String)).toEqual([]);
});

it('rejects negative or nonfinite weights and does not overflow a share near Number.MAX_VALUE', () => {
    for (const invalid of [-1, NaN, Infinity]) expect(() => pareto([invalid], String, n => n)).toThrow(RangeError);
    expect(pareto([1e306, 1e307], String, n => n).at(-1)?.cumulative).toBe(100);
    expect(() => pareto([1e308, 1e308], String, n => n)).toThrow(RangeError);
});

it('bins records in one pass without an intermediate list of values', () => {
    const rows = [{ ms: 10 }, { ms: 15 }, { ms: null }, { ms: 0 }];
    let calls = 0;
    const bins = histogram(rows.values(), [10, 15], row => { calls++; return row.ms; });
    expect(calls).toBe(rows.length);
    expect(bins.map(b => b.count)).toEqual([1, 1, 1]);
    expect(() => histogram(rows, [1, 1], row => { calls++; return row.ms; })).toThrow(RangeError);
    expect(calls).toBe(rows.length);
});

it('passes distribution rows directly to DataSource without losing their field types', async () => {
    const bins = createDataSource(histogram([5, 15], [10]));
    const ranked = createDataSource({ data: pareto(['a', 'b'] as const, key => key), idField: 'key' });
    await Promise.all([bins.refresh(), ranked.refresh()]);
    expectTypeOf(bins.data()[0].from).toEqualTypeOf<number | null>();
    expectTypeOf(ranked.data()[0].key).toEqualTypeOf<'a' | 'b'>();
    expect(bins.data().map(row => row.count)).toEqual([1, 1]);
    expect(ranked.data().map(row => row.cumulative)).toEqual([50, 100]);
});
