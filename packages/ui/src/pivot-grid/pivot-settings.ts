import { batch, computed, signal, type PivotMeasure, type PivotState } from '@pdxui/core';
import type { Column, PivotBindings, Report } from './pivot-report';

/** Field configuration, saved reports and the open drill-down. */
export function pivotSettings(props: PivotBindings, report: Report) {
    /** Copy report preferences without including source records. */
    function getState(): PivotState<unknown> {
        return structuredClone({ version: 1, layout: props.layout, labels: props.labels, sort: props.sort, filter: props.source ? report.active() : props.filter, having: props.having,
            searchTerm: props.source ? props.source.search() : props.searchTerm, collapsedRows: report.foldY(), collapsedColumns: report.foldX(),
            frozenColumns: props.frozenColumns, hiddenColumns: props.hiddenColumns, columnWidths: props.columnWidths });
    }
    /** Restore report preferences and keep source-owned filter constraints. */
    function applyState(state: PivotState<unknown>) {
        const saved = structuredClone(state);
        if (saved?.version !== 1 || !saved.layout || !saved.columnWidths || typeof saved.searchTerm !== 'string'
            || ![saved.labels, saved.sort, saved.filter, saved.having, saved.collapsedRows, saved.collapsedColumns,
                saved.frozenColumns, saved.hiddenColumns].every(Array.isArray)) throw new TypeError('PDX_PIVOT_INVALID_STATE');
        batch(() => {
            props.layout = saved.layout;
            props.labels = saved.labels;
            props.sort = saved.sort;
            props.having = saved.having;
            report.foldY.set(saved.collapsedRows);
            report.foldX.set(saved.collapsedColumns);
            props.frozenColumns = saved.frozenColumns;
            props.hiddenColumns = saved.hiddenColumns;
            props.columnWidths = saved.columnWidths;
            if (props.source) report.applyFilter(saved.filter);
            else props.filter = saved.filter;
            if (props.source) props.source.setSearch(saved.searchTerm, report.searchKeys());
            else props.searchTerm = saved.searchTerm;
        });
    }
    const choices = computed(() => props.panel ? measureChoices() : []);
    function measureChoices() {
        const list: { name: string; value: PivotMeasure<unknown> }[] = [];
        if (!report.matrix().measures.some(m => typeof m !== 'string' && m.aggregate === 'count')) {
            list.push({ name: report.text('count'), value: { aggregate: 'count' } });
        }
        for (const f of report.schema()) {
            if (f.type !== 'number') continue;
            for (const kind of ['sum', 'avg', 'min', 'max'] as const) {
                if (report.matrix().measures.some(m => typeof m === 'string' ? m === f.field && kind === 'sum'
                    : m.aggregate === kind && m.field === f.field)) continue;
                list.push({ name: (f.label || f.field) + ' · ' + report.text(kind), value: { field: f.field, aggregate: kind } });
            }
        }
        return list;
    }
    function addMeasure(event: Event) {
        const select = event.target as HTMLSelectElement;
        const item = select.value && choices()[Number(select.value)];
        select.value = '';
        if (!item) return;
        setMeasures([...report.matrix().measures, item.value], props.labels.slice());
    }
    function editMeasures(i: number, earlier: boolean) {
        const next = [...report.matrix().measures];
        const names = report.matrix().measures.map((_, index) => props.labels[index] || '');
        const [picked] = next.splice(i, 1);
        const [name] = names.splice(i, 1);
        if (earlier) {
            next.splice(i - 1, 0, picked);
            names.splice(i - 1, 0, name);
        }
        setMeasures(next, names);
    }
    function setMeasures(measures: PivotMeasure<unknown>[], names: string[]) {
        resetTracks();
        props.labels = names;
        props.layout = { ...props.layout, measures };
    }
    function resetTracks() {
        props.sort = [];
        props.having = [];
        if (report.sizing().custom) props.columnWidths = {};
        if (props.frozenColumns.length) props.frozenColumns = [];
        if (props.hiddenColumns.length) props.hiddenColumns = [];
    }
    function move(name: string, field: string, reorder: boolean) {
        const from = name === 'rows' ? 'rows' : 'columns';
        const to = from === 'rows' ? 'columns' : 'rows';
        const fields = [...(props.layout[from] ?? [])];
        const i = fields.indexOf(field);
        if (i < 0 || (reorder && !i)) return;
        const [picked] = fields.splice(i, 1);
        if (reorder) fields.splice(i - 1, 0, picked);
        report.foldX.set([]);
        report.foldY.set([]);
        resetTracks();
        props.layout = { ...props.layout, [from]: fields, [to]: reorder ? props.layout[to] : [...(props.layout[to] ?? []), picked] };
    }
    // Keep only the intersection. Re-read its records from each new matrix
    // so edits, removals and page changes cannot leave a stale detail list.
    const drill = signal<{ rowId: string; columnId: string; measure: number } | null>(null);
    let opener: HTMLElement | null = null;
    let detailFocus: HTMLElement | null = null;
    function rememberFocus(event: FocusEvent) {
        detailFocus = event.target as HTMLElement;
    }
    function focusDetail() {
        props.host.querySelector<HTMLElement>('.pdx-pivot-detail button')?.focus();
    }
    const drilled = computed(() => {
        const key = drill();
        return key && { ...key, records: report.matrix().records(key.rowId, key.columnId), scope: report.matrix().scope };
    });
    function resetDetail() {
        void props.source;
        void props.layout;
        drill.set(null);
        opener = detailFocus = null;
    }
    function syncDetail() {
        const current = drilled();
        if (!current) return;
        const previous = detailFocus;
        // A snippet can replace the focused command, for example after removing
        // a record. Only recover focus if the user did not move it elsewhere.
        if (previous) queueMicrotask(() => {
            if (!previous.isConnected && props.host.isConnected && document.activeElement === document.body) {
                if (drilled()) focusDetail();
                else closeDetail();
            }
        });
        if (!current.records.length) {
            drill.set(null);
            detailFocus = null;
        }
    }
    function closeDetail() {
        drill.set(null);
        (opener?.isConnected ? opener : props.host.querySelector<HTMLElement>('.pdx-pivot-sort'))?.focus();
        opener = detailFocus = null;
    }
    function inspect(rowId: string, col: Column, event: Event) {
        if (event.type === 'click' && props.cellSelection && (event as MouseEvent).shiftKey) return;
        const key = { rowId, columnId: col.bandId!, measure: col.measure! };
        if (props.remote) {
            props.pdxRequestDetail({ ...key, query: report.request(report.windowRange(), report.fixed()) });
            return;
        }
        if (!props.detail) {
            props.pdxDrill({ ...key, records: report.matrix().records(rowId, key.columnId), scope: report.matrix().scope });
            return;
        }
        opener = (event.target as Element).closest('[role=gridcell]')?.querySelector('button') ?? null;
        drill.set(key);
        const current = drilled();
        if (current) props.pdxDrill(current);
        queueMicrotask(focusDetail);
    }

    return {
        inspect, getState, applyState, move, editMeasures, addMeasure, rememberFocus, closeDetail,
        drilled, choices, resetDetail, syncDetail,
    };
}
