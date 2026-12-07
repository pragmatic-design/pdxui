/// <reference types="vite/client" />
// The language modules of `src/locales/`, by tag, found by name rather than read from `uiLocales`: the
// language tests check every one that exists, and `locales.test.ts` checks that the map loads them all.

import type { UiLocale } from '../../src/locales/index';

const found = import.meta.glob<{ default: UiLocale }>(['../../src/locales/*.ts', '!../../src/locales/index.ts']);

/** tag → the import of its module: `../../src/locales/pt-PT.ts` is `pt-PT`. */
export const LANGUAGE_MODULES: Readonly<Record<string, () => Promise<{ default: UiLocale }>>> = Object.fromEntries(
    Object.entries(found).map(([path, load]) => [path.slice(path.lastIndexOf('/') + 1, -'.ts'.length), load]),
);
