// i18n Locale — reactive signal-based locale management.
// Detection chain: persisted → navigator.language → default.
// Changing locale triggers $t()/$n()/$d() reactivity automatically.

import { signal, computed } from '../reactivity/signal';
import type { ReadonlySignal } from '../utils/types';
import { defineFormats, clearNamedFormats } from './named-formats';
import type { NamedFormats } from './named-formats';

// ─── Types ─────────────────────────────────────────────────────────

/** The app's locales, how one is chosen, and the formats it names (`numberFormats`, `dateFormats`). */
export interface I18nConfig extends NamedFormats {
    /** Supported locale codes: ['en', 'it', 'de'] */
    locales: string[];
    /** Default locale when no detection matches */
    default: string;
    /** Auto-detect from navigator.language */
    detect?: boolean;
    /** Persist locale choice: true = localStorage, 'session' = sessionStorage, function = custom */
    persist?: boolean | 'session' | ((locale: string) => void);
}

// ─── State ─────────────────────────────────────────────────────────

const STORAGE_KEY = 'pdx-locale';
let supportedLocales: string[] = [];
let defaultLocale = 'en';
let persistMode: I18nConfig['persist'] = false;
let _locale = signal('en', { name: 'i18n.locale' });

/** Reactive locale signal — read in $t()/$n()/$d() for auto-update. */
export let locale: ReadonlySignal<string> = computed(_locale);

// The renderer is synchronous. Swap the signal itself so a request never
// notifies observers of the application or of a surrounding server render.
export function withRenderLocale<T>(loc: string, render: () => T): T {
    const outer = _locale;
    const reader = locale;
    _locale = signal(loc);
    locale = computed(_locale);
    try {
        return render();
    } finally {
        locale = reader;
        _locale = outer;
    }
}

// ─── Public API ────────────────────────────────────────────────────

/** Get the current locale as a reactive signal. */
export function getLocale(): ReadonlySignal<string> {
    return locale;
}

/** Get supported locale codes. */
export function getSupportedLocales(): string[] {
    return [...supportedLocales];
}

/** Change the active locale. Validates against supported list. */
export function setLocale(loc: string): void {
    const resolved = resolveLocale(loc);
    _locale.set(resolved);
    writeDocumentLang(resolved);
    persistLocale(resolved);
}

/** Initialize i18n with configuration. Called once (typically from app root). */
export function initI18n(config: I18nConfig): void {
    supportedLocales = [...config.locales];
    defaultLocale = config.default;
    persistMode = config.persist ?? false;
    defineFormats(config);

    const detected = detectLocale(config);
    _locale.set(detected);
    writeDocumentLang(detected);
}

/** Reset i18n state (for testing). */
export function resetI18n(): void {
    supportedLocales = [];
    defaultLocale = 'en';
    persistMode = false;
    _locale.set('en');
    clearNamedFormats();
}

// ─── Internal ──────────────────────────────────────────────────────

/** Resolve locale to a supported one, with base language fallback. */
function resolveLocale(loc: string): string {
    if (supportedLocales.includes(loc)) return loc;
    // Try base language: 'en-US' → 'en'
    const base = loc.split('-')[0];
    if (supportedLocales.includes(base)) return base;
    return defaultLocale;
}

/** Detect locale: persisted → navigator → default. */
function detectLocale(config: I18nConfig): string {
    // 1. Try persisted value
    const persisted = readPersistedLocale(config.persist);
    if (persisted) {
        const resolved = resolveLocale(persisted);
        if (resolved !== defaultLocale || persisted === defaultLocale) return resolved;
    }

    // 2. Auto-detect from browser. Not on the server, where Node's own `navigator` (v21+) speaks the
    // build machine's language: no visitor asked for a page a build generates, so it is the default.
    if (config.detect !== false && typeof window !== 'undefined' && typeof navigator !== 'undefined') {
        const browserLocales = navigator.languages ?? [navigator.language];
        for (const bl of browserLocales) {
            const resolved = resolveLocale(bl);
            if (supportedLocales.includes(resolved)) return resolved;
        }
    }

    // 3. Default
    return defaultLocale;
}

/**
 * `<html lang>` is the locale (#1879): a screen reader picks its voice by it, and the browser hyphenates,
 * spell-checks and matches `:lang()` with it. In the browser only, as `setDirection` writes `dir`.
 */
function writeDocumentLang(loc: string): void {
    if (typeof document !== 'undefined') document.documentElement.lang = loc;
}

function readPersistedLocale(persist: I18nConfig['persist']): string | null {
    if (!persist || typeof persist === 'function') return null;
    if (typeof window === 'undefined') return null;

    const storage = persist === 'session' ? sessionStorage : localStorage;
    try { return storage.getItem(STORAGE_KEY); } catch { return null; }
}

function persistLocale(loc: string): void {
    if (!persistMode) return;

    if (typeof persistMode === 'function') {
        persistMode(loc);
        return;
    }

    if (typeof window === 'undefined') return;
    const storage = persistMode === 'session' ? sessionStorage : localStorage;
    try { storage.setItem(STORAGE_KEY, loc); } catch { /* quota exceeded — ignore */ }
}
