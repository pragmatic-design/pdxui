import type { CompositeFilter, FilterDescriptor } from './transport';
import { matchesFilter } from './data-utils';
import type { DataSource } from './data-source';
import type { AggregateType } from './data-grid-types';

// A custom element erases its generic to unknown. It must still accept field
// names, while a typed layout should catch misspellings at the call site.
type Field<T> = unknown extends T ? string : Extract<keyof T, string>;
type Key = string | number | boolean | null;

/** A bare field sums its numeric observations. Count includes every record. */
export type PivotMeasure<T> = Field<T> | { aggregate: 'count' } | {
    field: Field<T>;
    aggregate: Exclude<AggregateType, 'count'>;
};

/** Serializable pivot configuration. The order of the fields determines the hierarchy. */
export interface PivotLayout<T> {
    rows?: readonly Field<T>[];
    columns?: readonly Field<T>[];
    /** Defaults to a single record count. */
    measures?: readonly PivotMeasure<T>[];
}

export interface PivotBand {
    /** Stable across reordering and refreshes of the same layout. */
    readonly id: string;
    /** An empty path is the margin for the entire axis. */
    readonly path: readonly Key[];
    readonly hasChildren: boolean;
}

export interface PivotMatrix<T> {
    /** A loaded subset must not be presented as the full filtered query. */
    readonly measures: readonly PivotMeasure<T>[];
    readonly scope: 'loaded' | 'complete';
    /** Groups precede their members in first-seen order. The margin comes last. */
    readonly rows: readonly PivotBand[];
    readonly columns: readonly PivotBand[];
    /** Omit either id for its margin. Missing intersections return undefined.
     * A measure with no finite numeric observations returns null. */
    values(rowId?: string, columnId?: string): readonly (number | null)[] | undefined;
    /** Original records in input order, including for subtotals. */
    records(rowId?: string, columnId?: string): readonly T[];
}

interface Group {
    id: string;
    path: readonly Key[];
    children?: Map<Key, Group>;
    /** Only row groups own cells. */
    cells?: Map<Group, Cell>;
    start: number;
    end: number;
}

function group(path: Key[]): Group {
    return { path, id: JSON.stringify(path), start: 0, end: 0 };
}

function descend<T>(root: Group, fields: readonly Field<T>[], record: T, trail: Group[]) {
    let node = root;
    for (let i = 0; i < fields.length; i++) {
        const key = record[fields[i] as keyof T] ?? null;
        if (key !== null && typeof key !== 'string' && typeof key !== 'boolean'
            && (typeof key !== 'number' || !Number.isFinite(key))) {
            throw new TypeError('Invalid pivot dimension ' + fields[i]);
        }
        const children = node.children ??= new Map<Key, Group>();
        let child = children.get(key);
        if (!child) children.set(key, child = group([...node.path, key]));
        trail[i + 1] = node = child;
    }
    return node;
}

// A contiguous interval covers all descendants. Detail queries can match both
// hierarchies without retaining an array of records in every subtotal cell.
function flatten(root: Group) {
    const bands: PivotBand[] = [];
    const index = new Map<string, Group>();
    function visit(node: Group) {
        node.start = index.size;
        index.set(node.id, node);
        const band = { id: node.id, path: node.path, hasChildren: !!node.children };
        if (node !== root) bands.push(band);
        node.children?.forEach(visit);
        node.children = undefined;
        node.end = index.size;
        if (node === root) bands.push(band);
    }
    visit(root);
    return { bands, index };
}

interface Cell {
    values: (number | null)[];
    counts?: number[];
}

type Condition = FilterDescriptor | CompositeFilter;

// Resolve paths once, outside the group loop. A blank numeric cell must
// never become zero in a comparison such as "less than 5".
function predicate(rule: Condition, columns: Map<string, Group>): (row: Group) => boolean {
    if ('logic' in rule) {
        const parts = rule.filters.map(f => predicate(f, columns));
        return rule.logic === 'or' ? row => parts.some(test => test(row)) : row => parts.every(test => test(row));
    }
    const split = rule.field.indexOf(':');
    const index = Number(rule.field.slice(0, split));
    const column = columns.get(rule.field.slice(split + 1));
    const condition = { ...rule, field: 'value' };
    return row => {
        const cell = column && row.cells?.get(column);
        const sum = cell?.values[index];
        if (sum == null) return rule.operator === 'isnull';
        const count = cell?.counts?.[index];
        return matchesFilter({ value: count ? sum / count : sum }, condition);
    };
}

