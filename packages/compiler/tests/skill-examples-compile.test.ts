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

it.each(['snippet', 'if', 'for', 'switch', 'require', 'show', 'portal', 'defer', 'await', 'try', 'let', 'render', 'raw', 'hydrate'])(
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
        // + Listbox customer cards (@if) and the Command demo's shared @action.
        expect(COMPILED.some(e => e.where.includes('pdx-command.md') && e.source.includes('@action archive'))).toBe(true);
        // + localized-input draft confirmation and the nested form's navigable summary.
        expect(COMPILED.some(e => e.where.includes('pdx-localized-input.md') && e.source.includes('editing && saved'))).toBe(true);
        expect(COMPILED.some(e => e.where.includes('pdx-form.md') && e.source.includes('summary="Fields to correct"')
            && e.source.includes('name="customer.email"') && e.source.includes('name="shipping.street"'))).toBe(true);
        expect(COMPILED.some(e => e.where.includes('pdx-form.md') && e.source.includes('summary="Check your address"')
            && e.source.includes(':save="register"') && e.source.includes('<script>\n@form signup:'))).toBe(true);
        expect(COMPILED.some(e => e.where.includes('pdx-form.md') && /<script>[\s\S]*@form basicForm:/.test(e.source))).toBe(true);
        expect(COMPILED.some(e => e.where.includes('pdx-form-field.md') && e.source.includes('<script>\n@form contact:'))).toBe(true);
        expect(COMPILED.some(e => e.where.includes('pdx-statistic.md') && e.source.includes('track column.title'))).toBe(true);
        expect(COMPILED.some(e => e.where.includes('pdx-time-picker.md') && e.source.includes(':dial="analogDial"') && e.source.includes('import { analogDial }'))).toBe(true);
        expect(COMPILED.some(e => e.where.includes('pdx-recurrence-editor.md') && e.source.includes('@for (dates'))).toBe(true);
        expect(COMPILED.some(e => e.where.includes('pdx-kanban.md') && e.source.includes('@snippet cardContent(ticket)') && e.source.includes('changeKanbanColumns(columns'))).toBe(true);
        expect(COMPILED.some(e => e.where.includes('pdx-filter-builder.md') && e.source.includes('@if (advanced)'))).toBe(true);
        expect(COMPILED.some(e => e.where.includes('pdx-list.md') && e.source.includes('@snippet item(person)'))).toBe(true);
        expect(COMPILED.some(e => e.where.includes('pdx-context-menu.md') && e.source.includes('@defer (when (explore))'))).toBe(true);
        expect(COMPILED.some(e => e.where.includes('pdx-tabs.md') && e.source.includes('@for (copy as item; track item.lang)'))).toBe(true);
        expect(COMPILED.some(e => e.where.includes('pdx-file-upload.md') && e.source.includes('@if (stopped)') && e.source.includes('createChunkTransfer'))).toBe(true);
        // Interactive examples with a block directive, including the live
        // invoice detail and delivery window on the Pivot page.
        for (const [component, block] of [
            ['affix', '@for (lines as line'],
            ['aspect-ratio', '@if (video)'],
            ['block-editor', '@if (saved)'],
            ['block-editor', '@snippet media(ref)'],
            ['block-editor', '@if (archive)'],
            ['chat', '@snippet tools()'],
            ['chat', '@snippet proposal(offer)'],
            ['chat', '@snippet bubble(entry)'],
            ['code-editor', '@snippet tools()'],
            ['code-editor', '@if (source)'],
            ['code-editor', ':complete="fields"'],
            ['whiteboard', '@paste.capture="paste($event)"'],
            ['data-grid', '@if (source)'],
            ['diff-viewer', '@snippet discussion(line)'],
            ['diff-viewer', '@if (result)'],
            ['edit-drawer', '@if (conflict)'],
            ['gantt', '@if (open)'],
            ['knowledge-graph', 'note.metadata?.summary'],
            ['knowledge-graph', ':link-source="links"'],
            ['knowledge-graph', '@if (index)'],
            ['knowledge-graph-3d', 'note.metadata?.summary'],
            ['knowledge-graph-3d', ':link-source="links"'],
            ['knowledge-graph-3d', '@if (index)'],
            ['barcode', '@for (bins as bin'],
            ['barcode', '@for (options as option'],
            ['barcode', '@for (sizes as size'],
            ['qr-code', '@for (sessions as item'],
            ['qr-code', '@for (levels as item'],
            ['code-scanner', '@for (bins as bin'],
            ['code-scanner', '@for (values as value'],
            ['navigation-menu', "@if (open === 'routes')"],
            ['navigation-menu-item', "@if (open === 'routes')"],
            ['org-chart', '@if (open)'],
            ['org-chart', '@snippet person(row)'],
            ['pivot-grid', '@snippet detail(records, coverage)'],
            ['pivot-grid', '@if (deliveries.length)'],
            ['relation-picker', '@for (reviewers as person'],
            ['diagram', '@if (editor)'],
            ['workflow', '@if (count === 2)'],
            ['workflow-editor', '@if (stored)'],
            ['workflow-editor', '@if (version)'],
            ['scroll-spy', '@for (step as item'],
            ['speech-button', '@snippet actions()'],
            ['color-gradient', '@for (palettes as option; track option.name)'],
            ['data-grid', ':pdf-export="preview"'],
            ['video-player', '@if (local)'],
            ['video-editor', '@if (recording)'],
            ['captcha', '@form draft:'],
            ['captcha', "status === 'pending'"],
            ['share', '@for (sides as side'],
            ['share', '@defer (when (showLogin))'],
            ['file-preview', '@snippet pdfView(source, name, onError)'],
            ['auto-form', 'Retry loading the grid'],
        ]) {
            expect(COMPILED.some(e => e.where.includes('pdx-' + component + '.md') && e.source.includes(block)), component).toBe(true);
        }
        // Also compile the @form declarations of Basic, signup and contact with their markup.
        // Includes the whiteboard media example, with its own local file policy.
        // The puzzle, contextual completions and the opt-in player timeline add three runnable examples.
        // Auto Form loads its companion grid when the example enters the viewport.
        // Includes the standalone remote filter, selection and draft recipes.
        // Twelve runnable excerpts are also published as single-task files for Form and Data Grid.
        const tasks = COMPILED.filter(e => /references\/pdx-(?:data-grid|form)\//.test(e.where));
        expect(tasks).toHaveLength(12);
        expect(COMPILED.map(e => e.where)).toHaveLength(210);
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
