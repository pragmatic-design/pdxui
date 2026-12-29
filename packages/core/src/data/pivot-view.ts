import { sortRows } from './data-utils';
import type { CompositeFilter, FilterDescriptor, SortDescriptor } from './transport';
import type { PivotBand, PivotLayout, PivotMatrix } from './pivot-matrix';

/** Report preferences. No records, credentials, DOM state or open dialogs. */
export interface PivotState<T> {
    version: 1;
    layout: PivotLayout<T>;
    labels: string[];
    sort: SortDescriptor[];
    filter: (FilterDescriptor | CompositeFilter)[];
    having: (FilterDescriptor | CompositeFilter)[];
    searchTerm: string;
    collapsedRows: string[];
    collapsedColumns: string[];
    frozenColumns: string[];
    hiddenColumns: string[];
    columnWidths: Record<string, number>;
}

/** Send this to an aggregate endpoint. Return pivotView(matrix, options).slice(range). */
export interface PivotRequest<T> {
    layout: PivotLayout<T>;
    options: PivotViewOptions;
    range: PivotRange;
    filter: (FilterDescriptor | CompositeFilter)[];
    having: (FilterDescriptor | CompositeFilter)[];
    searchTerm: string;
    searchFields: string[];
}

export interface PivotViewOptions {
    /** Ids of groups showing just their subtotal. */
    collapsedRows?: readonly string[];
    collapsedColumns?: readonly string[];
    /** Measure captions in layout order. */
    labels?: readonly string[];
    header?: string;
    countLabel?: string;
    totalLabel?: string;
    loadedLabel?: string;
    blankLabel?: string;
    /** Order siblings by label or a returned column's sortKey. */
    sort?: SortDescriptor[];
}

export interface PivotRange {
    rowStart?: number;
    rowCount?: number;
    /** Zero-based physical measure column, excluding labels and margins. */
    columnStart?: number;
    columnCount?: number;
    /** Exact zero-based tracks in display order, including any desired totals.
     * Overrides columnStart/columnCount. Invalid and repeated indices are ignored. */
    columnIndices?: readonly number[];
    /** Include complete ordered keys for remote reordering. */
    includeKeys?: boolean;
}

type Row = { id: string; label: string; expandable?: true } & Partial<Record<`c${number}` | `t${number}`, number | null>>;
type Column = {
    field: string;
    /** Absolute position including the row heading, one-based for aria-colindex. */
    index: number;
    expandable?: boolean;
    sortKey: string;
    header: string;
    type: 'text' | 'number';
    bandId?: string;
    /** Original dimension values, in axis order. Absent for row labels and totals. */
    path?: PivotBand['path'];
    measure?: number;
};

/** JSON-safe grid page. Counts describe the expanded axes before slicing. */
export interface PivotSlice {
    /** Complete ordered keys, including margins, when requested by a remote client. */
    columnKeys?: string[];
    scope: 'loaded' | 'complete';
    rowCount: number;
    columnCount: number;
    rows: Row[];
    columns: Column[];
    totals: Row;
}

export interface PivotView {
    readonly rowCount: number;
    readonly columnCount: number;
    /** Stable sort key at a zero-based track, excluding labels and including trailing totals. */
    columnKey(index: number): string | undefined;
    /** Margins cover the entire input. A contiguous range includes all totals. */
    slice(range?: PivotRange): PivotSlice;
}

// A field index changes when the source's first record changes or a column
// group closes. Keep the sort on the same path and measure across both.
function sortKey(id: string, measure: number) {
    return measure + ':' + id;
}

function orderRows<T>(matrix: PivotMatrix<T>, rows: PivotBand[], sort: SortDescriptor[]) {
    type Item = { band: PivotBand; children?: Item[] } & Record<string, unknown>;
    const roots: Item[] = [];
    const stack: Item[] = [];
    // Parse each key once. A stable first slot keeps a single sort cheap
    // even when a user cycles through many different measure paths.
    const criteria = sort.map(({ field }) => {
        if (field === 'label') return (band: PivotBand) => band.path[band.path.length - 1];
        const separator = field.indexOf(':');
        const measure = Number(field.slice(0, separator));
        const id = field.slice(separator + 1);
        return (band: PivotBand) => matrix.values(band.id, id)?.[measure];
    });
    const keys = sort.map(({ dir }, i) => ({ field: 'key' + i, dir }));
    for (const band of rows) {
        const depth = band.path.length - 1;
        const item: Item = { band, key0: criteria[0](band) };
        for (let i = 1; i < criteria.length; i++) item[keys[i].field] = criteria[i](band);
        const siblings = depth ? stack[depth - 1].children ??= [] : roots;
        siblings.push(item);
        stack[depth] = item;
    }
    const result: PivotBand[] = [];
    function append(items: Item[]) {
        for (const item of sortRows(items, keys)) {
            result.push(item.band);
            if (item.children) append(item.children);
        }
    }
    append(roots);
    return result;
}

