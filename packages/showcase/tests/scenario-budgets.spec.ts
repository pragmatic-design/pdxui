/**
 * What the smallest PDX apps weigh, as a ratchet (#244).
 *
 * The showcase's and the site's budgets hold two large apps. Nothing held the size of a small one, so
 * a change that pulled the router or the data layer into every component's bundle passed every gate.
 * Two scenario apps, each built by `scenarios-build.ts` before this runs:
 *
 *   - `hello` — one component, one `$signal`, one button: the first thing someone comparing frameworks
 *     builds, and the floor every PDX app pays;
 *   - `benchmark` — the js-framework-benchmark app, `scripts/bench-jfb/`, built with its own config.
 *
 * Gzipped JS and CSS of each, against a budget held the way `bundle-budget.spec.ts` holds the
 * showcase's: it may be raised only in the change that needs it, with the reason beside it, and
 * `SLACK_SHARE` fails a budget left too far above the measurement.
 *
 * And for `hello`, what is in it: the build writes `modules.json`, and no module of the router, the
 * forms or the async data layer may be there. A size that stays under its budget can still hide a
 * module that has no business in a counter.
 *
 * Two more (#245): `crud`, one routed page with a named `@loader`, a `@form`, an `@action` and a
 * `@for` of 100 rows; `dashboard`, four `@defer` panels, a `@virtual` list of 10,000 rows and one
 * theme. Their `modules.json` says that the crud page carries what it is there to weigh, and that
 * each deferred panel is out of the dashboard's entry (L5).
 */
import { test, expect } from './fixture';
import { closeScenarioServer, serveSite } from './static-site';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { scenarioDist } from './scenarios-build';

