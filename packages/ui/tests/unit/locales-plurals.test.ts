// A shipped language's counts agree with their noun in that language (#1685).
//
// `locales.test.ts` holds a language to the English: every key, the same placeholders. It cannot see a
// plural that only English-like branches: Polish says «1 element, 2 elementy, 5 elementów, 22 elementy»,
// three forms, and a message with `one` and `other` alone renders «2 elementów». Here every plural
// message of every language is rendered for 1, 2, 5, 21 and 22, in that language, and must take the branch
// of the category the language's rules give the number: a missing branch, which would fall back to
// `other`, is reported by name.

import { describe, it, expect, afterAll } from 'vitest';
import { formatMessage, initI18n, setLocale } from '@pdxui/core';
import { resetI18n } from '@pdxui/core/i18n';
import type { ComponentStrings } from '@pdxui/core';
import { LANGUAGE_MODULES } from './locales-modules';

/** The categories of 1, 2, 5, 21 and 22, in that order: what every language is rendered for. */
function counts(one: string, two: string, five: string, twentyOne: string, twentyTwo: string): Record<number, string> {
    return { 1: one, 2: two, 5: five, 21: twentyOne, 22: twentyTwo };
}

/**
 * The numbers the issues name, and the category each takes, per language (CLDR cardinal rules). 21 is
 * there for Russian and Ukrainian (#1686), where it is `one` like 1, and Polish, where it is `many`.
 * Arabic adds the numbers its issue names (#1687), one for each of its six categories.
 */
const CATEGORIES: Record<string, Record<number, string>> = {
    it: counts('one', 'other', 'other', 'other', 'other'),
    de: counts('one', 'other', 'other', 'other', 'other'),
    fr: counts('one', 'other', 'other', 'other', 'other'),
    es: counts('one', 'other', 'other', 'other', 'other'),
    pt: counts('one', 'other', 'other', 'other', 'other'),
    'pt-PT': counts('one', 'other', 'other', 'other', 'other'),
    nl: counts('one', 'other', 'other', 'other', 'other'),
    sv: counts('one', 'other', 'other', 'other', 'other'),
    tr: counts('one', 'other', 'other', 'other', 'other'),
    pl: counts('one', 'few', 'many', 'many', 'few'),
    cs: counts('one', 'few', 'other', 'other', 'other'),
    ru: counts('one', 'few', 'many', 'one', 'few'),
    uk: counts('one', 'few', 'many', 'one', 'few'),
    he: counts('one', 'two', 'other', 'other', 'other'),
    ar: { ...counts('one', 'two', 'few', 'many', 'many'), 0: 'zero', 3: 'few', 11: 'many', 100: 'other' },
    // One form for every number (#1688): a plural keeps `other`, and 1 may have an `=1` of its own.
    ja: counts('other', 'other', 'other', 'other', 'other'),
    ko: counts('other', 'other', 'other', 'other', 'other'),
    'zh-Hans': counts('other', 'other', 'other', 'other', 'other'),
    'zh-Hant': counts('other', 'other', 'other', 'other', 'other'),
    id: counts('other', 'other', 'other', 'other', 'other'),
    vi: counts('other', 'other', 'other', 'other', 'other'),
    th: counts('other', 'other', 'other', 'other', 'other'),
    // Hindi: 0 and 1 are `one` (#1688).
    hi: { ...counts('one', 'other', 'other', 'other', 'other'), 0: 'one' },
};

/**
 * Categories that hold one number only, where the branch may say it in words: Arabic and Hebrew's
 * `two` is 2 and nothing else, the dual ("يومان", two days), and Arabic's `zero` is 0.
 */
const SINGLE_NUMBER = new Set(['zero', 'two']);

