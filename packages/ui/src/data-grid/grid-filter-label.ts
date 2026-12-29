// What a filter chip says for a filter's value: the value as its column shows it (#1957).
import type { AnyColumn } from './grid-context';
import { filterLabel } from '../shared/filter-label';

/**
 * One value as the column says it: its `format` when it is a function, else the label of the
 * matching `filterOptions` entry, else a yes/no for a boolean and the locale's date for a date — as a
 * group row says them. The stored code is the last resort.
 */
function valueLabel(value: unknown, col: AnyColumn | undefined): string {
    if (value == null) return '';
    const def = col?.def;
    if (typeof def?.format === 'function') {
        const label = def.format(value, {});
        return label == null ? '' : String(label);
    }
    const option = def?.filterOptions?.find((o) => o.value === value);
    if (option) return option.label;
    return filterLabel(value, def);
}

/**
 * A filter's value for its chip. A list — the value of `in` and `notin` — is each of its values,
 * labelled one by one and joined with a comma, never the codes `String()` would join.
 */
export function filterValueLabel(value: unknown, col: AnyColumn | undefined, selected?: { value: unknown; label: string }[], range = false): string {
    if (Array.isArray(value)) {
        const labels = new Map(selected?.map(o => [o.value, o.label]));
        return value.map(v => labels.get(v) ?? (v == null ? range ? '∞' : filterLabel(v) : valueLabel(v, col))).join(range ? ' – ' : ', ');
    }
    return valueLabel(value, col);
}
