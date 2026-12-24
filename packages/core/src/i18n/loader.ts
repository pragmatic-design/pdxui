// i18n Loader — lazy loading translations per locale.
// Supports static import, HTTP fetch, and custom loader.
// Auto-loads on locale change via effect().

import { effect } from '../reactivity/signal';
import { locale } from './locale';
import { loadTranslations } from './translate';
import type { Dispose } from '../utils/types';

// ─── Types ─────────────────────────────────────────────────────────

export interface LoaderConfig {
    /** Loading strategy: 'static' = dynamic import, 'fetch' = HTTP GET, 'custom' = user function, 'route' = per-route lazy */
    mode: 'static' | 'fetch' | 'custom' | 'route';
    /** Base path for translation files (for static, fetch, and route modes) */
    basePath?: string;
    /** Custom loader function (for 'custom' mode) */
    fetcher?: (locale: string) => Promise<Record<string, unknown>>;
    /** Route path resolver (for 'route' mode). Default: basePath/{locale}/{routeGroup}.json */
    resolve?: (locale: string, routePath: string) => string;
}

export interface I18nLoader {
    /** Manually load translations for a locale. */
    load(locale: string): Promise<void>;
    /** Dispose the auto-load effect. */
    dispose(): void;
}

// ─── Loaded Tracking ────────────────────────────────────────────────

let loadedLocales = new Set<string>();

/** Check if a locale's translations have been loaded. */
export function isLocaleLoaded(loc: string): boolean {
    return loadedLocales.has(loc);
}

/** Clear loaded tracking (for testing). */
export function clearLoadedLocales(): void {
    // Existing loaders notice the new registry lazily, without keeping them alive here.
    loadedLocales = new Set<string>();
}

// ─── Public API ────────────────────────────────────────────────────

/**
 * Create an i18n loader that auto-loads translations when locale changes.
 * Returns a loader with manual load() and dispose() methods.
 *
 * @example
 * const loader = createI18nLoader({ mode: 'fetch', basePath: '/api/i18n' });
 * // Auto-loads when locale changes via effect()
 * // Manual: await loader.load('it');
 */
export function createI18nLoader(config: LoaderConfig): I18nLoader {
    // Each loader owns one catalogue. A locale loaded by another source says
    // nothing about this one. Explicit loads refresh a settled non-route source.
    let cache = catalogue(config);
    function current() {
        if (cache.registry !== loadedLocales) cache = catalogue(config);
        return cache;
    }

    // Auto-load on locale change
    const dispose: Dispose = effect(() => {
        const loc = locale();  // reactive dependency
        if (config.mode === 'route' || !current().loaded.has(loc)) {
            current().load(loc).catch((err) => {
                console.warn(`[i18n] Failed to load translations for "${loc}":`, err);
            });
        }
    });

    return {
        async load(loc: string): Promise<void> {
            await current().load(loc);
        },
        dispose,
    };
}

// ─── Internal ──────────────────────────────────────────────────────

function catalogue(config: LoaderConfig) {
    const registry = loadedLocales;
    const loaded = new Set<string>();
    const pending = new Map<string, Promise<void>>();
    const fetchLocale = createLoadFunction(config, loaded, registry);
    function load(loc: string): Promise<void> {
        if (config.mode === 'route') return fetchLocale(loc);
        const active = pending.get(loc);
        if (active) return active;
        const task = fetchLocale(loc);
        pending.set(loc, task);
        task.then(() => {
            pending.delete(loc);
            loaded.add(loc);
            registry.add(loc);
        }, () => pending.delete(loc));
        return task;
    }
    return { registry, loaded, load };
}

function createLoadFunction(config: LoaderConfig, loaded: Set<string>, registry: Set<string>): (loc: string) => Promise<void> {
    switch (config.mode) {
        case 'static':
            return async (loc: string) => {
                const path = config.basePath ?? './translations';
                // Dynamic import — bundler resolves at build time
                const mod = await import(/* @vite-ignore */ `${path}/${loc}.json`);
                const messages = mod.default ?? mod;
                if (registry === loadedLocales) loadTranslations(loc, messages);
            };

        case 'fetch':
            return async (loc: string) => {
                const base = config.basePath ?? '/api/i18n';
                const url = `${base}/${loc}.json`;
                const res = await fetch(url);
                if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
                const messages = await res.json();
                if (registry === loadedLocales) loadTranslations(loc, messages);
            };

        case 'custom':
            return async (loc: string) => {
                if (!config.fetcher) throw new Error('[i18n] Custom mode requires fetcher function');
                const messages = await config.fetcher(loc);
                if (registry === loadedLocales) loadTranslations(loc, messages);
            };

        case 'route': {
            const base = config.basePath ?? '/api/i18n';
            const requests = new Map<string, Promise<void>>();
            async function read(loc: string, url: string, key: string): Promise<void> {
                try {
                    const res = await fetch(url);
                    if (res.ok) {
                        const messages = await res.json();
                        if (registry !== loadedLocales) return;
                        loadTranslations(loc, messages);
                        loaded.add(key);
                        registry.add(loc);
                    }
                } catch {
                    // Optional route bundles may be absent or offline. Retry on the next visit.
                }
            }
            function bundle(loc: string, url: string): Promise<void> {
                const key = loc + '\0' + url;
                if (loaded.has(key)) return Promise.resolve();
                let result = requests.get(key);
                if (!result) {
                    result = read(loc, url, key).finally(() => requests.delete(key));
                    requests.set(key, result);
                }
                return result;
            }
            return async (loc: string) => {
                const path = typeof location !== 'undefined' ? location.pathname : '/';
                const group = path.split('/').find(Boolean) ?? 'common';
                const common = base + '/' + loc + '/common.json';
                const url = config.resolve?.(loc, group) ?? base + '/' + loc + '/' + group + '.json';
                await bundle(loc, common);
                if (registry !== loadedLocales) return;
                if (url !== common) await bundle(loc, url);
                if (loaded.has(loc + '\0' + url)) registry.add(loc + ':' + group);
            };
        }
    }
}
