// The parts of a filter that a filter ROW draws as well as the popover: a field's description, its
// operators and their names, and the value picker of an enum. Apart from filter-popover.ts (#1975):
// pdx-data-grid's inline filter row builds these when it mounts, and the popover is a chunk the grid
// loads on demand.

import type { FilterOperator, FilterField } from '@pdxui/core';
import { opsForType, RELATIVE_DATE_OPS } from '@pdxui/core';
import { uiString, uiAttr } from './i18n';
// The `shared` strings it names (the enum picker's placeholder), registered when it loads: with the
// filter row, not later with the popover's chunk.
import './shared-strings';
import { createLazy, type LazyControl, type LazyTag } from './lazy-tags';
import { onControlValue } from './model-event';
import { filterSearch } from './filter-search';
import { operatorLabel } from './filter-strings';

/** Both editors accept the core schema. Grid columns may leave operators implicit. */
export interface FilterFieldInfo extends Omit<FilterField, 'operators'> {
    operators?: FilterOperator[];
}

/** The checkbox list uses native inputs. A condition needs an operator and one typed value. */
export function hasFilterList(field: FilterFieldInfo): boolean {
    return !!(field.options?.length || field.optionsSource || field.setFilter);
}

/** Empty checks and relative dates use the operator alone. */
export function isNoValueOp(op: FilterOperator): boolean {
    return op === 'isnull' || op === 'isnotnull' || RELATIVE_DATE_OPS.includes(op);
}

export function filterInputTag(type: string) {
    return type === 'date' ? 'pdx-date-picker'
        : type === 'number' || type === 'currency' ? 'pdx-number-input' : 'pdx-input';
}

// Native radios keep arrow-key navigation and require no lazy text or select editor.
export function simpleBoolean(field: FilterFieldInfo): boolean {
    return field.type === 'boolean' && (!field.operators || (field.operators.length === 1 && field.operators[0] === 'eq'));
}

/** Use the same controls for speculative loading and for the actual dialog. */
export function filterControls(field: FilterFieldInfo): LazyTag[] {
    return hasFilterList(field) || simpleBoolean(field) ? [] : ['pdx-select', filterInputTag(field.type)];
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
 *  when the field says `multiple: false` (#1957). The control uses strings internally.
 *  Preserve lookup keys across searches, including false, zero and strings like "1". */
export function buildEnumSelect(
    field: FilterFieldInfo,
    currentValues: unknown[],
    onChange: (values: unknown[]) => void,
    cleanup: (stop: () => void) => void,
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

    const key = (v: unknown) => typeof v === 'string' && !v.startsWith(':') ? v : ':' + typeof v + ':' + String(v);
    let selected = currentValues;
    const keys = new Map<string, unknown>();
    function toOpts(items: { label: string; value: unknown }[]) {
        keys.clear();
        for (const value of selected) keys.set(key(value), value);
        return items.map(({ label, value }) => {
            const id = key(value);
            keys.set(id, value);
            return { label, value: id };
        });
    }

    if (field.options?.length) sel.options = toOpts(field.options);
    const frame = requestAnimationFrame(() => {
        if (selected.length) sel.value = multiple ? selected.map(key) : key(selected[0]);
    });

    cleanup(() => cancelAnimationFrame(frame));
    if (field.optionsSource) {
        const lookup = filterSearch(sel, field.optionsSource, items => { sel.options = toOpts(items); });
        const onSearch = (e: Event) => lookup.search((e as CustomEvent).detail?.query ?? '', true);
        sel.addEventListener('pdx-search', onSearch);
        cleanup(() => {
            lookup.cancel();
            sel.removeEventListener('pdx-search', onSearch);
        });
        lookup.search('');
    }

    // Its model event, `value-change` (#481): the selected values, an array in multiple mode; one
    // value, or none, in single mode.
    function update(v: unknown) {
        const ids = Array.isArray(v) ? v : v == null || v === '' ? [] : [v];
        selected = ids.map(id => keys.has(String(id)) ? keys.get(String(id)) : id);
        onChange(selected);
    }
    onControlValue(sel, 'pdx-change', (e) => (multiple ? e.detail?.values : e.detail?.value), update);
    sel.addEventListener('pdx-clear', () => update([]));
    return sel;
}