function merge(cell: Cell, values: (number | null)[], kinds: AggregateType[], weights?: number[]) {
    for (let i = 0; i < kinds.length; i++) {
        const value = values[i];
        if (value === null) continue;
        const prev = cell.values[i];
        const kind = kinds[i];
        if (kind === 'avg') cell.counts![i] = (cell.counts![i] ?? 0) + (weights?.[i] ?? 1);
        cell.values[i] = prev === null ? value : kind === 'min' ? Math.min(prev, value)
            : kind === 'max' ? Math.max(prev, value) : prev + value;
    }
}

/**
 * Summarize the current DataSource view or a local array, without issuing a read.
 * Use in a derived expression to follow edits, filters and page changes. Only
 * occupied intersections and their margins are stored. Averages are weighted
 * by observations at every level. The source remains owned by the caller.
 * Optional having conditions use the measure column's sortKey as field.
 * They select leaf row groups and recalculate all their ancestors and margins.
 */
export function pivotMatrix<T>(
    input: readonly T[] | DataSource<T>, layout: PivotLayout<T>, having: (FilterDescriptor | CompositeFilter)[] = [],
): PivotMatrix<T> {
    return buildMatrix(input, layout, having);
}

interface Index<T> {
    records: T[];
    rows: Group[];
    columns: Group[];
    vertical: Map<string, Group>;
    horizontal: Map<string, Group>;
    kinds: AggregateType[];
    fields: (Field<T> | undefined)[];
    initial: (number | null)[];
}

function buildMatrix<T>(input: readonly T[] | DataSource<T>, layout: PivotLayout<T>, having: Condition[],
    index?: (value: Index<T>) => void): PivotMatrix<T> {
    const source = 'data' in input ? input : undefined;
    const records = ('data' in input ? input.data() : input).slice();
    const complete = !source || (!source.isLoading() && !source.error() && source.total() === source.loadedCount());
    const { rows = [], columns = [] } = layout;
    const measures: readonly PivotMeasure<T>[] = layout.measures?.length ? layout.measures : [{ aggregate: 'count' }];
    const kinds: AggregateType[] = measures.map(m => typeof m === 'string' ? 'sum' : m.aggregate);
    const fields = measures.map(m => typeof m === 'string' ? m : m.aggregate === 'count' ? undefined : m.field);
    const first = fields.map(field => fields.indexOf(field));
    const initial = kinds.map(k => k === 'count' ? 0 : null);
    const averages = kinds.includes('avg');
    const rowTrail = [group([])];
    const colTrail = [group([])];
    const targets = having.length ? [rowTrail[0]] : rowTrail;
    const detailRows: Group[] = [];
    const detailCols: Group[] = [];
    const observations: (number | null)[] = [];
    for (const record of records) {
        const leaf = descend(rowTrail[0], rows, record, rowTrail);
        detailRows.push(leaf);
        if (having.length) targets[0] = leaf;
        detailCols.push(descend(colTrail[0], columns, record, colTrail));
        for (let i = 0; i < fields.length; i++) {
            if (first[i] !== i) {
                observations[i] = observations[first[i]];
                continue;
            }
            const field = fields[i];
            const n = field === undefined ? 1 : record[field as keyof T];
            observations[i] = typeof n === 'number' && Number.isFinite(n) ? n : null;
        }
        for (const row of targets) {
            const line = row.cells ??= new Map<Group, Cell>();
            for (const column of colTrail) {
                let cell = line.get(column);
                if (!cell) line.set(column, cell = { values: initial.slice(), counts: averages ? [] : undefined });
                merge(cell, observations, kinds);
            }
        }
    }
    const horizontal = flatten(colTrail[0]);
    if (having.length) {
        // Only leaves have accumulated observations. Test their final values,
        // then roll matching sums and weights up before dividing any averages.
        const keep = predicate({ logic: 'and', filters: having }, horizontal.index);
        function collect(row: Group): boolean {
            if (!row.children) {
                if (keep(row)) return true;
                row.cells = undefined;
                // Exclude this leaf from the root interval used by records().
                row.start = -1;
                return false;
            }
            for (const [key, child] of row.children) {
                if (!collect(child) || !child.cells) {
                    row.children.delete(key);
                    continue;
                }
                const line = row.cells ??= new Map<Group, Cell>();
                for (const [column, cell] of child.cells) {
                    let parent = line.get(column);
                    if (!parent) line.set(column, parent = { values: initial.slice(), counts: averages ? [] : undefined });
                    merge(parent, cell.values, kinds, cell.counts);
                }
            }
            if (!row.children.size) row.children = undefined;
            return !!row.children;
        }
        collect(rowTrail[0]);
    }
    const vertical = flatten(rowTrail[0]);
    index?.({ records, rows: detailRows, columns: detailCols, vertical: vertical.index, horizontal: horizontal.index,
        kinds, fields, initial });
    const empty = !rowTrail[0].cells;
    if (averages) {
        for (const row of vertical.index.values()) {
            if (!row.cells) continue;
            for (const cell of row.cells.values()) {
                cell.counts!.forEach((count, i) => { cell.values[i] = cell.values[i]! / count; });
                cell.counts = undefined;
            }
        }
    }
    return {
        measures,
        scope: complete ? 'complete' : 'loaded',
        rows: vertical.bands, columns: horizontal.bands,
        values(rowId = '[]', columnId = '[]') {
            const row = vertical.index.get(rowId);
            const column = horizontal.index.get(columnId);
            if (!row || !column) return undefined;
            return row.cells?.get(column)?.values ?? (empty && columnId === '[]' ? initial : undefined);
        },
        records(rowId = '[]', columnId = '[]') {
            const row = vertical.index.get(rowId);
            const column = horizontal.index.get(columnId);
            if (!row || !column || !row.cells?.has(column)) return [];
            return records.filter((_, i) => {
                const r = detailRows[i].start;
                const c = detailCols[i].start;
                return r >= row.start && r < row.end && c >= column.start && c < column.end;
            });
        },
    };
}

