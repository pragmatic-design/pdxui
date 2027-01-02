// What each public entry costs an app that takes one thing from it (#1212).
//
// Registering a custom element is a side effect, so no bundler can drop a component an entry registers:
// `@pdxui/framework/ui` registers every one and costs the whole library, which is what it is for. The
// framework's root skips the UI catalogue (#1565): it re-exported `@pdxui/ui`'s root, the barrel, and an app
// that took `signal` from it downloaded every component. The README says so; this holds the numbers, as
// `packages/showcase/tests/bundle-budget.spec.ts` holds the showcase's: a ceiling that may only go
// down, and a slack beyond which it must be lowered.
//
// Each consumer is built the way an app is: Vite's production build of a module that imports one
// export, against the packages' built `dist/` (the `import` condition, never `development`), minified,
// code-split. The number is what a browser fetches before the module runs: the entry chunk and its
// static imports, gzipped. Page budgets also track emitted CSS separately.

import { describe, it, expect } from 'vitest';
import { build, type Rollup } from 'vite';
import { compile } from '../../compiler/src/plugin';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const FRAMEWORK = join(__dirname, '..');

/** The framework's own entries, read off its `exports` as a consumer's resolver reads them. */
function frameworkAliases(): { find: RegExp; replacement: string }[] {
    const pkg = JSON.parse(readFileSync(join(FRAMEWORK, 'package.json'), 'utf8')) as { exports: Record<string, { import?: string } | string> };
    return Object.entries(pkg.exports)
        .filter((e): e is [string, { import: string }] => typeof e[1] === 'object' && typeof e[1].import === 'string')
        .map(([key, target]) => ({
            find: new RegExp(`^@pdxui/framework${key.slice(1).replace('/', '\\/')}$`),
            replacement: join(FRAMEWORK, target.import),
        }));
}

it.each(['development', 'production'] as const)('the root registers both router elements in %s, core alone registers neither', async mode => {
    const signal = (name: string) => initialKb("import {signal} from '" + name + "'; globalThis.val = signal(1)", mode);
    const root = await signal('@pdxui/framework');
    const core = await signal('@pdxui/framework/core');
    for (const tag of ['pdx-router-outlet', 'pdx-link']) {
        expect(root.text).toContain('customElements.define("' + tag + '"');
        expect(core.text).not.toContain('customElements.define("' + tag + '"');
    }
}, 120_000);

/**
 * The gzipped KB a browser fetches before running a module whose whole source is `code`, and the
 * gzipped KB of the stylesheets the build emits for it (`cssKb`): a consumer with no dynamic import has
 * only stylesheets its first paint waits for.
 */
async function initialKb(code: string, mode: 'development' | 'production' = 'production', lazyPage?: string): Promise<{ kb: number; allJsKb(): number; lazyIncludes(path: string): boolean; cssKb: number; initialCssKb: number; initialCss: string; css: string; modules: string[]; deferredModules: string[]; text: string; deferred: string }> {
    const CONSUMER = '\0consumer';
    const result = await build({
        configFile: false,
        root: FRAMEWORK,
        logLevel: 'silent',
        mode,
        // NODE_ENV is test here. Select the development or installed production entry explicitly.
        resolve: { alias: frameworkAliases(), conditions: ['module', 'browser', mode] },
        define: { 'process.env.NODE_ENV': JSON.stringify(mode) },
        plugins: [{
            name: 'consumer',
            resolveId: (id) => id === CONSUMER || (lazyPage && id === 'virtual:lazy-page') ? id : null,
            load: (id) => id === CONSUMER ? code : id === 'virtual:lazy-page' ? lazyPage : null,
        }],
        build: {
            write: false,
            minify: 'esbuild',
            target: 'es2022',
            cssCodeSplit: true,
            rollupOptions: { input: CONSUMER, preserveEntrySignatures: false },
        },
    });
    const output = (Array.isArray(result) ? result[0] : result) as Rollup.RollupOutput;
    const chunks = new Map(output.output.filter((o): o is Rollup.OutputChunk => o.type === 'chunk').map((c) => [c.fileName, c]));
    const entry = [...chunks.values()].find((c) => c.isEntry);
    if (!entry) throw new Error('the consumer built no entry chunk');
    const seen = new Set<string>();
    const stack = [entry.fileName];
    while (stack.length) {
        const name = stack.pop()!;
        if (seen.has(name)) continue;
        seen.add(name);
        stack.push(...(chunks.get(name)?.imports ?? []));
    }
    const bytes = [...seen].reduce((sum, name) => sum + gzipSync(chunks.get(name)!.code, { level: 9 }).length, 0);
    const modules = [...seen].flatMap((name) => Object.keys(chunks.get(name)!.modules));
    const text = [...seen].map((name) => chunks.get(name)!.code).join('\n');
    // Only chunks actually imported by the initial graph count as deferred registrations.
    const lazy = new Set([...seen].flatMap(name => chunks.get(name)!.dynamicImports));
    const deferredModules = [...lazy].flatMap(name => Object.keys(chunks.get(name)?.modules ?? {}));
    const deferred = [...lazy].map(name => chunks.get(name)?.code).join('\n');
    const sheets = output.output.filter((o): o is Rollup.OutputAsset => o.type === 'asset' && o.fileName.endsWith('.css'));
    // Vite lists the CSS attached to each chunk. A lazy editor's sheet counts towards
    // total output, but only static imports contribute to the initial download.
    const initialSheets = new Set([...seen].flatMap(name => {
        const chunk = chunks.get(name) as Rollup.OutputChunk & { viteMetadata?: { importedCss: Set<string> } };
        return [...(chunk.viteMetadata?.importedCss ?? [])];
    }));
    let cssBytes = 0, initialBytes = 0;
    for (const sheet of sheets) {
        const bytes = gzipSync(sheet.source, { level: 9 }).length;
        cssBytes += bytes;
        if (initialSheets.has(sheet.fileName)) initialBytes += bytes;
    }
    const initialCssKb = Math.round(initialBytes / 1024 * 10) / 10;
    const initialCss = sheets.filter(sheet => initialSheets.has(sheet.fileName)).map(sheet => sheet.source).join('\n');
    const allJsKb = () => [...chunks.values()].reduce((sum, chunk) => sum + gzipSync(chunk.code, { level: 9 }).length, 0) / 1024;
    // Shared static dependencies of lazy chunks are not direct dynamic imports.
    function lazyIncludes(path: string) {
        return [...chunks.values()].some(chunk => !seen.has(chunk.fileName) &&
            Object.keys(chunk.modules).some(m => m.endsWith(path)));
    }
    return { allJsKb, lazyIncludes, initialCssKb, initialCss, css: sheets.map(sheet => sheet.source).join('\n'), kb: Math.round((bytes / 1024) * 10) / 10, cssKb: Math.round((cssBytes / 1024) * 10) / 10, modules, deferredModules, text, deferred };
}

it('a directory leaves KPI comparison on the lazy dashboard', async () => {
    const result = await initialKb(
        "import { createHierarchy } from '@pdxui/core'; globalThis.directory = createHierarchy; " +
        "globalThis.dashboard = () => import('virtual:lazy-page');",
        'production',
        "export { compareMetric } from '@pdxui/core';",
    );
    expect(result.text).not.toContain('improvement:');
    expect(result.deferred).toContain('improvement:');
});

it('a compiled static page leaves the search bindings and reconciliation on the lazy page', async () => {
    const options = { production: true, prefix: 'app' };
    const panel = compile('<template><p>Ready</p></template>', 'panel.pdx', [], undefined, options);
    const search = compile(`<template>
        <input ::value="q" />
        @for (filtered as row; track row.id) { <button @click="picked = row.id">{{ row.label }}</button> }
        @empty { <p>None</p> }
        <strong>{{ picked }}</strong>
    </template><script>
        const rows = Array.from({ length: 500 }, (_, id) => ({ id, label: "Row " + id }));
        let q = $signal("");
        let picked = $signal(-1);
        const filtered = $derived(rows.filter(x => x.label.includes(q)));
    </script>`, 'search.pdx', [], undefined, options);
    const result = await initialKb(panel.code + "\nglobalThis.go = () => import('virtual:lazy-page');", 'production', search.code);
    expect(result.text).toContain('app-panel');
    expect(result.text).not.toContain('app-search');
    expect(result.deferred).toContain('app-search');
    expectCost(result.kb, 8, 'result.kb'); // Measured 7.3 KiB.
}, 120_000);

it('a page whose lists are all @sync carries no slicing code, and one plain @for brings it', async () => {
    const page = (sync: string) => compile(`<template>
        <ul>@for (rows as row; track row.id) ${sync} { <li>{{ row.label }}</li> }</ul>
    </template><script>
        let rows = $signal([]);
    </script>`, 'rows.pdx', [], undefined, { production: true, prefix: 'app' }).code;
    const synced = await initialKb(page('@sync'));
    const sliced = await initialKb(page(''));
    // The slicer stops its pending rows through an AbortController, which nothing else in a list uses.
    expect(synced.text).toContain('app-rows');
    expect(synced.text).not.toContain('AbortController');
    expect(sliced.text).toContain('AbortController');
}, 120_000);

/**
 * Each consumer, and its ceiling in KB gzip. Measured 2026-11-18 on the built packages; each ceiling
 * is the measurement rounded up to the next 0.5 KB. The ceiling may only go down: raising one is
 * argued for in the commit that raises it.
 */
