// The library's shipped languages, installed for an app with an `@i18n` block (#1684).
//
// `installUiLocales()` (`@pdxui/ui/locales`) follows the app's locale and loads the library's strings
// in that language. An app with `@i18n` does not call it: the compiler adds the call where it already
// generates the app's `initI18n`. At module level, not in the setup: the call starts an effect that
// lives as long as the app, and one started inside a component's setup would be disposed with it.

import type { ComponentResolver } from './component-resolver';

// Match: the call the compiler generates for an `@i18n` block (codegen-setup.ts), a line of its own that
// starts `initI18n({ locales: [`. Anchored at the line's start: a component's docs that name
// `initI18n({ dateFormats })` in a comment are not the call, and once carried the languages into the
// library's own bundle.
const INIT_I18N = /^[ \t]*initI18n\(\{ locales: \[/m;

/**
 * The lines that install the library's languages in a module that initialises i18n, or none: when the
 * module does not call `initI18n`, or when no package publishes the languages (`./locales`).
 *
 *     import { installUiLocales as __pdxInstallUiLocales } from '@pdxui/ui/locales';
 *     __pdxInstallUiLocales();
 */
export function uiLocaleInstallLines(compiledCode: string, resolver: Pick<ComponentResolver, 'uiLocales'>): string[] {
    if (!INIT_I18N.test(compiledCode)) return [];
    const path = resolver.uiLocales();
    if (!path) return [];
    return [
        `import { installUiLocales as __pdxInstallUiLocales } from ${JSON.stringify(path)};`,
        '__pdxInstallUiLocales();',
    ];
}
