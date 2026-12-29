import { describe, expect, it, vi } from 'vitest';
import { createDataSource, createQueryReport, type DataRequest, type CompositeFilter } from '../src/index';

const data = [
    { client: '001', paid: false, balance: 40 },
    { client: '001', paid: false, balance: 320 },
    { client: '002', paid: true, balance: null },
];

describe('one query for invoice rows and totals', () => {
    it('projects all matches before paging and restores the exact predicate after drill-down', async () => {
        const source = createDataSource({ data, pageSize: 1, autoLoad: false });
        const report = createQueryReport(source, 'balance');
        const any: CompositeFilter = { logic: 'or', filters: [
            { field: 'paid', operator: 'eq', value: true },
            { field: 'balance', operator: 'gt', value: 100 },
        ] };
        source.setFilter([any]);
        report.by('client', 'average');
        await source.refresh();
        expect(report.rows()).toEqual([
            { field: 'client', value: '001', count: 1, result: 320 },
            { field: 'client', value: '002', count: 1, result: 0 },
        ]);
        const row = report.rows()[0];
        expect(report.drill(row)).toBe(true);
        expect(report.drill(row)).toBe(false);
        await source.refresh();
        expect(source.filter()).toEqual([any, { field: 'client', operator: 'eq', value: '001' }]);
        expect(source.data()).toEqual([data[1]]);
        expect(report.detail()).toBe(row);
        expect(report.back()).toBe(true);
        expect(report.back()).toBe(false);
        await source.refresh();
        expect(source.filter()).toEqual([any]);
        expect(report.field()).toBe('client');
        expect(report.aggregate()).toBe('average');
        expect(report.detail()).toBeNull();
        source.dispose();
    });

    it('does not duplicate an existing equality and never undoes a new filter', async () => {
        const source = createDataSource({ data, pageSize: 1, autoLoad: false });
        const report = createQueryReport(source, 'balance');
        source.setFilter([{ field: 'paid', operator: 'eq', value: false }]);
        report.by('paid');
        await source.refresh();
        const row = report.rows()[0];
        expect(row).toEqual({ field: 'paid', value: false, count: 2, result: 360 });
        report.drill(row);
        expect(source.filter()).toHaveLength(1);
        source.setFilter([]);
        expect(report.detail()).toBeNull();
        expect(report.back()).toBe(false);
        expect(source.filter()).toEqual([]);
        source.dispose();
    });

    it('reuses the typed grouping key but never treats a different external group as its own', async () => {
        const source = createDataSource({ data, autoLoad: false });
        const report = createQueryReport(source, 'balance');
        report.by('paid');
        report.by(report.field(), 'average');
        await source.refresh();
        expect(report.rows()[0].result).toBe(180);
        source.setGroup([{ field: 'client', aggregates: [
            { field: 'balance', aggregate: 'count' }, { field: 'balance', aggregate: 'average' },
        ] }]);
        await source.refresh();
        expect(report.field()).toBe('');
        expect(report.rows()).toEqual([]);
        source.dispose();
    });

    it('uses server measures, rejects stale rows and coalesces the drill request', async () => {
        const read = vi.fn(async (query: DataRequest) => ({
            data: [{ client: 'A', balance: 1 }], total: 40,
            groups: query.group ? [{ field: 'client', value: 'A', items: [],
                aggregates: { balance_count: 40, balance_sum: 8050 } }] : undefined,
        }));
        const source = createDataSource({ transport: { read }, autoLoad: false, pageSize: 1 });
        const report = createQueryReport(source, 'balance');
        report.by('client');
        await source.refresh();
        const row = report.rows()[0];
        expect(row.result).toBe(8050);
        source.setSearch('A', ['client']);
        expect(report.rows()).toEqual([]);
        expect(report.drill(row)).toBe(false);
        await source.refresh();
        expect(report.drill(row)).toBe(false);
        expect(report.drill(report.rows()[0])).toBe(true);
        await vi.waitFor(() => expect(source.isLoading()).toBe(false));
        expect(read).toHaveBeenCalledTimes(3);
        expect(read.mock.calls[2][0].group).toBeUndefined();
        expect(source.search()).toBe('A');
        source.dispose();
    });
});
