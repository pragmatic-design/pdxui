import { batch, computed, signal } from '../reactivity/signal';
import type { ReadonlySignal } from '../utils/types';
import type { DataSource } from './data-source';
import type { AggregateDescriptor, GroupDescriptor } from './data-utils';
import type { CompositeFilter, FilterDescriptor } from './transport';

type Aggregate = AggregateDescriptor['aggregate'];
type Field<T> = (keyof T & string) | '';
type Filters = (CompositeFilter | FilterDescriptor)[];

/** A projected group, without a second copy of its records. */
export interface QueryReportRow {
    field: string;
    value: unknown;
    count: number;
    result: number;
}

export interface QueryReport<T> {
    /** Group field, or an empty string in the record view. */
    readonly field: ReadonlySignal<Field<T>>;
    /** The last selected measure, also while inspecting its records. */
    readonly aggregate: ReadonlySignal<Aggregate>;
    /** Empty until the current query succeeds. */
    readonly rows: ReadonlySignal<readonly QueryReportRow[]>;
    /** The chosen group while showing its records. */
    readonly detail: ReadonlySignal<QueryReportRow | null>;
    /** Change the grouping or measure. An empty field returns to all matching records. */
    by(field: Field<T>, aggregate?: Aggregate): void;
    /** Open a current result, preserving composite filters and typed group values. */
    drill(row: QueryReportRow): boolean;
    /** Restore the report unless another filter or grouping has taken its place. */
    back(): boolean;
}

/**
 * Project one measure and row counts across all matching records in a DataSource.
 * Bind the filter builder and grid to the original source. Grouping and drilling
 * each issue a single read. The caller retains ownership of the source.
 */
export function createQueryReport<T>(source: DataSource<T>, measure: keyof T & string): QueryReport<T> {
    const metric = signal<Aggregate>('sum');
    const selected = signal<{ field: Field<T>; aggregates: AggregateDescriptor[] } | null>(null);
    const history = signal<{
        row: QueryReportRow;
        filters: Filters;
        groups: GroupDescriptor[];
        applied: Filters;
    } | null>(null);
    const detail = computed(() => {
        const step = history();
        return step && step.applied === source.filter() && !source.group().length ? step.row : null;
    });
    const field = computed(() => {
        const group = selected();
        return group && source.group()[0] === group ? group.field : '';
    });
    const rows = computed(() => {
        const key = field();
        if (!key || source.isLoading() || source.error()) return [];
        const countKey = measure + '_count';
        const resultKey = measure + '_' + metric();
        const out: QueryReportRow[] = [];
        for (const group of source.groups() ?? []) {
            if (group.field !== key) continue;
            const count = group.aggregates?.[countKey];
            const result = group.aggregates?.[resultKey];
            if (typeof count === 'number' && typeof result === 'number') {
                out.push({ field: key, value: group.value, count, result });
            }
        }
        return out;
    });

    function by(key: Field<T>, aggregate = metric.peek()) {
        const aggregates: AggregateDescriptor[] = [{ field: measure, aggregate: 'count' }];
        if (aggregate !== 'count') aggregates.push({ field: measure, aggregate });
        batch(() => {
            const step = history.peek();
            if (step && detail.peek()) source.setFilter(step.filters);
            history.set(null);
            metric.set(aggregate);
            const group = key ? { field: key, aggregates } : null;
            selected.set(group);
            source.setGroup(group ? [group] : []);
        });
    }

    function drill(row: QueryReportRow) {
        if (!rows.peek().includes(row)) return false;
        const filters = source.filter.peek();
        const groups = source.group.peek();
        // Keep the drill outside an OR, and out of the builder's editable chips.
        const exists = filters.some(f => 'field' in f && f.field === row.field
            && f.operator === 'eq' && f.value === row.value);
        const applied: Filters = exists ? filters : [...filters, { field: row.field, operator: 'eq', value: row.value }];
        batch(() => {
            history.set({ row, filters, groups, applied });
            if (!exists) source.setFilter(applied);
            source.setGroup([]);
        });
        return true;
    }

    function back() {
        const step = history.peek();
        if (!step || !detail.peek()) return false;
        batch(() => {
            history.set(null);
            if (step.filters !== step.applied) source.setFilter(step.filters);
            source.setGroup(step.groups);
        });
        return true;
    }

    return { field, aggregate: metric, rows, detail, by, drill, back };
}
