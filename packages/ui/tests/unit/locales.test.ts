/// <reference types="vite/client" />
// Every shipped language has every string the library registers, and no other (#1684).
//
// A library update that adds a string must not leave an Italian app half in English without anyone
// noticing: this fails on the key a language lacks, on a key no component registers any more, on a
// placeholder a translation dropped or invented, and on a value the ICU check refuses. It reads what the
// modules REGISTER: every component's own `*-strings.ts` (#1975) and the grid's `grid-i18n.ts`.

import { describe, it, expect, afterEach, vi } from 'vitest';
import {
    componentStringDefaults, getComponentString, setLocale, setComponentStrings,
    clearComponentStrings, validateIcu, initI18n,
} from '@pdxui/core';
import { resetI18n } from '@pdxui/core/i18n';
import type { ComponentStrings } from '@pdxui/core';
import { uiLocales, uiLocaleFor, installUiLocales } from '../../src/locales/index';
import { LANGUAGE_MODULES } from './locales-modules';

// Every module that registers strings: each component's own. A new `*-strings.ts` is read without
// touching this file.
import.meta.glob(['../../src/**/*-strings.ts', '../../src/data-grid/grid-i18n.ts'], { eager: true });

// The router's strings and core's unsaved-work dialog are read by the same users: an Italian app's 404
// page and its "Unsaved changes" question. The language modules carry them too, as data: ui depends
// on neither for that. The router registers its strings when its outlet module loads; core registers
// the form's on first use, which `guardUnsavedWork` is (outside a component it then says there is no
// page to guard, and does nothing else).
import '../../../router/src/outlet';
import { guardUnsavedWork } from '../../../core/src/form/confirm-leave';
const quiet = vi.spyOn(console, 'warn').mockImplementation(() => {});
guardUnsavedWork(() => false);
quiet.mockRestore();
// The validators' messages (#1996): core registers them on the first message a validator makes.
import { resolveValidationMessage } from '../../../core/src/form/validation-i18n';
import { required, minLength } from '../../../core/src/form/validators';
resolveValidationMessage(required()(''));

/**
 * The arguments a message reads, `{name}` and the variable of a `{n, plural, …}`, wherever they sit:
 * inside a plural's branches too, which are text and not argument names (`one {once}`).
 */
function argumentsOf(message: string): string[] {
    const found: string[] = [];
    const walk = (s: string): void => {
        let i = 0;
        while (i < s.length) {
            if (s[i] !== '{') { i++; continue; }
            const end = closing(s, i);
            const body = s.slice(i + 1, end);
            const complex = /^\s*(\w+)\s*,\s*(plural|selectordinal|select)\s*,(.*)$/s.exec(body);
            if (complex) {
                found.push(complex[1]);
                for (const branch of branchesOf(complex[3])) walk(branch);
            } else {
                found.push(body.trim());
            }
            i = end + 1;
        }
    };
    walk(message);
    return [...new Set(found)].sort();
}

function closing(s: string, open: number): number {
    let depth = 0;
    for (let i = open; i < s.length; i++) {
        if (s[i] === '{') depth++;
        else if (s[i] === '}' && --depth === 0) return i;
    }
    throw new Error(`unbalanced braces in ${JSON.stringify(s)}`);
}

function branchesOf(rules: string): string[] {
    const out: string[] = [];
    let i = rules.indexOf('{');
    while (i !== -1) {
        const end = closing(rules, i);
        out.push(rules.slice(i + 1, end));
        i = rules.indexOf('{', end + 1);
    }
    return out;
}

/** What a language gets wrong against the defaults, one line per problem. Empty when it is complete. */
function localeGaps(defaults: Record<string, ComponentStrings>, strings: Record<string, ComponentStrings>): string[] {
    const gaps: string[] = [];
    for (const [component, keys] of Object.entries(defaults)) {
        for (const [key, english] of Object.entries(keys)) {
            const translated = strings[component]?.[key];
            if (translated === undefined) { gaps.push(`missing ${component}.${key}`); continue; }
            if (translated.trim() === '') { gaps.push(`empty ${component}.${key}`); continue; }
            const icu = validateIcu(translated);
            if (icu) { gaps.push(`invalid ICU in ${component}.${key}: ${icu}`); continue; }
            const want = argumentsOf(english).join(', ');
            const got = argumentsOf(translated).join(', ');
            if (want !== got) gaps.push(`${component}.${key} reads {${got}}, the English reads {${want}}`);
        }
    }
    for (const [component, keys] of Object.entries(strings)) {
        for (const key of Object.keys(keys)) {
            if (defaults[component]?.[key] === undefined) gaps.push(`unknown ${component}.${key}: no component registers it`);
        }
    }
    return gaps;
}