/**
 * Each budget is its measurement + 10%, to a tenth of a kilobyte, measured 2026-10-15:
 *
 *   hello       js 3.8 KB    css 0     — the counter ships no stylesheet
 *   benchmark   js 16.5 KB   css 0     — its stylesheet is the benchmark's own, linked at runtime
 *
 * A CSS budget of 0 is a budget: the first stylesheet either app ships is a change to argue for.
 *
 * The two scenarios a team evaluating PDX for an application builds (#245), measured 2026-10-21:
 *
 *   crud        js 47.3 KB   css 1.4 KB  — a routed page: the router, a named @loader and its cache,
 *                                          a @form in <pdx-form> with three <pdx-input>, an @action
 *   dashboard   js 23.4 KB   css 19.9 KB — four @defer panels, a @virtual list, the design system's
 *                                          base and one theme, which is all of its CSS
 *
 * hello measured 4.0 KB before this file existed: core's form registry registered its built-in
 * controls at load, so every app carried it whether or not it had a form. Its controls are the
 * registry's initial value now, and a bundler drops it from an app that never asks (#244).
 *
 * Measured again 2026-11-03 (#492): benchmark js 17.9 → 13.1 KB, dashboard js 23.7 → 19.0 KB.
 * `component()` imported the html`` engine for `ctx.slot()`'s default, so every app carried it; with
 * the alpha slots' runtime removed it is not imported, and a bundler drops it from an app that never
 * writes html``. Measured with the import put back: the two came back to 17.9 and 23.7.
 *
 * Raised for value rows (#1237, owner's OK): benchmark js 14.4 → 14.8, crud 52.1 → 52.2, dashboard
 * 20.9 → 21.1. A row that reads its item as a value is an eachStatic row now, updated in place for
 * a new item, so these apps carry list-static.ts and core's collectRowRuns. What it buys, on
 * js-framework-benchmark's script time (median of 3 runs): create 1k 7.8 → 6.2 ms, replace 14.7 →
 * 11.9, update every 10th 4.8 → 3.4, append 7.4 → 6.5.
 *
 * #1246, core's modules that did work at load out of every bundle that does not use them: benchmark
 * js 14.8 → 13.2 KB measured (budget 13.5), dashboard 21.1 → 20.0 (budget 20.3); crud 51.9, its
 * budget kept. And hello 4.2 → 8.3: it never weighed a counter. Its `hello.pdx` had its markup outside
 * `<template>`, which the compiler dropped with no word (#1249), so the app registered no component
 * and its 3.8 KB were those load-time modules alone; with them gone it weighed 0.6 KB and failed "not
 * empty" below. Written as the counter it says it is, it measures 8.0 KB — the floor every app pays.
 *
 * #1246's second part, core's inspector and devtools API out of production bundles: hello 8.0 → 7.8,
 * benchmark 13.2 → 13.0, crud 51.9 → 51.4, dashboard 20.0 → 19.8, each budget the measurement + 0.3.
 *
 * #1246's part 3a, HMR's bookkeeping behind DEV (the setup's signal map, the live-instance registry,
 * the state save and restore): hello 7.8 → 7.6, benchmark 13.0 → 12.8, crud 51.4 → 51.2, dashboard
 * 19.8 → 19.7, each budget the measurement + 0.3.
 *
 * #1246's part 3b, a prop's property the class's accessor instead of one defined on every instance at
 * every mount: hello 7.6 → 7.9, benchmark 12.8 → 13.1, crud 51.2 → 51.4, dashboard 19.7 → 19.9, within
 * the budgets above. The accessor is more code than the closures, once per app; a mount of 1,000
 * components takes 0.73–0.80× the time and their removal 0.54–0.64× (the showcase's bundle budget has
 * the measurements).
 *
 * #1246's part 3c, a compiled component defined with `defineComponent` and the features it declares
 * (`expose`, `host`): an app whose components declare neither carries neither. hello 7.9 → 7.3,
 * dashboard 19.9 → 19.3, benchmark 13.1 as it was; crud 51.4 → 51.5, the cost of the definition's
 * indirection in an app whose components use both. Each budget the measurement + 0.3.
 *
 * #1246's part 3c, the form API (ElementInternals, `form`, `labels`, validity, the form callbacks) in
 * FormPdxElement, the base of a form-associated component only: hello 7.3 → 7.1, benchmark 12.5 →
 * 12.3 (12,824 → 12,571 B), dashboard 19.3 → 19.1, crud 51.5 as it was. The benchmark had read 13.1
 * here: it is built with the compiler's dist, and a stale one emitted the definition every feature
 * carries. Each budget the measurement + 0.3.
 *
 * #1246's part 3c, slot projection in its own module, carried by a component whose template renders
 * a <slot>: hello 7.1 → 6.6, benchmark 12.3 → 11.8, dashboard 19.1 → 18.6; crud 51.5 → 51.6, an app
 * whose library components are defined with component(), which carries every feature. Each budget the
 * measurement + 0.3.
 *
 * #1246's last part, a keyed list's transitions run with the animation its options name instead of a
 * static import in list.ts, and the benchmark's own build with no modulepreload polyfill: benchmark
 * 11.8 → 10.9 (11,212 B), crud 51.6 → 51.2, dashboard 18.6 → 18.2, hello 6.6 as it was. Each budget
 * the measurement + 0.3.
 *
 * #1210's fourth atoms (owner's OK, standing for #1210's batches: ≤ +1 KB each, measured, the reason
 * here): crud 51.2 → 51.9 KB, budget 51.5 → 52.2. Its form holds three pdx-input and its page
 * pdx-buttons, compiled from .pdx now, beside library components still in TypeScript that keep html``'s
 * engine in the bundle; while both renderers ship, an app pays for both. hello, benchmark and dashboard
 * use none of the three and do not move. The budgets come down in #1210's last batch.
 *
 * pdx-form-field moves to .pdx (#1210, the same standing OK): crud reads 52.3 KB on CI, budget 52.2 →
 * 52.6. Its form's fields are pdx-form-field, compiled now (1.02× alone with its wiring module), while
 * html`` stays for the TypeScript components beside them. hello, benchmark and dashboard use no field.
 *
 * #1259, a conditional's transitions run with the animation its options name, as a list's do: hello's
 * counter is given an `@if`, so the check below that it carries no transitions.ts measures something —
 * without one it passed on main too. hello 6.6 → 7.0 KB for the `@if` and its block, budget the
 * measurement + 0.3; the same app on main also reads 7.0 KB, with transitions.ts in it, which the
 * feature check refuses. benchmark, crud and dashboard stay within their budgets.
 *
 * dashboard css 21.9 → 22.0 (the owner's OK, on the tour batches; CI's figure): the design system it
 * carries gains the tonal secondary derived from the primary (#1504), the toggle's sizes and pressed
 * fill (#1515) and the group dividers (#1500).
 *
 * dashboard css 22.0 → 22.2 (the owner's OK, on the tour batches; CI's figure): the design system it
 * carries gains the chart palette, the eight `--pdx-chart-n` tokens (#1520).
 *
 * dashboard css 22.2 → 22.3 (the owner's standing OK, on the tour batches; measured locally): the
 * design system it carries gains the slider's mark labels (#1551) and the rating's painted glyph
 * (#1552).
 *
 * #1564, base.css the foundations and the CSS-only tier with what uses it (CI's figures): dashboard
 * css 22.3 → 10.3 KB, budget 10.6, the base it imports no longer carrying the buttons, inputs, form
 * controls, tables and alerts it does not render. crud css 1.4 → 7.9 KB, budget 8.2: it imports no
 * design system at all, so its pdx-input, pdx-button and pdx-form-field were drawn without the surfaces
 * that style them, which were in a base it did not load; each now brings its own (inputs, buttons,
 * forms). The same three sheets an app that imports base paid for inside it before.
 *
 * Keyed selectors (the owner's standing rule; this machine and CI both read 10.9): dashboard css
 * 10.6 → 11.0. The build writes the selectors a browser cannot file under a class or a tag as lists
 * that it can, so that a rule is tried only where its key is; a list repeats what `:is()` and nesting
 * said once. bundle-budget.spec.ts has the measure of what it saves in style recalculation.
 *
 * dashboard js 18.5 → 18.6 (the owner's OK; CI's figure): a @for row whose root is a block answers
 * its nodes from the live range between its markers (#1736), in core's list. The others within theirs.
 *
 * dashboard js 18.6 → 18.8 (CI's figure 18.7, plus its margin): its @virtual list's runtime learns a
 * container that is itself the tab stop — rows without a tabindex, the row aria-activedescendant
 * names kept while it has focus (#1721). The others within theirs.
 *
 * crud js 52.6 → 52.8 (the owner's standing rule; 52.5 on main, 52.7 with the change, both measured
 * locally): its form's pdx-form gains the polite status that says how many fields a refused submit
 * left to fix, with the English `form.invalid` string (#1920). The others within theirs.
 *
 * crud js 52.8 → 52.9 (the owner's standing rule; within 52.8 on main, 52.9 with the change, locally
 * and on CI): its page is routed, and the router records a page as active before connecting it,
 * publishes params only when they change, finds a layout's own slot and leaves a reload to the
 * browser (#1957). The others within theirs.
 *
 * crud js 52.9 → 53.0 (the owner's standing rule; 52.9 on main, 53.0 with the change, locally): its
 * page is routed, and the router asks the shown route's guards again when the permissions change
 * (#1957). The others within theirs.
 *
 * crud js 53.0 → 53.2 (the owner's standing rule; CI read 53.1 with the change): core's renderer
 * writes a `:style` object bound by an expression one declaration per key and removes the keys the
 * next object drops (#1957). The others within theirs.
 *
 * benchmark js 11.2 → 11.6 and dashboard js 18.8 → 19.3 (the owner's standing rule; 11.1 and 18.6 on
 * main, 11.5 and 19.2 with the change, built from both trees with the same options). What every app
 * with a keyed list or an effect now carries: a keyed move keeps the focus and the selection of a
 * field inside the row (`moveListNode`); a cleanup that throws no longer stops the cleanups after it
 * (`drainCleanups`, in an effect, a scope and a component's teardown); rows made in later slices
 * report an error to the boundary they were declared in; an attribute changed while a component is
 * out of the page is read at its next mount. The dashboard, which has timers, also carries the
 * suspension hooks kept by scope, so that freezing a page visits its own hooks and not every one.
 * The benchmark read 11.7 first: the base class had four `#private` fields, which a build for a
 * target below ES2022 rewrites as WeakMaps and helpers for every field of the class. They are
 * TypeScript-private again.
 *
 * crud js 53.2 → 48.3 (48.1 measured, 48.0 on CI) with the same change: the budget follows the
 * measurement down.
 *
 * A browser view with no props, models, typed slots or variant axes uses the same class and render
 * path without the property accessors. Measured locally, hello 6.1, benchmark 10.3, dashboard 18.1.
 * Keep the margin for small differences between runners. The mixed CRUD app still needs accessors.
 *
 * crud js 48.3 → 48.7 (48.5 on CI, from 48.0): the form, the data source and the router this app
 * carries gained their fixes. A form moves a row's cross-field, server and parse errors with it and
 * tracks a save by the field's signal; a transport's read takes an AbortSignal; an unused loader
 * prefetch expires. The 0.5 KB is not broken down by module.
 *
 * CRUD JS 48.7 → 51.7 including the optional error list. Same Vite, main c47bf62c
 * 49,655 B, this tree with main's form and record binding 50,113 B, with its own
 * 51,167 B plus 1,625 B on opting into navigation. The browser test separately
 * caps the first validation and the extra download, so eager loading cannot pass.
 *
 * Measured again after the review fixes to the form, the router outlet and the row codegen:
 * 51,347 B through validation and 1,629 B for navigation. The 180 B are not broken down by
 * module, and the first cap, which had 33 B of room, moves from 51,200 to 51,500 B.
 *
 * benchmark js 10.5 → 10.9 (measured here: 10.7, from 10.3; +0.2 for CI) and crud js 51.7 → 51.9
 * (measured: 51.8): what a list row keeps in the heap went from 1,793 to 947 bytes on the benchmark
 * page (packages/showcase/tools/perf/bench-heap.mjs), and the code that does it is in the bundle.
 * Core keeps short arrays at their size (about 50 B gzip, in every app). A list follows the selection
 * its rows show with one effect of its own (core/renderer/row-selection.ts, about 0.3 KB in an app
 * that has one) where every row held an effect and a signal for it; the keyed selector it replaces
 * leaves that bundle, and the difference is what is counted here.
 *
 * benchmark js 10.9 → 11.1 (measured here: 10.9, from 10.7; +0.2 for CI) and crud js 51.9 → 52.0
 * (measured: 51.9, from 51.8): a row whose bindings read no signal keeps their functions and no
 * effect, and no scope (core's runRowRuns). The heap a benchmark row adds went from 947 to 567 bytes,
 * and its script time to 0.93 creating 1,000 rows, 0.95 updating every tenth and 0.90 replacing them,
 * measured in alternated pairs at CPU 4×. The code that asks, at each new item, whether a binding has
 * become reactive is about 170 B gzip in an app with such a list: the crud page's first cap, which
 * measured 51,347 B, reads 51,507 B and moves from 51,500 to 51,700 B.
 *
 * crud js 52.0 → 52.1 (measured here: 52.0, from 51.9; +0.1 for CI, whose line reads above this
 * one), and the crud page's first cap from 51,700 to 51,900 B (measured: 51,638 B, from 51,507). The
 * benchmark's 11.1 holds (measured: 11.0). List rows are built with less work: a text binding holds
 * nothing beside its anchor until its value is a node, a delegated handler's property names are kept
 * for the type stored last, a row's bindings are collected in one reused array, and a row built
 * unselected is not written for the selection; `@for … @sync` reaches the list as an option. About
 * 130 B gzip in an app with a list, for a quarter less script creating 1,000 benchmark rows (0.93,
 * 0.94, 0.98 and 0.87, each against the build before it, in alternated pairs at CPU 4×).
 *
 * crud js 52.1 → 52.3 (the owner's standing rule; measured here: 52.2, +0.1 for CI's line): the crud
 * app constructs formatters, so its entry asks the browser for its formatting data at idle
 * (compiler/src/intl-warm-plugin.ts), one statement of about 60 B. The rows of a list route are on
 * screen 6 to 9 ms sooner for it. The hello and benchmark apps format nothing and carry no line.
 * That statement now starts a worker, a file of the build of some 50 B, that loads the data off the
 * main thread, and keeps the idle request for where the worker cannot start: about 0.1 kB.
 *
 * dashboard js 18.3 → 18.6 (the owner's standing rule; measured 18.5 here and on CI): the dashboard
 * has a chart behind `@defer (viewport)`, and core now watches the placeholder such a block draws as
 * well as its start, and asks for its code at idle when the author wrote no prefetch (defer.ts). About
 * 0.2 kB, which in an app this small is one per cent; the chart's code is there when it is scrolled to.
 *
 * crud js 52.3 → 52.5 (the owner's standing rule; measured here: 52.4, from 52.3, +0.1 for CI's line):
 * core hands a number interpolated as text to the text node as it is, a function of two assignments,
 * about 24 B gzip in an app that interpolates (renderer/template.ts, writeText). A thousand ids
 * written as `String(id)` took V8's table of numbers turned into strings from 1 kB to 64 kB for the
 * life of the page: the benchmark's heap after its rows are cleared grows by 204 kB where it grew
 * by 266. hello, benchmark and dashboard stay within their budgets.
 */
