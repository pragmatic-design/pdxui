import type { AggregateType } from './data-grid-types';
import { aggregateColumn } from './data-utils';

type Key = string | number;

export type PivotOptions<T, R extends Key, C extends Key> = {
    row: (record: T) => R;
    column: (record: T) => C;
    /** Label for the row dimension. */
    header?: string;
    totalHeader?: string;
} & (
    | { value: (record: T) => number | null | undefined; aggregate?: AggregateType }
    | { value?: undefined; aggregate?: 'count' }
);

export interface PivotResult<T, R extends Key, C extends Key> {
    /** First-seen column keys. keys[i] is stored as c{i}, never as an object path. */
    keys: C[];
    columns: { field: string; header: string; sortable: boolean; type: 'text' | 'number' }[];
    rows: ({ id: R; total: number } & Partial<Record<`c${number}`, number>>)[];
    /** Numeric margins. Supply your own row label before pinning this to a grid. */
    totals: { total: number } & Partial<Record<`c${number}`, number>>;
    /** The source records behind one cell, in input order. */
    records(row: R, column: C): readonly T[];
}

/**
 * Group a complete local dataset by two dimensions for a grid or CSV.
 * Count records by default, or sum a measure. Margins use the original
 * observations so averages are weighted correctly. Missing cells stay absent.
 */
export function pivotTable<T, R extends Key, C extends Key>(
    input: Iterable<T>, options: PivotOptions<T, R, C>,
): PivotResult<T, R, C> {
    type Result = PivotResult<T, R, C>;
    const measure = options.aggregate ?? (options.value ? 'sum' : 'count');
    const groups = new Map<R, Map<C, { records: T[]; values: unknown[] }>>();
    const indexes = new Map<C, number>();
    const byColumn: unknown[][] = [];
    const columns: Result['columns'] = [
        { field: 'id', header: options.header ?? 'Group', sortable: true, type: 'text' },
    ];
    const all: unknown[] = [];
    for (const record of input) {
        const row = options.row(record);
        const key = options.column(record);
        let i = indexes.get(key);
        if (i === undefined) {
            i = indexes.size;
            indexes.set(key, i);
            byColumn.push([]);
            columns.push({ field: 'c' + i, header: String(key), sortable: true, type: 'number' });
        }
        let group = groups.get(row);
        if (!group) groups.set(row, group = new Map());
        let cell = group.get(key);
        if (!cell) group.set(key, cell = { records: [], values: [] });
        const value = options.value?.(record);
        cell.records.push(record);
        cell.values.push(value);
        byColumn[i].push(value);
        all.push(value);
    }
    columns.push({ field: 'total', header: options.totalHeader ?? 'Total', sortable: true, type: 'number' });
    const reduce = (values: unknown[]) => aggregateColumn(values, measure) as number;
    const rows: Result['rows'] = [];
    const totals: Result['totals'] = { total: reduce(all) };
    for (const i of indexes.values()) totals[`c${i}`] = reduce(byColumn[i]);
    for (const [id, group] of groups) {
        const row: Result['rows'][number] = { id, total: 0 };
        const values: unknown[] = [];
        for (const [key, cell] of group) {
            row[`c${indexes.get(key)!}`] = reduce(cell.values);
            for (const value of cell.values) values.push(value);
        }
        row.total = reduce(values);
        rows.push(row);
    }
    return {
        keys: Array.from(indexes.keys()), columns, rows, totals,
        records: (row, column) => groups.get(row)?.get(column)?.records ?? [],
    };
}