// Match: `{n, plural, ` and the variable it counts. Groups: [1]=the variable
const PLURAL = /\{(\w+),\s*plural,/g;

/** Every message of a language that counts something, with the variables it counts. */
function pluralMessages(strings: Record<string, ComponentStrings>): { key: string; message: string; vars: string[] }[] {
    const out: { key: string; message: string; vars: string[] }[] = [];
    for (const [component, keys] of Object.entries(strings)) {
        for (const [key, message] of Object.entries(keys)) {
            const vars = [...message.matchAll(PLURAL)].map(m => m[1]);
            if (vars.length) out.push({ key: `${component}.${key}`, message, vars });
        }
    }
    return out;
}

/** The branch keywords of the plural that counts `variable`: `one`, `few`, `=0`. */
function branchesOf(message: string, variable: string): Set<string> {
    const start = message.indexOf(`{${variable}, plural,`);
    let depth = 0;
    let end = start;
    for (let i = start; i < message.length; i++) {
        if (message[i] === '{') depth++;
        else if (message[i] === '}' && --depth === 0) { end = i; break; }
    }
    const rules = message.slice(message.indexOf('plural,', start) + 'plural,'.length, end);
    // Match: a branch keyword at the top level, right before its `{`. Groups: [1]=the keyword
    const found = new Set<string>();
    let level = 0;
    let word = '';
    for (const ch of rules) {
        if (ch === '{') { if (level === 0 && word.trim()) found.add(word.trim()); level++; word = ''; }
        else if (ch === '}') { level--; word = ''; }
        else if (level === 0) word += ch;
    }
    return found;
}

afterAll(() => resetI18n());

describe('the test reads plural branches as the formatter does', () => {
    it('a branch per keyword, nested text left out', () => {
        expect([...branchesOf('{n, plural, one {# element} few {# elementy} many {# elementów} other {# elementu}}', 'n')])
            .toEqual(['one', 'few', 'many', 'other']);
        expect([...branchesOf('{date}, {count, plural, =0 {none} one {# event} other {# events}}', 'count')])
            .toEqual(['=0', 'one', 'other']);
    });
});

describe('every shipped language counts in its own grammar', () => {
    it('every shipped language has its categories here', () => {
        expect(Object.keys(LANGUAGE_MODULES).filter(tag => !CATEGORIES[tag]), 'add the language\'s categories for 1, 2, 5, 21 and 22').toEqual([]);
    });

    for (const [tag, load] of Object.entries(LANGUAGE_MODULES)) {
        it(`${tag}: ${Object.keys(CATEGORIES[tag] ?? {}).join(', ')} each take a branch of their own category`, async () => {
            const { default: language } = await load();
            const messages = pluralMessages(language.strings as Record<string, ComponentStrings>);
            expect(messages.length, `${tag} has no plural message: the check below would be vacuous`).toBeGreaterThan(5);

            initI18n({ locales: ['en', tag], default: 'en' });
            setLocale(tag);
            const gaps: string[] = [];
            for (const { key, message, vars } of messages) {
                for (const variable of vars) {
                    const branches = branchesOf(message, variable);
                    for (const [n, category] of Object.entries(CATEGORIES[tag])) {
                        if (!branches.has(`=${n}`) && !branches.has(category)) {
                            gaps.push(`${key}: ${n} is "${category}" in ${tag}, and the message has no such branch`);
                        }
                    }
                }
                // It renders: every count filled, no ICU left in the text.
                const values = Object.fromEntries(vars.map(v => [v, 5]));
                const rendered = formatMessage(message, { ...values, date: 'D', rule: 'R', title: 'T' });
                if (/plural,|#/.test(rendered)) gaps.push(`${key}: rendered as ${JSON.stringify(rendered)}`);
                // A count above one says its number. Only 1 may be a word ("Every day"), and only in a
                // branch of its own: Russian and Ukrainian put 21 in `one` too (#1686), so a `one`
                // that drops the `#` reads "every day" for 21 days. That wording goes in `=1`. A
                // category that holds one number only (the dual) may say it in words too.
                for (const n of Object.entries(CATEGORIES[tag]).filter(([k, c]) => Number(k) > 1 && !SINGLE_NUMBER.has(c)).map(([k]) => Number(k))) {
                    const text = formatMessage(message, { ...Object.fromEntries(vars.map(v => [v, n])), date: 'D', rule: 'R', title: 'T' });
                    if (!text.includes(String(n))) gaps.push(`${key}: ${n} renders as ${JSON.stringify(text)}, without the number`);
                }
            }
            setLocale('en');
            expect(gaps).toEqual([]);
        });
    }
});
