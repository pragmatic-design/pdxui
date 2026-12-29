// Cell and filter labels use the same localised formats without importing the grid.
import { DEV, numberFormatOptions, dateFormatOptions } from '@pdxui/core';
import { resolveLocale, numberFormat } from './locale';

/** The locale a cell formats in. */
export function cellLocale(own?: string): string {
    return resolveLocale(document.documentElement, own);
}

const dateFormats = new Map<string, Intl.DateTimeFormat>();
export function dateFormat(locale: string, options?: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
    const key = options ? `${locale}|${JSON.stringify(options)}` : locale;
    let f = dateFormats.get(key);
    if (!f) { f = new Intl.DateTimeFormat(locale, options); dateFormats.set(key, f); }
    return f;
}

/**
 * `value` in the format named `name` — a date format for a `date` column, a number format otherwise —
 * in the cell's locale; null when no format has that name (said once, PDX_UNKNOWN_FORMAT), so the
 * column's type formats it.
 */
export function namedFormat(value: unknown, name: string, type: string): string | null {
    if (type === 'date') {
        const options = dateFormatOptions(name);
        if (!options) return null;
        if (value == null) return '—';
        const d = value instanceof Date ? value : new Date(value as string);
        return Number.isNaN(d.getTime()) ? String(value) : dateFormat(cellLocale(), options).format(d);
    }
    const options = numberFormatOptions(name);
    if (!options) return null;
    if (value == null) return '—';
    const n = Number(value);
    return Number.isNaN(n) ? String(value) : numberFormat(cellLocale(), options).format(n);
}

// One notice per column with a currency cell that names no currency.
const _warnedNoCurrency = new WeakSet<object>();

/**
 * An amount: in `code`'s currency when one is named; with none, a number with two decimals and a dev
 * warning, never a currency assumed (it was EUR). An invalid code is the number alone.
 */
export function money(value: unknown, code: string | undefined, locale: string | undefined, col?: { def: object; field: string }): string {
    const n = Number(value);
    if (Number.isNaN(n)) return String(value);
    const loc = cellLocale(locale);
    if (code) {
        try { return numberFormat(loc, { style: 'currency', currency: code }).format(n); } catch (err) {
            if (!(err instanceof RangeError)) throw err;
        }
    } else if (DEV && col && !_warnedNoCurrency.has(col.def)) {
        _warnedNoCurrency.add(col.def);
        console.warn(`[pdx] data-grid: column '${(col.def as { field?: string }).field ?? col.field}' is type currency with no currency: `
            + `it is shown as a number. Name it on the column: currency: 'EUR'.`);
    }
    return numberFormat(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}
