// The library's strings in other languages (#1684), one module per language, loaded for the app's locale.
//
// A language is a layer of the component strings registry (`setLibraryLocale` in core): between the
// English the components register and what an app sets with `setLocaleStrings`, which still wins. Only
// the module of the active language is downloaded: each one is a dynamic import, its own chunk, and an
// app that stays in English loads none of them.
//
// An app with an `@i18n` block does not call `installUiLocales()`: the compiler emits the call beside the
// `initI18n` it already generates. An app that sets its locale by hand calls it once, at startup.

import { effect, getLocale, setLibraryLocale } from '@pdxui/core';
import type { ComponentStrings } from '@pdxui/core';

/** One shipped language: what `@pdxui/ui/locales/<tag>` exports as its default. */
export interface UiLocale {
    /** The tag `uiLocales` knows it by: a language (`it`), or a language and a region (`pt-BR`). */
    readonly tag: string;
    /** Drafted by a machine and not yet reviewed by a native speaker. The docs list a draft as such. */
    readonly draft: boolean;
    /** component → key → string: every key the library registers, no more. */
    readonly strings: Readonly<Record<string, ComponentStrings>>;
}

/** Every shipped language, by tag, as the import that loads it. */
export const uiLocales: Readonly<Record<string, () => Promise<{ default: UiLocale }>>> = {
    it: () => import('./it'),
    de: () => import('./de'),
    fr: () => import('./fr'),
    es: () => import('./es'),
    pt: () => import('./pt'),
    // European Portuguese: Brazilian Portuguese with the strings that differ. `pt-PT` reads it by its exact
    // tag; every other `pt-*` reads `pt`.
    'pt-PT': () => import('./pt-PT'),
    nl: () => import('./nl'),
    pl: () => import('./pl'),
    sv: () => import('./sv'),
    cs: () => import('./cs'),
    ru: () => import('./ru'),
    uk: () => import('./uk'),
    tr: () => import('./tr'),
    // Right to left: every placeholder of these two sits between Unicode isolates (shared/bidi-isolate.ts).
    ar: () => import('./ar'),
    he: () => import('./he'),
    ja: () => import('./ja'),
    ko: () => import('./ko'),
    // Chinese by script: `uiLocaleScripts` below says which one a `zh-*` locale reads.
    'zh-Hans': () => import('./zh-Hans'),
    'zh-Hant': () => import('./zh-Hant'),
    hi: () => import('./hi'),
    id: () => import('./id'),
    vi: () => import('./vi'),
    th: () => import('./th'),
};

/**
 * The locales whose module is named by a script, not by their language (#1688): Chinese is written in
 * two, and the region says which. A language-prefix fallback would read every `zh-*` as one of them, so
 * the table is explicit, by lowercase tag. A bare `zh` reads Simplified, CLDR's likely script for it.
 * `@pdxui/cli` holds a copy (`UI_LOCALE_SCRIPTS`), and its test holds the copy to this table.
 */
export const uiLocaleScripts: Readonly<Record<string, string>> = {
    zh: 'zh-Hans',
    'zh-cn': 'zh-Hans',
    'zh-sg': 'zh-Hans',
    'zh-tw': 'zh-Hant',
    'zh-hk': 'zh-Hant',
    'zh-mo': 'zh-Hant',
};

/** Every shipped tag by its lowercase form: tags are case-insensitive (`zh-hant` is `zh-Hant`). */
const byLowercase = new Map(Object.keys(uiLocales).map(tag => [tag.toLowerCase(), tag]));

/**
 * The shipped language for a locale, or null when there is none (English among them). In order: the
 * exact tag; its language and second subtag, so `zh-Hant-TW` reads `zh-Hant` and `pt-PT` its own module;
 * the script table, so `zh-TW` reads `zh-Hant`; then its language, so `it-IT` and `it-CH` read `it`.
 */
export function uiLocaleFor(locale: string): string | null {
    if (Object.hasOwn(uiLocales, locale)) return locale;
    const subtags = locale.toLowerCase().split('-');
    const head = subtags.slice(0, 2).join('-');
    return byLowercase.get(head)
        ?? (Object.hasOwn(uiLocaleScripts, head) ? uiLocaleScripts[head] : null)
        ?? byLowercase.get(subtags[0])
        ?? null;
}

let uninstall: (() => void) | null = null;

/**
 * Follow the app's locale with the library's strings: on every change, load the language that matches
 * it and install it, or remove the layer when none matches. Calling it again returns the same handle;
 * the handle stops following and goes back to English.
 *
 * A load that a later change overtook is dropped when it arrives, so switching `it` → `en` before the
 * Italian has loaded ends in English.
 */
export function installUiLocales(): () => void {
    if (uninstall) return uninstall;
    let latest = 0;
    const stop = effect(() => {
        const tag = uiLocaleFor(getLocale()());
        const request = ++latest;
        if (!tag) {
            setLibraryLocale(null);
            return;
        }
        uiLocales[tag]().then(
            (module) => { if (request === latest) setLibraryLocale(module.default.strings); },
            // The chunk did not arrive (offline, a deploy that removed it): the components stay in
            // English, which is what they show while it loads, and the failure is said.
            (error: unknown) => { console.error(`[pdx] the library's "${tag}" strings could not be loaded; the components stay in English.`, error); },
        );
    });
    uninstall = () => {
        stop();
        latest++;
        uninstall = null;
        setLibraryLocale(null);
    };
    return uninstall;
}