describe('a shipped language is checked against what the library registers', () => {
    const defaults = { picker: { today: 'Today', range: '{from}–{to} of {total}', count: '{n, plural, one {once} other {# times}}' } };

    it('a language with every key, the same placeholders and valid ICU has no gap', () => {
        expect(localeGaps(defaults, { picker: { today: 'Oggi', range: '{from}–{to} di {total}', count: '{n, plural, one {una volta} other {# volte}}' } })).toEqual([]);
    });

    it('a missing key is reported by name', () => {
        expect(localeGaps(defaults, { picker: { today: 'Oggi', range: '{from}–{to} di {total}' } })).toEqual(['missing picker.count']);
    });

    it('a key no component registers is reported', () => {
        const strings = { picker: { today: 'Oggi', range: '{from}–{to} di {total}', count: '{n, plural, one {una volta} other {# volte}}', old: 'Vecchio' } };
        expect(localeGaps(defaults, strings)).toEqual(['unknown picker.old: no component registers it']);
    });

    it('a dropped or renamed placeholder is reported', () => {
        const strings = { picker: { today: 'Oggi', range: '{from}–{to} di {tot}', count: '{n, plural, one {una volta} other {# volte}}' } };
        expect(localeGaps(defaults, strings)).toEqual(['picker.range reads {from, to, tot}, the English reads {from, to, total}']);
    });

    it('a value the ICU check refuses is reported', () => {
        const strings = { picker: { today: 'Oggi', range: '{from}–{to} di {total}', count: '{n, plural, one {una volta} {# volte}}' } };
        expect(localeGaps(defaults, strings)[0]).toMatch(/^invalid ICU in picker\.count/);
    });
});

describe('the shipped languages', () => {
    const registered = componentStringDefaults();

    it('the library registers its strings — the check below has something to check', () => {
        expect(Object.keys(registered).length).toBeGreaterThan(80);
        expect(registered['date-picker']?.today).toBe('Today');
        expect(registered['data-grid']?.['toolbar.exportPdf']).toBe('PDF');
        expect(registered.command?.primaryShortcut).toBe('Ctrl / ⌘');
        expect(registered['video-player']?.captionsKey).toBe('CC');
        expect(registered['data-grid']?.['filter.contains'], 'the grid registers its own module').toBe('Contains');
        expect(registered.router?.notFound, 'the router\'s strings, in the same registry').toBe('Page not found');
        expect(registered.form?.unsavedTitle, 'core\'s unsaved-work dialog').toBe('Unsaved changes');
    });

    // Every module of the folder, listed in `uiLocales` or not: a language is checked from the moment it
    // is written, and the test below says when the map forgot it.
    for (const [tag, load] of Object.entries(LANGUAGE_MODULES)) {
        it(`${tag}: every key, the same placeholders, valid ICU, nothing else`, async () => {
            const { default: language } = await load();
            expect(language.tag).toBe(tag);
            expect(typeof language.draft).toBe('boolean');
            expect(localeGaps(registered, language.strings)).toEqual([]);
        });
    }

    it('every language module is in uiLocales, and every entry of uiLocales has its module', () => {
        expect(Object.keys(uiLocales).sort(), 'a module of src/locales/ is not loaded by uiLocales, or an entry names no module')
            .toEqual(Object.keys(LANGUAGE_MODULES).sort());
    });
});