function visible(axis: readonly PivotBand[], collapsed: readonly string[] = []) {
    const hidden = new Set(collapsed);
    const result: PivotBand[] = [];
    let depth = Infinity;
    for (const band of axis) {
        if (!band.path.length || band.path.length > depth) continue;
        result.push(band);
        depth = hidden.has(band.id) ? band.path.length : Infinity;
    }
    return result;
}

/**
 * Project a pivot onto Data Grid, CSV or a paged endpoint. Keep this view
 * across scrolls and call slice for each viewport. Collapsing either axis
 * reuses the same matrix. Keys for drill-down survive slicing and JSON.
 */
export function pivotView<T>(matrix: PivotMatrix<T>, options: PivotViewOptions = {}): PivotView {
    const { scope } = matrix;
    const expanded = visible(matrix.rows, options.collapsedRows);
    const rows = options.sort?.length ? orderRows(matrix, expanded, options.sort) : expanded;
    const columns = visible(matrix.columns, options.collapsedColumns);
    const labels = matrix.measures.map((m, i) => options.labels?.[i] ?? (typeof m === 'string'
        ? m : m.aggregate === 'count' ? options.countLabel ?? 'Count' : m.field + ' (' + m.aggregate + ')'));
    const total = scope === 'loaded' ? options.loadedLabel ?? 'Loaded' : options.totalLabel ?? 'Total';
    const name = (band: PivotBand) => band.path.map(key => key ?? options.blankLabel ?? '—').join(' / ');
    const rowCount = rows.length;
    const columnCount = columns.length * labels.length;
    return {
        rowCount, columnCount,
        columnKey(index) {
            if (!Number.isInteger(index) || index < 0 || index >= columnCount + labels.length) return;
            return sortKey(columns[Math.floor(index / labels.length)]?.id ?? '[]', index % labels.length);
        },
        slice(range = {}) {
            const start = Math.max(0, Math.trunc(range.columnStart ?? 0));
            const end = Math.min(columnCount, start + Math.trunc(range.columnCount ?? columnCount));
            const fields: Column[] = [{ field: 'label', index: 1, sortKey: 'label', header: options.header ?? 'Group', type: 'text' }];
            const requested = range.columnIndices;
            const append = (i: number) => {
                if (i >= columnCount) {
                    const measure = i - columnCount;
                    fields.push({ field: 't' + measure, index: i + 2, header: total + ' · ' + labels[measure],
                        type: 'number', bandId: '[]', sortKey: sortKey('[]', measure), measure });
                    return;
                }
                const band = columns[Math.floor(i / labels.length)];
                const measure = i % labels.length;
                fields.push({ field: 'c' + i, index: i + 2, expandable: !measure && band.hasChildren, type: 'number', header: name(band) + ' · ' + labels[measure],
                    bandId: band.id, path: band.path, sortKey: sortKey(band.id, measure), measure });
            };
            if (requested) {
                for (const i of new Set(requested)) {
                    if (Number.isInteger(i) && i >= 0 && i < columnCount + labels.length) append(i);
                }
            } else {
                for (let i = start; i < end; i++) append(i);
                for (let i = 0; i < labels.length; i++) append(columnCount + i);
            }
            function project(band: PivotBand): Row {
                const row: Row = { id: band.id, label: band.path.length ? name(band) : total };
                if (band.path.length && band.hasChildren) row.expandable = true;
                if (requested) {
                    for (let i = 1; i < fields.length; i++) {
                        const col = fields[i];
                        const values = matrix.values(band.id, col.bandId);
                        if (values) row[col.field as `c${number}` | `t${number}`] = values[col.measure!];
                    }
                    return row;
                }
                for (let i = start; i < end;) {
                    const values = matrix.values(band.id, columns[Math.floor(i / labels.length)].id);
                    const next = Math.min(end, i + labels.length - i % labels.length);
                    if (values) while (i < next) {
                        row[`c${i}`] = values[i % labels.length];
                        i++;
                    }
                    else i = next;
                }
                matrix.values(band.id)?.forEach((value, i) => { row[`t${i}`] = value; });
                return row;
            }
            const from = Math.max(0, Math.trunc(range.rowStart ?? 0));
            const to = from + Math.max(0, Math.trunc(range.rowCount ?? rowCount));
            return {
                ...(range.includeKeys ? { columnKeys: Array.from({ length: columnCount + labels.length },
                    (_, i) => sortKey(columns[Math.floor(i / labels.length)]?.id ?? '[]', i % labels.length)) } : {}),
                scope, rowCount, columnCount, columns: fields, rows: rows.slice(from, to).map(project),
                totals: project(matrix.rows[matrix.rows.length - 1]),
            };
        },
    };
}