const BUDGET_KB: Record<string, { js: number; css: number }> = {
    hello: { js: 6.3, css: 0 },
    benchmark: { js: 11.1, css: 0 },
    crud: { js: 52.5, css: 8.2 },
    dashboard: { js: 18.6, css: 11.0 },
};
/**
 * How much headroom a budget may keep before it stops measuring anything, as a share of the
 * measurement: these bundles are a few kilobytes, and the showcase's fixed 4 KB would be its whole
 * size here. 15% leaves the 10% a budget is set with, and the rounding.
 */
const SLACK_SHARE = 0.15;

function gzippedKb(name: string, ext: '.js' | '.css'): number {
    const dir = join(scenarioDist(name), 'assets');
    const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(ext)) : [];
    const bytes = files.reduce((sum, f) => sum + gzipSync(readFileSync(join(dir, f))).length, 0);
    return Math.round((bytes / 1024) * 10) / 10;
}

for (const name of Object.keys(BUDGET_KB)) {
    test.describe(`the ${name} scenario`, () => {
        test('was built, and its JavaScript is not empty', () => {
            const dir = join(scenarioDist(name), 'assets');
            expect(existsSync(dir), `no build of ${name} in ${dir}`).toBe(true);
            // An empty module gzips to a few dozen bytes and would pass every budget below.
            expect(gzippedKb(name, '.js'), `the ${name} bundle is empty`).toBeGreaterThan(1);
        });

        for (const key of ['js', 'css'] as const) {
            test(`its ${key} is within its budget, and the budget is not stale`, () => {
                const kb = gzippedKb(name, key === 'js' ? '.js' : '.css');
                const budget = BUDGET_KB[name][key];
                console.log(`[scenario] ${name} ${key} ${kb} KB gzipped (budget ${budget})`);
                expect(kb, `the ${name} ${key} is ${kb} KB gzipped, the budget is ${budget} KB — say in the commit why it grew`)
                    .toBeLessThanOrEqual(budget);
                // To a tenth, as the measurement is: 1.6 - 1.4 is 0.20000000000000018 in floating point.
                expect(Math.round((budget - kb) * 10) / 10, `the ${name} ${key} budget is ${budget} KB and the build is ${kb} KB — lower the budget`)
                    .toBeLessThanOrEqual(Math.round(kb * SLACK_SHARE * 10) / 10);
            });
        }
    });
}