/**
 * Make a live aggregator for one report over immutable records. Replacing a
 * single record in its group preserves both axes and every unrelated cell.
 * A new layout, changed keys, group filters or structural edits rebuild the
 * index. Do not retain previous results as snapshots. Use pivotMatrix for that.
 */
export function createPivotUpdater<T>(): typeof pivotMatrix<T> {
    let index: Index<T> | undefined;
    let previous: PivotLayout<T> | undefined;
    let matrix: PivotMatrix<T>;
    return (input, layout, having = []) => {
        const source = 'data' in input ? input : undefined;
        const rows = 'data' in input ? input.data() : input;
        if (index && !having.length && previous === layout && rows.length === index.records.length) {
            let at = -1;
            for (let i = 0; i < rows.length; i++) {
                if (rows[i] === index.records[i]) continue;
                if (at >= 0) { at = -2; break; }
                at = i;
            }
            if (at === -1 || (at >= 0 && replaceObservation(index, at, rows[at], layout))) {
                const complete = !source || (!source.isLoading() && !source.error() && source.total() === source.loadedCount());
                return matrix = { ...matrix, scope: complete ? 'complete' : 'loaded' };
            }
        }
        index = undefined;
        previous = layout;
        return matrix = buildMatrix(input, layout, having, having.length ? undefined : value => { index = value; });
    };
}

function replaceObservation<T>(index: Index<T>, at: number, next: T, layout: PivotLayout<T>) {
    const { records, rows, columns, fields, kinds, initial } = index;
    const same = (names: readonly Field<T>[] = []) => names.every(key => records[at][key as keyof T] === next[key as keyof T]);
    if (!same(layout.rows) || !same(layout.columns)) return false;
    const trail = (leaf: Group, axis: Map<string, Group>) =>
        Array.from({ length: leaf.path.length + 1 }, (_, i) => axis.get(JSON.stringify(leaf.path.slice(0, i)))!);
    const vertical = trail(rows[at], index.vertical);
    const horizontal = trail(columns[at], index.horizontal);
    // Replaying affected intersections in source order preserves floating
    // point results and handles the loss of a previous minimum or maximum.
    const cells = vertical.map(() => horizontal.map((): Cell => ({ values: initial.slice(), counts: [] })));
    const values: (number | null)[] = [];
    for (let i = 0; i < records.length; i++) {
        const record = i === at ? next : records[i];
        for (let m = 0; m < fields.length; m++) {
            const field = fields[m];
            const value = field === undefined ? 1 : record[field as keyof T];
            values[m] = typeof value === 'number' && Number.isFinite(value) ? value : null;
        }
        const y = rows[i].start, x = columns[i].start;
        for (let r = 0; r < vertical.length; r++) {
            if (y < vertical[r].start || y >= vertical[r].end) break;
            for (let c = 0; c < horizontal.length; c++) {
                if (x < horizontal[c].start || x >= horizontal[c].end) break;
                merge(cells[r][c], values, kinds);
            }
        }
    }
    vertical.forEach((row, r) => horizontal.forEach((column, c) => {
        const cell = cells[r][c];
        cell.counts!.forEach((count, m) => { cell.values[m] = cell.values[m]! / count; });
        cell.counts = undefined;
        row.cells!.set(column, cell);
    }));
    records[at] = next;
    return true;
}
