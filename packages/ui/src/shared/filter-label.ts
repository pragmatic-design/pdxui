import { uiString } from './i18n';
import { cellLocale, dateFormat, namedFormat, money } from './field-format';

interface Display {
    type?: string;
    format?: unknown;
    currency?: string;
}

/** Format only the label. Checkbox keys and the transport payload retain their types. */
export function filterLabel(value: unknown, display?: Display): string {
    if (value == null) return uiString('data-grid', 'filter.blanks');
    if (typeof display?.format === 'string') {
        const text = namedFormat(value, display.format, display.type ?? 'text');
        if (text != null) return text;
    }
    if (display?.type === 'currency') return money(value, display.currency, undefined);
    if (typeof value === 'boolean') return uiString('data-grid', value ? 'filter.yes' : 'filter.no');
    if (value instanceof Date) return dateFormat(cellLocale()).format(value);
    return String(value);
}