/** Modules a counter has no use for: the router, the forms, the async data layer. */
const NOT_IN_HELLO = [
    'packages/router/src/',
    'packages/core/src/form/',
    'packages/core/src/reactivity/resource.ts',
    'packages/core/src/reactivity/http-resource.ts',
    'packages/core/src/reactivity/use-query.ts',
];

test('the hello bundle carries no router, no forms and no resource code', () => {
    const chunks = JSON.parse(readFileSync(join(scenarioDist('hello'), 'modules.json'), 'utf8')) as Record<string, string[]>;
    const modules = Object.values(chunks).flat().map((m) => m.replaceAll('\\', '/'));
    // The control: the list names core's sources. A list of dist files, or an empty one, would let
    // the assertion below pass without looking at anything.
    expect(modules.some((m) => m.includes('packages/core/src/')), 'modules.json names no module of core\'s sources')
        .toBe(true);
    const found = modules.filter((m) => NOT_IN_HELLO.some((p) => m.includes(p)));
    expect(found, 'modules a one-signal counter should not carry').toEqual([]);
});

/**
 * Core's modules that did work when they loaded, whatever the app used (#1246): listeners on the window
 * and the document, signals, a localStorage read. Each now starts on its first use, and an app that
 * uses none of them carries none: they left core's `sideEffects`, which kept them in every bundle.
 */
