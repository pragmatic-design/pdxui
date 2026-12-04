// Named number and date formats (#1619). An app names a format once — `money`, `shortDate` — and
// writes the name where it wrote the Intl options: `$n(x, 'money')`, `<pdx-number-input format="money">`,
// a grid column's `format: 'money'`. Changing the currency is then one line, not a search-and-replace.
//
// Registered by `initI18n({ numberFormats, dateFormats })`, or by `defineFormats()` for an app that
// formats without translating: initI18n also fixes the app's locales, which every component then
// formats in, and a page that only wants a named format must not change that.

import { DEV } from '../utils/env';

/** The formats an app names: number formats and date formats, each a set of Intl options. */
export interface NamedFormats {
    /** Number formats by name: `{ money: { style: 'currency', currency: 'EUR' } }`. */
    numberFormats?: Record<string, Intl.NumberFormatOptions>;
    /** Date formats by name: `{ short: { dateStyle: 'short' } }`. */
    dateFormats?: Record<string, Intl.DateTimeFormatOptions>;
}

const numberFormats = new Map<string, Intl.NumberFormatOptions>();
const dateFormats = new Map<string, Intl.DateTimeFormatOptions>();
// One notice per kind and name: a grid asks for the same name in every cell.
const warned = new Set<string>();

/**
 * Register named number and date formats. Adds to the ones already registered; a name given again
 * is replaced. Needs no locale: the format is applied in whatever locale formats it.
 */
export function defineFormats(formats: NamedFormats): void {
    for (const [name, options] of Object.entries(formats.numberFormats ?? {})) numberFormats.set(name, options);
    for (const [name, options] of Object.entries(formats.dateFormats ?? {})) dateFormats.set(name, options);
}

/** Forget every named format (resetI18n, tests). */
export function clearNamedFormats(): void {
    numberFormats.clear();
    dateFormats.clear();
    warned.clear();
}

function unknown(kind: 'number' | 'date', name: string, known: Map<string, unknown>): undefined {
    if (DEV && !warned.has(`${kind}:${name}`)) {
        warned.add(`${kind}:${name}`);
        const names = [...known.keys()];
        console.warn(
            `[pdx-i18n] PDX_UNKNOWN_FORMAT: no ${kind} format is named '${name}'; it is formatted with the `
            + `defaults. ${names.length ? `The ${kind} formats are: ${names.map((n) => `'${n}'`).join(', ')}.` : `None is registered.`} `
            + `Name it in initI18n({ ${kind}Formats }) or defineFormats({ ${kind}Formats }).`,
        );
    }
    return undefined;
}

/**
 * The options of the number format named `name`, or undefined — said once in development
 * (PDX_UNKNOWN_FORMAT) — when no number format has that name.
 */
export function numberFormatOptions(name: string): Intl.NumberFormatOptions | undefined {
    return numberFormats.get(name) ?? unknown('number', name, numberFormats);
}

/**
 * The options of the date format named `name`, or undefined — said once in development
 * (PDX_UNKNOWN_FORMAT) — when no date format has that name.
 */
export function dateFormatOptions(name: string): Intl.DateTimeFormatOptions | undefined {
    return dateFormats.get(name) ?? unknown('date', name, dateFormats);
}
