// The inline path must decode HTML entities, as a browser parsing the same markup would.
//
// Markup parsed with innerHTML has `&lt;`, `&amp;` and `&#64;` decoded by the BROWSER. The inline path
// builds the DOM itself — `createTextNode(...)` and `setAttribute(...)` — and if it hands them the raw
// source text, an entity stays on screen as an entity.
//
// A `<pre><code>` block showing PDX source escapes its `@for` as `&#64;for`, precisely so the
// compiler does not read it as a directive; undecoded, the page renders `&#64;for (items as item; …)`
// where every other build renders `@for`.
//
// The same divergence applies to a static attribute value, and for the same reason.

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';
import { jsString } from '../src/compiler/js-literal';

/**
 * The render of `template`; with `inSlot`, inside a scoped slot's body, which is built inline too since #364.
 *
 * With DOM calls (#369): what is measured is the decoding into the static markup's text and values,
 * which both forms of the builder share. The HTML form writes them escaped again and the parser
 * decodes them: static-markup-html.test.ts holds the escaping, and responsive's
 * static-markup-parse.spec.ts the parse, in Chromium.
 */
const emitted = (template: string, inSlot = false): string =>
    compile(`<template>${inSlot ? `<pdx-list><slot name="item" let:row>${template}</slot></pdx-list>` : template}</template>\n<script>\nlet _x = $signal(0);\n</script>`,
        'e.pdx', [], undefined, { production: true, staticMarkup: false }).code;

describe('text a reader sees', () => {
    it('a numeric entity becomes its character', () => {
        // `&#64;` is how a source block writes `@` without the compiler reading a directive.
        expect(emitted('<pre><code>&#64;for (items as item) {</code></pre>'))
            .toContain('@for (items as item) {');
    });

    it('the named ones too, in the order that matters', () => {
        // `&amp;lt;` must come out as the TEXT `&lt;`, not as `<`: decoding `&amp;` first and then
        // rescanning would turn an escaped entity into a tag, which is the classic double-decode.
        const code = emitted('<p>&lt;div&gt; &amp; &quot;q&quot; &#39;a&#39; &amp;lt;</p>');
        // jsString, because the module carries the text as a JS string literal written by it: its
        // quotes are escaped there, and so are `<` and `>` (#69). Comparing the bare form matched
        // nothing and reported the decoding as broken when it was not.
        expect(code).toContain(jsString('<div> & "q" \'a\' &lt;'));
    });

    it('and a lone ampersand is left alone', () => {
        expect(emitted('<p>Tom & Jerry</p>')).toContain('Tom & Jerry');
    });
});

describe('a static attribute value', () => {
    it('is decoded as well', () => {
        expect(emitted('<p title="a &amp; b">x</p>')).toContain('"a & b"');
    });
});

// Every named entity of the HTML standard, not six (#1497). `&times;` compiled to the text `&times;`:
// the static markup escaped its `&`, and pdx-chip's showcase drew "Tagtimes;".
describe('every named entity the HTML standard has', () => {
    const NAMED: [string, string][] = [
        ['&times;', '×'], ['&mdash;', '—'], ['&rarr;', '→'], ['&hellip;', '…'],
        ['&euro;', '€'], ['&check;', '✓'], ['&copy', '©'],
    ];

    for (const [entity, char] of NAMED) {
        it(`${entity} in text is ${char}`, () => {
            const code = emitted(`<p>a ${entity} b</p>`);
            expect(code).toContain(jsString(`a ${char} b`));
        });
        it(`${entity} in an attribute is ${char}`, () => {
            expect(emitted(`<p title="a ${entity} b">x</p>`)).toContain(jsString(`a ${char} b`));
        });
    }

    it('an escaped entity is decoded once: `&amp;times;` is the text `&times;`', () => {
        expect(emitted('<p>&amp;times;</p>')).toContain(jsString('&times;'));
    });

    it('the longest name wins, as in the browser: `&notin;` is ∉, and `&notit;` is ¬ then "it;"', () => {
        expect(emitted('<p>&notin;</p>')).toContain(jsString('∉'));
        expect(emitted('<p>&notit;</p>')).toContain(jsString('¬it;'));
    });

    it('in an attribute, a legacy name followed by `=` or a letter is not decoded (a query string)', () => {
        // The HTML rule for attribute values: `?a=1&copy=2` keeps its `&copy=`, where text decodes it.
        expect(emitted('<a href="/x?a=1&copy=2">x</a>')).toContain('/x?a=1&copy=2');
        expect(emitted('<p>&copy=2</p>')).toContain(jsString('©=2'));
    });
});

describe('an entity the standard does not know', () => {
    const warnings = (template: string) =>
        compile(`<template>${template}</template>\n<script>\nlet _x = $signal(0);\n</script>`, 'e.pdx')
            .warnings.filter((w) => w.code === 'PDX_UNKNOWN_ENTITY');

    it('stays as written, and is said, with where it is', () => {
        expect(emitted('<p>&tims;</p>')).toContain('&tims;');
        const w = warnings('<p>a &tims; b</p>');
        expect(w).toHaveLength(1);
        expect(w[0].message).toContain('&tims;');
        expect(w[0].line).toBeGreaterThan(0);
    });

    it('a known one, a lone `&` and an `&&` in a binding are not', () => {
        // The control: the same check with a known name and an expression stays quiet.
        expect(warnings('<p :title="a && b">&times; Tom & Jerry</p>')).toEqual([]);
    });
});

describe('no entity is left encoded, in the render or a scoped slot body', () => {
    const CASES = [
        '<pre><code>&#64;for (x as y) {</code></pre>',
        '<p>&lt;div&gt; &amp; &quot;q&quot;</p>',
        '<p title="a &amp; b">x</p>',
    ];

    for (const markup of CASES) {
        it(`${markup.slice(0, 40)}…`, () => {
            // The control: the source carries entities, so nothing below passes on an empty case.
            expect(markup).toMatch(/&(?:#\d+|lt|gt|amp|quot|#39);/);
            expect(emitted(markup), 'an entity survived into the inline output').not.toMatch(/&(?:#\d+|lt|gt|amp|quot|#39);/);
            expect(emitted(markup, true), 'an entity survived into a scoped slot body').not.toMatch(/&(?:#\d+|lt|gt|amp|quot|#39);/);
        });
    }
});