const NOT_IN_A_SMALL_APP = [
    'packages/core/src/component/viewport.ts',
    'packages/core/src/component/adaptive.ts',
    'packages/core/src/browser/online.ts',
    'packages/core/src/i18n/rtl.ts',
    'packages/core/src/component/overlay-stack.ts',
    'packages/core/src/component/context.ts',
    'packages/core/src/browser/splash.ts',
    'packages/core/src/component/style.ts',
];

/**
 * What core's inspector and devtools API leave in a bundle that carries them (#1246, second part):
 * the keys of their registries and summaries, the events their callers pass, their globals. Read in
 * the minified file, not in `modules.json`: Rollup can keep a declaration of theirs whose every caller
 * a folded `DEV` removed, which the minifier then drops, so the module list names them while the file
 * carries none of their code. Every call into them is behind DEV, and these say so where it counts.
 */
const DEBUG_CODE = [
    '[Accessor]', '[Truncated]', 'subscriberCount', 'cycleDetections', 'signal:change', 'component:mount', 'list:reconcile', '__PDX_DEVTOOLS__', 'pdx.telemetry',
    // HMR's (#1246, part 3a): a component's state saved and restored across a hot update, and the
    // registry of live instances it reaches them by — development only.
    '__pdx_saveState', '__pdx_restoreState',
];

