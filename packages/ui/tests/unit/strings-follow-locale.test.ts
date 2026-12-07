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
import '../../src/index';

const UI = join(__dirname, '..', '..');

/** Every tag the manifest documents. */
const tags: string[] = (JSON.parse(readFileSync(join(UI, 'custom-elements.json'), 'utf8')) as
    { modules: { declarations?: { tagName?: string }[] }[] }).modules
    .map(m => m.declarations?.[0]?.tagName)
    .filter((t): t is string => !!t)
    .sort();

/** The attributes a user reads or hears. */
const READ_ATTRIBUTES = /^(aria-label|aria-description|aria-roledescription|aria-placeholder|aria-valuetext|title|placeholder|alt)$/;

/**
 * The English a component may have left: every registered default a user could read as written.
 * Not a value with a placeholder (it is never shown as written), and not one without a letter.
 */
function englishDefaults(defaults: Record<string, ComponentStrings>): Set<string> {
    const out = new Set<string>();
    for (const strings of Object.values(defaults)) {
        for (const value of Object.values(strings)) {
            if (value.includes('{') || !/[A-Za-z]{2}/.test(value)) continue;
            out.add(value.trim());
        }
    }
    return out;
}

/** Every string in `defaults`, wrapped: what a language that changed every value looks like. */
function marked(defaults: Record<string, ComponentStrings>): Record<string, ComponentStrings> {
    return Object.fromEntries(Object.entries(defaults).map(([component, strings]) =>
        [component, Object.fromEntries(Object.entries(strings).map(([key, value]) => [key, `⟦${value}⟧`]))]));
}

/** What the element shows in English: text nodes and read attributes equal to a default. */
function englishLeft(root: Element, english: Set<string>): string[] {
    const found: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let node: Node | null = walker.currentNode; node; node = walker.nextNode()) {
        if (node.nodeType === Node.TEXT_NODE) {
            const text = node.textContent?.trim() ?? '';
            if (english.has(text)) found.push(`text "${text}"`);
            continue;
        }
        for (const attr of Array.from((node as Element).attributes)) {
            if (READ_ATTRIBUTES.test(attr.name) && english.has(attr.value.trim())) found.push(`${attr.name}="${attr.value}"`);
        }
    }
    return found;
}

/**
 * The components still known to keep their English, each fixed by a later "Part of #1756" pull
 * request. The list may only shrink: a component on it that no longer keeps any English fails, so
 * the entry goes in the change that fixes it.
 */
const NOT_YET = new Set([
    'pdx-cascader', 'pdx-data-grid', 'pdx-entity-grid', 'pdx-filter-builder', 'pdx-list', 'pdx-mention',
    'pdx-pagination', 'pdx-rich-text', 'pdx-transfer', 'pdx-tree-select',
]);

let english = new Set<string>();
let language: Record<string, ComponentStrings> = {};

// happy-dom has no 2D canvas: a context that draws nothing, as the chart's own tests stub it.
let restoreCanvas: (() => void) | null = null;

beforeAll(() => {
    const defaults = componentStringDefaults();
    english = englishDefaults(defaults);
    language = marked(defaults);
    const proto = HTMLCanvasElement.prototype as unknown as { getContext: unknown };
    const original = proto.getContext;
    proto.getContext = function (this: HTMLCanvasElement) {
        const canvas = this;
        return new Proxy({}, {
            get: (_t, prop) => {
                if (prop === 'canvas') return canvas;
                if (prop === 'measureText') return (s: string) => ({ width: String(s).length * 6, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 });
                if (prop === 'getLineDash') return () => [];
                if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop: () => {} });
                return () => {};
            },
            set: () => true,
        });
    };
    restoreCanvas = () => { proto.getContext = original; };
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

    it('lists as not yet fixed only components the manifest documents', () => {
        expect([...NOT_YET].filter(t => !tags.includes(t))).toEqual([]);
    });

    for (const tag of tags) {
        it(tag, async () => {
            const el = document.createElement(tag);
            document.body.appendChild(el);
            await tick();
            setLibraryLocale(language);
            await tick();
            const left = englishLeft(el, english);
            if (NOT_YET.has(tag)) {
                expect(left, `${tag} keeps no English any more: take it off NOT_YET`).not.toEqual([]);
                return;
            }
            expect(left, `${tag} kept the English it wrote before the strings changed`).toEqual([]);
        });
    }
});
