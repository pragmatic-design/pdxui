// `pdx i18n validate` knows the languages the library ships (#1684).
//
// An app's dictionary in a language the library has no strings for is complete as far as `$t` goes,
// and still renders the date picker's "Today" and the 404 page's "Page not found" in English. The
// command says so, per dictionary, as a warning: the app can translate those strings itself with
// `setLocaleStrings`. A dictionary in a shipped language, or in English, gets no such line.
//
// The CLI cannot import `@pdxui/ui/locales` (a module that loads the languages with `import()`, for a
// browser), so the tags are data in `src/i18n/keys.ts`, held here to the `uiLocales` map of ui's
// sources.

import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { SHIPPED_UI_LOCALES, UI_LOCALE_SCRIPTS, libraryShipsLocale } from '../src/i18n/keys';
import { logger } from '../src/utils/logger';
import i18nCmd from '../src/commands/i18n';

const UI_LOCALES = join(__dirname, '..', '..', 'ui', 'src', 'locales', 'index.ts');

/** The tags of `export const uiLocales = { … }` in `src`: its keys, `it: () => import('./it')`. */
function uiLocaleTags(src: string): string[] {
    const start = src.indexOf('export const uiLocales');
    const end = src.indexOf('\n};', start);
    // Match: `    it: () => import(` or `    'pt-BR': () => import(`. Groups: [1]=the tag
    return [...src.slice(start, end).matchAll(/^ {4}'?([\w-]+)'?:\s*\(\)\s*=>\s*import\(/gm)].map(m => m[1]).sort();
}

/** The rows of `export const uiLocaleScripts = { … }` in `src`: `'zh-tw': 'zh-Hant'`. */
function scriptTable(src: string): Record<string, string> {
    const start = src.indexOf('export const uiLocaleScripts');
    const end = src.indexOf('\n};', start);
    // Match: `    'zh-tw': 'zh-Hant',` or `    zh: 'zh-Hans',`. Groups: [1]=the locale, [2]=the module's tag
    return Object.fromEntries([...src.slice(start, end).matchAll(/^ {4}'?([\w-]+)'?:\s*'([\w-]+)'/gm)].map(m => [m[1], m[2]]));
}

describe('the languages the library ships', () => {
    it('are the tags of ui\'s uiLocales, exactly', () => {
        const tags = uiLocaleTags(readFileSync(UI_LOCALES, 'utf-8'));
        expect(tags.length, 'the scan read no language from ui\'s locales').toBeGreaterThan(0);
        expect([...SHIPPED_UI_LOCALES].sort(), 'ui ships a language the CLI does not know: add it to SHIPPED_UI_LOCALES')
            .toEqual(tags);
    });

    it('a locale reads its exact tag, then its language; English is the library\'s own', () => {
        expect(libraryShipsLocale('it')).toBe(true);
        expect(libraryShipsLocale('it-IT')).toBe(true);
        expect(libraryShipsLocale('en')).toBe(true);
        expect(libraryShipsLocale('en-GB')).toBe(true);
        expect(libraryShipsLocale('ka')).toBe(false);
        expect(libraryShipsLocale('fr-FR')).toBe(true);
        expect(libraryShipsLocale('pt-BR')).toBe(true);
        expect(libraryShipsLocale('ja-JP')).toBe(true);
        expect(libraryShipsLocale('ka-GE')).toBe(false);
    });

    it('Chinese reads its script from the same table as ui (#1688)', () => {
        for (const locale of ['zh', 'zh-CN', 'zh-SG', 'zh-TW', 'zh-HK', 'zh-MO', 'zh-Hant-TW', 'zh-tw']) {
            expect(libraryShipsLocale(locale), locale).toBe(true);
        }
        expect(libraryShipsLocale('zh-Latn'), 'a script the library has no module for').toBe(false);
    });

    it('the Chinese table is ui\'s, exactly', () => {
        const ui = scriptTable(readFileSync(UI_LOCALES, 'utf-8'));
        expect(Object.keys(ui).length, 'the scan read no row of ui\'s table').toBeGreaterThan(0);
        expect(UI_LOCALE_SCRIPTS, 'ui resolves a Chinese locale the CLI does not: copy the row').toEqual(ui);
    });
});

describe('validate says which dictionaries the library does not speak', () => {
    const root = join(tmpdir(), 'pdx-i18n-shipped-' + process.pid);
    const lines: string[] = [];
    let cwd: string;

    beforeAll(async () => {
        mkdirSync(join(root, 'src', 'translations'), { recursive: true });
        writeFileSync(join(root, 'src', 'app.pdx'), `<template><h1>{{ $t('page.title') }}</h1></template>`);
        for (const locale of ['en', 'it', 'ka']) {
            writeFileSync(join(root, 'src', 'translations', `${locale}.json`), JSON.stringify({ page: { title: locale } }));
        }
        cwd = process.cwd();
        process.chdir(root);
        for (const level of ['log', 'warn', 'error', 'success', 'info'] as const) {
            vi.spyOn(logger, level).mockImplementation((...args: unknown[]) => { lines.push(args.join(' ')); });
        }
        // citty's command type does not name its sub-commands; this is the shape `defineCommand` gave them.
        const { subCommands } = i18nCmd as unknown as { subCommands: Record<string, { run: (ctx: { args: Record<string, unknown> }) => Promise<void> }> };
        await subCommands.validate.run({ args: { strictOrphans: false } });
    });

    afterAll(() => {
        process.chdir(cwd);
        vi.restoreAllMocks();
        process.exitCode = 0;
        rmSync(root, { recursive: true, force: true });
    });

    it('a dictionary in a language the library does not ship is named, with what to do', () => {
        const ka = lines.filter(l => l.includes('[ka]') && l.includes('setLocaleStrings'));
        expect(ka, lines.join('\n')).toHaveLength(1);
    });

    it('English and Italian are not', () => {
        expect(lines.filter(l => (l.includes('[en]') || l.includes('[it]')) && l.includes('setLocaleStrings')), lines.join('\n')).toEqual([]);
    });

    it('it is a warning: the dictionaries themselves are complete, so validation passes', () => {
        expect(process.exitCode ?? 0).toBe(0);
        expect(lines.some(l => l.includes('i18n validation passed')), lines.join('\n')).toBe(true);
    });
});