/**
 * The features of a component's definition (#1246, part 3c), each a module a compiled component names
 * when it declares it: `@expose`, `@host` and `@variants`, a form model, a `<slot>`; and a list's
 * transitions, which a `@for` with `@transition` names as its `animate`, and a conditional's, which an
 * `@if` with `@transition` names as its `block` (#1259) — hello's counter has an `@if` without one. The
 * hello and benchmark apps declare none.
 */
const FEATURE_MODULES = [
    'packages/core/src/component/channel.ts',
    'packages/core/src/component/host.ts',
    'packages/core/src/component/host-class-style.ts',
    'packages/core/src/component/form-element.ts',
    'packages/core/src/component/slots.ts',
    'packages/core/src/renderer/transitions.ts',
];

for (const name of ['hello', 'benchmark']) {
    test(`the ${name} bundle carries no feature of a definition its components do not declare (#1246)`, () => {
        const modules = Object.values(chunksOf(name)).flat();
        expect(modules.some((m) => m.includes('packages/core/src/component/element.ts')), 'the bundle defines no component')
            .toBe(true);
        const found = modules.filter((m) => FEATURE_MODULES.some((p) => m.includes(p)));
        expect(found, `features the ${name} app does not declare`).toEqual([]);
    });

    test(`the ${name} bundle carries none of core's modules that worked at load (#1246)`, () => {
        const modules = Object.values(chunksOf(name)).flat();
        expect(modules.some((m) => m.includes('packages/core/src/')), 'modules.json names no module of core\'s sources')
            .toBe(true);
        const found = modules.filter((m) => NOT_IN_A_SMALL_APP.some((p) => m.includes(p)));
        expect(found, `modules the ${name} app does not use`).toEqual([]);
    });
}

for (const name of ['hello', 'benchmark', 'crud']) {
    test(`the ${name} bundle carries no debug code (#1246)`, () => {
        const dir = join(scenarioDist(name), 'assets');
        const js = readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
        // The control: the file is the app, which registers its element with core's `component()`.
        expect(js, `the ${name} bundle is not the app`).toMatch(/customElements/);
        expect(DEBUG_CODE.filter((s) => js.includes(s)), `debug code in the ${name} production bundle`).toEqual([]);
    });
}

/** A scenario's chunks, by file name, each with the modules in it, separators normalised. */
function chunksOf(name: string): Record<string, string[]> {
    const chunks = JSON.parse(readFileSync(join(scenarioDist(name), 'modules.json'), 'utf8')) as Record<string, string[]>;
    return Object.fromEntries(Object.entries(chunks).map(([file, mods]) => [file, mods.map((m) => m.replaceAll('\\', '/'))]));
}

/**
 * What the crud budget weighs (#245): the constructs the page is made of. A build that lost one of
 * them — a scenario that stopped declaring its loader, say — would weigh less and pass its budget
 * while no longer measuring what it says.
 */
