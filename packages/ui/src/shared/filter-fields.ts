// The parts of a filter that a filter ROW draws as well as the popover: a field's description, its
// operators and their names, and the value picker of an enum. Apart from filter-popover.ts (#1975):
// pdx-data-grid's inline filter row builds these when it mounts, and the popover is a chunk the grid
// loads on demand.

import type { FilterOperator, FilterOptionsLoader, FieldType } from '@pdxui/core';
import { opsForType } from '@pdxui/core';
import { uiString, uiAttr } from './i18n';
// The `shared` strings it names (the enum picker's placeholder), registered when it loads: with the
// filter row, not later with the popover's chunk.
import './shared-strings';
import { createLazy, type LazyControl } from './lazy-tags';
import { onControlValue } from './model-event';
import { operatorLabel } from './filter-strings';

export interface FilterFieldInfo {
    field: string;
    label: string;
    type: FieldType;
    operators?: FilterOperator[];
    options?: { label: string; value: unknown }[];
    /** Enum/lookup: allow multiple selected values (operator `in`/`notin`). */
    multiple?: boolean;
    /** Enum/lookup: type-to-search in the value editor. */
    searchable?: boolean;
    /** Enum/lookup: load options on demand (server-side autocomplete). */
    optionsSource?: FilterOptionsLoader;
    /** Set/Excel filter: searchable checklist of distinct values (+ select-all). */
    setFilter?: boolean;
}

/** The checkbox list uses native inputs. A condition needs an operator and one typed value. */
export function hasFilterList(field: FilterFieldInfo): boolean {
    return !!(field.options?.length || field.optionsSource || field.setFilter);
}

export function filterInputTag(type: string) {
    return type === 'date' ? 'pdx-date-picker'
        : type === 'number' || type === 'currency' ? 'pdx-number-input' : 'pdx-input';
}

export interface OperatorOption {
    value: FilterOperator;
    label: string;
}

// ─── Operator labels ───────────────────────────────────────

/** The operator's name in the app's language (filter-strings.ts, #1519). */
export function getOpLabel(op: FilterOperator, type?: string): string {
    return operatorLabel(op, type);
}

/** Get operators for a field. */
export function getFieldOperators(field: FilterFieldInfo): OperatorOption[] {
    const ops = field.operators ?? opsForType(field.type);
    return ops.map(op => ({ value: op, label: getOpLabel(op, field.type) }));
}

/** Enum/lookup editor backed by pdx-select (search + server-side options): several values, or one
 *  when the field says `multiple: false` (#1957). `currentValues` are pre-selected (as strings);
 *  `onChange` receives the string values, at most one in single mode. */
export function buildEnumSelect(
    field: FilterFieldInfo,
    currentValues: string[],
    onChange: (values: string[]) => void,
): HTMLElement {
    const multiple = field.multiple !== false;
    const sel = createLazy<LazyControl>('pdx-select');
    sel.size = 'sm';
    sel.multiple = multiple;
    sel.clearable = true;
    sel.searchable = !!(field.searchable || field.optionsSource);
    uiAttr(sel, 'placeholder', () => uiString('shared', 'select'));
    // Compact trigger in narrow filter cells: collapse chips to "N selected".
    if (multiple) sel.maxTagCount = 0;

    const toOpts = (items: { label: string; value: unknown }[]) =>
        items.map(o => ({ label: o.label, value: String(o.value) }));

    requestAnimationFrame(() => {
        if (field.options && field.options.length) sel.options = toOpts(field.options);
        if (currentValues.length) sel.value = multiple ? currentValues : currentValues[0];
    });

    // Server-side: feed options from the loader on open + as the user types.
    if (field.optionsSource) {
        const load = (q: string) => field.optionsSource!(q).then(items => { sel.options = toOpts(items); });
        load('');
        let t: ReturnType<typeof setTimeout> | null = null;
        sel.addEventListener('pdx-search', (e) => {
            if (t) clearTimeout(t);
            const query = (e as CustomEvent<{ query?: string }>).detail?.query ?? '';
            t = setTimeout(() => load(query), 200);
        });
    }

    // Its model event, `value-change` (#481): the selected values, an array in multiple mode; one
    // value, or none, in single mode.
    const values = (v: unknown): string[] =>
        Array.isArray(v) ? v.map(String) : v == null || v === '' ? [] : [String(v)];
    onControlValue(sel, 'pdx-change', (e) => (multiple ? e.detail?.values : e.detail?.value), (v) => onChange(values(v)));
    sel.addEventListener('pdx-clear', () => onChange([]));
    return sel;
}
