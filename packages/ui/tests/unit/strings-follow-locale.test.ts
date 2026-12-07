// A library string a component has already written follows a later change of the strings (#1756).
//
// The library's languages arrive after the first render (#1684): `installUiLocales()` loads the active
// one with a dynamic import. A component that writes a string once, when it is built — a button's
// text, an `aria-label` set in a builder — keeps the English it wrote, and an app in Italian opens
// with English in its controls and its accessibility tree.
//
// Every component is mounted with nothing but its tag, the strings are replaced with a marked copy of
// themselves (`⟦Today⟧`), and nothing the library registers may be left in English: not in a text
// node, not in an `aria-*` attribute, a `title`, a `placeholder` or an `alt`.

import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { componentStringDefaults, setLibraryLocale } from '@pdxui/core';
import type { ComponentStrings } from '@pdxui/core';
import { cleanup, tick } from './helpers';
import { englishDefaults, englishLeft, marked, stubCanvas } from './strings-follow-locale-helpers';
import '../../src/index';

const UI = join(__dirname, '..', '..');

/** Every tag the manifest documents. */
const tags: string[] = (JSON.parse(readFileSync(join(UI, 'custom-elements.json'), 'utf8')) as
    { modules: { declarations?: { tagName?: string }[] }[] }).modules
    .map(m => m.declarations?.[0]?.tagName)
    .filter((t): t is string => !!t)
    .sort();

let english = new Set<string>();
let language: Record<string, ComponentStrings> = {};

let restoreCanvas: (() => void) | null = null;

beforeAll(() => {
    const defaults = componentStringDefaults();
    english = englishDefaults(defaults);
    language = marked(defaults);
    restoreCanvas = stubCanvas();
});

afterAll(() => restoreCanvas?.());

afterEach(() => {
    setLibraryLocale(null);
    cleanup();
});

describe('a component\'s strings follow a change made after it rendered', () => {
    it('reads the components and the strings it checks', () => {
        expect(tags.length, 'the manifest documents nothing').toBeGreaterThan(100);
        expect(english.has('Today'), 'the date picker\'s Today is not among the defaults').toBe(true);
    });

    for (const tag of tags) {
        it(tag, async () => {
            const el = document.createElement(tag);
            document.body.appendChild(el);
            await tick();
            setLibraryLocale(language);
            await tick();
            const left = englishLeft(el, english);
            expect(left, `${tag} kept the English it wrote before the strings changed: ${left.join(', ')}`).toEqual([]);
        });
    }
});
