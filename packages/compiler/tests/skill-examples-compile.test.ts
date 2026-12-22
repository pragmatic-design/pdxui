// Every .pdx example in the skills compiles.
//
// The skills are what an agent reads BEFORE it writes a .pdx, so a wrong example is copied, not
// read — `@for (job of jobs(); …)`, which the parser rejects, reaches an app that way. Checking that
// names are exported does not show that the examples run.
//
// This extracts every fenced ```html / ```pdx block that contains a .pdx construct from
// marketplace/plugins/*/skills/**/*.md, compiles it with the real compiler, and parses the output.
// A block that is deliberately partial says so in its fence (```html partial) and is skipped — and
// counted, so the skip list cannot grow in silence. The number compiled is asserted exactly: an
// extractor that finds nothing cannot pass, and a new example has to be counted in on purpose.
//
// An example that compiles with a warning is not clean either (#39): each is compiled with its
// diagnostics read. The extraction is tests/support/published-examples.ts, shared with the type
// check in packages/lsp.

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';
import { skillExamples, skillFile, resolveStub, PDX_CONSTRUCT } from './support/published-examples';

/**
 * Examples that are there to show a diagnostic, with the code each must raise. The exception is
 * written down and checked — the example has to keep raising it — instead of silenced.
 */
const SHOWS_A_WARNING: Record<string, string[]> = {};

it.each(['if', 'for', 'switch', 'require', 'show', 'portal', 'defer', 'await', 'try', 'let', 'render', 'raw', 'hydrate'])(
    'extracts a standalone @%s template fragment', directive => {
        expect(PDX_CONSTRUCT.test('@' + directive + (directive === 'let' ? ' total = 2;' : ' (x) { <b>ok</b> }'))).toBe(true);
    });

it('checks a fragment against its adjacent script and never borrows a later example’s bindings', () => {
    const markup = '@if (ready) { <p>Ready</p> }';
    const script = '\n\n```ts\nconst ready = true;\n```\n';
    const check = (following: string) => compile(skillFile(markup, following), 'demo.pdx').warnings.map(w => w.code);
    expect(check(script)).toEqual([]);
    expect(check('\n## Another example' + script)).toContain('PDX_UNDECLARED_REF');
    expect(check(script.replace('ready', 'readOnly') + script)).toContain('PDX_UNDECLARED_REF');
});

const ALL = skillExamples();
const COMPILED = ALL.filter(e => !e.partial);
const SKIPPED = ALL.filter(e => e.partial);

describe('the .pdx examples in the skills', () => {
    it('are found — the number is asserted, so a broken extractor cannot pass', () => {
        // 6 + the long-form recipe + the timed @await
        // + the cell/format columns, counted twice: once in tools/notes/pdx-data-grid.md,
        // the source, and once in the pdxui-data page the generator writes from it
        // + the "do not leave with unsaved work" page
        // + the @await retry by a new promise in the signal
        // + a route reading its params, and a form with its own validator
        // + the page with a «simulate failure» switch over a hand-written transport
        // + the day agenda per resource
        // + an error decided by code, with show-error, counted twice: in
        // tools/notes/pdx-form-field.md and in the pdxui-forms page written from it.
        // + a form section in its own .pdx injecting the form with useForm(): the framework does
        // not pass `form` down as a prop — `<pdx-form>` provides it and the child injects.
        // + the component pages' examples from the demos that use a block directive:
        // pdx-checkbox and pdx-chip (@for/@if), pdx-error-boundary's two @try blocks, and pdx-transfer's
        // sizes (@for, #748).
        // + the comment thread composed from pdx-list, pdx-textarea and pdx-button (#1022).
        // + three blocks whose directives were written `&#64;if` / `&#64;for` until the catalogue decoded
        // them (#1055): pdx-data-grid's custom cells, its cell and header snippets, and a pdx-checkbox list.
        // + the language skill's typed snippet: a child declaring @slot and rendering it with @render.
        // + CD-D4's page overlays inside one @defer (idle), in the component-design reference (#1209).
        // + pdx-flag's "Every flag", its grid inside one @defer (viewport) with a @for (#1492).
        // + 12 component-page examples whose Source is now generated from the demo section's file
        // (#1604): where the hand-written copy left out the section's @if/@for, the generated one keeps
        // it, and the block becomes a .pdx example.
        // + pdx-chart's «Selection» section (#1620): a bar chart whose selection filters a @for list.
        // + pdx-popconfirm's «In a list» section (#1677): a @for of rows, each with its own question,
        // and an @if for the empty list.
        // + pdx-highlight's «Search results» section (#1680): a @for of places, each marked by the query.
        // + pdx-navigation-menu's two sections (#1701): each item's panel is an @snippet, the first
        // a @for of link groups.
        // + pdx-tabs' «Add, reorder and a menu for the rest» section (#1702): the tabs and their
        // panels are two @for over the open invoices.
        // + pdx-pdf-viewer's «Your own file» section (#1714): the page count shown under an @if.
        // + pdx-pdf-viewer's «Signing» section (#1714): the pdx-sign payload shown under an @if.
        // + pdx-image-editor's three sections (#1713): the export, the avatar and the size read
        // each shown under an @if.
        // + pdx-image-editor's «Saving to a file store» section (#1860): the folder a @for, the
        // failure under an @if.
        // + pdx-rich-text's «Images through a file provider» section (#1712): the stored files a @for.
        expect(COMPILED.map(e => e.where)).toHaveLength(61);
    });

    it('skips only what says it is partial — and nothing does today', () => {
        expect(SKIPPED.map(e => e.where)).toEqual([]);
    });

    for (const ex of COMPILED) {
        it(`compiles clean and produces valid JS — ${ex.where}`, () => {
            let result: ReturnType<typeof compile> | undefined;
            expect(() => { result = compile(ex.source, ex.filename, [], resolveStub); }, `${ex.where} does not compile`).not.toThrow();
            const expected = SHOWS_A_WARNING[ex.where] ?? [];
            const raised = result!.warnings.filter(w => w.severity === 'warn' || w.severity === 'error');
            expect(raised.filter(w => !expected.includes(w.code)).map(w => `${w.code} — ${w.message}`), `${ex.where} raises diagnostics`).toEqual([]);
            expect(expected.filter(c => !raised.some(w => w.code === c)), `${ex.where} no longer raises what it is listed to show`).toEqual([]);
            const body = result!.code.replace(/^import .*$/gm, '');
            expect(() => new Function(body), `${ex.where} compiles to invalid JS:\n${body}`).not.toThrow();
        });
    }
});