const IN_CRUD = [
    'packages/router/src/loaders.ts',
    'packages/router/src/loader-cache.ts',
    'packages/core/src/form/',
    'packages/core/src/reactivity/mutation.ts',
    'scenarios/crud/src/crud-people.pdx',
];

test('the crud bundle carries the loader, the form and the action it is there to weigh', () => {
    const modules = Object.values(chunksOf('crud')).flat();
    const missing = IN_CRUD.filter((p) => !modules.some((m) => m.includes(p)));
    expect(missing, 'constructs the crud page is made of, absent from its build').toEqual([]);
});

test('the crud page only downloads navigation on opting into a summary, even after an invalid submit', async ({ page }) => {
    const dir = scenarioDist('crud');
    const chunks = chunksOf('crud');
    const summary = Object.keys(chunks).filter(file => chunks[file].some(m => m.endsWith('/form/form-summary.pdx')));
    expect(summary).toHaveLength(1);
    const { server, url } = await serveSite(dir);
    try {
        const requested: string[] = [];
        page.on('request', request => {
            if (request.resourceType() === 'script') requested.push(new URL(request.url()).pathname.slice(1));
        });
        await page.goto(url);
        const form = page.locator('[data-test="crud-form"]');
        await expect(page.locator('[data-test="rows"] li')).toHaveCount(100);
        await form.locator('button[type="submit"]').click();
        await expect(form.locator('[role="status"]')).toContainText('3');
        expect(requested).not.toContain(summary[0]);
        const bytes = () => [...new Set(requested)].reduce((n, file) => n + gzipSync(readFileSync(join(dir, file))).length, 0);
        const plain = bytes();
        // A slow chunk must leave the messages readable until navigation takes over.
        let release!: () => void;
        const held = new Promise<void>(resolve => { release = resolve; });
        await page.route(url + '/' + summary[0], async route => {
            await held;
            await route.continue();
        });
        try {
            await form.evaluate(el => el.setAttribute('summary', 'Fields to correct'));
            const fallback = form.locator('[data-part="summary"] div');
            await expect(fallback).toBeVisible();
            expect((await fallback.innerText()).split('\n').filter(Boolean)).toHaveLength(3);
        } finally {
            release();
        }
        const buttons = form.locator('pdx-form-summary button');
        await expect(buttons).toHaveCount(3);
        await buttons.nth(1).click();
        await expect(form.locator('[data-test="email"] input')).toBeFocused();
        await form.locator('[data-test="email"] input').fill('ada@example.com');
        await expect(buttons).toHaveCount(2);
        expect(requested.filter(file => file === summary[0])).toHaveLength(1);
        console.log('[crud] JS gzip through validation', plain, 'B, extra for navigation', bytes() - plain, 'B');
        // 51,900 → 52,100 B (measured: 51,941): the worker that loads the number and date formats
        // off the main thread is a file of the build the page asks for, some 50 B, and the entry's
        // line that starts it is longer than the idle request it had (intl-warm-plugin.ts).
        expect(plain).toBeLessThanOrEqual(52_100);
        expect(bytes() - plain).toBeLessThanOrEqual(1700);
    } finally {
        await closeScenarioServer(server);
    }
});

/** Each deferred panel of the dashboard, by the module of its component. */
const DEFERRED_PANELS = ['dash-sales.pdx', 'dash-traffic.pdx', 'dash-alerts.pdx', 'dash-team.pdx'];

test('each @defer panel of the dashboard is in a chunk of its own, not in the entry (L5)', () => {
    const chunks = chunksOf('dashboard');
    const entry = Object.entries(chunks).filter(([, mods]) => mods.some((m) => m.endsWith('scenarios/dashboard/src/dash-board.pdx')));
    // The control: the board is found, in one chunk. Without it every panel would be "not in the entry".
    expect(entry.map(([file]) => file), 'no single chunk holds the board').toHaveLength(1);
    const [entryFile, entryModules] = entry[0];
    for (const panel of DEFERRED_PANELS) {
        const holders = Object.entries(chunks).filter(([, mods]) => mods.some((m) => m.endsWith(`scenarios/dashboard/src/${panel}`)));
        expect(holders.length, `${panel} is in no chunk at all`).toBeGreaterThan(0);
        expect(entryModules.some((m) => m.endsWith(panel)), `${panel} is in the entry, ${entryFile}`).toBe(false);
    }
});
