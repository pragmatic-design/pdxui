// `vitest/config`, not `vite`: this file carries a `test` block, and Vite's own
// `defineConfig` has no such key — so the whole block would be untyped and a misspelt option in
// it silent. Same function, one key wider.
import { defineConfig } from 'vitest/config';
import { unitTestWorkers } from '../../build/unit-test-workers';

export default defineConfig({
    // d.ts come from `tsc` in the build script (declaration:true) — not vite-plugin-dts, because
    // its hard dep @microsoft/api-extractor pulls a won't-fix-vulnerable lodash into the dev tree.
    build: {
        lib: {
            // The barrel, and the devtools overlay on its own: `@pdxui/core/devtools` cannot point at
            // the barrel in a build, which has no `initDevTools`. The string renderer too (#160):
            // `@pdxui/core/server` is for static generation, and no client bundle carries it. Shared
            // code is a shared chunk. Hydration too: `@pdxui/core/hydrate` is for a generated app only.
            entry: {
                'pragmatic-core': 'src/index.ts',
                devtools: 'src/devtools/overlay.ts',
                server: 'src/server/index.ts',
                // Its own entry, importing nothing of core: installed before core is evaluated.
                'server-dom': 'src/server/dom-entry.ts',
                hydrate: 'src/hydrate/index.ts',
                motion: 'src/renderer/motion.ts',
                // A sub-path whose barrel exports what the root does not runs its own barrel (#1015):
                // pointed at the root bundle, its extra names typechecked and were undefined once built.
                // Their state is the root's: the modules they share are one shared chunk.
                i18n: 'src/i18n/index.ts',
                testing: 'src/testing/index.ts',
                // Every public sub-path has its own entry (#1213). Pointed at the root bundle, a
                // sub-path gave a bundler that cannot tree-shake one big module (esbuild) the whole of
                // core, and gave the renderer's `pipe` — the template helper — the root's `pipe`, the
                // reactivity operator of the same name.
                reactivity: 'src/reactivity/index.ts',
                renderer: 'src/renderer/index.ts',
                component: 'src/component/index.ts',
                // The boot modules (#1246): what an app relies on without calling anything, imported
                // into its entry by the pdx() plugin, each its own file so that it can be listed in
                // `sideEffects` and nothing else needs to be.
                'boot-theme': 'src/boot/theme.ts',
                'boot-splash': 'src/boot/splash.ts',
                // A static shell needs element registration and a DOM clone. Give
                // bindings, delegation and component setup separate entry points so
                // importing a search page later does not pull them into the shell.
                // Internal build boundaries only, tested on a consumer's split build.
                'renderer-dom': 'src/renderer/dom.ts',
                'renderer-template': 'src/renderer/template.ts',
                'renderer-delegate': 'src/renderer/delegate.ts',
                'renderer-bound-attribute': 'src/renderer/bound-attribute.ts',
                'component-host': 'src/component/host.ts',
                'component-component': 'src/component/component.ts',
                'component-element': 'src/component/element.ts',
                // eachVirtual, the runtime of `@for … @virtual`, in a file of its own (#1802). Left to
                // Rollup it shared a chunk with hydration and render-snippet, which the barrel imports
                // statically, and an app's bundler never splits a module: a component that reaches it
                // through a dynamic import (pdx-list's `virtual`) still carried it in its entry. An
                // entry, not a manual chunk: a manual chunk takes in every dependency no other chunk
                // claims (signal.ts, the inspector), an entry leaves them where they are. Not a public
                // sub-path: the barrel re-exports it.
                'each-virtual': 'src/renderer/virtual-list.ts',
                // Keep @for reconciliation out of a shell that uses only @if and the router.
                // Otherwise Rollup puts it in the module with hydration mode and transitions,
                // even when the first list is behind a page's dynamic import.
                'deferred-block': 'src/renderer/deferred-block.ts',
                transitions: 'src/renderer/transitions.ts',
                // @move is opt-in. A list without an animation uses no FLIP code.
                'list-animation': 'src/renderer/list-animation.ts',
                // Rollup groups modules by the set of entries that reach them, and these two reach the
                // same set as eachVirtual: without an entry each, they shared its chunk, and every
                // `@for … @empty` (listEmpty) and pdx-select (createVirtualizer) imported eachVirtual
                // again. Held by framework's tests/core-chunks.test.ts.
                virtualizer: 'src/renderer/virtualizer.ts',
                'list-empty': 'src/renderer/list-empty.ts',
                // createTransformable and its transform-* modules (#1812), for the same reason: in the
                // barrel's own file, every app that registered pdx-dialog carried the move and resize
                // a floating dialog loads on demand. Held by the same test.
                transformable: 'src/component/transformable.ts',
                // What transformable shares with the barrel reaches the same set of entries, and without
                // an entry each it went into transformable's file: any component announcing to a screen
                // reader, or giving a widget's instructions, imported the move and resize again.
                announcer: 'src/a11y/announcer.ts',
                instructions: 'src/a11y/instructions.ts',
                // The CSV and Excel writers (#1975), which a grid's or a scheduler's export loads on a
                // click: in the barrel's own file, every app that drew a pdx-data-grid carried them.
                // One entry each: `xlsx` reads `csv`'s paths, and without its own entry `csv` went
                // into a file the barrel shares.
                // A directory can use createHierarchy before its dashboard is loaded.
                // Keep the dashboard's comparisons out of the directory's initial JS.
                'data-metric': 'src/data/metric.ts',
                csv: 'src/data/csv.ts',
                xlsx: 'src/data/xlsx.ts',
            },
            // The IIFE is built separately, by vite.config.iife.ts, because it is the one
            // artefact with no bundler after it: it needs `process.env.NODE_ENV` replaced, and
            // replacing it HERE would bake the answer into the es/cjs output too, where the
            // consuming app is supposed to decide it.
            formats: ['es', 'cjs'],
            fileName: (format, entryName) => `${entryName}${format === 'es' ? '.es.js' : '.cjs'}`,
        },
        minify: 'esbuild',
        sourcemap: true,
        target: 'es2022',
        rollupOptions: {
            external: [],
            // The maps name `../src/…`, which the package ships: a debugger opens the TypeScript from
            // there. Embedding it too was 4.5 MB, once per map (#1208).
            output: { sourcemapExcludeSources: true },
        },
    },
    test: {
        environment: 'happy-dom',
        include: ['tests/**/*.test.ts'],
        // Its share of the machine, not all of it: `test:unit` runs four packages at once.
        maxWorkers: unitTestWorkers(),
        // tests/perf holds the benchmarks, and a benchmark taken inside `pnpm test` is not a
        // measurement: six packages compile in parallel there, so the clock reads the machine's
        // load as much as core's cost. They run — `pnpm test:perf`, alone, through
        // vitest.perf.config.ts — and tests/suite-hygiene.test.ts asserts that nothing in the
        // default run reads a stopwatch without declaring why.
        exclude: ['**/node_modules/**', '**/dist/**', 'tests/perf/**'],
        // Refuses an unstubbed fetch by name instead of opening a socket to happy-dom's default
        // origin (http://localhost:3000). See the file for what that costs.
        setupFiles: ['tests/setup/no-network.ts', 'tests/setup/gc-observer.ts', 'tests/setup/slow-test-record.ts'],
        // --expose-gc for the detector in gc-observer.ts: happy-dom drops a MutationObserver's
        // records after a collection, so a test that rests on one passes alone and fails at random
        // in the gate. Forcing the collection makes it fail always.
        // Top level, not `poolOptions`: Vitest 4 removed that nesting.
        execArgv: ['--expose-gc'],
        coverage: {
            provider: 'v8',
            include: ['src/**'],
            reporter: ['text-summary', 'html'],
            // Ratchet thresholds: set just under current coverage so the gate catches regressions
            // without failing today. Raised in named steps, never lowered to whatever today is.
            //
            // A threshold nothing has ever cleared is not a ratchet; it is a permanent red, and a
            // permanent red stops being looked at.
            //
            // Measured, 2795 tests:
            //   statements 86.74 · branches 79.13 · functions 85.34 · lines 89.59
            // Each floor is max(the target 79/79/82/79, measured minus one). A point under, not a
            // decimal: repeated runs vary by ~0.03, and a floor at the exact current value would go red
            // on noise. Not the target alone: leaving statements at 79 with 86.7 measured would tolerate
            // a seven-point regression in silence.
            //
            // Do not raise a threshold here without the coverage to back it, and do not lower one
            // without saying why.
            //
            // Some of what stays uncovered no test can reach: the `isBrowser` false arm of every
            // composable, the SSR early-returns beside it, the cross-list `group` path in sortable.ts,
            // which is declared, warns, and is not implemented, the `static` loader mode — a
            // bundler-resolved dynamic import — and defensive arms with no caller.
            thresholds: { statements: 85, lines: 88, functions: 84, branches: 79 },
        },
    },
});
