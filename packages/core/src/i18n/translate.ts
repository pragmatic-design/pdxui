// i18n Translate — $t() function with ICU MessageFormat pluralization.
// Reads locale signal internally → auto-reactive in templates.
// Fallback chain: current locale → default locale → key as-is.

import { locale, withRenderLocale } from './locale';
import { formatNumber } from './format';
import { signal } from '../reactivity/signal';

// ─── Types ─────────────────────────────────────────────────────────

type Messages = Record<string, string>;

// ─── Translation Store ─────────────────────────────────────────────

/** Flat messages keyed by locale: Map<locale, Map<dotKey, string>> */
let translations = new Map<string, Messages>();
let fallbackLocale = 'en';

/**
 * A version per locale, so a dictionary that arrives LATE reaches what already rendered.
 *
 * `$t` reads the locale — a signal — and then this Map, which is not one. Without a version it
 * would re-run when the locale changes and never when the dictionary does, and an application that
 * renders before its translations resolve would show raw keys (`app.name`, `app.nav.dashboard`)
 * until something else happened to move the locale.
 *
 * PER LOCALE and not one counter: loading Italian must not redraw an English screen. A single
 * version would invalidate every reader on every load, which is a correct render reached by
 * redrawing the application each time a locale file lands.
 */
let versions = new Map<string, ReturnType<typeof signal<number>>>();

/** Preloaded dictionaries for one synchronous server render, keyed by locale. */
export interface ServerI18n {
    locale: string;
    messages: Readonly<Record<string, Record<string, unknown>>>;
    fallbackLocale?: string;
}

export function withRenderMessages<T>(options: ServerI18n, render: () => T): T {
    const outer = translations;
    const observers = versions;
    const fallback = fallbackLocale;
    translations = new Map();
    versions = new Map();
    try {
        fallbackLocale = options.fallbackLocale ?? 'en';
        for (const [loc, messages] of Object.entries(options.messages)) {
            translations.set(loc, flattenMessages(messages));
        }
        return withRenderLocale(options.locale, render);
    } finally {
        translations = outer;
        versions = observers;
        fallbackLocale = fallback;
    }
}

function versionOf(loc: string): ReturnType<typeof signal<number>> {
    let v = versions.get(loc);
    if (!v) {
        v = signal(0);
        versions.set(loc, v);
    }
    return v;
}

/** Subscribe the caller to a locale's dictionary. Reading is the subscription. */
function trackDictionary(loc: string): void {
    versionOf(loc)();
}

/**
 * Load translations for a locale. Flattens nested objects to dot notation.
 * Can be called multiple times to merge translations.
 */
export function loadTranslations(loc: string, messages: Record<string, unknown>): void {
    const flat = flattenMessages(messages);
    const existing = translations.get(loc);
    if (existing) {
        Object.assign(existing, flat);
    } else {
        translations.set(loc, flat);
    }
    versionOf(loc).set(v => v + 1);
}

/** Set the fallback locale for missing keys. */
export function setFallbackLocale(loc: string): void {
    fallbackLocale = loc;
}

/** Get a raw translation string (no interpolation). Reactive: see {@link loadTranslations}. */
export function getTranslation(key: string, loc?: string): string | undefined {
    const l = loc ?? locale();
    trackDictionary(l);
    return translations.get(l)?.[key];
}

/** Clear all loaded translations (for testing). */
export function clearTranslations(): void {
    translations.clear();
    // Every reader has to be told, or a suite that clears between cases leaves the previous one's
    // strings on screen in the next.
    for (const v of versions.values()) v.set(n => n + 1);
}

// ─── Typed keys (augmentable) ──────────────────────────────────────

/**
 * Augmentable registry of message keys. The generated `i18n-keys.d.ts` (via `pdx i18n types`)
 * augments this interface with the project's keys; that turns $t() into a checked call that rejects
 * unknown keys at build time. Left empty here, so with no generated types $t() accepts any string.
 *
 * @example
 * // i18n-keys.d.ts (generated)
 * declare module '@pdxui/core' { interface PdxMessages { 'welcome': true; 'items': true } }
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- intentionally empty; augmented by generated i18n-keys.d.ts
export interface PdxMessages { }

/** Accepted key type for $t(): the union of declared keys, or `string` when none are declared. */
export type PdxMessageKey = keyof PdxMessages extends never ? string : keyof PdxMessages;

// ─── $t() — Main Translation Function ──────────────────────────────

/**
 * Translate a key with optional parameter interpolation and ICU plurals.
 * Reads the reactive locale signal — any computed/$effect calling $t() re-runs on locale change.
 *
 * @example
 * $t('welcome')                       // simple
 * $t('hello', { name: 'Alice' })      // interpolation
 * $t('items', { count: 5 })           // ICU plural
 */
export function $t(key: PdxMessageKey, params?: Record<string, unknown>): string {
    const currentLocale = locale();  // reactive read
    // …and the dictionary itself, which is the other half: BOTH the locale being read and the one
    // it falls back to, because either arriving late changes the answer.
    trackDictionary(currentLocale);
    if (currentLocale !== fallbackLocale) trackDictionary(fallbackLocale);
    let message = translations.get(currentLocale)?.[key];

    // Fallback to default locale
    if (message === undefined && currentLocale !== fallbackLocale) {
        message = translations.get(fallbackLocale)?.[key];
    }

    // Key not found → return key itself
    if (message === undefined) return key;

    return params ? formatMessage(message, params) : message;
}

