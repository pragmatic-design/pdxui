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
// static imports, gzipped. CSS is not counted.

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
async function initialKb(code: string, mode: 'development' | 'production' = 'production', lazyPage?: string): Promise<{ kb: number; cssKb: number; modules: string[]; text: string; deferred: string }> {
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
    const deferred = [...lazy].map(name => chunks.get(name)?.code).join('\n');
    const cssBytes = output.output.filter((o): o is Rollup.OutputAsset => o.type === 'asset' && o.fileName.endsWith('.css'))
        .reduce((sum, a) => sum + gzipSync(a.source, { level: 9 }).length, 0);
    return { kb: Math.round((bytes / 1024) * 10) / 10, cssKb: Math.round((cssBytes / 1024) * 10) / 10, modules, text, deferred };
}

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
    expect(result.kb).toBeLessThanOrEqual(8);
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
    { name: '@pdxui/framework', code: "import { signal } from '@pdxui/framework'; globalThis.out = signal(0);", ceiling: 20.1 },
    // 1.6, from 3.6 (#1246): core's modules that did work at load — viewport, adaptive, online, rtl,
    // the overlay stack, the context protocol, the theme, the splash — left `sideEffects`, and a
    // signal no longer brings them. The same for `@pdxui/core` below.
    { name: '@pdxui/framework/core', code: "import { signal } from '@pdxui/framework/core'; globalThis.out = signal(0);", ceiling: 2 },
    // 19.3 (measured here: 19.1, from 13.5; +0.2 for CI): the outlet is in it (#1994), for the
    // root's reason above.
    { name: '@pdxui/framework/router', code: "import { navigate } from '@pdxui/framework/router'; navigate('/');", ceiling: 19.3 },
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
    { name: '@pdxui/framework/ui', code: "import '@pdxui/framework/ui';", ceiling: 448.5 },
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
    { name: 'pdx-select + pdx-list', code: "import '@pdxui/ui/select'; import '@pdxui/ui/list';", ceiling: 31.2 },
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
const CSS_ONE_BUTTON = 10.7;
const CSS_FORM_PAGE = 22.5;

/** How far under its ceiling a measurement may sit before the ceiling must come down. */
const SLACK_KB = 2;

describe('what each public entry costs an app', () => {
    const measured = new Map<string, number>();
    const texts = new Map<string, string>();
    let deferredUI = '';
    const measure = async (name: string) => {
        if (!measured.has(name)) {
            const consumer = CONSUMERS.find((c) => c.name === name)!;
            const { kb, modules, text, deferred } = await initialKb(consumer.code);
            if (name === '@pdxui/framework/ui') deferredUI = deferred;
            texts.set(name, text);
            // The resolver reached the built packages, not their TypeScript sources.
            expect(modules.filter((m) => /[\\/]packages[\\/][^\\/]+[\\/]src[\\/]/.test(m)), `${name} was built from src/, not dist/`).toEqual([]);
            // And the consumer survived the build: a call whose result nothing reads is dropped from a
            // side-effect-free module, which measured `@pdxui/core/reactivity` at 0 KB (#1213). Each
            // consumer keeps what it takes on `globalThis`.
            expect(kb, `${name} measured ${kb} KB: the build dropped the consumer, so this measures nothing`).toBeGreaterThan(1);
            measured.set(name, kb);
        }
        return measured.get(name)!;
    };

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
    it('/ui registers every internal view its components render', async () => {
        expect(INTERNAL_TAGS.length, 'no @internal view found in ui\'s sources').toBeGreaterThan(7);
        await measure('@pdxui/framework/ui');
        const all = registered(texts.get('@pdxui/framework/ui')!, INTERNAL_TAGS);
        // A crop-only editor must not download the annotation panel. Its registration
        // is required in a direct dynamic import and exercised by the browser scenario.
        const panel = 'pdx-image-editor-annotate-panel';
        expect(INTERNAL_TAGS.filter(t => !all.includes(t)), '/ui initial registration').toEqual([panel]);
        expect(registered(deferredUI, [panel]), '/ui lazy registration').toEqual([panel]);
    }, 240_000);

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
    const PAGES: { name: string; tags: string[]; ceiling: number }[] = [
        { name: 'one button', tags: ['button'], ceiling: CSS_ONE_BUTTON },
        { name: 'a form page', tags: ['button', 'input', 'select', 'checkbox', 'dialog', 'tabs'], ceiling: CSS_FORM_PAGE },
    ];
    for (const page of PAGES) {
        it(`the CSS of ${page.name}: within its ceiling, and the ceiling within ${SLACK_KB} KB of it`, async () => {
            const code = ["import '@pdxui/design/base';", "import '@pdxui/design/themes/neutral';", ...page.tags.map((t) => `import '@pdxui/ui/${t}';`)].join('\n');
            const { cssKb } = await initialKb(code);
            console.log(`[entry-cost] CSS of ${page.name}: ${cssKb} KB gzip (ceiling ${page.ceiling})`);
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
        expect(kb).toBeLessThanOrEqual(12);
    }, 120_000);

    it('the control: an app that uses @defer carries it, so the check above can see a block', async () => {
        const { text } = await initialKb(hydratedApp(`${HELLO}@defer (idle) { <p>later</p> }`));
        expect(text.includes('"/defer"') || text.includes("'/defer'")).toBe(true);
    }, 120_000);
});