describe('installUiLocales follows the app\'s locale', () => {
    const today = getComponentString('date-picker', 'today');
    let stop: (() => void) | null = null;
    const loaded = async (): Promise<void> => { await uiLocales.it(); await Promise.resolve(); };

    afterEach(() => {
        stop?.();
        stop = null;
        clearComponentStrings();
        resetI18n();
    });

    it('a locale resolves to its exact tag, then to its language, and English to none', () => {
        expect(uiLocaleFor('it')).toBe('it');
        expect(uiLocaleFor('it-IT')).toBe('it');
        expect(uiLocaleFor('en')).toBeNull();
        expect(uiLocaleFor('fr-FR')).toBe('fr');
        expect(uiLocaleFor('pt-PT'), 'European Portuguese has a module of its own').toBe('pt-PT');
        expect(uiLocaleFor('pt-BR'), 'every other Portuguese reads pt').toBe('pt');
        expect(uiLocaleFor('ja-JP')).toBe('ja');
        expect(uiLocaleFor('xx-YY'), 'a language the library does not ship').toBeNull();
    });

    it('Chinese resolves to its script by an explicit table, never by the language alone (#1688)', () => {
        // A language-prefix fallback would read every `zh-*` as one script: the region decides it.
        expect(uiLocaleFor('zh-CN')).toBe('zh-Hans');
        expect(uiLocaleFor('zh-SG')).toBe('zh-Hans');
        expect(uiLocaleFor('zh-TW')).toBe('zh-Hant');
        expect(uiLocaleFor('zh-HK')).toBe('zh-Hant');
        expect(uiLocaleFor('zh-MO')).toBe('zh-Hant');
        // A tag that names its script reads it, whatever the region.
        expect(uiLocaleFor('zh-Hant')).toBe('zh-Hant');
        expect(uiLocaleFor('zh-Hant-TW')).toBe('zh-Hant');
        expect(uiLocaleFor('zh-Hans-CN')).toBe('zh-Hans');
        // CLDR's likely script for a bare `zh` is Simplified.
        expect(uiLocaleFor('zh')).toBe('zh-Hans');
        // Tags are case-insensitive.
        expect(uiLocaleFor('zh-tw')).toBe('zh-Hant');
    });

    it('switching to Italian installs it, and back to English removes it', async () => {
        initI18n({ locales: ['en', 'it'], default: 'en' });
        stop = installUiLocales();
        expect(today()).toBe('Today');
        setLocale('it');
        await loaded();
        expect(today()).toBe('Oggi');
        setLocale('en');
        expect(today()).toBe('Today');
    });

    it('the validators\' messages follow the language too (#1996)', async () => {
        initI18n({ locales: ['en', 'it'], default: 'en' });
        stop = installUiLocales();
        expect(resolveValidationMessage(required()(''))).toBe('This field is required');
        setLocale('it');
        await loaded();
        expect(resolveValidationMessage(required()(''))).toBe('Campo obbligatorio');
        expect(resolveValidationMessage(minLength(3)('ab'))).toBe('Minimo 3 caratteri');
    });

    it('a regional locale reads its language', async () => {
        initI18n({ locales: ['en', 'it-IT'], default: 'en' });
        stop = installUiLocales();
        setLocale('it-IT');
        await loaded();
        expect(today()).toBe('Oggi');
    });

    it('a language overtaken before it loaded is dropped', async () => {
        initI18n({ locales: ['en', 'it'], default: 'en' });
        stop = installUiLocales();
        setLocale('it');
        setLocale('en');
        await loaded();
        expect(today(), 'the Italian arrived after the switch back and was installed anyway').toBe('Today');
    });

    it('an app\'s own override still wins over the shipped language', async () => {
        initI18n({ locales: ['en', 'it'], default: 'en' });
        setComponentStrings('date-picker', { today: 'Adesso' });
        stop = installUiLocales();
        setLocale('it');
        await loaded();
        expect(today()).toBe('Adesso');
        expect(getComponentString('date-picker', 'clear')()).toBe('Cancella');
    });

    it('a second call returns the same handle, and the handle goes back to English', async () => {
        initI18n({ locales: ['en', 'it'], default: 'en' });
        setLocale('it');
        stop = installUiLocales();
        expect(installUiLocales()).toBe(stop);
        await loaded();
        expect(today()).toBe('Oggi');
        stop();
        stop = null;
        expect(today()).toBe('Today');
    });
});