const CONSUMERS: { name: string; code: string; ceiling: number }[] = [
    // 337.1: every component registered, for one signal (340.0 before #1207's lighter codegen, 336.9
    // after). The library's move to .pdx (#1210) adds to it while both forms are in the bundle: the
    // first three atoms, each lighter than its TypeScript module alone, add 0.2 KB here, since html``'s
    // runtime stays for the other components and the compiled render comes with each moved one.
    // 338.5 after #1233 (+1.0): core's static rows (eachStatic, a stale row rebuilt, collectIfAny) and
    // `@empty` rendered by the list on the client, the server and in hydration. What it buys: a row
    // that reads only its item mounts with no item signal and no scope, and a `@for … @empty` with no
    // when() around it — pdx-kbd from 1.17–1.22× its TypeScript version to 0.92–0.99×. Both live in
    // modules of their own (list-static.ts, list-empty.ts) that an app without them does not bundle;
    // every component registered uses both, so here they are counted whole.
    // 338.8 after #1210's second atoms (+0.3): pdx-divider, pdx-spinner and pdx-progress, each lighter
    // than its TypeScript module alone (0.93×, 0.78×, 0.86×), for the reason the first three added 0.2.
    // 339.1 after #1237 (+0.3): value rows, a row that reads its item as a value updated in place on
    // a new item — core's collectRowRuns and the in-place update in list-static.ts. What it buys, on
    // js-framework-benchmark's script time: create 1k −21%, replace −19%, update every 10th −29%.
    // 339.6 after #1210's third atoms: pdx-chip, pdx-button-group and pdx-radio, each lighter than its
    // TypeScript module alone (0.96×, 0.74×, 1.04× with its form scope), for the reason the first
    // batches added: html``'s runtime stays for the other components, and hostClass comes in with the
    // group's `@host :class`. Measured on the rebuilt dists, as CI measures it; a tenth kept above.
    // 340.2 after #1210's fourth atoms (+0.5): pdx-button, pdx-checkbox and pdx-input, each lighter
    // alone (0.83×, 0.96×, 1.04× with its password-manager module), for the same reason; the compiled
    // two-way bindings they are the first to use (::value, ::checked) come in with them.
    // 340.6 after #1210's inputs (CI's line: 340.5): the text fields, the groups, masked-input and
    // tag-input, then pdx-segmented and pdx-color-picker (1.09×, 1.03× alone), for the same reason; the
    // compiled `@render` and keyed `@for` come in with tag-input, core's render-snippet module (#1303).
    // 340.9 after pdx-slider and pdx-rating (CI's line: 340.8; 0.93× and 1.04× alone), for the same
    // reason. 341.1 after pdx-toggle with pdx-toggle-group, the untracked mount (#1309) and
    // pdx-number-input (CI's line: 341.0; 0.98× and 0.96× alone), for the same reason. 341.3 after
    // pdx-inline-edit (CI's line: 341.2; 0.87× alone with its strings module), for the same reason.
    // 341.5 after pdx-infinite-scroll and pdx-sortable-list (measured here: 341.4; 1.00× and 0.88×
    // alone), for the same reason. 341.7 after pdx-list, pdx-empty-state and pdx-statistic (measured
    // here: 341.6; 0.90×, 0.90× and 0.81× alone), for the same reason. 342.0 after pdx-split-button
    // (measured here: 341.9; 0.88× alone), for the same reason. 342.3 after pdx-image (measured here:
    // 342.2; 0.92× alone), for the same reason. 342.5 after pdx-dropdown-menu (measured here: 342.4;
    // 0.89× alone), for the same reason. 342.8 after pdx-file-upload (measured here: 342.7; 1.08×
    // alone, its template compiled where html`` stays for the components not moved yet). 343.0 after
    // pdx-form-section, pdx-col, pdx-bottom-nav, pdx-relative-time and pdx-scroll-spy (measured here:
    // 342.9; 0.93×, 0.95×, 0.98×, 0.91× and 0.88× alone), for the same reason. 343.2 after
    // pdx-banner (measured here: 343.1; 1.07× alone with its icons module), for the same reason. 343.4
    // after the moves since, the last pdx-entity-grid (measured here: 343.3; 0.96× alone with its
    // icons and rows modules), for the same reason. 343.7 after pdx-alert-dialog (measured here:
    // 343.6; 1.03× alone, its template compiled where its buttons were wired imperatively). 343.9
    // after pdx-drawer (measured here: 343.8): 0.91× alone, but the moves before it left the entry
    // 0.1 KB from its ceiling, and its compiled template is laid out unlike the TypeScript file.
    // 344.3 after pdx-mention (measured here: 344.2): 0.89× alone with its four modules, the entry
    // +0.3 KB; the cause of the difference is not isolated — the move splits one module into five.
    // 344.6 after pdx-transfer (measured here: 344.5): 0.89× alone with its three modules, the entry
    // +0.3 KB, as for pdx-mention: the move splits one module into four.
    // 344.9 after pdx-cascader (measured here: 344.8): 0.85× alone with its three modules, the entry
    // +0.2 KB, as for the two above; the built component carries no setup return, so the growth is
    // not a DEV branch left in. Listed in #1287 as a cost the moves share.
    // 345.2 after pdx-date-picker (measured here: 345.1): 0.88× alone with its modules, the entry
    // +0.2 KB, as for the moves above (#1287). 345.4 after pdx-page-header (measured here: 345.3):
    // the showcase does not render it, so this entry is where its weight is read (#1379); the
    // module alone is 1333 B against 1003 B, its template's compiled blocks. 345.7 after
    // pdx-bulk-actions (measured here: 345.6), the same reason: 1703 B alone against 1459 B (#1379).
    // 345.9 after pdx-autocomplete (measured here: 345.8): 0.95× alone (4636 against 4902 B), but its
    // option list's template compiles to blocks where the TypeScript version shared html``'s engine.
    // 346.5 after pdx-data-grid (measured here: 346.4, from 345.8 on the same dists): the module is
    // 2.1 KB shorter as written, but 1.7 KB longer minified (13696 against 12093 B, 5077 against
    // 4593 gzip). Its 19 events are declared now (16 were emitted undeclared), and each `@event`
    // compiles to an emitter closure and a descriptor entry, which a minifier cannot shorten: the
    // per-event emitter item of #1287.
    // 347.1 after pdx-select (measured here: 347.0, from 346.4): its module minifies to the same length
    // (19866 against 19844 B) but compresses worse (6782 against 5760 B gzip): the compiled template is
    // static markup and walks, text that differs block to block, where html`` repeated one shape per
    // binding (#1287).
    // 347.2 after #1462 (CI's figure, from 347.1): pdx-tree opens and closes a branch in place —
    // openInPlace, closeInPlace, markBusy and the shared renderRows / buildGroup — where every expand
    // rebuilt the visible rows, which is what let its arrow's rotation animate.
    // 349.0 after #1275 (CI's figure, measured here: 348.8): a block's bindings run in one effect, each
    // passing the block's group and the block declaring and running it (`bindGroup`, `bindText`), and
    // the values a binding has with the props at their defaults are in the static markup. The trade is
    // the effects: pdx-fieldset written declaratively mounts at 0.83–0.91× its TypeScript version, where
    // it was 1.41×.
    // 346.1 after pdx-form-template, the last TypeScript component (#1454; measured here: 345.9, from
    // 349.0): with no component left written with html``, core's template engine and the helpers only
    // that path used are no longer in the bundle the library makes. 346.7 (measured here; the owner's
    // OK for the batch of #1507 and #1491): controls draw their icons as SVG glyphs, ten icons in one
    // generated module (shared/glyph-data), and everything that opens in place draws one disclosure
    // arrow, its stylesheet and the accessible names the text glyphs used to give. 348.4 (measured
    // here; the owner's OK for the batch of #1512, #1524 and #1519): pdx-masked-input's date in the
    // locale's order and its European presets with their checks (IBAN lengths and mod-97, codice
    // fiscale, partita IVA), numbers in the app's locale through one cached Intl formatter, and the
    // filter operators' strings. 348.9 (measured here; the owner's standing OK on the tour batches,
    // +0.5): the chart's canvas sized to its box, the gauge fitted to its area, a legend that moves
    // under a narrow plot, and the palette and semantic colours a series asks for (#1528, #1529, #1520).
    // 349.6 (measured here against 348.9 on main; the owner's OK for the batch of #1493, #1494, #1523
    // and #1526, +0.7): the grid's resized columns fixed and its least widths measured from content,
    // in core and in the grid, the filter's focus kept across a header rebuild, a radio per row under
    // single selection, and the pager of an unpaged source. 349.9 (+0.3, the owner's OK): a measured
    // least width is written on the cells drawn instead of drawing the grid again. 350.2 (measured here
    // against 349.9 on main; the standing OK on the tour batches): form.valid() runs the rules on the
    // current values (#1513), a bounded validator keeps its bound with its own key (#1514), and
    // pdx-field-list's one add button and quiet remove (#1518), pdx-textarea's rows (#1505).
    // 350.8 (measured here against 350.2 on main; the owner's OK, +0.6): pdx-time-picker as a field,
    // its arrows in a popup the clock button opens (#1517). 351.2 (measured here against 350.8 on
    // main; the standing OK on the tour batches): pdx-app-shell measures its own width (#1533), and a
    // kanban column makes room for the card held over it (#1496). 351.4 (measured here against 351.2
    // on main; the standing OK): pdx-number-input's steppers off at the ends of the range and their
    // rule (#1554), pdx-file-upload's object-URL thumbnails (#1553), the signature pad's first value
    // (#1550). 351.7 (measured here against 351.4 on main; the standing OK): the data grid's own
    // Edit/Delete drawn by the actions() renderer, the edit drawer's title in its header and the entity
    // grid's row name, the chart's DOM title, the menubar's Tab, the rich-text placeholder and table
    // columns (#1527, #1557, #1558, #1560). 352.3 (measured here against 351.7 on main; the owner's OK,
    // +0.6): pdx-slider's labelled marks redrawn from their props (#1551), pdx-rating's icon drawn by
    // pdx-icon (#1552), pdx-mention reading its markup back (#1555). 336.8 (measured here: 336.6, from
    // 352.3; +0.2 for the figure CI reads above this machine): the barrel no longer puts the whole icon
    // set on the page, an icon loads by name when it is drawn (#1566). 12.9 (measured here: 12.7, from
    // 336.6; +0.2 for CI): the root omits the UI catalogue (#1565). What is left is the router's root,
    // which registers <pdx-router-outlet> and <pdx-link> (`/router` below, 11.9 of the 12.7), and the
    // boot modules. 20.1 (measured here: 19.9, from 12.7; +0.2 for CI): the router's root registers
    // <pdx-router-outlet> as it said it did (#1994). The outlet's `define` was in a hashed chunk of the
    // router's dist that `sideEffects` did not list, so these builds dropped it — the 12.7 was an app
    // without its outlet, the bug, not a cost; the sources always carried it.
    // 20.2 (measured here: 20.2): +0.1: core keeps short arrays at their size (exactSize in signal.ts), about 50 B gzip in every graph for 250 B of heap a list row.
    { name: '@pdxui/framework', code: "import { signal } from '@pdxui/framework'; globalThis.out = signal(0);", ceiling: 20.2 },
    // 1.6, from 3.6 (#1246): core's modules that did work at load — viewport, adaptive, online, rtl,
    // the overlay stack, the context protocol, the theme, the splash — left `sideEffects`, and a
    // signal no longer brings them. The same for `@pdxui/core` below.
    { name: '@pdxui/framework/core', code: "import { signal } from '@pdxui/framework/core'; globalThis.out = signal(0);", ceiling: 2 },
    // 19.3 (measured here: 19.1, from 13.5; +0.2 for CI): the outlet is in it (#1994), for the
    // root's reason above.
    // 19.4 KiB including release outside a removed swipe target and window blur.
    { name: '@pdxui/framework/router', code: "import { navigate } from '@pdxui/framework/router'; navigate('/');", ceiling: 19.6 },
    // 328.5: what `/ui` is for, an app that wants every component registered (331.6 before #1207).
    // 330.1 after #1233 (+1.1), for the same core code as the root's above. 330.6 after #1237 (+0.2
    // from 330.4), for the root's reason. 331.1 after #1210's fourth atoms, for the root's reason.
    // 331.7 after #1210's inputs (CI's line: 331.6), for the root's reason. 331.9 after pdx-slider and
    // pdx-rating (CI's line: 331.8). 332.2 after the toggles, the untracked mount and pdx-number-input
    // (CI's line: 332.1). 332.4 after pdx-inline-edit (CI's line: 332.3). 332.6 after
    // pdx-infinite-scroll and pdx-sortable-list (measured here: 332.5). 332.8 after pdx-list,
    // pdx-empty-state and pdx-statistic (measured here: 332.7). 333.1 after pdx-split-button (measured
    // here: 333.0). 333.3 after pdx-image (measured here: 333.2). 333.5 after pdx-navbar (measured
    // here: 333.4). 333.8 after pdx-file-upload (measured here: 333.7). 334.0 after pdx-form-section,
    // pdx-col, pdx-bottom-nav, pdx-relative-time and pdx-scroll-spy (measured here: 333.9). 334.3
    // after pdx-banner (measured here: 334.2). 334.5 after the moves since, the last pdx-entity-grid
    // (measured here: 334.4). 334.9 after pdx-alert-dialog (measured here: 334.8). 335.4 after
    // pdx-mention (measured here: 335.3), as for the entry above. 335.6 after pdx-transfer (measured
    // here: 335.5), as for the entry above. 335.9 after pdx-cascader (measured here: 335.8), as for
    // the entry above. 336.2 after pdx-date-picker (measured here: 336.1), as for the entry above.
    // 336.4 after pdx-page-header (measured here: 336.3), as for the entry above. 336.7 after
    // pdx-bulk-actions (measured here: 336.6), as for the entry above. 336.8 after pdx-autocomplete
    // (measured here: 336.7, on the ceiling), as for the entry above. 337.4 after pdx-data-grid
    // (measured here: 337.3), as for the entry above. 338.0 after pdx-select (measured here: 337.9), as
    // for the entry above. 338.2 after #1462 (CI's figure), as for the entry above: pdx-tree's
    // in-place expand. 339.9 after #1275 (CI's figure, measured here: 339.8), as for the entry above: a
    // block's bindings in one effect. 337.0 after pdx-form-template (measured here: 336.8, from 339.9),
    // as for the entry above: the last component written with html``. 337.2 after #1498 (CI's figure:
    // 337.1; the owner's OK, on the tour batches): seven components mark the element that draws their
    // own busy look, `data-pdx-busy="own"`, so the generic veil leaves it. 337.6 (measured here; the
    // owner's OK for the batch of #1507 and #1491), as for the entry above: the glyphs and the
    // disclosure arrow. 339.4 (measured here; the owner's OK for the batch of #1512, #1524 and #1519),
    // as for the entry above: the masked input's locale and European presets, numbers in the app's
    // locale and a column's `currency`, the filter operators' strings. 339.9 (measured here; the
    // standing OK on the tour batches), as for the entry above: the chart's layout and palette. 340.6
    // (measured here against 339.9 on main; the owner's OK, +0.7), as for the entry above: the grid's
    // fixed columns and content widths, its filter focus, single-selection radios, the unpaged pager.
    // 340.9 (+0.3), as for the entry above: least widths in place. 341.2 (measured here against 340.9
    // on main; the standing OK), as for the entry above: the forms batch (#1505, #1513, #1514, #1518).
    // 341.9 (measured here against 341.2 on main; the owner's OK, +0.7), as for the entry above: the
    // time-picker's field and popup (#1517). 342.2 (measured here against 341.9 on main; the standing
    // OK), as for the entry above: the app shell's width and the kanban's room (#1533, #1496). 342.4
    // (measured here against 342.2 on main; the standing OK), as for the entry above: the number
    // input's steppers, the file upload's thumbnails, the signature pad's first value (#1554, #1553,
    // #1550). 342.7 (measured here against 342.4 on main; the standing OK), as for the entry above: the
    // data and navigation batch (#1527, #1557, #1558, #1560). 343.2 (measured here against 342.7 on
    // main; the owner's OK), as for the entry above: the slider's marks, the rating's icon, the
    // mention's markup (#1551, #1552, #1555). 327.5 (measured here: 327.3, from 343.2; +0.2 for CI), as
    // for the entry above: no whole icon set in the barrel (#1566). 327.6 (measured in CI against 327.5;
    // the owner's OK, +0.1): pdx-page-header's title written by the template's @switch, h1…h6, instead
    // of document.createElement, so a generated page can render it; four more components the same way.
    // 328.0 (measured here against 327.6; the owner's OK, +0.4): the image lightbox's gallery (#1612).
    // The viewer is loaded on demand and not counted; what stays is its four toolbar glyphs in the shared
    // glyph module, the new image strings, and the gallery's registry in pdx-image.
    // 328.6 (measured here against 328.0; the owner's OK, +0.6): pdx-data-grid's card layout (#1614) —
    // the width observer and `cards` state, data-label on every body and totals cell, and the Sort menu.
    // Loading the menu on demand was measured and saved 0.1 KB, so it stays in the grid's module.
    // 329.2 (measured here against 328.6; the owner's OK, +0.6): pdx-pagination's `layout` (#1615) — the
    // parser, one builder per part instead of one inline build, the start/end groups and the placing that
    // keeps the size select connected.
    // 329.3 (measured here against 329.2; the owner's OK, +0.1): named formats (#1619) — the registry
    // initI18n and defineFormats fill, and `format` on the number input, the date picker and a grid
    // column, which also keeps an amount's decimals on the number input.
    // 331.7 (measured here against 329.3; the owner's OK, +2.4): pdx-chart's point click and selection
    // (#1620) — a hit-test per kind of mark (marks.ts), the selection model and its drawing, the engine's
    // pointAt/pointInfo, and the keyboard's two axes.
    // 333.1 (measured here against 331.7; the owner's OK, +1.4): pdx-filter-builder's saved filters
    // (#1621) — the menu, the localStorage adapter and their strings.
    // 333.4 (measured here against 333.1; the owner's OK, +0.3): pdx-color-picker's `shape` (#1622) —
    // the axis, the value's text with its black-or-white ink, and the name that holds it.
    // 333.5 (measured here against 333.4; the owner's OK, +0.1): pdx-file-upload's `dropzone` snippet
    // (#1623) — the area's content drawn by a page, and the two rest-state area tokens.
    // 334.1 (measured here against 333.5; the owner's OK, +0.6): pdx-chart split by responsibility
    // (#1657), no behaviour changed — the modules' boundaries, the geometry the engine hands its
    // interaction and plot modules, and the props handed to chart-config.ts (that one +0.2).
    // 335.0 (CI's figure against 334.1; the owner's OK, +0.9): toasts past maxVisible wait instead of
    // being dropped, configureToasts, and swipe to dismiss (#1703) — the queue's waiting list,
    // onSwipe's move/release callbacks and pdx-toast's swipe.
    // 337.3 (CI's figure against 335.0; the owner's OK, +2.3): tree data in pdx-data-grid (#1670) —
    // grid-tree.ts (expanded state, lazy children, the tree cell, the keys) and core's flattenTree.
    // 338.2 (measured here on rebuilt dists against 337.3; the owner's OK, +0.9): Ctrl+C in
    // pdx-data-grid (#1671) — grid-copy.ts, useClipboard's HTML flavour and the key.
    // 339.4 (measured here on rebuilt dists against 338.2; the owner's OK, +1.2): the cell range in
    // pdx-data-grid (#1672) — grid-range.ts, its keys and its drag.
    // 341.8 (measured here on rebuilt dists against 339.4; the owner's OK, +2.4): pdx-listbox, a new
    // component (#1673), registered by the entry with the others, and its stylesheet.
    // 344.4 (measured here on rebuilt dists against 341.8; the owner's OK, +2.6): the sankey type of
    // pdx-chart (#1674), its layout, hit-test and drawing.
    // 346.4 (measured here on a rebuilt dist against 344.4; the owner's OK, +2.0): the bullet type of
    // pdx-chart (#1675), its layout, drawing, tooltip and description.
    // 348.3 (measured here on a rebuilt dist against 346.4; the owner's OK, +1.9): the treemap type of
    // pdx-chart (#1676), its squarified layout, drawing, drill-down and breadcrumb.
    // 348.4 (CI's figure against 348.3; the owner's OK, +0.1): a component's URL-named prop given a
    // function or an object as it is (#1731), in bindUrl and html``'s property binding.
    // 349.4 (measured here on rebuilt dists against 348.4; the owner's OK, +1.0): pdx-popconfirm
    // (#1677), and pdx-popover's dialog-role, labelled-by, described-by and anchor.
    // 350.1 (measured here on rebuilt dists against 349.4; the owner's OK, +0.7): pdx-copy-button
    // (#1678), its stylesheet and the copy and alert glyphs.
    // 351.2 (measured here on rebuilt dists against 350.1; the owner's OK, +1.1): pdx-meter (#1679),
    // its regions, segments and legend, and its stylesheet.
    // 351.3 (measured here on a rebuilt core against 351.2; the owner's OK, +0.1): a @for row whose
    // root is a block answers its nodes from the live range between its markers (#1736).
    // 352.0 (measured here on rebuilt dists against 351.3; the owner's OK, +0.7): pdx-highlight
    // (#1680), its stylesheet, and the collation matcher it shares with pdx-autocomplete.
    // 355.1 (measured here on rebuilt dists against 352.0; the owner's OK, +3.1): pdx-recurrence-editor
    // (#1681) — the scheduler's repetition fields made a component, plus a monthly rule on the nth
    // weekday, the rule said in words through Intl, their strings with ICU plurals, and its stylesheet.
    // 355.2 (measured here on rebuilt dists, 363671 → 363754 B, +83 B; the owner's OK): the selection
    // components write their library strings where a later language reaches them (#1756).
    // 355.3 (measured here on rebuilt dists, 363754 → 363778 B, +24 B; the owner's standing OK for
    // #1756): the grids, the list, the pagination and the rich-text toolbar do the same.
    // 355.4 (measured here on rebuilt dists, 363778 → 363917 B, +139 B; the owner's standing OK for
    // #1756): what is built when something opens — filter popovers, menus, dialogs, editors, list
    // rows — does the same, about fifty writes and the operators' names through `uiProp`.
    // 356.0 (the owner's OK; 355.9 here on rebuilt dists, CI's figure 356.0): pdx-nav-menu's `filter`
    // (#1689) — the tree walk, the mark and empty-state rules, the two strings. The walk and the
    // matcher are imported when the filter is first set, which an app pays for only then; this entry
    // registers every component, so it counts them anyway.
    // 360.0 (the owner's OK; measured here on rebuilt dists, 361.3 before the panels were loaded on
    // their first opening): pdx-rich-text's toolbar inserts and edits tables and colours text (#1696)
    // — the table, colour, subscript, superscript and clear-formatting commands, the new toolbar items
    // and their seven icons, 27 strings in the shared registry, and the colours the HTML parse and the
    // sanitizer keep. The size grid, the table menu and the colour panels are a chunk of their own.
    // 361.5 (the owner's OK; 361.1 here on rebuilt dists, CI's figure a little higher): pdx-rich-text's
    // link and image popovers (#1697) — the link lookup and removal the unlink command uses, 13 strings
    // in the shared registry, the Ctrl/Cmd+K listener, and the sanitizer's branch that keeps a link's
    // `target="_blank"` with its `rel`. The two popovers are a chunk of their own, loaded on first open.
    // 362.4 (the owner's standing rule, no smaller design found; 362.2 in CI): pdx-rich-text's text
    // alignment (#1698) — the four commands and their keymap, the paragraph and heading attribute, the
    // `align` toolbar menu, the HTML writers' and parse's `text-align`, the sanitizer's `alignment`
    // branch, and one string. The commands back the keymap, so they cannot wait for a later chunk.
    // 364.6 (the owner's standing rule; 364.3 here on rebuilt dists, CI's figure a little higher):
    // pdx-rich-text's mentions and mail-merge variables (#1699) — the two inline nodes with their
    // parse and render, the trigger detection and the keys it binds, the `variable` toolbar menu, the
    // chips' HTML, Markdown and plain-text writers, the sanitizer's `mentions` branch, and two strings.
    // The suggestion list's state and DOM are a chunk of their own, loaded when a trigger is typed:
    // that split took 0.3 KB off the first measure.
    // 366.7 (the owner's standing rule; 366.4 here on rebuilt dists against 364.3, CI's figure a little
    // higher): pdx-notification-center (#1700) — the bell and its badge, the inbox that pages, marks
    // read and listens for arrivals, the panel's feed grouped by day, its stylesheet and 13 strings.
    // Its popover, drawer and icon were already here; this entry registers every component.
    // 376.8 (the owner's standing rule; 376.5 here on rebuilt dists against 366.4): not growth but
    // code that was missing. ui's `sideEffects` did not cover a built `@internal` view
    // (`dist/**/*.pdx.js`), so the bundler dropped the scheduler's seven views and the notification
    // center's panel, and the scheduler from npm rendered elements nothing defined. The test below
    // holds them in; the 10.1 KB is theirs.
    // 379.0 (the owner's standing rule; 378.7 here on rebuilt dists against 376.5): pdx-navigation-menu
    // and its item (#1701) — open and close on click, keys and hover with its delays and safe triangle,
    // the viewport measured to the open panel, and their stylesheet. It uses no other component, and
    // this entry registers every component.
    // 379.6 (the owner's standing rule; 379.3 here on rebuilt dists against 378.7): pdx-tabs' add,
    // reorder and overflow menu (#1702) — the three props, the ARIA wiring moved to its own module,
    // and three strings. The controller that builds the bar, the menu split and the keyboard move
    // is a chunk the component imports only once one of the props is set, and the drag another
    // (1.8 KB when the controller was static); the menu is pdx-dropdown-menu, already here.
    // 380.7 (the owner's standing rule; 380.4 here on rebuilt dists against 379.3): pdx-file-upload's
    // paste and folders (#1704) — the paste handler and the pasted image's name, a picked folder
    // grouped by its paths, a folder refused whole over max-files, `relativePath` on every event and
    // on the upload, and two strings. Reading a dropped folder's entries is a chunk the component
    // imports only when one is dropped (0.2 KB when it was static).
    // 383.9 (the owner's standing rule; 383.6 here on rebuilt dists against 380.4): pdx-list's
    // selection and virtual rows (#1705). Of the 11.6 KB of minified code added, 9.0 KB is core's
    // eachVirtual, the runtime of `@for … @virtual`, and what it uses. The list imports it lazily,
    // which keeps it out of a page's first paint where core is bundled from its modules (the
    // showcase), but not here: in core's dist it shares a chunk with code every app loads, and a
    // module is never split between chunks (#1802; imported statically it measured 383.5). The rest
    // is the list and its rows' module; the clicks and keys of a selection are a chunk the list
    // imports only once `selection` is set.
    // 385.2 (the owner's standing rule; 384.9 here on rebuilt dists against 383.6): undo and redo on
    // pdx-data-grid's edits (#1706). Weighed alone, minified and gzipped: the grid's keys, toolbar
    // buttons and recorders 1.0 KB, core's createHistory 0.5, the data source's recorder 0.2, and
    // 0.2 in the data source itself, where a sync no longer drops an edit made while it was in
    // flight. The two icons are the icon set's, not inline SVG, which saved 0.14 of it.
    // 385.9 (the owner's standing rule; 385.6 here on rebuilt dists against 384.9): pinned rows on
    // pdx-data-grid (#1707). Their module, grid-pinned.ts, weighed alone minified and gzipped is
    // 0.88 KB; inside the grid's chunk the whole change, with the prop wiring, the row indexes of
    // the a11y pass and the two section names in English, adds 0.7. The rows reuse the body's cell
    // renderer and column sizing instead of a second copy.
    // 391.2 (the owner's standing rule; 390.9 here on rebuilt dists against 385.6): pdx-dialog without
    // a modal, moved and resized (#1709). The dialog's own growth (the modeless hold, the props, the
    // backdrop press) is under 1 KB; the rest, 4.6 KB weighed alone, is core's createTransformable.
    // The dialog imports it from a lazy module, dialog-floating.ts, loaded only by a dialog that is
    // draggable or resizable, but core's dist is one module and a module is never split between
    // chunks, so it lands in the entry here, as eachVirtual did (#1802). It leaves the entry when
    // the transform modules get a dist chunk of their own (#1812).
    // 397.3 (the owner's standing rule; 397.0 here on rebuilt dists against 391.2): pdx-file-manager
    // (#1710), a component of its own registered by this entry like every other. Its five modules
    // (the element, the store, the entries, the keys, the uploads), each minified and gzipped, weigh
    // 6.5 KB together; inside the entry they add 5.8. The breadcrumb, the empty state, the alert
    // dialog and the icon it draws were in the entry already.
    // 398.8 (the owner's standing rule; 398.5 here on rebuilt dists against 397.3): pdx-file-manager's
    // folder tree and moving by drag (#1710). Two modules of its own (the tree's folders and the walk
    // that opens them, the drag's listeners) and the area's drop moved into the uploads module, plus
    // two strings in the 24 languages; pdx-tree, which the tree is, was in the entry already.
    // 400.4 (the owner's standing rule; 400.1 here on rebuilt dists against 398.8): pdx-file-manager's
    // sortable heads, cut, copy and paste, and its context menu (#1710). Three modules of its own (the
    // changes through the provider, the clipboard, the menu's items and keys) and seven strings in the
    // 24 languages; pdx-context-menu, which the menu is, was in the entry already.
    // 401.6 (the owner's standing rule; 401.3 here on rebuilt dists against 400.1): pdx-file-manager's
    // preview pane (#1710), an internal component of its own (the picture, a PDF's way to open it, the
    // details, the object URLs it lets go), and five strings in the 24 languages.
    // 405.4 (the owner's standing rule; 405.1 here on rebuilt dists against 401.6): pdx-pdf-viewer
    // (#1714), a component of its own registered by this entry like every other: the element, its page
    // boxes, its text layer and its zoom arithmetic, and fourteen strings in the 24 languages. No
    // engine: pdf.js is in @pdxui/pdf, which this entry does not import. pdx-select and pdx-icon, which
    // its toolbar draws, were in the entry already.
    // 409.7 (the owner's standing rule; 409.4 here on rebuilt dists against 405.4): pdx-pdf-viewer's
    // side panel, find, print and download (#1714). Four modules of their own (the thumbnails, the
    // printing and saving, the search's arithmetic, the outline's tree), 3.0 KB minified and gzipped
    // alone; the matches marked in the text layer and the element's new tools; and thirteen strings in
    // the 24 languages. pdx-tree, which the outline is, was in the entry already.
    // 414.0 (413.7 measured on rebuilt dists): pdx-pdf-viewer's signature fields (#1714). The layer that
    // places them on the pages and their geometry (two modules), the sign mode in the element, and
    // twenty-four strings in the 24 languages (6.5 KB gzipped alone, less beside the other strings).
    // The design mode, which carries core's transformable, is a chunk loaded when the mode is set, and
    // pdx-dialog and pdx-signature-pad were in the entry already.
    // 414.0 → 415.0 (#1721): pdx-listbox's `virtual` branch is a compiled `@for … @virtual`, which
    // imports core's eachVirtual statically (pdx-list loads it on demand); measured 414.3.
    // 415.0 → 415.4 (the owner's standing rule; 415.1 in CI): pdx-data-grid's `pinned-editable` (#1809),
    // +0.5 KB for a page with the grid alone: starting, drawing and committing an edit on a pinned row,
    // in the grid's edit module beside the body's (one editor path, the body's drawer moved there).
    // Loading it on demand would save about 0.25 KB at the price of an asynchronous first F2.
    // 415.4 → 410.8 (#1812): core's createTransformable, the move and resize pdx-dialog loads on demand,
    // has a dist file of its own (tests/core-chunks.test.ts). It was inside the barrel's own file, which
    // an app's bundler never splits, so the dynamic import saved nothing: 415.1 → 410.5 measured.
    // 410.8 → 411.1 (the owner's standing rule; 410.9 measured): pdx-sidebar's `drawer-below` (#1773),
    // its stylesheet's drawer rules and the breakpoint it watches. The modal part (overlay stack, focus
    // trap, opener's focus) is a module loaded when a sidebar first becomes a drawer: 411.0 with it in.
    // 411.1 → 420.7 (the owner's standing rule; 420.4 measured on rebuilt dists): pdx-image-editor
    // (#1713), a component of its own registered by this entry like every other: the element (5.9 KB
    // gzipped alone), its view, preview and export, edits model, geometry, steps and history, and its
    // English strings in a module of their own, so the shared table every component loads did not grow.
    // The crop box and core's transformable are a chunk loaded when the crop tool first opens: 425.7
    // with them in. pdx-icon and pdx-slider, which its toolbar and panels draw, were in the entry already.
    // 420.7 → 422.4 (the owner's standing rule; 420.4 → 422.1 measured on rebuilt dists, main against
    // the change): pdx-rich-text's Markdown shortcuts (#1854), the inline rules and the autolink, the
    // code fence and task item rules, block rules that keep the inline content, and an undo step per
    // rule with Backspace reverting it. Its code only: sanitizeUrl and the code block's languages were
    // in the entry already.
    // 422.4 → 427.0 (the owner's standing rule; 422.3 → 426.7 measured on rebuilt dists, main against
    // the change): pdx-image-editor's adjust and filter tools (#1857). The colour pass and its pixel
    // arithmetic, the twelve presets, the adjust and filter panels with their strings, and the crop,
    // rotate and resize panels moved into views of their own so the element stays one responsibility.
    // 427.0 → 431.3 (the owner's standing rule; 426.7 → 431.0 measured on rebuilt dists): pdx-image-editor's
    // annotations (#1858). The annotate panel, an internal view this entry must register, its strings,
    // the annotator's state, and drawing annotations, which the preview and the export do with the tool
    // closed. The gestures, the panel's actions, the items over the image and the steps they make are a
    // chunk loaded when the tool first opens: 433.9 with them in.
    // 431.3 → 432.7 (the owner's standing rule; 431.0 → 432.4 measured on rebuilt dists): pdx-image-editor's
    // redaction (#1859). The redact panel, an internal view this entry must register, its strings, the
    // redactor's state, and painting the regions, which the export does with the tool closed. The
    // regions as items, their gestures and the steps they make are a chunk loaded when the tool opens.
    // 432.7 → 433.1 (the owner's standing rule; 432.4 → 432.8 measured on rebuilt dists): pdx-image-editor
    // saving through a file provider (#1860). The `provider` and `path` props, opening the file from the
    // provider, the save that says where it wrote, and its three strings. Choosing between a replace and a
    // copy, and naming the copy, is a chunk loaded on the first save through a provider: 433.1 with it in.
    // 433.1 → 433.9 (the owner's standing rule; 432.9 → 433.6 measured on rebuilt dists, main against the
    // change): pdx-file-upload's `edit` (#1861). The prop, the dialog the image is edited in with its two
    // buttons in the template, holding what arrives during an edit, and size checked after the edit
    // (pdx-file-upload's own file 4.52 → 5.23 KB gzipped). Running the edits in turn and naming the edited
    // file is a chunk loaded with pdx-dialog and pdx-image-editor when an image is first edited.
    // 433.9 → 434.7 (the owner's standing rule; 433.6 → 434.4 measured on rebuilt dists, main against the
    // change): pdx-rich-text's find and replace (#1864). The search, the replace and the shortcuts are
    // in StarterKit and DocumentKit, with the toolbar item and its strings; the panel is a chunk loaded
    // when it first opens.
    // 434.7 → 435.3 (the owner's standing rule; 434.6 → 435.0 measured on rebuilt dists, main against the
    // change): pdx-rich-text's fullscreen and print (#1868). Two toolbar items with their icons and
    // strings, the two host states, the element's own commands in the view, Escape on the host, and the
    // fullscreen and print rules in rich-text.css. Nothing here is worth a chunk of its own: printing is a
    // call and a mark, fullscreen a state.
    // 435.3 → 435.9 (the owner's standing rule; 435.0 → 435.6 measured on rebuilt dists, main against the
    // change): pdx-rich-text's toolbar overflow, sticky toolbar and configurable bubble (#1869). The More
    // button with its icon and string, the fit on resize, an activator per item so the menu runs what the
    // button runs, and the sticky and one-row rules in rich-text.css. It runs on every toolbar's first
    // layout, so it is not a chunk.
    // 435.9 → 437.0 (the owner's standing rule; 435.6 → 436.7 measured on rebuilt dists, main against the
    // change): pdx-rich-text's keyboard shortcuts (#1871). The tooltips write their shortcut from the
    // keymap, so the key formatting and the labels on every keymap entry are on the first toolbar's
    // render; with them the fifteen English strings, the shortcuts item and its icon, and the dialog's
    // rules in rich-text.css. The dialog itself is a chunk loaded when it first opens.
    // 437.0 → 437.3 (the owner's standing rule; 436.9 → 437.1 measured on rebuilt dists, main against
    // the change): pdx-list's error state (#1916). The list's code that tells a failed load from no
    // items and loads the alert, and the alert's two English strings in the shared table. The alert,
    // its focus handling and its stylesheet are a chunk loaded the first time a load fails.
    // 437.3 → 438.3 (the owner's standing rule; 437.1 on main as #1952 measured it, 438.1 with the
    // change, both on rebuilt dists): the error state of pdx-chart, pdx-entity-grid, pdx-kanban and pdx-scheduler (#1916).
    // Each one's code that shows and hides the alert in its content's place, the `loadError` prop and
    // `pdx-retry` event of the three without a source, and the loader they share with the list
    // (shared/data-error-slot.ts). The alert itself stays a chunk loaded the first time a load fails.
    // 438.3 → 439.0 (the owner's standing rule; 438.1 on main, 438.8 with the change, both on rebuilt
    // dists): pdx-data-grid's select-all scope and pdx-bulk-actions' result (#1917). What stays: the
    // bar's `ids` prop and its call of an action's `run`, the two empty live regions, the grid's record
    // of what a select-all covered, and eight English strings. The drawing of both, and "select all
    // matching", are chunks loaded the first time there is something to say (1.2 KB before the split).
    // 439.0 → 439.3 (the owner's standing rule; 438.8 on main, 439.1 with the change, both on rebuilt
    // dists): the accessibility fixes of #1920. pdx-form's polite status and the count it says, with
    // the English `form.invalid` string; pdx-menu's `labelledBy` and the submenu's name; the
    // dropdown's id for its trigger and the unwiring on destroy. Small and on the path that runs: no
    // part of it waits for a first use, so none of it is a chunk.
    // 439.3 → 439.9 (the owner's standing rule; 439.7 on rebuilt dists, with and without #1919, against
    // 439.1 for main above): a closable tab closes from the keyboard and from its context menu (#1931),
    // pdx-tabs' Delete key, menu wiring and the menu's strings; the menu's drawing is a chunk loaded the
    // first time one opens. The accordion's `icon` (#1937) and the avatar's `name` (#1921) are a few
    // bytes each.
    // 439.9 → 441.1 (the owner's standing rule; 440.9 in CI): a block among a component's children
    // is projected as one unit (#1957). The components that write one carry core's `slotted` and the
    // projection it installs, about 1.1 KB; an app that writes no such block does not.
    // 441.1 → 441.7 (the owner's standing rule; 441.4 on rebuilt dists here): pdx-data-grid's batch of
    // #1957 — filter chip labels, the single-value inline filter, the selection drawn from its source,
    // one body frame per settled load.
    // 441.7 → 442.2 (the owner's standing rule; 442.0 in CI): each component registers its own English
    // strings from a `<name>-strings.ts` (#1975), 85 calls where one table was one object. This entry
    // registers every component, so it pays all of them; an app that imports the tags it renders pays
    // only theirs, and the showcase's blocking set fell 6.4 KB.
    // 442.2 → 437.0 (lowered; 436.6 on rebuilt dists here, and CI has read up to 0.3 above this machine):
    // pdx-icon's table of every icon's loader is a chunk loaded the first time a name from data is
    // drawn, not part of pdx-icon (#1975).
    // 437.0 → 437.5 (437.1 here, plus CI's margin): the Data batch of #1957, every row read as pages
    // (`all: true`, readAllPages), a source's `tags` through the invalidation channel (not the cache,
    // which a source does not import: that kept pdx-select + pdx-list in its ceiling), and the grid
    // hiding its rows under a failed reload.
    // 437.5 → 438.5 (the owner's standing rule; on rebuilt dists here, 437.8 with #1845 and 438.2 with
    // #1849, plus CI's margin): pdx-rich-text's paste. #1845 inserts what is pasted into the block at
    // the caret, splitting and joining it, instead of a block after it; #1849 pastes as plain text from
    // Ctrl+Shift+V, the `paste-mode` prop and the `pasteText` toolbar item with its icon and string.
    // Every paste runs it, so none of it waits for a first use.
    // 438.5 → 440.0 (the owner's standing rule; 438.2 → 439.5 on rebuilt dists here, plus CI's margin):
    // pdx-rich-text's character count and maximum length (#1865) — grapheme counting, a paste cut to
    // what fits with its marks kept, the edit refused past the limit, the count and its live region,
    // and core's `formLength`, which makes the form tooLong. The check runs on every change and the
    // cut on every paste under a limit, so none of it waits for a first use.
    // 440.0 → 442.5 (the owner's standing rule; 439.5 → 441.7 on rebuilt dists here, 441.6 in CI, plus
    // CI's margin): pdx-rich-text's paste cleanup for office and web sources — formatting written as
    // styles and Excel's class rules made marks (#1846), Word's list paragraphs and Google Docs' nested
    // lists made lists (#1847), the seams and empty paragraphs around a paste dropped (#1848). The
    // parse is synchronous inside the paste event, so the cleanup cannot wait for a first use without
    // making a paste asynchronous.
    // 442.5 → 444.2 (the owner's standing rule; 443.9 on rebuilt dists here and in CI, plus CI's
    // margin): pdx-rich-text's images through a file provider (#1712) and drops (#1853). What waits
    // for a first use already does: the upload, the Upload and Browse tabs and the alt popover are
    // chunks. What stays is synchronous by nature: the positions a pending upload is mapped through
    // on every transaction, the `provider` prop and the upload line, the image's Alt text button, and
    // the drop — the drop's data is readable only inside the drop event, and a drag's own text is set
    // in its dragstart. The line shown during a drag was weighed as a chunk of its own: 0.1 KB off this
    // entry, not worth a request on the first drag.
    // 444.2 → 445.6 (the owner's standing rule; 445.3 on rebuilt dists here, plus CI's margin):
    // pdx-rich-text's block formatting (#1855) — Paragraph and H1–H6 in one menu, the code block's
    // toggle (paragraphs to code and back, one line each) and its language menu, and a paragraph's
    // indent through the model, the HTML, the parser, the sanitizer and the view. Commands run
    // synchronously from a key or a button. The language menu was weighed as a chunk of its own
    // (495 B gzip alone, less inside the entry): not worth a request on the click that waits for it.
    // 445.6 → 447.1 (the owner's standing rule; 446.8 on rebuilt dists here, plus CI's margin): a
    // list's style and start (#1856) — the styles in the model, the HTML's `type`, the parser, the view,
    // a paste's `list-style-type` and Word's markers, the commands on the innermost list, and the list
    // menu's style items. The Start at… popover is a chunk loaded when it first opens. The menu items
    // build synchronously when the menu opens, as the language menu above: a chunk would put a request
    // on that click.
    // 447.1 → 450.4 (the owner's standing rule; 450.1 on rebuilt dists here, plus CI's margin):
    // pdx-rich-text's tables edited as tables (#1862) — the grid with spans that serialization, paste
    // and every command read, merge and split, rows and columns inserted and deleted across merged
    // cells, the header column, column widths and cell backgrounds, Tab and the arrows between cells.
    // The commands run synchronously from a key, a menu or `execCommand` right after a value is set,
    // so they cannot wait for a chunk. What draws a table — the selected cells, each cell's role and
    // grid place, the column handles — is a chunk loaded when an editor first holds a table: 451.1
    // with it in the entry.
    // 450.4 → 452.4 (the owner's standing rule; 452.1 on rebuilt dists here, plus CI's margin): text's
    // size and font and a block's line height from the theme (#1863) — the closed lists, the marks and
    // the block attribute in the model, the HTML and the parser, the paste's mapping of sizes and
    // families, the commands, the three toolbar menus with their strings and two icons. The parser is
    // synchronous (`setHTML`, `value`, a paste), and so are the menus and their commands: none can wait
    // for a chunk.
    // 452.4 → 452.7 (the owner's standing rule; 452.4 on rebuilt dists here, plus CI's margin): the
    // editable HTML source view (#1867) — the toolbar's state while it is open and the guard that
    // makes an unavailable panel button do nothing, which run on every update and press, and the
    // textarea's name. The view itself (fill, commit, its textarea) is a chunk loaded when it first
    // opens: 452.5 with it in the entry.
    // 452.7 → 453.5 (the owner's standing rule; 453.2 on rebuilt dists here, plus CI's margin): Markdown
    // as an output and an API (#1870). The serializer is in the entry, since getMarkdown() and every edit
    // with output="markdown" write synchronously; the parser is a chunk loaded when Markdown is first
    // read (454.1 with it in the entry).
    // 453.5 → 454.3 (the owner's standing rule; 454.0 on rebuilt dists here, plus CI's margin): video
    // embeds from an allow-list (#1872). In the entry is what a value needs read and written at once —
    // the node, its link in the HTML and Markdown serializers and in the parser, the ids' patterns — and
    // the toolbar's button with its icon. The player and its remove button are a chunk loaded with the
    // first video, the URL forms and the popover one loaded when a video is inserted: 454.6 with both
    // in the entry.
    // 454.3 → 452.0 (451.7 on two rebuilt measurements): attribute-only hosts skip event wiring,
    // production descriptors omit manifest-only data and list moves stay out of leaf components.
    // Load the list of flag imports on first use (449.1 KiB on a rebuilt dist).
    // Empty event maps cost no bytes in production. Rebuilt UI measures 447.5 KiB.
    // node packages/framework/ui-cost.mjs --baseline ../old/packages
    // Rebuild both trees with the same toolchain. 447.5 KiB above is historical.
    // 51a0761d5 measures 459,055 B (448.3 KiB) here. Holding its registration
    // list fixed, the following cumulative replacements add 9,713 B gzip.
    //   Runtime, signals and lifecycle                         +1,763
    //   Shared controls, icons, flags and number input         +2,484
    //   Grid sizing, editing and shared filters                +1,131
    //   Forms, validation, loading and submission              +1,035
    //   Scheduler resources and Kanban column controls         +2,189
    //   File, upload, document, image and text tools           +1,825
    //   Remaining controls, navigation and sources               -714
    // Existing registrations total 468,768 B (457.8 KiB). The 24 new ones
    // add 123,755 B. Shared imports count with their first group.
    //   Planning and organisation        +27,322 B = 496,090 B
    //   Diagrams, workflows, knowledge   +26,373 B = 522,463 B
    //   Editors, chat and whiteboard     +25,598 B = 548,061 B
    //   Local media                      +10,923 B = 558,984 B
    //   Sharing, codes, map, gradient,
    //   captcha                          +18,402 B = 577,386 B
    //   Pivot Grid                       +15,137 B = 592,523 B (578.6 KiB)
    // Applications importing one widget pay its separate entry cost below.
    // 578.9 (measured here: 578.9): +0.1: core keeps short arrays at their size (exactSize in signal.ts), about 50 B gzip in every graph for 250 B of heap a list row.
    // 579.0 (measured here: 579): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row.
    // 579.1 (measured here: 579.1): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
    // Code Viewer, mixed syntax and section-start tracking add 5.2 KiB to the
    // 579.1 KiB catalogue with the row runtime from #2030. Single entries below.
    { name: '@pdxui/framework/ui', code: "import '@pdxui/framework/ui';", ceiling: 573 }, // 572.8 → 573 (measured 573): a read of every row tells a page the backend capped from the whole result and stops at a backend that does not page, and a copied cell is guarded once for the text and the HTML form of the clipboard, a number left as a number. Before that: 578.2 → 572.8 (lowered; measured 572.6): the scheduler loads what writes and reads its files (iCalendar, workbook, CSV) the first time one is exported or imported, and no component registered here imports it at once. Before that: 582 → 578.2 (lowered; measured 578): the rich text loads its tokenizer for a document that has code, and no component registered here imports it at once. Before that: 581.9 → 582 (measured 582): the date picker loads its calendar when its panel is opened; where every component is registered it is there anyway, and what is added is the code that asks for it. Before that: 581.8 → 581.9 (measured 581.9): the date picker loads its time picker for a mode with a time; where every component is registered it is there anyway, and what is added is the code that asks for it. Before that: 581.7 → 581.8 (measured 581.8): the entity grid loads its edit drawer on demand; where every component is registered the drawer is there anyway, and what is added is the code that asks for it. Before that: 584.3 → 581.7 (measured 581.7): core built one file per module, the list slicer given by the list's helper, and the two lazy parts, measured together.
    { name: '@pdxui/core', code: "import { signal } from '@pdxui/core'; globalThis.out = signal(0);", ceiling: 2 },
    // 1.8 against the root's 3.6, since the sub-path has an entry of its own (#1213): the root
    // module's top level, which a bundler keeps, is not in it. Both were 4.3 when it was the root.
    // The root is 1.6 since #1246, above.
    { name: '@pdxui/core/reactivity', code: "import { signal } from '@pdxui/core/reactivity'; globalThis.out = signal(0);", ceiling: 2 },
    // 10.1, from 16 (#1210): pdx-button is a compiled .pdx, and a page that registers it alone no
    // longer brings html``'s template engine with it.
    { name: '@pdxui/ui/button', code: "import '@pdxui/ui/button';", ceiling: 10.2 },
    // A pdx-list loads its virtual rows on demand, and pdx-select (render-snippet) is in the entry (#1802).
    // 44.4 when eachVirtual shared a dist file of core with render-snippet: the rows a list may never
    // draw were in the entry with it. 41.9 since it has a file of its own (tests/core-chunks.test.ts).
    // 42.0 → 42.4 (the owner's standing rule; 42.0 → 42.1 measured, main against the change): the English
    // strings every component carries, in one table, took the find panel's thirteen (#1864).
    // 42.4 → 42.6 (the owner's standing rule; 42.2 → 42.5 measured on rebuilt dists, main against the
    // change): pdx-list's error state (#1916), as for /ui above. The alert is not in the entry.
    // 42.6 → 42.8 (the owner's standing rule; 42.7 measured in CI against 42.6): chip.css, which
    // pdx-select loads for its chips, fills a native status chip (#1948), the rules buttons.css held
    // and never reached a chip with.
    // 42.8 → 36.5 (lowered; 36.3 in CI): the two carry their own English strings, not the table of
    // every component's (#1975).
    // 36.5 → 31.2 (30.9 measured): local options no longer pull in the DataSource implementation.
    // 31.2 → 28 (measured 28): core's dist is one file per source module and not minified, so an app's bundler keeps only the modules it uses. Before that: the history above.
    // 28 → 28.1 (measured 28.1): a library string tells its readers of its own change only (component-strings.ts) and the registry of bound strings is swept without writing them again (shared/i18n.ts), measured together.
    { name: 'pdx-select + pdx-list', code: "import '@pdxui/ui/select'; import '@pdxui/ui/list';", ceiling: 28.1 },
];
/**
 * The CSS ceilings of the two pages below, in KB gzip (#1564). Measured here: 10.3 and 19.1, from 20.9
 * and 24.9 when base.css carried the CSS-only tier.
 *
 * The form page 21.2 (the owner's standing rule; 21.0 here against 19.1) since pdx-tabs' bar (#1702):
 * 0.3 KB is tabs.css's new rules, which the page loads; 1.6 KB is pdx-dropdown-menu's sheet (1.3) and
 * pdx-icon's (0.3), in the chunks the tabs import only once `addable`, `reorderable` or
 * `overflow="menu"` is set. They are counted because the measure adds every stylesheet the build
 * emits, the lazy ones included.
 *
 * The form page 22.1 (the owner's standing rule; 21.9 here against 21.0) since pdx-dialog without a
 * modal (#1709): transformable.css (1.2 KB alone), in the chunk a dialog imports only once
 * `draggable` or `resizable` is set, and dialog.css's rules for the modeless backdrop and the placed
 * panel, which the page loads.
 *
 * The form page 22.3 (the owner's standing rule; 22.2 measured in CI against 22.1) since the status
 * tints follow the theme: buttons.css draws a coloured outline button's hover from its `-soft`
 * (#1927), and chip.css, which pdx-select loads, fills a native status chip (#1948).
 *
 * One button 10.5 → 10.7 and the form page 22.3 → 22.5 (the owner's standing rule; 10.6 and 22.4 on
 * rebuilt dists, both within the old ceilings without the change): every icon-only control takes the
 * pointer in a 24px square (#1919), and the squares' rules are in adaptive.css, part of base.css.
 */
