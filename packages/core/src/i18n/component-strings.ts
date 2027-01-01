// Component String Registry — translatable default strings for UI components.
// Each component registers its default strings. Consumers override per-locale.

import { signal, computed, collectDisposers } from '../reactivity/signal';
import type { ReadonlySignal } from '../utils/types';

// ─── Types ─────────────────────────────────────────────────────

/** Default strings for a component, keyed by string ID. */
export type ComponentStrings = Record<string, string>;

/** Strings keyed by component name. */
type StringRegistry = Map<string, ComponentStrings>;

// ─── Global registry ──────────────────────────────────────────

// Three maps, never merged: the defaults each component registers when its module is imported, the
// language the library ships for the app's locale (#1684), and the overrides an app installs. A lookup
// reads the override, then the language, then the default. With one map, whoever wrote last would win —
// and a component imported after `setLocaleStrings` would put its English back.
const _defaults = signal<StringRegistry>(new Map());
const _locale = signal<StringRegistry>(new Map());
const _overrides = signal<StringRegistry>(new Map());

function mergeInto(registry: typeof _defaults, component: string, strings: ComponentStrings): void {
    registry.set(prev => {
        const next = new Map(prev);
        next.set(component, { ...(next.get(component) ?? {}), ...strings });
        return next;
    });
}

/**
 * Register default strings for a component.
 * Called by component authors to set English defaults.
 *
 * @example
 * registerComponentStrings('select', {
 *     placeholder: 'Select...',
 *     noResults: 'No results found',
 *     clear: 'Clear selection',
 *     loading: 'Loading...',
 * });
 */
export function registerComponentStrings(component: string, strings: ComponentStrings): void {
    mergeInto(_defaults, component, strings);
}

/**
 * Override strings for a component (e.g. for i18n).
 * Merges with existing overrides — only overrides specified keys. An override wins over the
 * defaults whenever they are registered, before or after it.
 *
 * @example
 * setComponentStrings('select', {
 *     placeholder: 'Seleziona...',
 *     noResults: 'Nessun risultato',
 * });
 */
export function setComponentStrings(component: string, strings: ComponentStrings): void {
    mergeInto(_overrides, component, strings);
}

/**
 * One computed per string, not one per read (#889). `uiString()` reads a string every time a component
 * asks for one; a new computed per read, outside a component's scope, belonged to nothing, and the two
 * registry signals it subscribed to kept it for the life of the page. The cache is bounded by the
 * strings the library and the app have.
 */
const _strings = new Map<string, ReadonlySignal<string>>();

/**
 * Get a reactive string for a component.
 * Returns the override if set, otherwise the default.
 *
 * @example
 * const placeholder = getComponentString('select', 'placeholder');
 * // In template: {{ placeholder() }}
 */
export function getComponentString(component: string, key: string, fallback?: string): ReadonlySignal<string> {
    const id = `${component}\u0001${key}\u0001${fallback ?? ''}\u0001${fallback === undefined ? 0 : 1}`;
    let string = _strings.get(id);
    if (!string) {
        // In a scope of its own, never disposed: created in the scope of the component that first asks,
        // it would be disposed with that component and handed, dead, to the next reader.
        [string] = collectDisposers(() => computed(() => _overrides().get(component)?.[key]
            ?? _locale().get(component)?.[key]
            ?? _defaults().get(component)?.[key]
            ?? fallback
            ?? key,
            // With `equals`, its readers hear of a change of THIS string only. Without it every
            // registration told them «maybe», and a computed that read it was computed again: each
            // component's module registers its strings as it arrives, so a value derived from one
            // string was made anew as many times as components arrived after it.
            { equals: Object.is }));
        _strings.set(id, string);
    }
    return string;
}

/**
 * A string as an app's override or the shipped language gives it, or undefined when neither has the
 * key: the English default is not read. For a reader that carries its own English — a validation
 * message, whose fallback is what a hand-written message with a built-in key asked for (#1996).
 * Reactive when read in an effect.
 */
export function translatedComponentString(component: string, key: string): string | undefined {
    return _overrides().get(component)?.[key] ?? _locale().get(component)?.[key];
}

/**
 * A dependency that changes whenever ANY registered string changes.
 *
 * `getComponentString()` is reactive per key, which serves a template that reads it. What it does
 * not serve is a component that writes a string into an ATTRIBUTE — `aria-label`, where a library
 * string usually lands — because that write happens once, imperatively, and nothing re-runs it.
 * `uiAttr()` in `@pdxui/ui` re-applies those writes, and this is what tells it when.
 *
 * The VALUE is not meant to be read; the subscription is the point. A fresh array each time, so a
 * reader is notified whether a key changed, was added, or a whole locale was installed.
 */
export const componentStringsChanged: ReadonlySignal<unknown> = computed(() => [_defaults(), _locale(), _overrides()]);

/**
 * Get all strings for a component (reactive): the defaults, the shipped language over them, and the
 * overrides over both.
 */
export function getComponentStrings(component: string): ReadonlySignal<ComponentStrings> {
    return computed(() => ({
        ...(_defaults().get(component) ?? {}),
        ...(_locale().get(component) ?? {}),
        ...(_overrides().get(component) ?? {}),
    }));
}

/**
 * Install the library's strings in the app's language (#1684), or remove them with `null`, which is
 * what English is. The whole layer is replaced: a second language does not keep the first one's keys.
 *
 * It sits between the defaults and an app's overrides: what the app set with `setLocaleStrings` or
 * `setComponentStrings` wins over it, and `clearComponentStrings()` leaves it in place. The modules
 * that call it are `@pdxui/ui/locales/<tag>`, loaded for the active locale; an app does not call it.
 */
export function setLibraryLocale(strings: Record<string, ComponentStrings> | null): void {
    _locale.set(new Map(Object.entries(strings ?? {}).map(([component, s]) => [component, { ...s }])));
}

/**
 * Every default registered so far, as a copy: component → key → English. For a check that a language
 * has every key the library registers — the modules register on import, so it reads what is imported.
 */
export function componentStringDefaults(): Record<string, ComponentStrings> {
    return Object.fromEntries([..._defaults()].map(([component, s]) => [component, { ...s }]));
}

/**
 * Bulk set strings for multiple components at once (e.g. loading a locale file).
 *
 * @example
 * setLocaleStrings({
 *     select: { placeholder: 'Seleziona...', noResults: 'Nessun risultato' },
 *     datepicker: { today: 'Oggi', clear: 'Cancella' },
 *     dialog: { close: 'Chiudi' },
 * });
 */
export function setLocaleStrings(locale: Record<string, ComponentStrings>): void {
    _overrides.set(prev => {
        const next = new Map(prev);
        for (const [component, strings] of Object.entries(locale)) {
            next.set(component, { ...(next.get(component) ?? {}), ...strings });
        }
        return next;
    });
}

/**
 * Clear all string overrides (reset to defaults). The defaults stay: they were registered by the
 * component modules, which will not run again.
 */
export function clearComponentStrings(): void {
    _overrides.set(new Map());
}