/**
 * Format a message already in hand with the rules of `$t()`: ICU plural blocks for the current locale,
 * then `{name}` interpolation; a placeholder with no value stays as written. The component strings of
 * @pdxui/ui go through here, so a locale can pluralise "{count} selected".
 */
export function formatMessage(message: string, params: Record<string, unknown>): string {
    if (message.includes('{') && message.includes('plural,')) {
        message = processICU(message, params, locale());
    }
    return message.includes('{') ? interpolate(message, params) : message;
}

// ─── ICU MessageFormat (simplified) ─────────────────────────────────

/**
 * Process ICU plural/select syntax.
 * Supports: {count, plural, zero {none} one {# item} other {# items}}
 * Uses brace-counting to handle nested braces correctly.
 */
function processICU(message: string, params: Record<string, unknown>, loc: string): string {
    let result = '';
    let i = 0;

    while (i < message.length) {
        // Find start of ICU block: {varName, plural,
        const start = message.indexOf('{', i);
        if (start === -1) { result += message.slice(i); break; }

        // Check if this is an ICU plural block
        const afterBrace = message.slice(start + 1);
        const icuMatch = afterBrace.match(/^(\w+),\s*plural,\s*/);
        if (!icuMatch) {
            result += message.slice(i, start + 1);
            i = start + 1;
            continue;
        }

        result += message.slice(i, start);
        const varName = icuMatch[1];
        const rulesStart = start + 1 + icuMatch[0].length;

        // Count braces to find matching closing brace
        const rulesEnd = findClosingBrace(message, start);
        if (rulesEnd === -1) { result += message.slice(start); break; }

        const rulesStr = message.slice(rulesStart, rulesEnd);
        const n = Number(params[varName] ?? 0);
        const rules = parsePluralRules(rulesStr);

        // Try exact match first (=0, =1, =2), then category, then 'other'
        // `#` is the number written in the locale's format, as `$n` writes it: "1,234 rows".
        const branch = rules.get(`=${n}`) ?? rules.get(getPluralCategory(loc, n)) ?? rules.get('other') ?? '';
        result += branch.includes('#') ? branch.replace(/#/g, formatNumber(n)) : branch;

        i = rulesEnd + 1;
    }

    return result;
}

/** Find the closing brace matching the one at position `start`. */
function findClosingBrace(str: string, start: number): number {
    let depth = 0;
    for (let i = start; i < str.length; i++) {
        if (str[i] === '{') depth++;
        else if (str[i] === '}') { depth--; if (depth === 0) return i; }
    }
    return -1;
}

/** Parse ICU plural rules: "zero {none} one {# item} other {# items}" → Map */
function parsePluralRules(rulesStr: string): Map<string, string> {
    const rules = new Map<string, string>();
    // Match: keyword {content} — content can contain nested braces one level deep
    const regex = /(=\d+|\w+)\s*\{([^{}]*(?:\{[^}]*\}[^{}]*)*)\}/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(rulesStr)) !== null) {
        rules.set(m[1], m[2]);
    }
    return rules;
}

// ─── CLDR Plural Rules ─────────────────────────────────────────────

// Keep only the last formatter. A server may render many different locales,
// while a page normally formats a long series of messages in a single one.
let plurals: Intl.PluralRules | undefined;
let pluralLocale: string | undefined;

function getPluralCategory(loc: string, n: number): string {
    if (!plurals || pluralLocale !== loc) {
        try {
            // Prefer English over the host's default for an unsupported language.
            // Avoid rounding a fractional count to an integer before selecting.
            plurals = new Intl.PluralRules([loc, 'en'], { maximumFractionDigits: 20 });
            pluralLocale = loc;
        } catch (error) {
            if (!(error instanceof RangeError)) throw error;
            return Math.abs(n) === 1 ? 'one' : 'other';
        }
    }
    return plurals.select(n);
}

// ─── Helpers ────────────────────────────────────────────────────────

/**
 * Simple interpolation: replace {key} and {0} with params. A number is written as `$n` writes it,
 * the way ICU MessageFormat formats a numeric argument; pass a string to keep digits as they are.
 */
function interpolate(message: string, params: Record<string, unknown>): string {
    return message.replace(/\{(\w+)\}/g, (_, key: string) => {
        const value = params[key];
        if (value === undefined) return `{${key}}`;
        return typeof value === 'number' ? formatNumber(value) : String(value);
    });
}

/** Flatten nested object to dot-notation: { a: { b: 'c' } } → { 'a.b': 'c' } */
function flattenMessages(obj: Record<string, unknown>, prefix = ''): Messages {
    const result: Messages = {};
    for (const [key, value] of Object.entries(obj)) {
        const fullKey = prefix ? `${prefix}.${key}` : key;
        if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
            Object.assign(result, flattenMessages(value as Record<string, unknown>, fullKey));
        } else {
            result[fullKey] = String(value);
        }
    }
    return result;
}