// 10.7 → 11.5 (measured here: 11.5): the design system's built stylesheets have their selectors keyed
// (keySelectors, in build-css.mjs): a rule a browser tried on every element is written as a list of
// selectors it files under a class or a tag. A list repeats what `:is()` and nesting said once: 345 B
// gzip in the base every app loads and 427 B in the buttons' surface, for 1,000 buttons mounted in 0.67
// of the time on a page with the whole library's stylesheet. The other stylesheet ceilings in this
// file that name keyed selectors moved for the same reason.
const CSS_ONE_BUTTON = 11.5;
const CSS_FORM_PAGE = 22.5;

/** How far under its ceiling a measurement may sit before the ceiling must come down. */
const SLACK_KB = 2;

// Keep the same two-sided ratchet on each optional entry as on complete apps.
// PDX_ENTRY_MEASURE=1 emits the test name and metric for a reproducible cost inventory.
function expectCost(actual: number, ceiling: number, metric: string) {
    if (process.env.PDX_ENTRY_MEASURE === '1') {
        console.log('[entry-measure]', expect.getState().currentTestName, metric, actual, ceiling);
    }
    expect(actual, metric).toBeLessThanOrEqual(ceiling);
    // Compare the upper bound directly. 33.2 - 31.2 rounds above 2 in binary.
    expect(ceiling, metric + ' has stale headroom').toBeLessThanOrEqual(actual + SLACK_KB);
}

