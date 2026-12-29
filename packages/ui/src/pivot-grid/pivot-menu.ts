import { nextSort, opsForType, toFilterFields } from '@pdxui/core';
import type { CompositeFilter, FilterDescriptor, FieldDefinition, FilterField, PivotSlice, SortDescriptor } from '@pdxui/core';
import { openGridMenu, closeGridMenu, type GridMenuItem } from '../data-grid/grid-menu';
import { followFilter } from '../shared/follow-filter';
import { showWhenReady } from '../shared/show-when-ready';
import { uiString } from '../shared/i18n';
import '@pdxui/design/components/menu.css';

type Condition = FilterDescriptor | CompositeFilter;
type Column = PivotSlice['columns'][number];

export interface PivotMenu {
    sort: SortDescriptor[];
    order: (items: SortDescriptor[]) => void;
    fields: FieldDefinition[];
    rows: readonly string[];
    columns: readonly string[];
    filters: Condition[];
    apply: (items: Condition[]) => void;
    freeze?: { active: boolean; toggle: () => void };
    hide?: () => void;
    reset?: () => void;
    groups?: { rules: Condition[]; update: (items: Condition[]) => void };
    lookup: { distinctValues: (field: string) => Promise<unknown[]> };
}

const text = (key: string) => uiString('pivot-grid', key);

function sortItems(key: string, { sort, order }: PivotMenu): GridMenuItem[] {
    const current = sort.find(s => s.field === key);
    const items: GridMenuItem[] = [];
    for (const dir of ['asc', 'desc'] as const) {
        items.push({ label: text(dir), checked: current?.dir === dir,
            select: () => order(nextSort(sort, key, dir)) });
    }
    if (sort.length && !current) {
        for (const dir of ['asc', 'desc'] as const) {
            items.push({ label: text(dir === 'asc' ? 'thenAsc' : 'thenDesc'),
                select: () => order(nextSort(sort, key, dir, true)) });
        }
    }
    if (current) items.push({ label: text('removeSort'), select: () => order(sort.filter(s => s !== current)) });
    if (sort.length > 1) items.push({ label: text('clearSort'), select: () => order([]) });
    return items;
}

/** Only the fields represented by this heading can be replaced. The caller
 * merges edits into the full query, preserving non-editable constraints. */
export function openPivotMenu(anchor: HTMLElement, column: Column, options: PivotMenu, signal: AbortSignal) {
    const items = sortItems(column.sortKey, options);
    if (options.freeze) items.push({ label: text(options.freeze.active ? 'unfreeze' : 'freeze'), select: options.freeze.toggle });
    if (options.hide) items.push({ label: text('hide'), select: options.hide });
    if (options.reset) items.push({ label: text('reset'), select: options.reset });
    const { filters, apply } = options;
    const names = column.field === 'label' ? options.rows : options.columns.slice(0, column.path?.length ?? 0);
    const fields = toFilterFields(options.fields).filter(f => names.includes(f.field));
    const keyOf = (f: Condition) => {
        const first = 'field' in f ? f : f.filters[0];
        return first && 'field' in first ? first.field : '';
    };
    const other = filters.filter(f => !names.includes(keyOf(f)));
    const path = column.path;
    if (path?.length && names.length === fields.length) {
        const keep: FilterDescriptor[] = [];
        for (const [i, field] of names.entries()) {
            const info = fields.find(f => f.field === field);
            if (!info) break;
            const value = path[i];
            const explicit = options.fields.find(f => f.field === field)?.filterOperators;
            const list = info.setFilter || info.options?.length || info.optionsSource;
            if (value === null && info.operators.includes('isnull')) {
                // Both null and a missing property belong to the blank band.
                keep.push({ field, operator: 'isnull', value });
            } else if (info.operators.includes('eq') || (!explicit && list && info.multiple === false)) {
                keep.push({ field, operator: 'eq', value });
            } else if (info.operators.includes('in')) {
                keep.push({ field, operator: 'in', value: [value] });
            }
        }
        if (keep.length === path.length) {
            items.push({ label: text('keep') + ' ' + path.map(v => v ?? '—').join(' / '),
                select: () => apply([...other, ...keep]) });
        }
    }
    const editor = (field: FilterField, rules: Condition[], update: (items: Condition[]) => void, group = false) => {
        // A two-condition editor can only replace rules it can round-trip.
        const current = rules.find(f => 'field' in f ? f.field === field.field :
            f.filters.length === 2 && f.filters.every(part => 'field' in part && part.field === field.field));
        const rest = rules.filter(f => f !== current);
        items.push({ label: group ? field.label : text('editFilter') + ' ' + field.label, select: pointer => {
            void showWhenReady(anchor, signal, import('./pivot-editor'), m =>
                m.editFilter(anchor, field, current,
                    value => update(value ? [...rest, value] : rest), options.lookup, pointer, signal));
        } });
        if (group && current) items.push({ label: text('clearGroup'), select: () => update(rest) });
    };
    if (column.measure !== undefined && options.groups) {
        const operators = opsForType('number');
        editor({ field: column.sortKey, type: 'number', label: text('group') + ' ' + column.header,
            operators: ['gt', ...operators.filter(op => op !== 'gt')] }, options.groups.rules, options.groups.update, true);
    }
    for (const field of fields) editor(field, filters, apply);
    if (other.length < filters.length) {
        items.push({ label: text('clearColumn'), select: () => apply(other) });
    }
    present(anchor, column.header, items, signal);
}

export function openValueMenu(anchor: HTMLElement, signal: AbortSignal, inspect: () => void,
    copy?: () => void, range?: () => void) {
    const items: GridMenuItem[] = [{ label: text('view'), select: inspect }];
    if (copy) items.push({ label: text('copy'), select: copy });
    if (range) items.push({ label: text('range'), select: range });
    present(anchor, anchor.getAttribute('aria-label') ?? text('detail'), items, signal);
}

function present(anchor: HTMLElement, label: string, items: GridMenuItem[], signal: AbortSignal) {
    signal.addEventListener('abort', () => closeGridMenu(anchor), { once: true });
    openGridMenu(anchor, items, {
        label,
        menuClass: 'pdx-menu pdx-pivot-menu',
        itemClass: 'pdx-menu-item',
        place: menu => followFilter(menu, anchor, anchor),
    });
}
