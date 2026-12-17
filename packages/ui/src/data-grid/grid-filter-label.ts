// What a filter chip says for a filter's value: the value as its column shows it (#1957).
import type { AnyColumn } from './grid-context';
import { t } from './grid-i18n';
import { resolveLocale } from '../shared/locale';

/**
 * One value as the column says it: its `format` when it is a function, else the label of the
 * matching `filterOptions` entry, else a yes/no for a boolean and the locale's date for a date — as a
 * group row says them. The stored code is the last resort.
 */
function valueLabel(value: unknown, col: AnyColumn | undefined): string {
    if (value == null) return '';
    const def = col?.def as { format?: unknown; filterOptions?: { label: string; value: unknown }[] } | undefined;
    if (typeof def?.format === 'function') {
        const label = (def.format as (v: unknown, r: Record<string, unknown>) => unknown)(value, {});
        return label == null ? '' : String(label);
    }
    const option = def?.filterOptions?.find((o) => o.value === value);
    if (option) return option.label;
    if (typeof value === 'boolean') return t(value ? 'filter.yes' : 'filter.no');
    if (value instanceof Date) return value.toLocaleDateString(resolveLocale(document.documentElement));
    return String(value);
}

/**
 * A filter's value for its chip. A list — the value of `in` and `notin` — is each of its values,
 * labelled one by one and joined with a comma, never the codes `String()` would join.
 */
export function filterValueLabel(value: unknown, col: AnyColumn | undefined): string {
    if (Array.isArray(value)) return value.map((v) => valueLabel(v, col)).join(', ');
    return valueLabel(value, col);
}