describe('what each public entry costs an app', () => {
    const measured = new Map<string, number>();
    const texts = new Map<string, string>();
    let deferredUI = '';
    const measure = async (name: string) => {
        if (!measured.has(name)) {
            const consumer = CONSUMERS.find((c) => c.name === name)!;
            const { kb, modules, text, deferred } = await initialKb(consumer.code);
            if (name === '@pdxui/framework/ui') {
                deferredUI = deferred;
                // The component supplies its own handle. The headless sheet is opt-in.
                expect(text).not.toContain('data-pdx-bottomsheet');
                expect(text).not.toContain('pdx:idle');
            }
            texts.set(name, text);
            expect(text, name).not.toContain('new Audio(');
            expect(modules.some(m => m.endsWith('/motion.es.js')), name).toBe(false);
            // The resolver reached the built packages, not their TypeScript sources.
            expect(modules.filter((m) => /[\\/]packages[\\/][^\\/]+[\\/]src[\\/]/.test(m)), `${name} was built from src/, not dist/`).toEqual([]);
            // And the consumer survived the build: a call whose result nothing reads is dropped from a
            // side-effect-free module, which measured `@pdxui/core/reactivity` at 0 KB (#1213). Each
            // consumer keeps what it takes on `globalThis`. Half a KB: a `signal` alone is 1.0 KB.
            expect(kb, `${name} measured ${kb} KB: the build dropped the consumer, so this measures nothing`).toBeGreaterThan(0.5);
            measured.set(name, kb);
        }
        return measured.get(name)!;
    };

    it('a signal-only app leaves the service implementations out of its entry', async () => {
        const { text, kb } = await initialKb("import { signal } from '@pdxui/core'; globalThis.out = signal(0);");
        console.log('[entry-cost] signal alone', kb, 'KiB gzip');
        for (const marker of ['context-request', 'new Audio(', 'ActionDisabledError', 'data-pdx-portal', 'aria-modal=true', 'pointercancel', 'data-pdx-bottomsheet', 'pdx:idle', 'navigator.onLine', 'Invalid initial feed revision', 'pdx-offline:', 'pdx-store', 'getRefreshToken', 'proposal:', 'advance(', 'Intl.RelativeTimeFormat', 'Device is offline', 'Invalid transfer bounds', 'If-Range', 'beforeunload', 'validateFields', 'sessionStorage', 'Clipboard unavailable', 'maxVisible', 'min-width: 640px']) {
            expect(text).not.toContain(marker);
        }
        expect(registered(text)).toHaveLength(0);
    });

    it.each([
        ['context', 'context, provide, inject', 'context-request'],
        ['commands', 'mutation, createPermissions, matchesPrimaryShortcut', 'ActionDisabledError'],
        ['session', 'createAuthStore, refreshAuthSession', 'getRefreshToken'],
        ['document formatting', 'createFormatter', 'Intl.RelativeTimeFormat'],
        ['civil date input', 'dateInputFormat', 'gregory'],
        ['numeric input', 'numberInputFormat', 'currency'],
        ['application theme', 'setTheme, setScheme, currentTheme', 'pdx-theme'],
        ['tour', 'createTour', 'advance('],
        ['assistant', 'createAssistant', 'proposal:'],
        ['local state', 'store', 'pdx-store'],
        ['shared search', 'createCache, useQuery', 'visibilitychange'],
        ['optimistic edits', 'mutation', 'ActionDisabledError'],
        ['history', 'createHistory', 'canUndo'],
        ['task scheduling', 'scheduleTasks', 'Unknown prerequisite'],
        ['task editor', 'createTaskPlan', 'Cannot start'],
        ['gestures', 'onSwipe, onLongpress, onPinch', 'pointercancel'],
        ['sheet adapter', 'createBottomSheet', 'data-pdx-bottomsheet'],
        ['network', 'useOnline', 'onLine'],
        ['live revisions', 'createRevisionFeed', 'Invalid initial feed revision'],
        ['chunk transfer', 'createChunkTransfer', 'Invalid transfer bounds'],
        ['range download', 'readByteRange', 'If-Range'],
        ['outbox', 'createOutbox', 'pdx-offline:'],
        ['offline queue', 'offlineMiddleware', 'pdx-offline:'],
        ['storage', 'useStorage', 'sessionStorage'],
        ['form services', 'createDraftSaver, validateFormGroup, formIssues, guardUnsavedWork', 'beforeunload'],
        ['single clipboard write', 'writeClipboard', 'Clipboard unavailable'],
        ['clipboard', 'useClipboard', 'Clipboard unavailable'],
        ['idle', 'useIdle', 'pdx:idle'],
        ['viewport', 'viewport, responsive', 'min-width: 640px'],
        ['focus', 'focusTrap, focusGroup', 'aria-hidden'],
        ['notification', 'createToastQueue', 'maxVisible'],
        ['lifecycle', 'collectDisposers, onDispose, createPortal', 'data-pdx-portal'],
    ])('%s works without pulling in UI or audio', async (name, imports, marker) => {
        const { kb, text } = await initialKb(`import { ${imports} } from '@pdxui/core'; globalThis.out = [${imports}];`);
        console.log('[entry-cost]', name, kb, 'KiB gzip');
        expect(text).toContain(marker);
        expect(text).not.toContain('new Audio(');
        expect(registered(text)).toHaveLength(0);
    });

    it('keeps the optional spotlight out of headless tours', async () => {
        const tour = await initialKb("import { createTour } from '@pdxui/core'; globalThis.guide = createTour;");
        const light = await initialKb("import { createSpotlight } from '@pdxui/core'; globalThis.light = createSpotlight;");
        expect(tour.text).not.toContain('data-pdx-spotlight');
        expect(light.text).toContain('data-pdx-spotlight');
        expect(light.text).not.toContain('advance(');
        expect(registered(light.text)).toHaveLength(0);
        expect(light.deferredModules).toHaveLength(0);
        expect(light.cssKb).toBe(0);
        expectCost(light.kb, 4.2, 'light.kb'); // Measured 4.1 KiB.
        console.log('[entry-cost] spotlight', light.kb, 'KiB JS');
    });

    it('only pays for HTTP and event parsing when an assistant requests it', async () => {
        const local = await initialKb("import { createAssistant } from '@pdxui/core'; globalThis.tools = { createAssistant };");
        const remote = await initialKb("import { createAssistant, assistantStream } from '@pdxui/core'; globalThis.tools = { createAssistant, assistantStream };");
        expect(local.text).not.toContain('text/event-stream');
        expect(remote.text).toContain('text/event-stream');
        expect(remote.text).toContain('Incomplete assistant event stream');
        expectCost(local.kb, 2.1, 'local.kb'); // Measured 2 KiB.
        expectCost(remote.kb, 3.1, 'remote.kb'); // Measured 3 KiB.
        for (const entry of [local, remote]) {
            expect(registered(entry.text)).toHaveLength(0);
            expect(entry.deferredModules).toHaveLength(0);
            expect(entry.cssKb).toBe(0);
        }
    });

    it('keeps civil dates and local numbers independently importable', async () => {
        const dates = await initialKb("import { dateInputFormat } from '@pdxui/core'; globalThis.date = dateInputFormat;");
        const numbers = await initialKb("import { numberInputFormat } from '@pdxui/core'; globalThis.num = numberInputFormat;");
        expectCost(dates.kb, 3.1, 'dates.kb'); // Measured 3 KiB.
        expectCost(numbers.kb, 3.2, 'numbers.kb'); // Measured 3.1 KiB.
        expect(dates.text).not.toContain('Intl.NumberFormat');
        expect(numbers.text).not.toContain('Intl.DateTimeFormat');
        for (const entry of [dates, numbers]) {
            expect(entry.deferredModules).toHaveLength(0);
            expect(entry.cssKb).toBe(0);
        }
    });

    it('omits a disabled edition but preserves a report behind a runtime flag', async () => {
        const buildReport = (flag: string) => initialKb(
            `globalThis.openReport = () => ${flag} && import('virtual:lazy-page')`, 'production',
            "export const title = 'PDX report preview';",
        );
        const disabled = await buildReport('false');
        const rollout = await buildReport('globalThis.preview');
        expect(disabled.deferredModules).toHaveLength(0);
        expect(disabled.text + disabled.deferred).not.toContain('PDX report preview');
        expect(rollout.text).not.toContain('PDX report preview');
        expect(rollout.deferred).toContain('PDX report preview');
    });

    it('parallax shares scroll tracking without adding code to ordinary motion', async () => {
        const { kb, text, cssKb, deferredModules } = await initialKb("import { parallax } from '@pdxui/core/motion'; globalThis.layer = parallax;");
        console.log('[entry-cost] parallax', kb, 'KiB gzip');
        expect(text).toContain('ViewTimeline');
        expect(text).toContain('prefers-reduced-motion');
        expect(registered(text)).toHaveLength(0);
        expect(cssKb).toBe(0);
        expect(deferredModules).toHaveLength(0);
        expect(kb).toBeLessThan(2);
    });

    it('a motion attachment does not register UI or pull in other application services', async () => {
        const { kb, text, modules } = await initialKb("import { motion } from '@pdxui/core/motion'; globalThis.out = motion;");
        console.log('[entry-cost] motion attachment', kb, 'KiB gzip');
        expect(modules.some(m => m.endsWith('/motion.es.js'))).toBe(true);
        expect(text).toContain('prefers-reduced-motion');
        expect(registered(text)).toHaveLength(0);
        expect(kb).toBeLessThan(1);
        expect(text).not.toContain('Invalid motion timing');
        expect(text).not.toContain('ViewTimeline');
    });

    it('a motion sequence uses native playback without loading components or a frame loop', async () => {
        const { kb, text } = await initialKb("import { animateSequence } from '@pdxui/core/motion'; globalThis.out = animateSequence;");
        console.log('[entry-cost] motion sequence', kb, 'KiB gzip');
        expect(text).toContain('Invalid motion timing');
        expect(text).not.toContain('requestAnimationFrame');
        expect(registered(text)).toHaveLength(0);
    });

    it('keeps gesture listeners out of SVG viewing and all drawing tools out of coordinate conversion', async () => {
        const consume = (names: string) => initialKb("import {" + names + "} from '@pdxui/ui/drawing'; globalThis.out = {" + names + "};");
        const point = await consume('documentPoint');
        const view = await consume('drawSvg');
        const canvas = await consume('drawCanvas');
        const canvasEdit = await consume('drawCanvas,attachCanvasDrag');
        const edit = await consume('drawSvg,attachDrawingDrag');
        const imports = (modules: string[]) => modules.filter(m => m.includes('/drawing/')).map(m => m.split('/').pop()).sort();
        expect(imports(point.modules)).toEqual(['geometry.js']);
        expect(imports(view.modules)).toEqual(['scene.js', 'svg.js']);
        expect(imports(edit.modules)).toEqual(['drag.js', 'scene.js', 'svg-point.js', 'svg.js']);
        expect(imports(canvas.modules)).toEqual(['canvas.js', 'scene.js']);
        expect(imports(canvasEdit.modules)).toEqual(['canvas.js', 'drag.js', 'scene.js']);
        expect(canvas.text).not.toContain('pointerdown');
        expect(canvasEdit.text).toContain('pointerdown');
        expect([canvas.cssKb, canvasEdit.cssKb]).toEqual([0, 0]);
        console.log('[entry-cost] drawing canvas, interactive canvas (KiB gzip)', canvas.kb, canvasEdit.kb);
        expectCost(canvas.kb, 2.5, 'canvas.kb'); // Measured 2.3 KiB.
        expectCost(canvasEdit.kb, 3.3, 'canvasEdit.kb'); // Measured 3.2 KiB.
        expect(view.text).not.toContain('pointerdown');
        expect(edit.text).toContain('pointerdown');
        expect([point.cssKb, view.cssKb, edit.cssKb]).toEqual([0, 0, 0]);
        console.log('[entry-cost] drawing coordinates, SVG, interactive SVG (KiB gzip)', point.kb, view.kb, edit.kb);
        expectCost(point.kb, 0.3, 'point.kb'); // Measured 0.2 KiB.
        // SVG now draws orthogonal links during drag and resize. Canvas keeps its previous limits.
        expectCost(view.kb, 1.6, 'view.kb'); // Measured 1.6 KiB.
        expectCost(edit.kb, 2.5, 'edit.kb'); // Measured 2.5 KiB.
    });

    it('can trace knowledge links without loading a 2D or 3D renderer, styles or elements', async () => {
        const model = await initialKb("import { createKnowledgeGraph } from '@pdxui/ui/knowledge-graph/model'; globalThis.graph = createKnowledgeGraph;");
        const bound = await initialKb("import { createKnowledgeGraph, bindKnowledgeSources } from '@pdxui/ui/knowledge-graph/model'; globalThis.graph = [createKnowledgeGraph, bindKnowledgeSources];");
        for (const entry of [model, bound]) {
            const ui = entry.modules.filter(m => m.includes('/ui/dist/'));
            expect(ui.map(m => m.split('/ui/dist/')[1]).sort()).toEqual(['knowledge-graph/model.js', 'knowledge-graph/queries.js']);
            expect(entry.deferredModules).toHaveLength(0);
            expect(registered(entry.text)).toEqual([]);
            expect(entry.cssKb).toBe(0);
        }
        expectCost(model.kb, 4.4, 'model.kb'); // Measured 4.3 KiB.
        expectCost(bound.kb, 4.9, 'bound.kb'); // Measured 4.8 KiB.
    });

    it('loads the knowledge map on demand without registering editors or a 3D renderer', async () => {
        const viewer = await initialKb("import '@pdxui/ui/knowledge-graph';");
        expect(registered(viewer.text)).toEqual(['pdx-knowledge-graph']);
        expect(registered(viewer.deferred)).toEqual([]);
        expect(viewer.modules.some(m => m.endsWith('/knowledge-graph/surface.js') || m.includes('/drawing/'))).toBe(false);
        expect(viewer.deferredModules.some(m => m.endsWith('/knowledge-graph/surface.js'))).toBe(true);
        const modules = viewer.modules.concat(viewer.deferredModules);
        expect(modules.some(m => m.includes('/knowledge-graph-3d/') || /\/diagram\/(renderer|board|mermaid|interaction|authoring)\.js$/.test(m))).toBe(false);
        expect(modules.some(m => m.endsWith('/diagram/component.js') || m.endsWith('/diagram/diagram-strings.js'))).toBe(false);
        // The shared map accepts an optional projection, without loading its implementation.
        expectCost(viewer.kb, 23.4, 'viewer.kb'); // Measured 23.2 KiB. +0.1: core keeps short arrays at their size (exactSize in signal.ts), about 50 B gzip in every graph for 250 B of heap a list row. Then 23.4 (measured 23.4): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
        expectCost(viewer.cssKb, 1.6, 'viewer.cssKb'); // Measured 1.6 KiB.
        expectCost(viewer.allJsKb(), 29.7, 'viewer.allJsKb()'); // Measured 29.316 KiB. Then 29.6 (measured 29.512): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row. Then 29.7 (measured 29.637): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
    });

    it('compares lines and indexes review rows independently of the diff viewer', async () => {
        const compare = await initialKb("import { compareText } from '@pdxui/ui/diff-viewer/model'; globalThis.compare = compareText;");
        const view = await initialKb("import { createDiffView, changedParts } from '@pdxui/ui/diff-viewer/model'; globalThis.view = [createDiffView, changedParts];");
        for (const entry of [compare, view]) {
            expect(registered(entry.text)).toEqual([]);
            expect(entry.deferredModules).toHaveLength(0);
            expect(entry.cssKb).toBe(0);
        }
        expect(compare.modules.some(m => m.endsWith('/diff-viewer/view.js'))).toBe(false);
        expect(view.modules.some(m => m.endsWith('/diff-viewer/compare.js'))).toBe(false);
        expectCost(compare.kb, 1.2, 'compare.kb'); // Measured 1.1 KiB.
        expectCost(view.kb, 1.1, 'view.kb'); // Measured 1 KiB.
    });

    it('reviews a patch without registering editors or loading additional chunks', async () => {
        const viewer = await initialKb("import '@pdxui/ui/diff-viewer';");
        expect(registered(viewer.text)).toEqual(['pdx-diff-viewer']);
        expect(viewer.deferredModules).toHaveLength(0);
        expectCost(viewer.kb, 23.6, 'viewer.kb'); // Measured 23.3 KiB. Then 23.5 (measured 23.5): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row. Then 23.6 (measured 23.6): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
        expectCost(viewer.cssKb, 1.7, 'viewer.cssKb'); // 1.6 → 1.7 (measured 1.7): the built stylesheets write selectors a browser files under a key (`:is(a, b)` in the rightmost compound becomes a list), which costs bytes and saves style recalculation. Before that: Measured 1.5 KiB.
    });

    it('keeps video decoding and trimming out of File Preview and editing out of the player', async () => {
        const file = await initialKb("import '@pdxui/ui/file-preview';");
        const player = await initialKb("import '@pdxui/ui/video-player';");
        const editor = await initialKb("import '@pdxui/ui/video-editor';");
        console.log('[entry-cost] video player and editor (JS, CSS KiB gzip)', player.kb, player.cssKb, editor.kb, editor.cssKb);
        expect(registered(player.text)).toEqual(['pdx-video-player']);
        expect(registered(editor.text)).toContain('pdx-video-editor');
        expect(registered(editor.text)).toContain('pdx-video-player');
        expect(registered(editor.text)).toContain('pdx-slider');
        expect(file.modules.concat(file.deferredModules).some(id => /[/\\]video-(?:player|editor)[/\\]/.test(id))).toBe(false);
        const provider = await initialKb("import { youtubePlayer } from '@pdxui/ui/video-player/providers';globalThis.adapter=youtubePlayer;");
        expectCost(provider.kb, 1.6, 'provider.kb'); // Measured 1.4 KiB.
        for (const local of [player, editor]) {
            expect(local.modules.concat(local.deferredModules).some(id => id.endsWith('/video-player/providers.js'))).toBe(false);
            expect(local.text).not.toContain('youtube.com/iframe_api');
        }
        // A consumer can opt into trimming on the same player. Keep both the
        // controls and their stylesheet in a separate chunk until activated.
        expect(player.initialCss).not.toContain('pdx-video-editor');
        expect(player.css).toContain('pdx-video-editor');
        expect(player.modules.some(m => m.endsWith('/video-editor/pdx-video-editor.js'))).toBe(false);
        expect(player.deferredModules.some(m => m.endsWith('/video-editor/pdx-video-editor.js'))).toBe(true);
        expectCost(player.initialCssKb, 1.4, 'player.initialCssKb'); // Measured 1.3 KiB.
        // Progress keeps remote metadata alive without masking stalled seeks.
        // 33.317 KiB including the deferred sampler. The initial cap stays fixed.
        expectCost(player.allJsKb(), 33.7, 'player.allJsKb()'); // Measured 33.317 KiB. Then 33.6 (measured 33.526): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row. Then 33.7 (measured 33.668): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
        expectCost(player.kb, 21.2, 'player.kb'); // 23.6 → 21.1 (measured 21.1): core's dist is one file per source module and not minified, so an app's bundler keeps only the modules it uses. Before that: Measured 23.2 KiB. Then 23.4 (measured 23.4): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row. Then 23.6 (measured 23.6): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows. Then 21.2 (measured 21.2): a library string tells its readers of its own change only (`equals` in component-strings.ts), a few bytes in every graph with a library string, so that a value derived from one is not made anew each time another component registers its strings.
        expectCost(player.cssKb, 3.9, 'player.cssKb'); // Measured 3.8 KiB.
        // Filmstrip commands are optional. The decoder and frame sampler must stay deferred.
        expect(editor.modules.some(id => id.endsWith('/video-editor/filmstrip.js'))).toBe(false);
        expect(editor.deferredModules.some(id => id.endsWith('/video-editor/filmstrip.js'))).toBe(true);
        // Transport events let one decoder preview a sequence. The range handles
        // overlay the filmstrip while frame composition stays in the lazy chunk.
        // The same controls can drive an existing player and display saved ranges.
        expectCost(editor.kb, 30.5, 'editor.kb'); // Measured 30.2 KiB. Then 30.4 (measured 30.4): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row. Then 30.5 (measured 30.5): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
        // The button's hit surface (hover lift and pressed scale keep the resting area) adds 0.1.
        expectCost(editor.cssKb, 3.5, 'editor.cssKb'); // Measured 3.3 KiB, plus CI's margin.
    });

    it('keeps CAPTCHA and third-party widgets out of a regular form', async () => {
        const form = await initialKb("import '@pdxui/ui/form';");
        const field = await initialKb("import '@pdxui/ui/captcha';");
        const headless = await initialKb("import { createCaptcha } from '@pdxui/core'; globalThis.out = createCaptcha();");
        console.log('[entry-cost] captcha (JS, CSS, headless JS KiB gzip)', field.kb, field.cssKb, headless.kb);
        expectCost(field.kb, 12.8, 'field.kb'); // Measured 12.7 KiB.
        expectCost(field.cssKb, 0.8, 'field.cssKb'); // Measured 0.7 KiB.
        expectCost(headless.kb, 2.3, 'headless.kb'); // Measured 2.1 KiB.
        expect(form.modules.concat(form.deferredModules).some(id => /[/\\]captcha(?:[/\\]|\.)/.test(id))).toBe(false);
        expect(form.css).not.toContain('pdx-captcha');
        expect(registered(field.text)).toEqual(['pdx-captcha']);
        expect(field.deferredModules).toHaveLength(0);
        expect(registered(headless.text)).toEqual([]);
        expect(headless.cssKb).toBe(0);
        for (const entry of [field, headless]) {
            expect(entry.text).not.toMatch(/challenges\.cloudflare\.com|recaptcha\.net|hcaptcha\.com/);
        }
    });

    it('keeps gradients out of the color picker and shares its popup in the gradient editor', async () => {
        const color = await initialKb("import '@pdxui/ui/color-picker';");
        const gradient = await initialKb("import '@pdxui/ui/color-gradient';");
        console.log('[entry-cost] color picker / gradient (JS, CSS KiB gzip)', color.kb, color.cssKb, gradient.kb, gradient.cssKb);
        expectCost(color.kb, 22.3, 'color.kb'); // Measured 22 KiB. Then 22.3 (measured 22.3): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
        expectCost(color.cssKb, 4.6, 'color.cssKb'); // Measured 4.5 KiB.
        expectCost(gradient.kb, 25.9, 'gradient.kb'); // Measured 25.5 KiB. Then 25.8 (measured 25.8): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row. Then 25.9 (measured 25.9): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
        expectCost(gradient.cssKb, 5.5, 'gradient.cssKb'); // Measured 5.3 KiB.
        expect(registered(color.text)).toEqual(['pdx-color-picker']);
        expect(color.modules.concat(color.deferredModules).some(id => id.includes('/color-gradient/'))).toBe(false);
        expect(color.css).not.toContain('pdx-color-gradient');
        expect(registered(gradient.text).sort()).toEqual(['pdx-color-gradient', 'pdx-color-picker']);
        expect(gradient.deferredModules).toHaveLength(0);
    });

    it('loads tile rendering and geographic calculations only when a map is opened', async () => {
        const map = await initialKb("import '@pdxui/ui/map';");
        console.log('[entry-cost] map (KiB gzip) JS/total/CSS', map.kb, map.allJsKb(), map.cssKb);
        expectCost(map.kb, 16.8, 'map.kb'); // Measured 16.6 KiB.
        expectCost(map.allJsKb(), 19.8, 'map.allJsKb()'); // Measured 19.738 KiB. +0.1: core keeps short arrays at their size (exactSize in signal.ts), about 50 B gzip in every graph for 250 B of heap a list row.
        expectCost(map.cssKb, 1.3, 'map.cssKb'); // Measured 1.2 KiB.
        expect(registered(map.text)).toEqual(['pdx-map']);
        expect(map.text).not.toContain('tile.openstreetmap.org');
        expect(map.deferred).toContain('tile.openstreetmap.org');
        for (const name of ['tiles', 'mercator', 'navigation']) {
            const path = '/map/' + name + '.js';
            expect(map.modules.some(id => id.endsWith(path)), path).toBe(false);
            expect(map.deferredModules.some(id => id.endsWith(path)), path).toBe(true);
        }
    });

    it('reads photos and video without the generators, a bundled decoder or a network request', async () => {
        const scan = await initialKb("import '@pdxui/ui/code-scanner';");
        const reader = await initialKb("import { createCodeReader } from '@pdxui/core'; globalThis.reader = createCodeReader();");
        console.log('[entry-cost] scanner (KiB gzip) JS/CSS, standalone reader', scan.kb, scan.cssKb, reader.kb);
        expectCost(scan.kb, 11.9, 'scan.kb'); // Measured 11.8 KiB.
        expectCost(scan.cssKb, 0.8, 'scan.cssKb'); // Measured 0.7 KiB.
        expectCost(reader.kb, 2.8, 'reader.kb'); // Measured 2.7 KiB.
        expect(reader.cssKb).toBe(0);
        expect(registered(scan.text)).toEqual(['pdx-code-scanner']);
        expect(registered(reader.text)).toEqual([]);
        for (const bundle of [scan, reader]) {
            expect(bundle.deferredModules).toHaveLength(0);
            expect(bundle.modules.some(m => m.includes('/barcode/') || m.includes('/qr-code/') || m.includes('zxing'))).toBe(false);
            expect(bundle.text).toContain('getUserMedia');
            expect(bundle.text).toContain('BarcodeDetector');
            expect(bundle.text).not.toContain('fetch(');
        }
    });

    it('renders QR symbols without the linear encoder, a scanner or a network request', async () => {
        const qr = await initialKb("import '@pdxui/ui/qr-code';");
        console.log('[entry-cost] QR symbols (KiB gzip) JS/CSS', qr.kb, qr.cssKb);
        expectCost(qr.kb, 11.7, 'qr.kb'); // Measured 11.6 KiB.
        expectCost(qr.cssKb, 0.4, 'qr.cssKb'); // Measured 0.3 KiB.
        expect(registered(qr.text)).toEqual(['pdx-qr-code']);
        expect(qr.deferredModules).toHaveLength(0);
        expect(qr.modules.some(m => m.includes('/barcode/') || m.includes('/code-scanner/'))).toBe(false);
        expect(qr.text).not.toContain('getUserMedia');
        expect(qr.text).not.toContain('BarcodeDetector');
        expect(qr.text).not.toContain('fetch(');
    });

    it('renders linear labels without a reader, graphics library or another component', async () => {
        const label = await initialKb("import '@pdxui/ui/barcode';");
        console.log('[entry-cost] linear labels (KiB gzip) JS/CSS', label.kb, label.cssKb);
        expectCost(label.kb, 14.4, 'label.kb'); // Measured 14.1 KiB. Then 14.3 (measured 14.3): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row. Then 14.4 (measured 14.4): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
        expectCost(label.cssKb, 0.4, 'label.cssKb'); // Measured 0.3 KiB.
        expect(registered(label.text)).toEqual(['pdx-barcode']);
        expect(label.deferredModules).toHaveLength(0);
        expect(label.text).not.toContain('getUserMedia');
        expect(label.text).not.toContain('BarcodeDetector');
        expect(label.modules.some(m => m.includes('/qr-code/'))).toBe(false);
    });

    it('keeps public sharing independent of other components and link creation independent of browser actions', async () => {
        const bar = await initialKb("import '@pdxui/ui/share';");
        const link = await initialKb("import { shareHref } from '@pdxui/core'; globalThis.href = shareHref;");
        const action = await initialKb("import { shareContent } from '@pdxui/core'; globalThis.send = shareContent;");
        const profiles = await initialKb("import { socialProfiles } from '@pdxui/ui/share/profiles'; globalThis.profiles = socialProfiles;");
        console.log('[entry-cost] sharing (KiB gzip) bar JS/CSS, link, action, profiles', bar.kb, bar.cssKb, link.kb, action.kb, profiles.kb);
        // Includes the article slot, its sticky rail, and thirteen local social destinations.
        expectCost(bar.kb, 16.9, 'bar.kb'); // Measured 16.8 KiB. Then 16.9 (measured 16.9): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
        // The button's hit surface adds 0.1.
        expectCost(bar.cssKb, 3.2, 'bar.cssKb'); // Measured 3.1 KiB with keyed selectors (CSS_ONE_BUTTON says why), plus CI's margin.
        expect(registered(bar.text)).toEqual(['pdx-share']);
        expect(bar.deferredModules).toHaveLength(0);
        expectCost(link.kb, 2.2, 'link.kb'); // Measured 2.2 KiB.
        expectCost(action.kb, 2, 'action.kb'); // Measured 2 KiB.
        expectCost(profiles.kb, 2, 'profiles.kb'); // Measured 1.8 KiB.
        for (const helper of [link, action, profiles]) {
            expect(registered(helper.text)).toEqual([]);
            expect(helper.cssKb).toBe(0);
            expect(helper.deferredModules).toHaveLength(0);
        }
        expect(link.text).not.toContain('clipboard');
        expect(action.text).not.toContain('facebook.com');
    });

    it('keeps speech optional in Chat and dictation independent of any element or stylesheet', async () => {
        const button = await initialKb("import '@pdxui/ui/speech-button';");
        expect(registered(button.text)).toEqual(['pdx-speech-button']);
        expect(button.deferredModules).toHaveLength(0);
        expectCost(button.kb, 11.5, 'button.kb'); // Measured 11.4 KiB.
        expectCost(button.cssKb, 0.7, 'button.cssKb'); // Measured 0.6 KiB.
        const voice = await initialKb("import { createDictation } from '@pdxui/core'; globalThis.createDictation = createDictation;");
        expect(registered(voice.text)).toEqual([]);
        expect(voice.deferredModules).toHaveLength(0);
        expectCost(voice.kb, 2.3, 'voice.kb'); // Measured 2.2 KiB.
        expect(voice.cssKb).toBe(0);
    });

    it('keeps chat history independent of the assistant and the session independent of the element', async () => {
        const chat = await initialKb("import '@pdxui/ui/chat';");
        expect(registered(chat.text)).toEqual(['pdx-chat']);
        expect(chat.modules.some(path => path.endsWith('/chat/session.js'))).toBe(false);
        expect(chat.modules.some(path => path.includes('/speech-button/'))).toBe(false);
        expect(chat.deferredModules).toHaveLength(0);
        // A source's first completed load is the history, so a new conversation's first reply is announced.
        expectCost(chat.kb, 22.9, 'chat.kb'); // Measured 22.6 KiB, plus CI's margin. Then 22.9 (measured 22.9): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
        expectCost(chat.cssKb, 1.3, 'chat.cssKb'); // Measured 1.3 KiB.
        const session = await initialKb("import { createChat } from '@pdxui/ui/chat/session'; globalThis.createChat = createChat;");
        expect(registered(session.text)).toEqual([]);
        expect(session.modules.some(path => path.endsWith('/chat/pdx-chat.js'))).toBe(false);
        expectCost(session.kb, 3.2, 'session.kb'); // Measured 3.1 KiB.
        expect(session.cssKb).toBe(0);
    });

    it('edits a block document without the element, CSS or command UI', async () => {
        const doc = await initialKb("import { createBlockDocument } from '@pdxui/ui/block-editor/document'; globalThis.doc = createBlockDocument;");
        expect(registered(doc.text)).toEqual([]);
        expect(doc.deferredModules).toHaveLength(0);
        expect(doc.cssKb).toBe(0);
        expectCost(doc.kb, 4.6, 'doc.kb'); // Measured 4.5 KiB.
    });

    it('ships radial menu geometry only to apps that select it', async () => {
        const base = "import '@pdxui/ui/context-menu';";
        const list = await initialKb(base);
        const radial = await initialKb(base + "import { radialMenu } from '@pdxui/ui/context-menu/radial'; globalThis.layout = radialMenu;");
        const geometry = (path: string) => path.endsWith('/context-menu/radial.js');
        console.log('[entry-cost] list / radial JS and CSS', list.kb, list.initialCssKb, radial.kb, radial.initialCssKb);
        expect(registered(radial.text)).toEqual(registered(list.text));
        expect(list.modules.concat(list.deferredModules).some(geometry)).toBe(false);
        expect(list.css).not.toContain('data-layout');
        expect(radial.modules.some(geometry)).toBe(true);
        expect(radial.initialCss).toContain('data-layout');
        expectCost(list.kb, 14.5, 'list.kb'); // Measured 14.4 KiB.
        expectCost(list.initialCssKb, 1.3, 'list.initialCssKb'); // Measured 1.3 KiB.
        expectCost(radial.kb, 14.9, 'radial.kb'); // Measured 14.8 KiB.
        expectCost(radial.initialCssKb, 1.6, 'radial.initialCssKb'); // Measured 1.5 KiB.
    });

    it('keeps the block editor drag and command modules out of the initial graph', async () => {
        const editor = await initialKb("import '@pdxui/ui/block-editor';");
        expect(registered(editor.text)).toEqual(['pdx-block-editor']);
        expect(registered(editor.deferred)).toEqual([]);
        for (const name of ['drag', 'commands']) {
            const path = '/block-editor/' + name + '.js';
            expect(editor.modules.some(m => m.endsWith(path))).toBe(false);
            expect(editor.deferredModules.some(m => m.endsWith(path))).toBe(true);
        }
        expectCost(editor.kb, 24, 'editor.kb'); // 31.2 → 23.9 (measured 23.9): core's dist is one file per source module and not minified, so an app's bundler keeps only the modules it uses. Before that: Measured 30.9 KiB. Then 31.0 (measured 31): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row. Then 31.2 (measured 31.2): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows. Then 24 (measured 24): a library string tells its readers of its own change only (`equals` in component-strings.ts), a few bytes in every graph with a library string, so that a value derived from one is not made anew each time another component registers its strings.
        // Keyboard editing and caret recovery stay eager. Drag and commands stay lazy (32.17 KiB total).
        expectCost(editor.allJsKb(), 32.6, 'editor.allJsKb()'); // Measured 32.208 KiB. Then 32.5 (measured 32.409): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row. Then 32.6 (measured 32.543): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
        expectCost(editor.cssKb, 1.7, 'editor.cssKb'); // Measured 1.6 KiB.
    });

    it('can edit a source document or supply a worker without registering the code editor', async () => {
        const doc = await initialKb("import { createCodeDocument } from '@pdxui/ui/code-editor/document'; globalThis.doc = createCodeDocument;");
        const worker = await initialKb("import { codeWorker } from '@pdxui/ui/code-editor/worker'; globalThis.analyze = codeWorker;");
        for (const entry of [doc, worker]) {
            expect(registered(entry.text)).toEqual([]);
            expect(entry.deferredModules).toHaveLength(0);
            expect(entry.cssKb).toBe(0);
        }
        expectCost(doc.kb, 4, 'doc.kb'); // Measured 3.8 KiB.
        expectCost(worker.kb, 0.3, 'worker.kb'); // Measured 0.3 KiB.
    });

    it('keeps code viewing independent from editing and fetches syntax on demand', async () => {
        const viewer = await initialKb("import '@pdxui/ui/code-viewer';");
        expect(registered(viewer.text)).toEqual(['pdx-button', 'pdx-code-viewer', 'pdx-copy-button']);
        expect(viewer.modules.some(m => m.endsWith('/code-editor/script-words.js'))).toBe(false);
        expect(viewer.lazyIncludes('/code-editor/script-words.js')).toBe(true);
        // With the row runtime from #2030 the viewer measures 22.2 KiB initially
        // and 24.818 KiB with every deferred scanner. No editor or worker.
        expectCost(viewer.kb, 22.2, 'viewer.kb');
        expectCost(viewer.allJsKb(), 24.9, 'viewer.allJsKb()');
        expectCost(viewer.cssKb, 3.4, 'viewer.cssKb'); // 3.1 → 3.4 (measured 3.4): the built stylesheets write selectors a browser files under a key (`:is(a, b)` in the rightmost compound becomes a list), which costs bytes and saves style recalculation.
        for (const name of ['color', 'json-color', 'pdx-color']) {
            const path = '/code-editor/' + name + '.js';
            expect(viewer.modules.some(m => m.endsWith(path))).toBe(false);
            expect(viewer.deferredModules.some(m => m.endsWith(path))).toBe(true);
        }
        expect(viewer.modules.concat(viewer.deferredModules).some(m => /\/code-editor\/(native|analysis|worker|document|pdx-code-editor)\.js$/.test(m))).toBe(false);
    });

    it('defers the native editor and analysis and never imports the worker factory implicitly', async () => {
        const editor = await initialKb("import '@pdxui/ui/code-editor';");
        expect(registered(editor.text)).toEqual(['pdx-code-editor']);
        expect(editor.modules.some(m => m.endsWith('/code-editor/script-words.js'))).toBe(false);
        expect(editor.lazyIncludes('/code-editor/script-words.js')).toBe(true);
        expect(registered(editor.deferred)).toEqual([]);
        for (const name of ['native', 'window', 'analysis', 'color', 'json-color', 'pdx-color', 'suggest']) {
            const path = '/code-editor/' + name + '.js';
            expect(editor.modules.some(m => m.endsWith(path))).toBe(false);
            expect(editor.deferredModules.some(m => m.endsWith(path))).toBe(true);
        }
        expect(editor.modules.concat(editor.deferredModules).some(m => m.endsWith('/code-editor/worker.js'))).toBe(false);
        // The row runtime from #2030 brought the editor to 22.2 KiB initially
        // and 27.805 KiB total. Language selection adds 0.1 KiB up front.
        // PDX, HTML and CSS share a deferred scanner, bringing the total to 29.443 KiB.
        expectCost(editor.kb, 22.3, 'editor.kb');
        expectCost(editor.allJsKb(), 29.5, 'editor.allJsKb()');
        expectCost(editor.cssKb, 1.7, 'editor.cssKb'); // Measured 1.6 KiB.
    });

    it('loads floating controls only when the dialog needs desktop gestures', async () => {
        const dialog = await initialKb("import '@pdxui/ui/dialog';");
        expect(registered(dialog.text)).toEqual(['pdx-dialog']);
        expect(dialog.modules.some(m => m.endsWith('/dialog/dialog-floating.js'))).toBe(false);
        expect(dialog.deferredModules.some(m => m.endsWith('/dialog/dialog-floating.js'))).toBe(true);
        expectCost(dialog.kb, 13.2, 'dialog.kb'); // Measured 13.1 KiB.
        expectCost(dialog.allJsKb(), 19.8, 'dialog.allJsKb()'); // Measured 19.633 KiB.
        expectCost(dialog.cssKb, 2, 'dialog.cssKb'); // Measured 1.9 KiB.
    });

    it('keeps spatial rendering and gestures behind the optional scene', async () => {
        const viewer = await initialKb("import '@pdxui/ui/knowledge-graph-3d';");
        expect(registered(viewer.text).sort()).toEqual(['pdx-knowledge-graph', 'pdx-knowledge-graph-3d']);
        expect(registered(viewer.deferred)).toEqual([]);
        for (const file of ['surface', 'renderer', 'gestures', 'space']) {
            const path = '/knowledge-graph-3d/' + file + '.js';
            expect(viewer.modules.some(m => m.endsWith(path))).toBe(false);
            expect(viewer.deferredModules.some(m => m.endsWith(path))).toBe(true);
        }
        expectCost(viewer.kb, 24.1, 'viewer.kb'); // Measured 23.9 KiB. +0.1: core keeps short arrays at their size (exactSize in signal.ts), about 50 B gzip in every graph for 250 B of heap a list row. Then 24.0 (measured 24): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row. Then 24.1 (measured 24.1): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
        // The button's hit surface adds 0.1.
        expectCost(viewer.cssKb, 2.2, 'viewer.cssKb'); // Measured 2.0 KiB, plus CI's margin.
        // Optional scene with point and star markers. The initial renderer budget is unchanged.
        expectCost(viewer.allJsKb(), 37.4, 'viewer.allJsKb()'); // Measured 37.192 KiB. +0.1: core keeps short arrays at their size (exactSize in signal.ts). Then 37.3 (measured 37.269): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row. Then 37.4 (measured 37.396): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
    });

    it('can author and try a workflow without importing the SVG surface or registration code', async () => {
        const model = await initialKb("import { createWorkflowEditor, renameDiagramLink } from '@pdxui/ui/diagram/authoring'; globalThis.api = { createWorkflowEditor, renameDiagramLink };");
        expect(model.modules.some(m => m.endsWith('/diagram/authoring.js'))).toBe(true);
        expect(model.modules.some(m => m.includes('/drawing/') || /\/diagram\/(renderer|view|interaction|board|mermaid|resize|connect)\.js$/.test(m))).toBe(false);
        expect(model.deferredModules).toHaveLength(0);
        expect(registered(model.text)).toEqual([]);
        expect(model.cssKb).toBe(0);
        // The shared document validates route and stroke, and every viewer preserves both.
        expectCost(model.kb, 8.4, 'model.kb'); // Measured 8.4 KiB.
    });

    it('loads diagram tools on editor mount and the practice viewer on request', async () => {
        const editor = await initialKb("import '@pdxui/ui/workflow-editor';");
        expect(registered(editor.text)).toEqual(['pdx-workflow-editor']);
        expect(registered(editor.deferred)).toEqual(['pdx-workflow']);
        expect(editor.deferredModules.some(m => m.endsWith('/workflow-editor/surface.js'))).toBe(true);
        expect(editor.modules.some(m => /\/diagram\/(renderer|view|interaction|connect|touch|resize)\.js$/.test(m))).toBe(false);
        expect(editor.modules.concat(editor.deferredModules).some(m => /\/diagram\/(board|pen|minimap|mermaid)\.js$/.test(m))).toBe(false);
        // Shared cubic routing adds about 0.1 KiB to the SVG viewer and each diagram consumer.
        // Unlink ships with the editor. The navigation chevrons ship with the lazy viewer.
        expectCost(editor.kb, 25.1, 'editor.kb'); // Measured 24.9 KiB. +0.1: core keeps short arrays at their size (exactSize in signal.ts), about 50 B gzip in every graph for 250 B of heap a list row. Then 25.0 (measured 25): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row. Then 25.1 (measured 25.1): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
        expectCost(editor.initialCssKb, 1.3, 'editor.initialCssKb'); // Measured 1.3 KiB.
        expectCost(editor.cssKb, 2.5, 'editor.cssKb'); // Measured 2.5 KiB.
        expectCost(editor.allJsKb(), 40.0, 'editor.allJsKb()'); // Measured 39.654 KiB. +0.1: core keeps short arrays at their size (exactSize in signal.ts). Then 39.8 (measured 39.782): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row. Then 40.0 (measured 39.929): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
    });

    it('keeps workflow validation headless and the viewer independent of diagram editing', async () => {
        const bare = await initialKb("import { compileWorkflow, replayWorkflow } from '@pdxui/ui/diagram/workflow'; globalThis.api = [compileWorkflow, replayWorkflow];");
        const viewer = await initialKb("import '@pdxui/ui/workflow';");
        expectCost(bare.kb, 3, 'bare.kb'); // Measured 3 KiB.
        expect(bare.cssKb).toBe(0);
        expect(bare.modules.some(m => m.includes('/core/') || m.includes('/drawing/') || m.endsWith('/diagram/view.js'))).toBe(false);
        expect(registered(viewer.text)).toEqual(['pdx-workflow']);
        expect(viewer.modules.some(m => m.endsWith('/diagram/view.js'))).toBe(true);
        for (const entry of [bare, viewer]) {
            expect(entry.modules.some(m => /\/diagram\/(interaction|editor|authoring|board|pen|minimap|resize|connect|mermaid)\.js$/.test(m))).toBe(false);
            expect(entry.deferredModules).toHaveLength(0);
        }
        expectCost(viewer.kb, 22.9, 'viewer.kb'); // Measured 22.6 KiB. Then 22.8 (measured 22.8): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row. Then 22.9 (measured 22.9): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
        expectCost(viewer.initialCssKb, 1.3, 'viewer.initialCssKb'); // Measured 1.2 KiB.
        console.log('[entry-cost] workflow model, viewer, styles', bare.kb, viewer.kb, viewer.initialCssKb, 'KiB gzip');
    });

    it('keeps interactive diagram tools and the whiteboard surface out of the initial viewer', async () => {
        const viewer = await initialKb("import '@pdxui/ui/diagram';");
        const board = await initialKb("import '@pdxui/ui/whiteboard';");
        expect(registered(viewer.text)).toContain('pdx-diagram');
        expect(viewer.modules.some(m => m.endsWith('/diagram/diagram-strings.js'))).toBe(true);
        expect(registered(board.text)).toContain('pdx-whiteboard');
        expect(viewer.modules.some(m => m.endsWith('/diagram/view.js'))).toBe(true);
        expect(viewer.deferredModules.some(m => m.endsWith('/diagram/interaction.js'))).toBe(true);
        expect(viewer.modules.some(m => m.endsWith('/drawing/drag.js'))).toBe(false);
        expect(board.deferredModules.some(m => m.endsWith('/diagram/board-surface.js'))).toBe(true);
        for (const entry of [viewer, board]) {
            expect(entry.modules.some(m => /\/diagram\/(interaction|editor|board|pen|minimap|resize|connect)\.js$/.test(m))).toBe(false);
            expectCost(entry.initialCssKb, 0.8, 'entry.initialCssKb'); // Measured 0.6 and 0.8 KiB.
        }
        expect(viewer.deferredModules.some(m => m.includes('/whiteboard/') || m.endsWith('/diagram/board.js'))).toBe(false);
        console.log('[entry-cost] diagram and whiteboard elements', viewer.kb, board.kb, 'KiB gzip');
        // Read-only zoom and keyboard navigation share SVG coordinates without the drag tool.
        expectCost(viewer.kb, 15.3, 'viewer.kb'); // Measured 15.2 KiB.
        expectCost(board.kb, 11.5, 'board.kb'); // Measured 11.3 KiB.
    });

    it('opens and saves a diagram without importing a renderer, gesture listeners or CSS', async () => {
        const { kb, cssKb, modules, text } = await initialKb("import { readDiagram, writeDiagram, diagramGraph } from '@pdxui/ui/diagram/document'; globalThis.out = { readDiagram, writeDiagram, diagramGraph };");
        expect(modules.some(m => m.endsWith('/diagram/document.js'))).toBe(true);
        expect(modules.some(m => m.includes('/drawing/'))).toBe(false);
        expect(text).not.toContain('pointerdown');
        expect(cssKb).toBe(0);
        console.log('[entry-cost] diagram document', kb, 'KiB gzip');
        expectCost(kb, 2.3, 'kb'); // Measured 2.3 KiB.
    });

    it('exchanges flowchart text without shipping the editor or viewer', async () => {
        const { kb, cssKb, modules } = await initialKb("import { readMermaidFlowchart, writeMermaidFlowchart } from '@pdxui/ui/diagram/mermaid'; globalThis.out = { readMermaidFlowchart, writeMermaidFlowchart };");
        expect(modules.some(m => m.endsWith('/diagram/mermaid.js'))).toBe(true);
        expect(modules.some(m => m.includes('/drawing/') || m.endsWith('/diagram/editor.js') ||
            m.endsWith('/diagram/interaction.js') || m.endsWith('/diagram/view.js'))).toBe(false);
        expect(cssKb).toBe(0);
        console.log('[entry-cost] Mermaid flowcharts', kb, 'KiB gzip');
        expectCost(kb, 4.6, 'kb'); // Measured 4.6 KiB.
    });

    it('views a diagram without pulling in the drag controller or canvas', async () => {
        const { kb, cssKb, modules, text } = await initialKb("import { drawDiagram } from '@pdxui/ui/diagram/view'; globalThis.out = drawDiagram;");
        expect(modules.some(m => m.endsWith('/diagram/view.js'))).toBe(true);
        expect(modules.some(m => m.endsWith('/diagram/touch.js'))).toBe(false);
        expect(modules.some(m => m.endsWith('/drawing/drag.js') || m.endsWith('/drawing/canvas.js'))).toBe(false);
        expect(modules.some(m => m.endsWith('/diagram/resize.js') || m.endsWith('/diagram/interaction.js'))).toBe(false);
        expect(text).not.toContain('pointerdown');
        expect(cssKb).toBe(0);
        expect(modules.some(m => m.endsWith('/diagram/mermaid.js'))).toBe(false);
        console.log('[entry-cost] diagram viewer', kb, 'KiB gzip');
        expectCost(kb, 4.9, 'kb'); // Measured 4.9 KiB.
    });

    it('edits a diagram headlessly without loading SVG, canvas or gesture handlers', async () => {
        const headless = await initialKb("import { createDiagramEditor } from '@pdxui/ui/diagram/editor'; globalThis.out = createDiagramEditor;");
        const interactive = await initialKb("import { createDiagramEditor, attachDiagramEditor } from '@pdxui/ui/diagram/editor'; globalThis.out = { createDiagramEditor, attachDiagramEditor };");
        expect(headless.modules.some(m => m.endsWith('/diagram/editor.js'))).toBe(true);
        expect(headless.modules.some(m => m.includes('/drawing/') || m.endsWith('/diagram/interaction.js') || m.endsWith('/diagram/view.js'))).toBe(false);
        expect(headless.text).not.toContain('pointerdown');
        expect(interactive.modules.some(m => m.endsWith('/diagram/interaction.js'))).toBe(true);
        expect(interactive.modules.some(m => m.endsWith('/drawing/canvas.js'))).toBe(false);
        expect(headless.cssKb + interactive.cssKb).toBe(0);
        console.log('[entry-cost] diagram commands and interactive editor', headless.kb, interactive.kb, 'KiB gzip');
        expectCost(headless.kb, 6.5, 'headless.kb'); // Measured 6.4 KiB.
        // 12,024 → 12,063 B gzip for shared selection snapshots and undoable
        // layer insertions. Clipboard serialisation and native events stay optional.
        // Smooth wheel deltas add 136 B here and about 0.1 KiB with board or clipboard tools.
        expectCost(interactive.kb, 12.3, 'interactive.kb'); // Measured 12.3 KiB. +0.1: core keeps short arrays at their size (exactSize in signal.ts), about 50 B gzip in every graph for 250 B of heap a list row.
        for (const entry of [headless, interactive]) {
            expect(entry.modules.some(m => m.endsWith('/diagram/authoring.js'))).toBe(false);
            expect(entry.modules.some(m => m.endsWith('/diagram/mermaid.js'))).toBe(false);
            expect(entry.modules.some(m => m.endsWith('/diagram/clipboard.js'))).toBe(false);
            expect(entry.modules.some(m => m.endsWith('/diagram/touch.js'))).toBe(false);
        }
        expect(interactive.modules.some(m => m.endsWith('/diagram/resize.js'))).toBe(false);
        expect(interactive.modules.some(m => m.endsWith('/diagram/connect.js'))).toBe(false);
        const resize = await initialKb("import { createDiagramEditor, attachDiagramEditor, diagramResize } from '@pdxui/ui/diagram/editor'; globalThis.out = { createDiagramEditor, attachDiagramEditor, diagramResize };");
        expect(resize.modules.some(m => m.endsWith('/diagram/resize.js'))).toBe(true);
        expect(resize.modules.some(m => m.endsWith('/diagram/connect.js'))).toBe(false);
        expect(resize.text).toContain('data-resize');
        expect(resize.cssKb).toBe(0);
        console.log('[entry-cost] diagram editor with resize handles', resize.kb, 'KiB gzip');
        // Switching locale updates the four handle names without replacing the focused SVG.
        // 13,646 → 14,578 B gzip standalone, 20,939 → 21,081 B with a PDX button.
        // Keep the registry and labels optional for callers that only edit or drag.
        for (const entry of [headless, interactive]) {
            expect(entry.modules.some(m => m.endsWith('/diagram/resize-strings.js'))).toBe(false);
        }
        expect(resize.modules.some(m => m.endsWith('/diagram/resize-strings.js'))).toBe(true);
        expectCost(resize.kb, 14.8, 'resize.kb'); // Measured 14.7 KiB.
    });

    it('connects diagram ports without bundling unrelated editing tools', async () => {
        const { kb, cssKb, modules } = await initialKb("import { createDiagramEditor, attachDiagramEditor, diagramConnect } from '@pdxui/ui/diagram/editor'; globalThis.out = { createDiagramEditor, attachDiagramEditor, diagramConnect };");
        expect(modules.some(m => m.endsWith('/diagram/connect.js'))).toBe(true);
        for (const other of ['clipboard', 'resize', 'touch', 'mermaid']) {
            expect(modules.some(m => m.endsWith('/diagram/' + other + '.js'))).toBe(false);
        }
        expect(cssKb).toBe(0);
        console.log('[entry-cost] diagram editor with port connections', kb, 'KiB gzip');
        expectCost(kb, 14.5, 'kb'); // 14.3 KiB with shared diagram session validation.
    });

    it('only imports pen, map and SVG rendering for boards that opt into them', async () => {
        const load = (names: string) => initialKb("import { " + names + " } from '@pdxui/ui/diagram/board'; globalThis.out = { " + names + " };");
        const model = await load('createWhiteboard');
        const surface = await load('createWhiteboard, attachWhiteboard');
        const tools = await load('createWhiteboard, attachWhiteboard, whiteboardMap, whiteboardPen');
        expect(model.modules.some(m => m.includes('/drawing/') || m.endsWith('/diagram/renderer.js'))).toBe(false);
        for (const name of ['pen', 'minimap']) {
            const loaded = (m: string) => m.endsWith('/diagram/' + name + '.js');
            expect(model.modules.some(loaded)).toBe(false);
            expect(surface.modules.some(loaded)).toBe(false);
            expect(tools.modules.some(loaded)).toBe(true);
        }
        expect(tools.modules.some(m => /\/diagram\/(connect|clipboard|resize|touch|mermaid)\.js$/.test(m))).toBe(false);
        expect(model.cssKb + surface.cssKb + tools.cssKb).toBe(0);
        console.log('[entry-cost] whiteboard model, surface, pen and map', model.kb, surface.kb, tools.kb, 'KiB gzip');
        expectCost(model.kb, 7.2, 'model.kb'); // Measured 7.2 KiB.
        expectCost(surface.kb, 14.7, 'surface.kb'); // Measured 14.7 KiB.
        expectCost(tools.kb, 16, 'tools.kb'); // 15.8 KiB including validation before paste.
    });

    it('transfers diagram selections without requiring native clipboard gestures or resize handles', async () => {
        const local = await initialKb("import { createDiagramEditor, copyDiagram, pasteDiagram } from '@pdxui/ui/diagram/editor'; globalThis.out = { createDiagramEditor, copyDiagram, pasteDiagram };");
        const native = await initialKb("import { createDiagramEditor, attachDiagramEditor, diagramClipboard } from '@pdxui/ui/diagram/editor'; globalThis.out = { createDiagramEditor, attachDiagramEditor, diagramClipboard };");
        expect(local.modules.some(m => m.endsWith('/diagram/clipboard.js'))).toBe(true);
        expect(local.modules.some(m => m.includes('/drawing/') || m.endsWith('/diagram/interaction.js'))).toBe(false);
        expect(local.text).not.toContain('clipboardData');
        expect(native.text).toContain('clipboardData');
        expect(native.modules.some(m => m.endsWith('/diagram/resize.js'))).toBe(false);
        expect(local.cssKb + native.cssKb).toBe(0);
        console.log('[entry-cost] diagram transfer and native editing', local.kb, native.kb, 'KiB gzip');
        expectCost(local.kb, 7.1, 'local.kb'); // Measured 7.1 KiB.
        expectCost(native.kb, 13, 'native.kb'); // Measured 13 KiB.
    });

    it('adds two-finger camera gestures to either surface without importing unrelated editing tools', async () => {
        const view = await initialKb("import { drawDiagram, attachDiagramTouch } from '@pdxui/ui/diagram/view'; globalThis.out = { drawDiagram, attachDiagramTouch };");
        const edit = await initialKb("import { createDiagramEditor, attachDiagramEditor, diagramTouch } from '@pdxui/ui/diagram/editor'; globalThis.out = { createDiagramEditor, attachDiagramEditor, diagramTouch };");
        for (const entry of [view, edit]) {
            expect(entry.modules.some(m => m.endsWith('/diagram/touch.js'))).toBe(true);
            expect(entry.modules.some(m => m.endsWith('/diagram/resize.js') || m.endsWith('/diagram/clipboard.js'))).toBe(false);
            expect(entry.text).toContain('touchstart');
            expect(entry.cssKb).toBe(0);
        }
        expect(view.modules.some(m => m.endsWith('/diagram/editor.js') || m.endsWith('/drawing/drag.js'))).toBe(false);
        console.log('[entry-cost] two-finger viewer and editor', view.kb, edit.kb, 'KiB gzip');
        expectCost(view.kb, 5.4, 'view.kb'); // Measured 5.4 KiB.
        expectCost(edit.kb, 12.7, 'edit.kb'); // Measured 12.7 KiB. +0.1: core keeps short arrays at their size (exactSize in signal.ts), about 50 B gzip in every graph for 250 B of heap a list row.
    });

    it('only a consumer that opts into audio imports the cue player', async () => {
        const { kb, text } = await initialKb("import { createAudioCue } from '@pdxui/core'; globalThis.out = createAudioCue('/done.wav');");
        console.log('[entry-cost] opt-in audio cue', kb, 'KiB gzip');
        expect(text).toContain('new Audio(');
    });

    it('a plain form leaves its navigable error list out of the initial graph', async () => {
        const { text, deferred, kb, initialCssKb } = await initialKb("import '@pdxui/ui/form';");
        console.log('[entry-cost] Form', kb, 'KiB initial JS,', initialCssKb, 'KiB initial CSS');
        expectCost(kb, 14.5, 'kb'); // Measured 14.2 KiB.
        expectCost(initialCssKb, 1.9, 'initialCssKb'); // Measured 1.8 KiB.
        expect(registered(text)).toContain('pdx-form');
        expect(registered(text, ['pdx-form-summary'])).toEqual([]);
        expect(registered(deferred, ['pdx-form-summary'])).toEqual(['pdx-form-summary']);
    });

    it('a plain Kanban keeps the optional toolbar and column editors out of its initial graph', async () => {
        const { text, deferred, kb, initialCssKb, css, initialCss } = await initialKb("import '@pdxui/ui/kanban';");
        const tools = ['pdx-kanban-tools', 'pdx-toolbar', 'pdx-select', 'pdx-input', 'pdx-popover'];
        console.log('[entry-cost] Kanban', kb, 'KiB initial JS,', initialCssKb, 'KiB initial CSS');
        expectCost(kb, 31.4, 'kb'); // 37.9 → 31.3 (measured 31.3): core's dist is one file per source module and not minified, so an app's bundler keeps only the modules it uses. Before that: Measured 37.7 KiB. +0.1: core keeps short arrays at their size (exactSize in signal.ts), about 50 B gzip in every graph for 250 B of heap a list row. Then 37.8 (measured 37.8): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row. Then 37.9 (measured 37.9): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows. Then 31.4 (measured 31.4): a library string tells its readers of its own change only (`equals` in component-strings.ts), a few bytes in every graph with a library string, so that a value derived from one is not made anew each time another component registers its strings.
        expectCost(initialCssKb, 4.2, 'initialCssKb'); // Measured 4.2 KiB with keyed selectors (CSS_ONE_BUTTON says why).
        expect(registered(text)).not.toContain('pdx-dropdown-menu');
        expect(css).toContain('.pdx-kanban[data-reorder]');
        expect(initialCss).not.toContain('.pdx-kanban[data-reorder]');
        expect(css).toContain('@container kanban-bar');
        expect(initialCss).not.toContain('@container kanban-bar');
        expect(css).toContain('.pdx-kanban-editor');
        expect(initialCss).not.toContain('.pdx-kanban-editor');
        expect(registered(text)).toContain('pdx-kanban');
        expect(registered(text, tools)).toEqual([]);
        expect(registered(deferred, tools)).toEqual(tools);
    });

    it('a bar chart defers the specialized chart painters', async () => {
        const { modules, deferredModules, text, deferred } = await initialKb("import '@pdxui/ui/chart';");
        // Only a large table needs paging.
        expect(registered(text, ['pdx-chart-records', 'pdx-pagination'])).toEqual([]);
        expect(registered(deferred, ['pdx-chart-records'])).toEqual(['pdx-chart-records']);
        expect(modules.some(m => m.endsWith('draw-plot.js'))).toBe(true);
        for (const name of ['gauge', 'radar', 'bullet-draw', 'sankey-draw', 'treemap-draw', 'heatmap', 'funnel', 'special-marks']) {
            const painter = (path: string) => path.endsWith('/' + name + '.js');
            expect(modules.filter(painter)).toEqual([]);
            expect(deferredModules.some(painter), name).toBe(true);
        }
    });

    it('a dropdown with SVG icons leaves the rich text editor rules out of its initial download', async () => {
        const { text } = await initialKb("import '@pdxui/ui/dropdown-menu';");
        expect(text).toContain('lineargradient');
        expect(text.includes('data-pdx-indent')).toBe(false);
    });

    for (const { name, ceiling } of CONSUMERS) {
        it(`${name}: within its ceiling, and the ceiling within ${SLACK_KB} KB of it`, async () => {
            const kb = await measure(name);
            console.log(`[entry-cost] ${name}: ${kb} KB gzip (ceiling ${ceiling})`);
            expect(kb, `${name} costs ${kb} KB gzip, its ceiling is ${ceiling} — say in the commit why it grew`).toBeLessThanOrEqual(ceiling);
            expect(ceiling - kb, `${name}'s ceiling is ${ceiling} KB and it costs ${kb} — lower the ceiling`).toBeLessThanOrEqual(SLACK_KB);
        }, 120_000);
    }

    it('/ui costs at least a button more than /core: what it registers is in the measurement', async () => {
        // The control: a consumer that resolved to nothing would pass every ceiling above. It measured
        // the root until the root stopped registering the components (#1565).
        const ui = await measure('@pdxui/framework/ui');
        const core = await measure('@pdxui/framework/core');
        const button = await measure('@pdxui/ui/button');
        expect(ui - core).toBeGreaterThan(button);
    }, 240_000);

    // #1565: the root registers router elements only. `/ui` is the explicit import that registers
    // every component. Read off the bundle a browser fetches: a component registers through a call whose
    // first argument is its tag and whose second is its descriptor, `w("pdx-button",{` once minified.
    // A tag's name alone is not a registration: core's form registry lists the form controls' tags as
    // data. `/ui` is the control, and registers every tag of ui's manifest.
    const TAGS = (JSON.parse(readFileSync(join(FRAMEWORK, '..', 'ui', 'custom-elements.json'), 'utf8')) as { modules: { declarations?: { tagName?: string }[] }[] })
        .modules.flatMap((m) => (m.declarations ?? []).map((d) => d.tagName).filter((t): t is string => !!t));
    const registered = (text: string, tags: string[] = TAGS) => tags.filter((tag) => new RegExp(`\\(\\s*["'\`]${tag}["'\`]\\s*,\\s*\\{`).test(text));
    it('production consumers ship neither the overlay nor the inspector snapshots', async () => {
        for (const name of ['@pdxui/framework/ui', '@pdxui/framework', '@pdxui/framework/router']) {
            await measure(name);
            const text = texts.get(name)! + (name === '@pdxui/framework/ui' ? deferredUI : '');
            expect(text.includes('__PDX_DEVTOOLS__'), name).toBe(false);
            expect(text.includes('Refresh snapshot'), name).toBe(false);
            expect(text.includes('Filter snapshot'), name).toBe(false);
            expect(text.includes('Record events'), name).toBe(false);
            expect(text.includes('Previous bounds'), name).toBe(false);
            expect(text.includes('[Accessor]'), name).toBe(false);
        }
    }, 240_000);
    it('the root registers no UI component, and /ui registers every one', async () => {
        expect(TAGS.length, 'ui\'s manifest lists no tag').toBeGreaterThan(100);
        await measure('@pdxui/framework/ui');
        const all = registered(texts.get('@pdxui/framework/ui')!);
        expect(TAGS.filter((t) => !all.includes(t)), '/ui leaves these components unregistered').toEqual([]);
        await measure('@pdxui/framework');
        expect(registered(texts.get('@pdxui/framework')!), 'the root registers these components').toEqual([]);
    }, 240_000);

    // An `@internal` view (#1700: the scheduler's views, the notification center's panel) has no tag in
    // the manifest, and its owner imports it bare, for the registration alone. Built, it is
    // `dist/<folder>/<name>.pdx.js`: if ui's `sideEffects` does not cover that name, the bundler reads
    // the module as pure, drops it, and the owner renders an element nothing defines. Read off the
    // same bundle as above, from the sources, so a new internal view is held without a list here.
    const UI_SRC = join(FRAMEWORK, '..', 'ui', 'src');
    const INTERNAL_TAGS = readdirSync(UI_SRC, { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile() && e.name.endsWith('.pdx')
            && /^@internal;/m.test(readFileSync(join(e.parentPath, e.name), 'utf8')))
        .map((e) => `pdx-${e.name.slice(0, -'.pdx'.length)}`);
    it('loads an organization chart without the grid or Gantt editor', async () => {
        const chart = await initialKb("import '@pdxui/ui/org-chart';");
        console.log('[entry-cost] org-chart', chart.kb, 'KiB JS,', chart.initialCssKb, 'KiB initial CSS,', chart.cssKb, 'KiB emitted CSS');
        expect(registered(chart.text)).toContain('pdx-org-chart');
        // Zoom about a card within the scroll window, including virtualized directories.
        expectCost(chart.kb, 32.3, 'chart.kb'); // Measured 32.1 KiB. +0.1: core keeps short arrays at their size (exactSize in signal.ts), about 50 B gzip in every graph for 250 B of heap a list row. Then 32.3 (measured 32.3): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
        expectCost(chart.initialCssKb, 2.2, 'chart.initialCssKb'); // Measured 2.2 KiB.
        expectCost(chart.cssKb, 2.5, 'chart.cssKb'); // Measured 2.5 KiB.
        expect(registered(chart.text + chart.deferred)).not.toContain('pdx-gantt');
        expect(registered(chart.text + chart.deferred)).not.toContain('pdx-data-grid');
    });
    it('loads the project editor without the grid or scheduler', async () => {
        const gantt = await initialKb("import '@pdxui/ui/gantt';");
        console.log('[entry-cost] gantt', gantt.kb, 'KiB JS,', gantt.initialCssKb, 'KiB initial CSS,', gantt.cssKb, 'KiB emitted CSS');
        expect(registered(gantt.text)).toContain('pdx-gantt');
        // Direct links and editing lag add 2115 B JS and 240 B CSS. The first pointerdown
        // needs synchronous capture. Only the Gantt geometry and visible handles are needed.
        // Duration and progress reuse the active drag. Bounds, keyboard and touch add
        // 1367 B JS and 143 B CSS gzip. Neither grip imports another component.
        // Ranked branches, pointer capture, keyboard and explicit reparenting add
        // 2778 B JS and 144 B CSS gzip. Ordering also applies to read-only plans.
        // The shared context menu now restores Tab order and accepts a layout hook.
        expect(gantt.modules.some(path => path.endsWith('/context-menu/radial.js'))).toBe(false);
        expectCost(gantt.kb, 40.6, 'gantt.kb'); // Measured 40.3 KiB. +0.1: core keeps short arrays at their size (exactSize in signal.ts), about 50 B gzip in every graph for 250 B of heap a list row. Then 40.4 (measured 40.4): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row. Then 40.6 (measured 40.6): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
        expectCost(gantt.initialCssKb, 3.2, 'gantt.initialCssKb'); // Measured 3.2 KiB.
        expectCost(gantt.cssKb, 3.5, 'gantt.cssKb'); // Measured 3.5 KiB.
        expect(registered(gantt.text + gantt.deferred)).not.toContain('pdx-diagram');
        expect(gantt.modules.some(id => id.includes('/diagram/'))).toBe(false);
        expect(registered(gantt.text + gantt.deferred)).not.toContain('pdx-scheduler');
        expect(registered(gantt.text + gantt.deferred)).not.toContain('pdx-data-grid');
    });
    // The scheduler's event editor is a dialog of fields, pickers and the repetition editor, drawn
    // only once an event is opened: a calendar that is read, or edited by the app's own form
    // (`editor="none"`), must not fetch them with its first screen.
    it('loads a scheduler without its event editor, which arrives when an event is opened', async () => {
        const scheduler = await initialKb("import '@pdxui/ui/scheduler';");
        console.log('[entry-cost] scheduler', scheduler.kb, 'KiB JS at once,', scheduler.allJsKb(), 'KiB JS in all,', scheduler.initialCssKb, 'KiB initial CSS');
        expect(registered(scheduler.text)).toContain('pdx-scheduler');
        const editor = (id: string) => id.endsWith('/scheduler/scheduler-editor.pdx.js');
        expect(scheduler.modules.some(editor), 'the editor is not in the first graph').toBe(false);
        expect(scheduler.deferredModules.some(editor), 'the editor is a chunk of the scheduler').toBe(true);
        // What writes and reads the files (iCalendar, workbook, CSV) is a chunk too, loaded the first
        // time one is exported or imported: `exportCsv`, `exportXlsx`, `exportIcs` and `importIcs`
        // answer a promise for that.
        const files = (id: string) => /\/scheduler\/(?:scheduler-transfer|ics)\.js$/.test(id) || id.endsWith('/data/xlsx.ts') || id.endsWith('/data/xlsx.es.js');
        expect(scheduler.modules.filter(files), 'the file code is not in the first graph').toEqual([]);
        expect(scheduler.deferredModules.some((id) => id.endsWith('/scheduler/ics.js')), 'the file code is a chunk of the scheduler').toBe(true);
        // What only the editor draws arrives with it.
        const withEditor = ['pdx-date-picker', 'pdx-dialog', 'pdx-recurrence-editor', 'pdx-scheduler-editor', 'pdx-time-picker'];
        expect(registered(scheduler.text, withEditor), 'these wait for the editor').toEqual([]);
        expect(registered(scheduler.deferred, withEditor), 'these arrive with the editor').toEqual(withEditor);
        // 62.2 KiB measured, against 104.7 with the editor imported; the stylesheets at once, 6.3 KiB.
        // 62.4 → 56.8 (measured 56.8): the file code above, 13 kB minified, no longer in the first graph.
        expectCost(scheduler.kb, 56.8, 'scheduler.kb');
        expectCost(scheduler.initialCssKb, 6.7, 'scheduler.initialCssKb'); // 6.4 → 6.7 (measured 6.7): the built stylesheets write selectors a browser files under a key (`:is(a, b)` in the rightmost compound becomes a list), which costs bytes and saves style recalculation.
    }, 120_000);
    // An entity grid lists records, and opens a drawer with the record's form when one is created or
    // edited. The drawer brings every control a schema can name: a list that is being read, or a
    // grid that is `readonly`, must not fetch them with its first screen.
    it('loads an entity grid without the drawer a record is edited in', async () => {
        const grid = await initialKb("import '@pdxui/ui/entity-grid';");
        console.log('[entry-cost] entity grid', grid.kb, 'KiB JS at once,', grid.allJsKb(), 'KiB JS in all');
        expect(registered(grid.text)).toContain('pdx-entity-grid');
        const withDrawer = ['pdx-color-picker', 'pdx-date-picker', 'pdx-edit-drawer', 'pdx-file-upload', 'pdx-form-template', 'pdx-slider'];
        expect(registered(grid.text, withDrawer), 'these wait for the drawer').toEqual([]);
        expect(registered(grid.deferred, withDrawer), 'these arrive with the drawer').toEqual(withDrawer);
        expectCost(grid.kb, 76.6, 'grid.kb'); // Measured 76.4 KiB, against 150.8 with the drawer imported.
    }, 120_000);
    // A row is edited through a form with its validators, which only a grid with an editable column
    // can open: a grid that lists does not fetch it, and one that edits has it before it is ready.
    it('loads a data grid without the form a row is edited through', async () => {
        const grid = await initialKb("import '@pdxui/ui/data-grid';");
        console.log('[entry-cost] data grid alone', grid.kb, 'KiB JS at once,', grid.allJsKb(), 'KiB JS in all');
        const rowForm = (id: string) => id.endsWith('/data-grid/grid-row-form.js');
        expect(grid.modules.some(rowForm), 'the row form is not in the first graph').toBe(false);
        expect(grid.deferredModules.some(rowForm), 'the row form is a chunk of the grid').toBe(true);
        expectCost(grid.kb, 59.9, 'grid.kb'); // Measured 59.7 KiB, against 67.9 with the form in the first graph.
    }, 120_000);

    // The tokenizer that colours a code block, with eleven languages' vocabularies: a document with no
    // code never needs it. The language names the toolbar and the input rules read stay.
    it('loads a rich text without the tokenizer of its code blocks', async () => {
        const editor = await initialKb("import '@pdxui/ui/rich-text';");
        console.log('[entry-cost] rich text alone', editor.kb, 'KiB JS at once,', editor.allJsKb(), 'KiB JS in all');
        const tokenizer = (id: string) => id.endsWith('/rich-text/extensions/code-highlight.js');
        expect(editor.modules.some(tokenizer), 'the tokenizer is not in the first graph').toBe(false);
        expect(editor.deferredModules.some(tokenizer), 'the tokenizer is a chunk of the editor').toBe(true);
        expect(editor.modules.some((id) => id.endsWith('/rich-text/extensions/code-languages.js')), 'the language names are').toBe(true);
        expectCost(editor.kb, 78.7, 'editor.kb'); // Measured 78.5 KiB, against 81.8 with the tokenizer in the first graph.
    }, 120_000);

    it('a local select omits the lookup transport and an ID lookup needs no extra controls', async () => {
        const code = "import '@pdxui/ui/select';";
        const local = await initialKb(code);
        const remote = await initialKb(code + "import { createLookupSource } from '@pdxui/core'; globalThis.lookup = createLookupSource(globalThis.provider);");
        const guard = 'Lookup returned a different ID';
        expect(local.text).not.toContain(guard);
        expect(remote.text).toContain(guard);
        expect(registered(remote.text)).toEqual(registered(local.text));
        expect(remote.initialCss).toBe(local.initialCss);
        // 25,125 B for the control, 25,822 B with a lookup. Keep both paths bounded.
        // 24.8 → 24.9: measured 25,444 B before a list was given its slicer by its helper and 25,457 B after,
        // 5 B smaller minified: 13 B of gzip across the rounding edge, no code added.
        expectCost(local.kb, 24.9, 'local.kb'); // Measured 24.9 KiB.
        expectCost(remote.kb, 25.5, 'remote.kb'); // Measured 25.2 KiB.
        expect(remote.kb - local.kb).toBeLessThanOrEqual(0.9);
    }, 120_000);

    it('loads either grid without registering the other', async () => {
        const pivot = await initialKb("import '@pdxui/ui/pivot-grid';");
        console.log('[entry-cost] pivot grid', pivot.kb, 'KiB JS,', pivot.initialCssKb, 'KiB initial CSS,', pivot.cssKb, 'KiB emitted CSS');
        expect(registered(pivot.text)).not.toContain('pdx-filter-builder');
        expect(registered(pivot.deferred)).toContain('pdx-filter-builder');
        // Adding the typed filter editors eagerly measured 42.3 KiB JS and
        // 7 KiB CSS. Keep their registration and styles off the initial graph.
        // Keyboard, copy and drag took it to 34.3. Shared quick search with
        // composition handling and external updates brings it to 34.6 (35,443 B).
        // Column triggers, keyboard handling and cancellation of pending
        // opens add 2 KiB. No menu or condition editor on the initial path.
        expect(pivot.modules.some(id => /\/pivot-(menu|editor)\.js$/.test(id))).toBe(false);
        expect(pivot.deferredModules.some(id => id.endsWith('/pivot-menu.js'))).toBe(true);
        expect(pivot.initialCss).not.toContain('.pdx-menu-item:hover');
        // Report-local filters and recomputed margins add 478 bytes.
        // Paired resizing with virtual tracks and pointer cancellation.
        // Adding a noncontiguous viewport and frozen tracks takes initial
        // JS from 39,334 to 40,318 bytes. Grid and menu remain separate.
        // A live detail slot, commands and track-aligned loading state add 1,142 B.
        // The invoice editor belongs to the demo and must stay out of Pivot.
        expect(registered(pivot.text + pivot.deferred)).not.toContain('pdx-inline-edit');
        // Remote windows, state and measures take 2,004 B. The incremental
        // aggregator is opt-in. The other grid keeps its existing budget.
        expectCost(pivot.kb, 34.4, 'pivot.kb'); // 34.3 → 34.4 (measured 34.4): a copied cell is guarded once, on its value, for both forms of the clipboard, where the HTML form carried a formula as written. Before that: 42.4 → 34.2 (measured 34.2): core's dist is one file per source module and not minified, so an app's bundler keeps only the modules it uses. Before that: Measured 41.8 KiB. Then 34.3 (measured 34.3): a library string tells its readers of its own change only (`equals` in component-strings.ts), a few bytes in every graph with a library string, so that a value derived from one is not made anew each time another component registers its strings.
        expectCost(pivot.initialCssKb, 1.8, 'pivot.initialCssKb'); // Measured 1.8 KiB.
        // The menu and its lazy dependencies add emitted CSS only. Two-line
        // captions and 24px touch targets add 37 B (19,491 to 19,528 B total).
        // The button's hit surface adds 0.1.
        expectCost(pivot.cssKb, 20.6, 'pivot.cssKb'); // 20.2 → 20.6 (measured 20.5, plus CI's margin): the calendar's stylesheet is a file of its own too, loaded with it; the stylesheets a first paint waits for are unchanged. Before that: 19.7 → 20.2 (measured 20.1, plus CI's margin): the time picker's stylesheet is a file of its own now, loaded with it, and repeats the field surface it shares with the date picker; the stylesheets a first paint waits for are unchanged. Before that: Measured 19.6 KiB with keyed selectors (CSS_ONE_BUTTON says why), plus CI's margin.
        expect(registered(pivot.text)).toContain('pdx-pivot-grid');
        expect(registered(pivot.text + pivot.deferred)).not.toContain('pdx-data-grid');
        const grid = await initialKb("import '@pdxui/ui/data-grid';");
        expect(registered(grid.text + grid.deferred)).not.toContain('pdx-pivot-grid');
    }, 120_000);

    it('a grid defers the buttons of editing and filtering', async () => {
        const { text, deferred } = await initialKb("import '@pdxui/ui/data-grid';");
        expect(registered(text)).toContain('pdx-data-grid');
        expect(registered(text)).not.toContain('pdx-button');
        expect(registered(deferred)).toContain('pdx-button');
        expect(text + deferred).not.toMatch(/Invalid PDF layout|Print document did not load|pdfjs-dist|pdf\.worker/);
    }, 120_000);

    it('a filter builder defers the saved views editor', async () => {
        const { text, deferred, css, kb, cssKb, initialCssKb } = await initialKb("import '@pdxui/ui/filter-builder';");
        console.log('[entry-cost] filter builder', kb, 'KiB initial JS,', initialCssKb, 'KiB initial CSS,', cssKb, 'KiB emitted CSS gzip');
        expectCost(kb, 26.4, 'kb'); // 31.5 → 26.3 (measured 26.3): core's dist is one file per source module and not minified, so an app's bundler keeps only the modules it uses. Before that: 31.2 KiB with lazy saved views. Then 31.5 (measured 31.5): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row. Then 26.4 (measured 26.4): a library string tells its readers of its own change only (`equals` in component-strings.ts), a few bytes in every graph with a library string, so that a value derived from one is not made anew each time another component registers its strings.
        expectCost(cssKb, 16.5, 'cssKb'); // Measured 15.1 KiB.
        expect(initialCssKb).toBeGreaterThan(0);
        expectCost(initialCssKb, 6.9, 'initialCssKb'); // Measured 6.9 KiB with keyed selectors (CSS_ONE_BUTTON says why).
        expect(initialCssKb).toBeLessThan(cssKb);
        for (const tag of ['pdx-date-picker', 'pdx-number-input', 'pdx-input', 'pdx-select']) {
            expect(registered(text)).not.toContain(tag);
        }
        expect(registered(text)).not.toContain('pdx-data-grid');
        expect(registered(text)).toContain('pdx-filter-builder');
        expect(text).not.toContain('pdx-fb-saved-form');
        expect(deferred).toContain('pdx-fb-saved-form');
        expect(css).toContain('.pdx-dg-filter-popover');
        expect(css).not.toContain('.pdx-dg-header');
    }, 120_000);

    it('a standalone attachment needs no file browser, upload, editor or icon catalogue', async () => {
        const pane = await initialKb("import '@pdxui/ui/file-preview';");
        expect(registered(pane.text)).toEqual(['pdx-file-preview']);
        expect(pane.deferredModules.some(m => m.includes('/pdf-viewer/'))).toBe(false);
        expect(pane.initialCss).toContain('.pdx-file-manager-preview-content');
        expect(pane.deferredModules.some(m => m.endsWith('/pragmatic-loaders.js'))).toBe(false);
        console.log('[file preview KiB]', pane.kb, pane.initialCssKb);
        // Includes bounded source previews and the PDF slot. Its viewer belongs to the consuming snippet.
        expectCost(pane.kb, 14.5, 'pane.kb'); // Measured 14.4 KiB.
        expectCost(pane.initialCssKb, 3.1, 'pane.initialCssKb'); // Measured 3.1 KiB with keyed selectors (CSS_ONE_BUTTON says why).
    }, 120_000);

    it('an upload leaves the preview JS and layout until someone opens a file', async () => {
        const upload = await initialKb("import '@pdxui/ui/file-upload';");
        const pane = ['pdx-file-preview'];
        expect(registered(upload.text, pane)).toEqual([]);
        expect(registered(upload.deferred, pane)).toEqual(pane);
        expect(upload.initialCss).not.toContain('.pdx-file-manager-preview-content');
        expect(upload.css).toContain('.pdx-file-manager-preview-content');
        console.log('[file upload KiB]', upload.kb, upload.initialCssKb);
        expectCost(upload.kb, 27.1, 'upload.kb'); // 33.6 → 27 (measured 27): core's dist is one file per source module and not minified, so an app's bundler keeps only the modules it uses. Before that: Measured 33.2 KiB. Then 33.4 (measured 33.4): a row whose bindings read no signal keeps no effect (runRowRuns in signal.ts), about 0.1 KB gzip in a graph with a list for 380 B of heap a row. Then 33.6 (measured 33.6): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows. Then 27.1 (measured 27.1): a library string tells its readers of its own change only (`equals` in component-strings.ts), a few bytes in every graph with a library string, so that a value derived from one is not made anew each time another component registers its strings.
        expectCost(upload.initialCssKb, 3.5, 'upload.initialCssKb'); // Measured 3.5 KiB with keyed selectors (CSS_ONE_BUTTON says why).
    }, 120_000);

    it('a file manager without a preview leaves that pane out of the initial import', async () => {
        const { text, deferred, modules, deferredModules } = await initialKb("import '@pdxui/ui/file-manager';");
        expect(modules.some(m => m.endsWith('/file-manager-batch.js'))).toBe(false);
        expect(deferredModules.some(m => m.endsWith('/file-manager-batch.js'))).toBe(true);
        const pane = ['pdx-file-preview'];
        expect(registered(text, pane)).toEqual([]);
        expect(registered(deferred, pane)).toEqual(pane);
    }, 120_000);

    it('/ui registers every internal view its components render', async () => {
        expect(INTERNAL_TAGS.length, 'no @internal view found in ui\'s sources').toBeGreaterThan(7);
        await measure('@pdxui/framework/ui');
        const all = registered(texts.get('@pdxui/framework/ui')!, INTERNAL_TAGS);
        // Only explicitly optional views may be absent. Each must register
        // through a direct dynamic import from the initial graph.
        const optional = ['pdx-chart-records', 'pdx-form-summary', 'pdx-image-editor-annotate-panel', 'pdx-kanban-tools', 'pdx-scheduler-editor'];
        expect(INTERNAL_TAGS.filter(t => !all.includes(t)).sort(), '/ui initial registration').toEqual(optional);
        expect(registered(deferredUI, optional), '/ui lazy registration').toEqual(optional);
    }, 240_000);

    it('only a time picker that requests the clock face pays for its code and stylesheet', async () => {
        const entry = "import '@pdxui/ui/time-picker';";
        const field = await initialKb(entry);
        const clock = await initialKb(entry + "import { analogDial } from '@pdxui/ui/time-picker/dial'; globalThis.clock = analogDial;");
        expect(registered(field.text)).toContain('pdx-time-picker');
        expect(field.text).not.toContain('pdx-time-dial');
        expect(field.css).not.toContain('.pdx-dial-face');
        expect(clock.text).toContain('pdx-time-dial');
        expect(clock.css).toContain('.pdx-dial-face');
        console.log('[time picker KiB gzip]', { field: field.kb, css: field.cssKb, withClock: clock.kb, withClockCss: clock.cssKb });
    }, 120_000);

    // A date picker draws its calendar in a panel a gesture opens, and a time picker only in the modes
    // with a time: neither is in what a form with a date loads at once. A page that writes `inline`, or
    // a mode with a time, imports the part with the picker (parts.json, read by the compiler).
    it('a date picker loads its calendar when it is opened, and the time picker for a mode with a time', async () => {
        const picker = await initialKb("import '@pdxui/ui/date-picker';");
        console.log('[entry-cost] date picker', picker.kb, 'KiB JS at once,', picker.allJsKb(), 'KiB JS in all');
        expect(registered(picker.text)).toContain('pdx-date-picker');
        const parts = ['pdx-calendar', 'pdx-time-picker'];
        expect(registered(picker.text, parts), 'these wait for the panel').toEqual([]);
        expect(registered(picker.deferred, parts), 'these are chunks of the picker').toEqual(parts);
        expectCost(picker.kb, 21.2, 'picker.kb'); // Measured 21.0 KiB, against 25.9 with both imported.
        // What the markup makes certain is in the first graph, as the compiler writes it.
        const inline = await initialKb("import '@pdxui/ui/date-picker'; import '@pdxui/ui/calendar';");
        expect(registered(inline.text, parts)).toEqual(['pdx-calendar']);
    }, 120_000);

    it.each(['auto-form', 'edit-drawer', 'form-template', 'inline-edit'])(
        'the compiled %s subset omits optional controls while the public entry remains self-contained', async name => {
            const basic = await initialKb("import '@pdxui/ui/" + name + "/basic';");
            const full = await initialKb("import '@pdxui/ui/" + name + "';");
            const subset = registered(basic.text);
            const all = registered(full.text);
            expect(subset).toContain('pdx-' + name);
            expect(all).toContain('pdx-' + name);
            for (const tag of ['pdx-rating', 'pdx-color-picker', 'pdx-number-input']) {
                expect(subset).not.toContain(tag);
                expect(all).toContain(tag);
            }
            if (name !== 'inline-edit') {
                expect(subset).toEqual(expect.arrayContaining(['pdx-input', 'pdx-select', 'pdx-form-template']));
                expect(all).toEqual(expect.arrayContaining(['pdx-wizard', 'pdx-file-upload']));
            }
            expect(basic.kb).toBeLessThan(full.kb);
            expect(basic.cssKb).toBeLessThan(full.cssKb);
            console.log('[schema entry KiB]', name, { js: basic.kb, css: basic.cssKb, fullJs: full.kb, fullCss: full.cssKb });
        }, 120_000,
    );

    // A closed schema names its field types, and the compiler imports the form without its controls
    // and the controls of those types beside it (parts.json's formControls): a form with a date, a
    // number, a long text and a checkbox, as it is then written, against the whole form.
    it('a form with four more field types costs those four controls, not every control a schema could name', async () => {
        const named = await initialKb("import '@pdxui/ui/auto-form/basic'; import '@pdxui/ui/date-picker'; import '@pdxui/ui/number-input'; import '@pdxui/ui/textarea'; import '@pdxui/ui/checkbox';");
        const whole = await initialKb("import '@pdxui/ui/auto-form';");
        console.log('[entry-cost] a form of six field types', named.kb, 'KiB JS at once,', whole.kb, 'the whole form;', named.cssKb, 'and', whole.cssKb, 'KiB CSS');
        const tags = registered(named.text);
        expect(tags).toEqual(expect.arrayContaining(['pdx-auto-form', 'pdx-input', 'pdx-select', 'pdx-date-picker', 'pdx-number-input', 'pdx-textarea', 'pdx-checkbox']));
        for (const tag of ['pdx-file-upload', 'pdx-color-picker', 'pdx-wizard', 'pdx-rating', 'pdx-slider', 'pdx-tag-input', 'pdx-autocomplete']) expect(tags, tag).not.toContain(tag);
        expect(named.kb).toBeLessThan(whole.kb - 20);
        expectCost(named.kb, 62.5, 'named.kb'); // Measured 62.3 KiB, against 90.0 for the whole form; 13.8 KiB of CSS against 22.8.
    }, 120_000);

    // `<pdx-inline-edit type="number">` names its editor, and the compiler imports the inline edit
    // without editors and that one beside it (parts.json's inlineEditors).
    it('an inline edit of a number costs the number input, not every editor', async () => {
        const named = await initialKb("import '@pdxui/ui/inline-edit/basic'; import '@pdxui/ui/number-input';");
        const whole = await initialKb("import '@pdxui/ui/inline-edit';");
        console.log('[entry-cost] an inline edit of a number', named.kb, 'KiB JS at once,', whole.kb, 'with every editor;', named.cssKb, 'and', whole.cssKb, 'KiB CSS');
        const tags = registered(named.text);
        expect(tags).toEqual(expect.arrayContaining(['pdx-inline-edit', 'pdx-number-input']));
        for (const tag of ['pdx-select', 'pdx-color-picker', 'pdx-rating']) expect(tags, tag).not.toContain(tag);
        // A boolean is toggled by a click and opens no editor: the whole entry brings no switch for it.
        expect(registered(whole.text), 'the whole entry').not.toContain('pdx-switch');
        expect(named.kb).toBeLessThan(whole.kb - 10);
        expectCost(named.kb, 18.3, 'named.kb'); // Measured 18.1 KiB, against 40.0 with every editor; 4.4 KiB of CSS against 7.4.
    }, 120_000);

    it('the schema form registers its controls without the standalone list and group editors', async () => {
        const { text } = await initialKb("import '@pdxui/ui/form-template';");
        const tags = registered(text);
        for (const tag of ['pdx-form-template', 'pdx-form-field', 'pdx-file-upload', 'pdx-select', 'pdx-wizard']) {
            expect(tags).toContain(tag);
        }
        expect(tags).not.toContain('pdx-field-list');
        expect(tags).not.toContain('pdx-field-group');
        for (const tag of ['pdx-search-input', 'pdx-masked-input', 'pdx-checkbox-group', 'pdx-toggle', 'pdx-otp-input']) {
            expect(tags).not.toContain(tag);
        }
    }, 120_000);

    // #1540: the server renderer decodes every named character reference with core's copy of the
    // compiler's table, 2,231 names. It is server-only: no client entry carries it. `ApplyFunction` is
    // one of its keys, kept as written by the minifier.
    const TABLE_KEY = 'ApplyFunction';
    it('no client entry carries the server\'s entity table', async () => {
        for (const { name } of CONSUMERS) {
            await measure(name);
            expect(texts.get(name)!.includes(TABLE_KEY), `${name} bundles the server's entity table`).toBe(false);
        }
    }, 600_000);

    // #1564: what a page's CSS costs. base.css is the foundations, and each component brings its own
    // sheet and the CSS-only tier's sheets it draws with, so a page pays for what it renders. Each page
    // takes the foundations, one theme and its components, as `pdx new project` writes an app.
    // Measured 2026-11-30: base alone 8.8 KB; the one-button page 20.9 KB before #1564, the form page
    // 24.9 KB (#1564's comparison, the same method). Each ceiling is the measurement plus 0.2 for the
    // figure CI reads above this machine.
    // Current JS measurements are 10.2, 41.1 and 75.1 KiB respectively, plus 0.2 for CI.
    // Keep these workloads fixed as the catalogue grows. JS follows the initial import graph.
    // CSS includes all emitted sheets, including any associated with lazy grid controls.
    // Fit mode and width reset share the existing grid menu. CSS stays under the previous ceiling.
    const PAGES: { name: string; tags: string[]; ceiling: number; js: number }[] = [
        { name: 'one button', tags: ['button'], ceiling: CSS_ONE_BUTTON, js: 10.4 },
        // 40.8 → 40.9 KiB (41,879 B) with mobile windows acquiring desktop controls on resize.
        // The layout observer and gestures stay in the deferred module tested above.
        // 41.1 KiB with native activation, focus and blur forwarded by Button and Checkbox refs.
        { name: 'a form page', tags: ['button', 'input', 'select', 'checkbox', 'dialog', 'tabs'], ceiling: CSS_FORM_PAGE, js: 36.8 }, // 36.7 → 36.8 (measured 36.8): a library string tells its readers of its own change only (component-strings.ts) and the registry of bound strings is swept without writing them again (shared/i18n.ts), measured together. Before that: 36.6 → 36.7 (measured 36.7): core built one file per module, the list slicer given by the list's helper, and the two lazy parts, measured together. Before that: js 41.4 → 36.6 (measured 36.6): core's dist is one file per source module and not minified, so an app's bundler keeps only the modules it uses. Before that: js 41.3 → 41.4 (measured 41.4): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
        // Search now follows a shared source and cancels pending drafts on
        // external changes, composition and teardown. 75.7 → 75.8 KiB (77,599 B).
        // The unpaged source retains editable ancestors under search and the virtual
        // window mounts offscreen keyboard targets. 77,599 → 77,935 B gzip.
        // After trimming shared registrations, including draft preservation on refresh, 75.1 KiB.
        // CSS 31.2 → 31.5 (measured 31.5): keyed selectors, as CSS_ONE_BUTTON says.
        { name: 'a data grid', tags: ['data-grid'], ceiling: 32.5, js: 59.7 }, // CSS 32.1 → 32.5 (measured 32.4, plus CI's margin): the calendar's stylesheet is a file of its own too, loaded with it; the stylesheets a first paint waits for are unchanged. Before that: CSS 31.5 → 32.1 (measured 32.0, plus CI's margin): the time picker's stylesheet is a file of its own now, loaded with it, and repeats the field surface it shares with the date picker; the stylesheets a first paint waits for are unchanged. JS: 75.4 → 59.7 (measured 59.7): the scheduler's event editor and the form a grid's row is edited through are chunks loaded when they are needed, on core built one file per module. Before that: js 75.3 → 75.4 (measured 75.4): list rows are built with less work (a lighter text binding, cached handler names, the selection written for the selected row alone) and `@for … @sync` reaches the list: about 0.1 KB gzip in a graph with a list, for a quarter less script creating its rows.
    ];
    for (const page of PAGES) {
        it(`initial JS and emitted CSS of ${page.name} stay within their ceilings and ${SLACK_KB} KB slack`, async () => {
            const code = ["import '@pdxui/design/base';", "import '@pdxui/design/themes/neutral';", ...page.tags.map((t) => `import '@pdxui/ui/${t}';`)].join('\n');
            const { kb, cssKb, css, initialCssKb } = await initialKb(code);
            if (page.name !== 'one button') {
                // Both the checkbox and the grid's editor need warnings. Neither
                // renders a field-list dialog or a collapsible form section.
                expect(css).toContain('.pdx-field-warning');
                expect(css.includes('.pdx-field-list-dialog-overlay')).toBe(false);
                // Adaptive hit targets still name the toggle in a shared :is() list.
                expect(/\.pdx-form-section-toggle\s*\{/.test(css)).toBe(false);
            }
            if (page.name === 'a form page') {
                expect(css.includes('.pdx-checkbox-wrap')).toBe(true);
                expect(css.includes('.pdx-fieldset-description')).toBe(false);
            }
            if (page.name === 'a data grid') {
                expect(css.includes('.pdx-field-label')).toBe(true);
                expect(css.includes('.pdx-switch-wrap')).toBe(false);
            }
            console.log('[entry-cost] initial JS of', page.name, kb, 'KiB gzip');
            console.log(`[entry-cost] CSS of ${page.name}: ${initialCssKb} initial, ${cssKb} KB gzip (ceiling ${page.ceiling})`);
            expect(kb, `initial JS of ${page.name} in KiB gzip`).toBeLessThanOrEqual(page.js);
            expect(page.js - kb).toBeLessThanOrEqual(SLACK_KB);
            // The control: the foundations alone are more than this, so a page that measured less loaded none.
            expect(cssKb, `the CSS of ${page.name} measured ${cssKb} KB: the build emitted no stylesheet`).toBeGreaterThan(5);
            expect(cssKb, `the CSS of ${page.name} costs ${cssKb} KB gzip, its ceiling is ${page.ceiling}`).toBeLessThanOrEqual(page.ceiling);
            expect(page.ceiling - cssKb, `the ceiling of ${page.name}'s CSS is ${page.ceiling} KB and it costs ${cssKb} — lower it`).toBeLessThanOrEqual(SLACK_KB);
        }, 120_000);
    }

    it('the control: a server render of a template carries it, so the check above can see it', async () => {
        // It renders a template: a consumer that only took renderToString let the build drop the template
        // path, and the table with it.
        const { text } = await initialKb("import { renderToString } from '@pdxui/core/server'; import { html } from '@pdxui/core'; globalThis.out = renderToString(() => html`<p title=\"a &times; b\"></p>`);");
        expect(text.includes(TABLE_KEY)).toBe(true);
    }, 120_000);
});

// What hydration costs an app (#1595). A generated app's entry installs the hydration, and each module
// is compiled to take over the server's markup: the adoption of a block a module never uses must not
// come with it. A block's code is told by the comment that closes its place, which its own module
// writes when it mounts and its adoption reads: an app that uses only `@if` carries none of them.
describe('what hydration costs an app', () => {
    /** An app of one component, `template`, compiled as `pdx({ hydrate: true })` compiles it. */
    const hydratedApp = (template: string): string => {
        const src = `<template>${template}</template>\n<script>\nlet n = $signal(0);\n</script>\n`;
        const { code } = compile(src, 'hello.pdx', [], undefined, { production: true, hydrate: true });
        // The entry the plugin writes for a generated app (compiler/src/hydrate-entry.ts), then the module.
        return `import { installCompiledHydration } from '@pdxui/core/hydrate';\ninstallCompiledHydration();\n${code}\n`
            + "globalThis.out = document.createElement('app-hello');\n";
    };
    const HELLO = '<h1>Hello</h1><p>{{ n }} clicks</p><button @click="n++">+</button>@if (n > 2) { <p>many</p> }';
    const BLOCKS: [string, string][] = [
        ['a list', 'repeat-end'], ['a virtual list', '/virtual'], ['@defer', '/defer'],
        ['@await', '/await'], ['@try', '/error-boundary'], ['<component :is>', '/dynamic'],
    ];

    it('an app that uses only @if carries no other block\'s code', async () => {
        const { text } = await initialKb(hydratedApp(HELLO));
        const carried = BLOCKS.filter(([, marker]) => text.includes(`"${marker}"`) || text.includes(`'${marker}'`)).map(([name]) => name);
        expect(carried, 'a hydrated app that uses none of these carries their code').toEqual([]);
    }, 120_000);

    it('a hydrated app of one component weighs what its blocks need', async () => {
        // Measured: 11.5 KB gzip, where the same app not hydrated weighs 8.0. Before each module registered
        // its own blocks (#1595) the entry brought every block's adoption, and the app weighed 23.3.
        const { kb } = await initialKb(hydratedApp(HELLO));
        expectCost(kb, 9.7, 'kb'); // 12 → 9.7 (measured 9.7): core's dist is one file per source module and not minified, so an app's bundler keeps only the modules it uses. Before that: Measured 10.5 KiB.
    }, 120_000);

    it('the control: an app that uses @defer carries it, so the check above can see a block', async () => {
        const { text } = await initialKb(hydratedApp(`${HELLO}@defer (idle) { <p>later</p> }`));
        expect(text.includes('"/defer"') || text.includes("'/defer'")).toBe(true);
    }, 120_000);
});
