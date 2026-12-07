// A right-to-left language keeps an inserted value in its own direction (#1687).
//
// In Arabic or Hebrew text, a placeholder filled with a number or a Latin name joins the bidi run around
// it: «{from}–{to} من {total}» can come out with the numbers in the wrong order, and a file name with
// a dot or a slash has its pieces moved. The Unicode isolates FSI (U+2068) and PDI (U+2069) around the
// placeholder make the inserted value one unit, laid out by its own direction and placed as a whole.
// Every placeholder of a right-to-left module is wrapped, not only the ones a reader caught flipping:
// the value is the app's, and which ones flip depends on what it holds.

import { describe, it, expect } from 'vitest';
import type { ComponentStrings } from '@pdxui/core';
import { LANGUAGE_MODULES } from './locales-modules';
import { isolateMessage } from '../../src/shared/bidi-isolate';

const FSI = '⁨';
const PDI = '⁩';

/** The right-to-left languages the library ships. */
const RTL = ['ar', 'he'];

// Match: a `{name}` placeholder, not the `{name, plural,` that opens an ICU block. Groups: [1]=the name
const PLACEHOLDER = /\{(\w+)\}/g;

/** The placeholders of a message that are not between FSI and PDI. */
function unisolated(message: string): string[] {
    const out: string[] = [];
    for (const m of message.matchAll(PLACEHOLDER)) {
        const before = message[m.index - 1];
        const after = message[m.index + m[0].length];
        if (before !== FSI || after !== PDI) out.push(m[0]);
    }
    return out;
}

describe('the check reads isolates as the layout does', () => {
    it('a wrapped placeholder passes, a bare or half-wrapped one is reported', () => {
        expect(unisolated(`${FSI}{from}${PDI}–${FSI}{to}${PDI} من ${FSI}{total}${PDI}`)).toEqual([]);
        expect(unisolated('{from}–{to}')).toEqual(['{from}', '{to}']);
        expect(unisolated(`${FSI}{name}`)).toEqual(['{name}']);
    });

    it('the opening of a plural is not a placeholder', () => {
        expect(unisolated('{n, plural, one {# عنصر} other {# عناصر}}')).toEqual([]);
    });
});

describe('isolateMessage, which the modules write their strings through', () => {
    it('wraps every placeholder, inside a plural branch too, and leaves the plural opener alone', () => {
        expect(isolateMessage('{from}–{to} من {total}')).toBe(`${FSI}{from}${PDI}–${FSI}{to}${PDI} من ${FSI}{total}${PDI}`);
        expect(isolateMessage('{n, plural, one {# من {total}} other {# عناصر}}'))
            .toBe(`{n, plural, one {# من ${FSI}{total}${PDI}} other {# عناصر}}`);
    });

    it('is idempotent: a wrapped placeholder is not wrapped again', () => {
        const once = isolateMessage('{label}');
        expect(isolateMessage(once)).toBe(once);
    });
});

describe('a right-to-left language isolates every inserted value', () => {
    it('the library ships its right-to-left languages', () => {
        expect(RTL.filter(tag => !LANGUAGE_MODULES[tag]), 'a right-to-left module is missing').toEqual([]);
    });

    for (const tag of RTL) {
        it(`${tag}: every placeholder sits between FSI and PDI`, async () => {
            const load = LANGUAGE_MODULES[tag];
            expect(load, `${tag} has no module`).toBeDefined();
            const { default: language } = await load();
            const gaps: string[] = [];
            for (const [component, keys] of Object.entries(language.strings as Record<string, ComponentStrings>)) {
                for (const [key, message] of Object.entries(keys)) {
                    const bare = unisolated(message);
                    if (bare.length) gaps.push(`${component}.${key}: ${bare.join(' ')}`);
                }
            }
            expect(gaps).toEqual([]);
        });
    }
});
