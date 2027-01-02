// Vite plugin for .pdx Single File Components.
// Transforms .pdx files into JavaScript modules with source maps.

import type { Plugin, UserConfig } from 'vite';
import { readFileSync, realpathSync, existsSync } from 'fs';
import { dirname, resolve, normalize, relative, isAbsolute, basename } from 'path';
import { parseSFC } from './parser/sfc';
import { parseTemplate, templateStartInFile } from './parser/template';
import type { SourceLoc } from './parser/template';
import { shareStylesheetLoads } from './preload-styles';
import { provenForms } from './compiler/form-imports';
import { compileSFC, deriveTag } from './compiler/codegen';
import { DEFAULT_TAG_PREFIX } from './compiler/tag-prefix';
import { withParseCache } from './compiler/parse-ts';
import { tagPrefixFor, isLibraryFile } from './library-prefix';
import { analyzeScript } from './compiler/script-analyzer';
import { validate } from './compiler/validate';
import { diagnosticUrl, DIAGNOSTICS } from './diagnostics/catalog';
import { validateStyles } from './compiler/validate-styles';
import { validateVariants } from './compiler/validate-variants';
import { validateDesign } from './compiler/validate-design';
import { checkOverlaysNotDeferred } from './compiler/validate-overlay-defer';
import { checkIconNames } from './compiler/validate-icon-names';
import { checkBooleanLiterals } from './compiler/validate-boolean-literals';
import { checkSlotlessContent } from './compiler/validate-slotless-content';
import { validateDeclarations } from './compiler/validate-declarations';
import { validateSignalMutation } from './compiler/validate-signal-mutation';
import { validateHandWrittenSignals } from './compiler/validate-hand-signals';
import { checkRemovedForms } from './language/removed-forms';
import { checkRequiredInMarkup } from './language/form-name-binding';
import { validateRunePosition } from './compiler/validate-rune-position';
import { validateScriptExports } from './compiler/script-exports';
import { validateAgentActions } from './compiler/validate-agent-actions';
import { setupRedundant } from './language/script-setup';
import { validateDynamicContent } from './compiler/dynamic-content';
import { routeLayout } from './compiler/codegen-shared';
import { locateBoundName } from './compiler/codegen-prop-names';
import { positionWarnings } from './compiler/position-warnings';
import { parseIgnores, exemptionFor, applyIgnores } from './compiler/ignores';
import { styleCssFor, parseStyleModuleId, STYLE_MODULE_PREFIX } from './compiler/codegen-styles';
import { styleOnlyUpdate, styleSwapListener, STYLE_EVENT } from './hmr-style';
import { pdfOptimizeDeps, devtoolsOptimizeDeps } from './optimize-deps';
import type { ValidationWarning } from './compiler/validate';
import { collectOrigins, mapFromOrigins, insertMapLines } from './compiler/sourcemap';
import type { SourceMapJSON } from './compiler/sourcemap';
import { PluginRunner } from './plugin-system';
import type { CompilerPlugin } from './plugin-system';
import { landingPreloadScript, scriptHash } from './landing-preload';
import { discoverPragmaticAliases, scanForStores, scanForRoutes, scanRouteFile, isScannedFile, injectStoreImports, injectComponentImports, routePreloadFiles, preloadedFiles, preloadTags, pageTags, renderedStyles, isRouterSeam, injectAfterHeadOpen, shortPath, type BundleChunk } from './plugin-utils';
import { generateRouteTable, routerSeamModule, devRouteTableModule, buildSpecifier, devSpecifier, ROUTE_TABLE_ID } from './route-table';
import { generateLoaderModule, LOADER_MODULE_PREFIX } from './loader-module';
import { writeRouteTypes, ROUTE_TYPES_FILE } from './route-types';
import type { ScannedRoute } from './plugin-utils';
import { iconChunks } from './icon-chunks';
import { ComponentResolver } from './component-resolver';
import { runtimeClassWarnings, type ClassSheets } from './class-sheet-imports';
import { importedInternals, checkInternalUses, viewParts, type ReadComponent } from './internal-components';
import { checkLazyTagsUsed } from './lazy-tags';
import { importedPartWrites } from './imported-part-writes';
import { injectSplash, type SplashOptions } from './splash';
import type { PropsLookup, BrowserTarget } from './compiler/compile-context';
import type { EnumLookup } from './compiler/validate-enums';
import type { MethodsLookup } from './compiler/validate-commands';
import type { ModelsLookup } from './compiler/validate-two-way';
import type { AlphaLookup } from './language/alpha-events';
import type { RequiredPropsLookup } from './compiler/validate-required-props';
import type { RequiredSlotsLookup } from './compiler/validate-required-slots';
import { jsQuote } from './compiler/js-literal';
import { designTargetPlugin } from './design-target';
import { hydrateEntryPlugin, type RoutePreloads } from './hydrate-entry';
import { bootImportsPlugin } from './boot-imports';
import { keyedSelectorsPlugin } from './keyed-selectors-plugin';
import { intlWarmPlugin } from './intl-warm-plugin';
import { cssReportPlugin, stylesheetSourcesPlugin, type StylesheetSources } from './css-report-plugin';
import { compileHintsPlugin } from './compile-hints-plugin';
import { PDX_PLUGIN_NAME } from './project-components';
/** The route table (`route-table.ts`): data the router reads, in dev and in a build. */
const RESOLVED_ROUTE_TABLE_ID = '\0' + ROUTE_TABLE_ID;
/**
 * The route table's door in DEV — a module `index.html` loads first, which hands the table to the
 * router as `globalThis.__pdx_route_table`.
 *
 * Without a table, dev answers 404 on every route including `/`: a page module registers itself
 * only WHEN IT IS IMPORTED, and an eager `import.meta.glob` importing them all would put every page
 * in the first chunk and defeat the code splitting `@page` promises. With it, the outlet imports
 * one page when it first shows it — the same shape a build has.
 */
const VIRTUAL_ROUTES_DEV_ID = 'virtual:pdx-routes-dev';
const RESOLVED_ROUTES_DEV_ID = '\0virtual:pdx-routes-dev';
// The devtools bootstrap. A MODULE the plugin serves, not code inlined in the page: an inline script
// added by `transformIndexHtml` never goes through Vite's import rewriting, so the bare specifier it
// carries would reach the browser verbatim — `Failed to resolve module specifier
// "@pdxui/core/devtools"`, once per page, in every consumer's console. Pointing at a virtual
// module also drops the inline `<script>` that a strict CSP rejects.
const VIRTUAL_DEVTOOLS_ID = 'virtual:pdx-devtools';
const RESOLVED_DEVTOOLS_ID = '\0virtual:pdx-devtools';

/**
 * What the `pragmatic-pdx` plugin tells the tools that read a project's Vite config, on its `api`:
 * the component folders and the tag prefix it was given (#1743).
 */
export interface PdxPluginApi {
    /** `components` as given to pdx(), relative to the Vite root or absolute. */
    components: readonly string[];
    /** The project's tag prefix. */
    prefix: string;
}

export interface PdxPluginOptions {
    /** File extensions to process. Default: ['.pdx'] */
    extensions?: string[];
    /** Compiler plugins for custom transformations. */
    plugins?: CompilerPlugin[];
    /** Minify HTML templates — strip unnecessary whitespace. Default: false (dev), true (build). */
    minify?: boolean;
    /**
     * More folders whose .pdx files are auto-importable components, relative to the Vite root or
     * absolute — scanned IN ADDITION to `src/` and `pages/`. `pdx check` and the editor read them from
     * here when the project's Vite config registers this plugin (#1743, #1746); pdx.config.ts's
     * `components` is then not read.
     */
    components?: string[];
    /** Enable DevTools overlay in dev mode. Default: true. */
    devtools?: boolean;
    /** Auto-discover @pdxui/* packages in workspace. Default: true. */
    autoAlias?: boolean;

    /**
     * Which platform features the compiled output relies on (#121). `'baseline-2026'` by default;
     * `'baseline-2024'` emits today's mechanisms where the beta's output needs a 2026 feature, for an
     * app whose users run older browsers. That target is maintained frozen — fixed, not developed —
     * and retired when `@scope` is Baseline widely available (September 2028).
     */
    target?: BrowserTarget;

    /**
     * The prefix of the app's component tags (#136): `button.pdx` → `<app-button>` by default. `pdx-`
     * is reserved for the `@pdxui/*` packages; `@tag` still names one component.
     */
    prefix?: string;

    /**
     * The routes whose chunks the built `index.html` announces with `<link rel="modulepreload">`.
     *
     * Without it a cold first screen fetches its JavaScript in three waves — the entry, then the
     * route's own chunk once the browser has run the entry and learnt of it, then that chunk's own
     * imports. Vite emits preloads for what it can see statically and a route is a dynamic import,
     * so it sees none of them; the compiler has the route table.
     *
     * `['/']` by default, because that is the URL an app is usually entered at and the one a build
     * can name without guessing. Name another for an app that lands elsewhere, or pass `[]` to
     * emit nothing. Only the named route's chunk and its STATIC imports are announced — preloading
     * every route is the barrel defect one layer up, where the first screen pays for the whole app.
     *
     * With 'matched' the inline route script chooses every hint from the current URL.
     * Generated pages already have per-page links. Their fallback keeps the default.
     * Build only: in dev there are no chunks.
     */
    preloadRoutes?: string[] | 'matched';

    /**
     * Print the design-review findings too (the `design` category of the diagnostics catalog, such
     * as PDX_EFFECT_STATE) on every compile. Off by default: they are questions for a review — `pdx
     * check --design` — and a console that repeats them on every save is a console nobody reads.
     * Defects are always printed.
     */
    design?: boolean;

    /**
     * The layout every `@page` renders in unless it declares its own — `'shell'` resolves to
     * `app-shell-layout` (a `shell/_layout.pdx`) or `app-shell` (a `shell.pdx` with a slot), as
     * `@layout 'shell'` would. A page that must stand alone, a sign-in, says `@layout 'none'`.
     *
     * Without it, an app's shell in a layout means `@layout 'shell'` on every page.
     */
    defaultLayout?: string;

    /**
     * The start-up splash `index.html` paints before any JavaScript, until the app is ready: the
     * first page shown, and whatever the app added with `splashReady()` from `@pdxui/core`.
     * Then one 200 ms fade — none under `prefers-reduced-motion`.
     *
     * On by default with the page's `<title>`; `{ title, logo, minDuration }` to say more, `false`
     * for none. Only for an app with `@page` routes: the router is what says the first page is up,
     * and a splash nothing takes away is a blank app.
     */
    splash?: SplashOptions | false;

    /**
     * Build the app to take over pages generated ahead of time (#160) instead of rendering over them.
     * Each `.pdx` is compiled to walk the markup a pre-rendered component holds, and the page
     * installs hydration — and, with `@page` routes, the outlet's adoption of the route the page
     * holds — before the app's own script runs. Off by default: an app that is not generated carries
     * none of it.
     *
     * The same in dev and in a build, so the two render alike; a page with no generated markup
     * renders as it would without the option.
     */
    hydrate?: boolean;
    /**
     * Write, beside a build, a report of the CSS rules that can match nothing in the app
     * (`pdx-css-report.json`, and its totals on the console): the rules no string of the app can
     * match, the ones kept only because a class is built from the bare `pdx-` prefix, and the places
     * that build one with what the templates give them. It removes nothing and changes no stylesheet.
     * Off by default.
     */
    cssReport?: boolean;
    /**
     * Ship a build's stylesheets without the rules no string of the app can match — a class, a custom
     * element's tag or a `data-` or `aria-` attribute that nothing in the built scripts and pages
     * writes. Only those: a rule kept because a class is built from the bare `pdx-` prefix stays. An
     * app that writes names where no script says them (HTML a server sends, content an editor holds, a
     * class that comes with the data) declares them in `keep`: a name, a start (`'cms-*'`) or a
     * pattern. A build only; off by default.
     */
    removeDeadCss?: boolean | { keep?: readonly (string | RegExp)[] };
    /**
     * Mark the scripts a page runs as it starts — the entry, each route's chunk and what those import
     * statically — with V8's explicit compile hint, `//# allFunctionsCalledOnLoad`: Chrome 136 and
     * later compile their functions ahead and off the main thread; to every other engine it is a
     * comment. A chunk reached only by a dynamic import (a part loaded on demand, a `@defer` block) is
     * not marked. A build only. On by default; `false` leaves the scripts as the minifier wrote them.
     */
    compileHints?: boolean;
}

/** Resolve part declarations for both the standalone validation and generation passes of one file. */
export function partDependencies(script: string, filename: string) {
    const files = new Map<string, string | null>();
    const readComponent = (path: string) => {
        if (!files.has(path)) {
            try { files.set(path, readFileSync(path, 'utf8')); }
            catch { files.set(path, null); }
        }
        return files.get(path)!;
    };
    return {
        readComponent,
        viewParts: viewParts(script, filename, readComponent),
        importedPartWrites: importedPartWrites(script, filename, readComponent),
    };
}

/**
 * Vite plugin for .pdx Single File Components.
 *
 * Usage in vite.config.ts:
 *   import { pdx } from '@pdxui/compiler';
 *   export default defineConfig({ plugins: [pdx()] });
 *
 * Two plugins, which Vite takes as one entry of `plugins`: the compiler, and the one that gives
 * `@pdxui/design`'s stylesheets the form of the target (./design-target, #156).
 */
export function pdx(options?: PdxPluginOptions): Plugin[] {
    const extensions = options?.extensions ?? ['.pdx', '.pdx.ts'];
    const compilerPlugins = options?.plugins ?? [];
    const shouldMinify = options?.minify; // undefined = auto (dev: false, build: true)
    const componentDirs = options?.components ?? [];
    const devtools = options?.devtools ?? true;
    const autoAlias = options?.autoAlias ?? true;
    const preloadRoutes = options?.preloadRoutes ?? ['/'];
    const design = options?.design ?? false;
    const defaultLayout = options?.defaultLayout;
    const splash = options?.splash === false ? null : (options?.splash ?? {});
    const target = options?.target ?? 'baseline-2026';
    const prefix = options?.prefix ?? DEFAULT_TAG_PREFIX;
    const hydrate = options?.hydrate ?? false;
    /** The preloads a build wrote, and each route's: what a generated page swaps (#160). */
    let routePreloads: RoutePreloads | null = null;
    let isDevMode = false;
    // Vite's `base`, for the preload hrefs: an app served under a sub-path has to name its chunks
    // the way the browser will ask for them.
    let viteBase = '/';
    let groupIcons = false;
    // Vite's logger, for what a build reports: the landing preload's CSP hash.
    let viteLogger: { info(msg: string): void } | undefined;
    // The root Vite resolved for this build. Set in configResolved, read by the @page/@store scan.
    let viteRoot: string | undefined;
    // Dev only: the @pdxui package directories the auto-alias points at, which the dev server
    // must be allowed to read. Found in `config`, added to Vite's `fs.allow` in `configResolved`.
    let aliasDirs: string[] = [];

    // Store registry: tracks @store declarations for auto-import
    const storeRegistry = new Map<string, string>(); // storeName → filePath
    // Route registry: tracks @page declarations for the route table
    const scannedRoutes: ScannedRoute[] = [];
    // Component resolver: auto-import for <pdx-*> tags in templates
    const componentResolver = new ComponentResolver();
    // Tag registry: detects collisions between .pdx files that derive the same CE tag
    const tagRegistry = new Map<string, string>(); // tag → first filePath
    // Development: the source each .pdx module was last compiled from, which a save is compared with
    // to tell a style-only change (#246).
    const compiledSources = new Map<string, string>(); // module id → source

    /**
     * Scan the routes again and rewrite `.pdx/routes.d.ts` if they changed (#150): the dev server's
     * answer to a page saved, added or stripped of its `@page`. Only the types are refreshed here; the
     * route table is scanned again when a page file is added or deleted (`configureServer`, #1877).
     */
    /**
     * The routes `.pdx/routes.d.ts` is written from while the server runs: the whole tree scanned once,
     * then kept by file. A saved page re-reads that page only (#961): the whole scan took ~80 ms of the
     * showcase's ~95 ms between a save and the update the page receives, on every save of a page.
     */
    let typedRoutes: ScannedRoute[] | null = null;
    const ROUTE_DIRS = ['src', 'pages'];

    function refreshRouteTypes(changed?: string): void {
        const root = viteRoot ?? process.cwd();
        const knowsTag = (tag: string) => componentResolver.has(tag);
        if (changed === undefined || typedRoutes === null) {
            typedRoutes = [];
            for (const sub of ROUTE_DIRS) scanForRoutes(resolve(root, sub), typedRoutes, knowsTag, defaultLayout, prefix);
        } else {
            typedRoutes = typedRoutes.filter((r) => r.file !== changed);
            if (ROUTE_DIRS.some((sub) => isScannedFile(resolve(root, sub), changed)) && existsSync(changed)) {
                // A file the analyser cannot read declares no route, as in the whole scan; said, since a
                // save in the middle of an edit is where it happens, and its compile reports the rest.
                try {
                    scanRouteFile(changed, typedRoutes, knowsTag, defaultLayout, prefix);
                } catch (err) {
                    console.warn(`[pdx] route types: ${shortPath(changed)} was not read (${err instanceof Error ? err.message : String(err)}); its routes are left out until it is saved again`);
                }
            }
        }
        // An app with no route has no types file; one whose last page was deleted (#1877) has one that
        // still names it, and is rewritten empty.
        if (typedRoutes.length > 0 || existsSync(resolve(root, ROUTE_TYPES_FILE))) writeRouteTypes(root, typedRoutes.map((r) => r.path));
    }

    /**
     * The route table the dev server serves, scanned again (#1877, #1957): it is built at `buildStart`,
     * once, so a page created, deleted or moved to another `@page` path while the server runs was
     * missing from it, left in it or found at its old path. Its module is invalidated, so the reload
     * that follows imports the new one.
     */
    function rescanRouteTable(server: ViteDevServer): void {
        const root = viteRoot ?? process.cwd();
        scannedRoutes.length = 0;
        for (const sub of ROUTE_DIRS) scanForRoutes(resolve(root, sub), scannedRoutes, (tag) => componentResolver.has(tag), defaultLayout, prefix);
        for (const mod of server.moduleGraph.idToModuleMap.values()) {
            if (mod.id === RESOLVED_ROUTE_TABLE_ID) server.moduleGraph.invalidateModule(mod);
        }
    }

    const main: Plugin = {
        name: PDX_PLUGIN_NAME,
        enforce: 'pre',
        // Where this plugin finds the project's components, for `pdx check` and the editor (#1743,
        // #1746): a project whose Vite config registers pdx() is built by it, so they resolve tags from
        // the same place (project-components.ts).
        api: { components: componentDirs, prefix } satisfies PdxPluginApi,

        // Auto-configure @pdxui/* aliases and .pdx.ts handling
        config(userConfig: UserConfig, { command }: { command: string }) {
            const result: Partial<UserConfig> = {};
            const isBuild = command === 'build';
            isDevMode = !isBuild;

            // Auto-alias @pdxui/* packages from workspace
            let coreAliased = false;
            const appRoot = resolve(userConfig.root ?? process.cwd());
            let pdf = pdfOptimizeDeps(appRoot);
            if (autoAlias) {
                const aliases = discoverPragmaticAliases();
                coreAliased = '@pdxui/core' in aliases;
                if (Object.keys(aliases).length > 0) {
                    result.resolve = {
                        alias: aliases,
                        // Build mode needs explicit extensions for source-level resolution
                        ...(isBuild && {
                            extensions: ['.pdx', '.pdx.ts', '.ts', '.js', '.mjs', '.json'],
                        }),
                    };
                    // Dev: the package directories are added to Vite's own `fs.allow` in
                    // configResolved, not returned here — see there.
                    if (!isBuild) {
                        aliasDirs = Object.values(aliases).map(p => dirname(p));
                        if (!pdf.include.length && aliases['@pdxui/pdf/pdfjs']) {
                            pdf = pdfOptimizeDeps(appRoot, aliases['@pdxui/pdf/pdfjs']);
                            if (pdf.alias) aliases['pdfjs-dist'] = pdf.alias;
                        }
                    }
                }
            }

            // Build mode treeshake: handled per-module via transform() return value
            // (moduleSideEffects: true) — no global treeshake override needed.

            // Modern clients preload modules natively. Keep Vite's dependency
            // discovery and CSS preloads, and respect explicit app configuration.
            const build = userConfig.build;
            if (isBuild && target === 'baseline-2026' && !build?.lib && !build?.ssr &&
                build?.modulePreload === undefined && build?.polyfillModulePreload === undefined) {
                result.build = { modulePreload: { polyfill: false } };
            }

            // The target, for core (#156): under baseline-2026 the design CSS reads the behaviour
            // tokens through style queries, and setTheme stops mirroring them as attributes.
            result.define = { __PDX_TARGET__: JSON.stringify(target) };

            // Exclude .pdx.ts from esbuild dep optimization (rune syntax breaks esbuild); and what
            // @pdxui/pdf's worker needs of the dev server, without the app saying it (#1714); and the
            // devtools the plugin injects, which the dependency scan cannot see (#1957).
            const devtoolsDeps = isBuild ? [] : devtoolsOptimizeDeps(appRoot, devtools, coreAliased);
            result.optimizeDeps = {
                include: [...pdf.include, ...devtoolsDeps],
                exclude: ['*.pdx.ts', ...pdf.exclude],
                esbuildOptions: {
                    loader: { '.pdx.ts': 'text' },
                },
            };

            return Object.keys(result).length > 0 ? result : undefined;
        },

        configResolved(resolved: { build?: UserConfig['build']; root: string; base?: string; server: { fs: { allow: string[] } }; logger?: { info(msg: string): void } }) {
            viteBase = resolved.base ?? '/';
            groupIcons = !isDevMode && !resolved.build?.lib && !resolved.build?.ssr;
            viteLogger = resolved.logger;
            viteRoot = resolved.root;
            // Dev: let the server read the @pdxui packages, IN ADDITION to what Vite allows.
            // An `allow` returned from `config` REPLACES Vite's default — the workspace root of
            // `root` — and naming the cwd instead, with cwd ≠ root (`vite --root app`, a task
            // runner, the createServer API) the app's own files could not be loaded at all.
            // Vite reads this array when it checks a path, so extending the resolved one keeps its
            // default, and whatever the user configured, as they are. The cwd stays allowed.
            if (aliasDirs.length > 0) {
                const allow = resolved.server.fs.allow;
                for (const dir of [...aliasDirs, process.cwd()]) {
                    const d = resolve(dir).replace(/\\/g, '/');
                    if (!allow.includes(d)) allow.push(d);
                }
            }
        },

        // Leave user-defined splitting, library output and single-file builds alone.
        outputOptions(output) {
            if (!groupIcons || output.manualChunks || output.preserveModules || output.inlineDynamicImports
                || output.file || (output.format && output.format !== 'es')) return;
            // Vite already preloads the complete import graph for matched routes.
            // Avoid repeating those imports in every page. Respect explicit Rollup policy.
            if (preloadRoutes === 'matched' && output.hoistTransitiveImports === undefined) {
                return { ...output, manualChunks: iconChunks(), hoistTransitiveImports: false };
            }
            return { ...output, manualChunks: iconChunks() };
        },

        // Pre-scan for @store and @page declarations at build start
        // Clear previous state to avoid stale data on re-builds / HMR
        buildStart() {
            storeRegistry.clear();
            tagRegistry.clear();
            scannedRoutes.length = 0;
            // Scan only src/ and pages/ to avoid traversing the entire monorepo.
            //
            // The ROOT VITE RESOLVED, not process.cwd(). They are the same when `vite build` is run
            // from the app directory and different every other time — `vite build --root app`, a
            // task runner invoking the API, a build launched from the repo root. Scanning the cwd
            // would find no `@page`, and the route table would come out empty: an app with no
            // routes, since the router reads them from that table.
            const root = viteRoot ?? process.cwd();
            // Build component auto-import registry (resolve @pdxui/ui from the app's
            // node_modules when consumed as a package, or the packages/ui sibling in the monorepo).
            // Prefer the custom-elements.json manifest (authoritative tags + prop enums); fall back
            // to scanning package.json exports when an older ui build ships no manifest.
            if (!componentResolver.registerUiManifest(root)) {
                componentResolver.registerUiPackage(root);
            }
            // The design package's class → stylesheet map, from the same root (#1564): the sheets of
            // the CSS-only classes a template uses are imported as its tags' modules are.
            componentResolver.registerClassSheets(root);
            // From the same root as the stores and routes below, as the watcher does — the cwd finds
            // nothing to auto-import when it is not Vite's root.
            //
            // BEFORE the route scan, and that order is load-bearing: `@layout 'admin'` resolves to
            // `app-admin-layout` or to `app-admin` depending on which of the two the project has,
            // and a scan that runs first can only guess. Nothing here reads routes.
            componentResolver.registerProjectComponents(root, componentDirs, prefix);

            for (const sub of ['src', 'pages']) {
                const dir = resolve(root, sub);
                scanForStores(dir, storeRegistry);
                scanForRoutes(dir, scannedRoutes, (tag) => componentResolver.has(tag), defaultLayout, prefix);
            }
            // The routes as types (#150), for navigate() and <pdx-link>: an app with no route has none.
            if (scannedRoutes.length > 0) writeRouteTypes(root, scannedRoutes.map((r) => r.path));
            // What a saved page updates by its file, from here on (#961).
            typedRoutes = [...scannedRoutes];

            // Tag collisions found by the SCAN are reported here, through Rollup's warning channel,
            // so they carry a code and reach whatever is consuming the build — not only a terminal.
            // They cannot be left to the PDX_TAG_COLLISION thrown in `transform`: that one sees
            // only the files the build compiles, and the losing file is unreachable by auto-import
            // precisely because it lost.
            for (const c of componentResolver.collisions) {
                this.warn({ code: c.code, message: `${c.message}\n  Hint: ${c.hint}` });
            }
            // A .pdx has one render path, in dev and in a build (#107): the option selects nothing. It
            // has left the options' type (#121), so a typed config no longer compiles with it; an
            // untyped one still passes it, and is told.
            const inlineBindings = (options as { inlineBindings?: unknown } | undefined)?.inlineBindings;
            if (inlineBindings !== undefined) {
                this.warn({
                    code: 'PDX_INLINE_BINDINGS_IGNORED',
                    message: `pdx({ inlineBindings: ${String(inlineBindings)} }): the option no longer selects a render path; remove it.`,
                });
            }
        },

        resolveId(id: string, importer?: string) {
            // Dynamic imports in a hoisted loader still belong to its page.
            // Let Vite resolve them there, including plugin aliases and queries.
            if (id.startsWith('.') && importer?.startsWith('\0' + LOADER_MODULE_PREFIX)) {
                const tag = importer.slice(1 + LOADER_MODULE_PREFIX.length);
                const route = scannedRoutes.find(r => r.tag === tag && r.loader);
                if (route) return this.resolve(id, route.file, { skipSelf: true });
            }
            if (id === ROUTE_TABLE_ID) return RESOLVED_ROUTE_TABLE_ID;
            if (id === VIRTUAL_ROUTES_DEV_ID) return RESOLVED_ROUTES_DEV_ID;
            if (id === VIRTUAL_DEVTOOLS_ID) return RESOLVED_DEVTOOLS_ID;
            // A component's `<style scoped>` block, as a real stylesheet. The id keeps
            // its `.css` ending through the `\0` prefix, which is what makes Vite run its CSS
            // pipeline on what `load` returns instead of treating it as a JS module.
            if (id.startsWith(STYLE_MODULE_PREFIX)) return '\0' + id;
            // A page's `@loader` in a module of its own, named after the page's tag (#119).
            if (id.startsWith(LOADER_MODULE_PREFIX)) return '\0' + id;
        },
        load(id: string) {
            if (id === RESOLVED_ROUTE_TABLE_ID) {
                // The two producers differ only in how a page's module is named.
                return generateRouteTable(scannedRoutes,
                    isDevMode ? devSpecifier(viteRoot ?? process.cwd()) : buildSpecifier, { devtools: isDevMode });
            }
            if (id === RESOLVED_ROUTES_DEV_ID) return devRouteTableModule();
            if (id.startsWith('\0' + LOADER_MODULE_PREFIX)) {
                // The page is found in the scan, by the tag the table named it by; its source is read
                // again, so an edit to the loader reaches this module as it reaches the page's.
                const tag = id.slice(1 + LOADER_MODULE_PREFIX.length);
                const route = scannedRoutes.find(r => r.tag === tag && r.loader);
                if (!route?.loader) return 'export default null;\n';
                this.addWatchFile(route.file);
                return generateLoaderModule(readFileSync(route.file, 'utf-8'), route.file, route.loader);
            }
            if (id.startsWith('\0' + STYLE_MODULE_PREFIX)) {
                // The source file and the block index are in the id, read back by the inverse of
                // the function that wrote it; the CSS is produced by the SAME function the dev-mode
                // injection uses, so the two modes cannot scope or minify a block differently.
                const styleModule = parseStyleModuleId(id.slice(1));
                if (!styleModule) return null;
                const { file, index } = styleModule;
                try {
                    // A block's `src=` resolved as the transform resolves it: re-reading the .pdx alone
                    // gave a `<style src>` block no content, and the build shipped it empty (#205).
                    const descriptor = parseSFC(readFileSync(file, 'utf-8'));
                    const resolver = projectFileResolver(normalize(viteRoot ?? process.cwd()));
                    for (const style of descriptor.styles ?? (descriptor.style ? [descriptor.style] : [])) {
                        if (style.src) style.content = resolver(style.src, file);
                    }
                    // And the template's: whether it writes anything inside a component's tag decides
                    // the scope's form (#511), and must be read from what the transform compiled.
                    if (descriptor.template?.src) descriptor.template.content = resolver(descriptor.template.src, file);
                    return styleCssFor(descriptor, file, index, true, target);
                } catch {
                    // A file that moved between the transform and this load: an empty stylesheet is
                    // wrong, but it is not a build that fails for a reason nobody can read.
                    this.warn(`[pdx] could not read the styles of ${file} — the component ships unstyled`);
                    return '';
                }
            }
            if (id === RESOLVED_DEVTOOLS_ID) {
                // Resolved through Vite like any other import, so `@pdxui/core/devtools` is
                // rewritten to a real URL before the browser ever sees it.
                return `import { initDevTools } from '@pdxui/core/devtools';\ninitDevTools();\n`;
            }
            // The router's seam: the module that holds the route table, `route-table` in the
            // router's `src/` or in its published `dist/` (#1994). In a production build this hook
            // answers for that file with its own source and the route table installed after it,
            // so the table is in place before anything that imports the module can ask for it.
            // Dev gets the table through `index.html` instead.
            //
            // Matched on the path rather than on a bare specifier because by the time `load` runs
            // Vite has already resolved it to a file.
            //
            // `moduleSideEffects: true` because the package declares the module free of side
            // effects, and it was. Installed, the table IS its effect, and without the flag Rollup
            // may drop the call — a production app with an empty route table.
            if (!isDevMode && isRouterSeam(id)) {
                return { code: routerSeamModule(readFileSync(id.split('?')[0], 'utf-8')), moduleSideEffects: true };
            }
        },

        // Inject DevTools overlay — DEV ONLY (never in production builds: it exposes diagnostics
        // and injects an inline script that breaks strict CSP).
        transformIndexHtml(html: string, ctx?: { bundle?: Record<string, BundleChunk> }) {
            // Idempotent by CONTENT, not by a flag. Vite calls `transformIndexHtml` more than once
            // per dev server: a plugin-lifetime boolean would be consumed by the first call, and the
            // page that actually reaches the browser — a later call — would come back without the
            // script: devtools that never initialise, and an injected-import error that appears only
            // sometimes.
            // The route table FIRST, and in the head: module scripts run in document order, and the
            // outlet boots the router from the shell the app imports in its own script. A table
            // seeded after that is a table the first navigation never sees.
            if (isDevMode && scannedRoutes.length > 0 && !html.includes(VIRTUAL_ROUTES_DEV_ID)) {
                const url = '/@id/' + RESOLVED_ROUTES_DEV_ID.replace('\0', '__x00__');
                const tag = `<script type="module" src="${url}"></script>`;
                html = html.includes('</head>')
                    ? html.replace('</head>', `${tag}\n</head>`)
                    : tag + html;
            }
            // A production build announces the first screen's chunks, which the browser would
            // otherwise learn about only after running the entry — one round-trip later, and two for
            // what those chunks import. `ctx.bundle` exists only in a build, which is also the only
            // place the file names exist.
            if (!isDevMode && ctx?.bundle && preloadRoutes.length > 0) {
                const paths = preloadRoutes === 'matched' ? (hydrate ? ['/'] : []) : preloadRoutes;
                const landing = routePreloadFiles(ctx.bundle, scannedRoutes, paths);
                const named = preloadedFiles(html, viteBase);
                const tags = preloadTags(landing, viteBase, named);
                // In the head, before the entry's own script: the browser starts them together
                // rather than after it.
                if (tags) html = html.replace('</head>', `${tags}\n</head>`);
                // Any other address preloads its own route from an inline script (#1975). Not on a
                // generated page, which names its route's files itself (`routePreloads` below).
                const script = hydrate ? '' : landingPreloadScript(ctx.bundle, scannedRoutes, new Set([...named, ...landing]), viteBase);
                if (script && !html.includes(script)) {
                    // At the end of the head, after the entry's script: the browser has asked for the
                    // entry before the route's files queue up beside it. Measured on the showcase, slow
                    // 4G, cold: /tickets 2240 → 2064 ms on HTTP/2 and 3452 → 3368 on HTTP/1.1, /customers
                    // 2116 → 1932 and 3020 → 2904; `/` unchanged on HTTP/2, +20 ms on HTTP/1.1 for the
                    // ~10 KB of table the page carries.
                    // And after the page's stylesheet, which holds a classic inline script until it is
                    // in. Before it the route's files shared its bandwidth and the first paint, which
                    // waits for it, came later: 828 ms against 484 on `/` over HTTP/1.1, and 740 to
                    // 1500 ms against 470 to 500 over HTTP/2 on the four routes `first-paint-http2.spec.ts`
                    // times, whose LCP was 1956, 1400 and 1848 ms here against 2084, 1644 and 1944 there
                    // (`/`: 1040 against 980). Over HTTP/1.1 the LCP is 64 to 104 ms later for it.
                    // A function, not a string: in a replacement string `$'` is the text after the match,
                    // and the script's regex holds `')$')` — the page's rest went inside the script.
                    html = html.replace('</head>', () => `<script>${script}</script>\n</head>`);
                    viteLogger?.info(`[pdx] the landing route's preload is an inline script; a CSP allows it with script-src ${scriptHash(script)}`);
                }
                // A generated page is its own route's first screen (#160): `pdx build --ssg` swaps these
                // tags for that route's (`hydrateEntryPlugin`'s `api`), its stylesheets inline, since
                // the page paints the route's content at once (#966).
                if (hydrate) {
                    const bundle = ctx.bundle;
                    const files = new Map(scannedRoutes.map(r => [r.path, routePreloadFiles(bundle, scannedRoutes, [r.path])]));
                    routePreloads = {
                        landing: tags,
                        routes: new Map([...files].map(([path, assets]) => [path, pageTags(bundle, assets, viteBase, named)])),
                        styles: renderedStyles(bundle, tagRegistry, files, viteBase, named),
                    };
                }
            }
            // The splash, in dev as in a build: a cold load is a cold load either way.
            if (splash && scannedRoutes.length > 0) html = injectSplash(html, splash);
            if (devtools && isDevMode && !html.includes(VIRTUAL_DEVTOOLS_ID)) {
                // `/@id/` + the RESOLVED id, with the leading NUL written `__x00__`: that is how Vite
                // addresses a virtual module from a URL. Pointing at the bare id instead makes the tag
                // disappear from the served HTML altogether — no error, no devtools, and a clean
                // console that looks exactly like a fix.
                const url = '/@id/' + RESOLVED_DEVTOOLS_ID.replace('\0', '__x00__');
                // FIRST in the head, before the app's own script: module scripts run in document order,
                // and the devtools raise the telemetry level that makes the inspector record a signal
                // as it is created. Injected before </body> they would run after the app has built every
                // signal, and the Signals tab would be empty.
                const tag = `<script type="module" src="${url}"></script>`;
                return injectAfterHeadOpen(html, tag);
            }
            return html;
        },

        transform(code: string, id: string, transformOptions?: { ssr?: boolean }) {
            if (id === '\0vite/preload-helper.js' && !transformOptions?.ssr) {
                const patched = shareStylesheetLoads(code);
                return patched ? { code: patched, map: null } : null;
            }
            if (!extensions.some(ext => id.endsWith(ext))) return null;
            // Vite loads the module for the server (#160): compiled to render to a string.
            const ssr = transformOptions?.ssr === true;

            // A blank source is never a component, and compiling it is worse than refusing it:
            // `compile('')` produces a module that REGISTERS the tag and renders an empty <div>, so
            // `customElements.get()` answers true and the page comes up missing a piece with every
            // signal saying it is fine.
            //
            // The usual cause is a write still in flight — the editor truncated the file and had not
            // written it back when Vite read it — so the disk is asked ONCE before giving up. That is
            // the whole remedy for the in-flight case: no timer, no retry loop, just the current
            // bytes. If the disk agrees the file is blank, it is a real mistake and says so.
            if (code.trim() === '') {
                let onDisk = '';
                try { onDisk = readFileSync(id.split('?')[0], 'utf-8'); } catch { /* gone or virtual → blank */ }
                if (onDisk.trim() === '') {
                    throw new Error(
                        `PDX_EMPTY_SOURCE: ${basename(id)} is empty.
` +
                        `  File: ${id}
` +
                        `  A .pdx with no template and no script compiles to a component that registers and renders nothing,
` +
                        `  which is indistinguishable from a working one. If the file was just saved, save it again: this is
` +
                        `  what a read of a half-written file looks like.`
                    );
                }
                code = onDisk;
            }

            try {
                // Vite's root, not the cwd: with cwd ≠ root a template inside the app would be refused as
                // "outside the project root", and one outside it but under the cwd let in.
                const projectRoot = normalize(viteRoot ?? process.cwd());
                const resolver = projectFileResolver(projectRoot);
                // Determine minify: explicit option wins, otherwise auto-detect from build mode
                const minify = shouldMinify !== undefined ? shouldMinify : !isDevMode;
                const result = compile(code, id, compilerPlugins, resolver, {
                    // A library's file is not the app's to fix: its findings stay in the result, and its
                    // own gate prints them (#1503).
                    minify, componentDirs, production: !isDevMode, logWarnings: !isLibraryFile(id, projectRoot), logDesign: design, target, ssr,
                    // A @pdxui package's .pdx keeps its pdx- tag; the app's own take the app's (#1009).
                    prefix: tagPrefixFor(id, prefix, projectRoot),
                    // The client's copy takes over the markup; the server's writes it.
                    hydrate: hydrate && !ssr,
                    // The file a runtime error names, as the app knows it.
                    sourceFile: isDevMode ? relative(projectRoot, normalize(id)).replace(/\\/g, '/') : undefined,
                    defaultLayout,
                    propsOf: (tag) => componentResolver.propsOf(tag),
                    attributesOf: (tag) => componentResolver.attributesOf(tag),
                    iconNames: componentResolver.iconNames(),
                    iconPropsOf: (tag) => componentResolver.iconPropsOf(tag),
                    enumValues: (tag, prop) => componentResolver.enumValues(tag, prop),
                    booleanPropsOf: (tag) => componentResolver.booleanPropsOf(tag),
                    slotlessTags: componentResolver.slotlessTags(),
                    methodsOf: (tag) => componentResolver.methodsOf(tag),
                    modelsOf: (tag) => componentResolver.modelsOf(tag),
                    alphaOf: (tag) => componentResolver.alphaOf(tag),
                    requiredPropsOf: (tag) => componentResolver.requiredPropsOf(tag),
                    requiredSlotsOf: (tag) => componentResolver.requiredSlotsOf(tag),
                    readComponent: (file) => { try { return readFileSync(file, 'utf-8'); } catch { return null; } },
                    internalFileOf: (tag) => componentResolver.internalFileOf(tag),
                    eventHeardAbove: (event, tag) => componentResolver.eventHeardAbove(event, tag),
                    importPathOf: (tag) => componentResolver.resolve(tag)?.importPath ?? null,
                    basicFormPathOf: (tag) => componentResolver.resolve(tag)?.basicFormPath ?? null,
                    formControlsOf: (type) => componentResolver.formControlsOf(type) ?? null,
                    inlineEditorsOf: (type) => componentResolver.inlineEditorsOf(type) ?? null,
                    classSheets: componentResolver.classSheets ?? undefined,
                });
                let output = result.code;
                // The imports below go in after the map was made: it moves with them.
                let map = result.map;
                const shiftMap = (line: number, count: number) => { map = insertMapLines(map, line, count); };

                // Track @store declarations for auto-import
                const storeMatch = code.match(/@store\s+(\w+)/);
                if (storeMatch) {
                    const storeName = storeMatch[1];
                    storeRegistry.set(storeName, id);
                }

                // Auto-import: detect useXxx() calls without matching import
                output = injectStoreImports(output, id, storeRegistry, shiftMap);

                // Auto-import: detect <pdx-*> tags and inject component imports
                // Pass resolved template for <template src="..."> external templates
                output = injectComponentImports(output, id, code, componentResolver, result.resolvedTemplate, shiftMap, result.internalTags, result.lazyTags, result.basicForms, result.formControls);

                // Tag collision detection: two .pdx files must not derive the same CE tag
                // Match: the tag the module defines with either registration helper. Groups: [1]=the tag
                const tagMatch = output.match(/\b(?:defineComponent|__view)\('([\w-]+)'/);
                if (tagMatch) {
                    const tag = tagMatch[1];
                    const existingFile = tagRegistry.get(tag);
                    if (existingFile && existingFile !== id) {
                        throw new Error(
                            `PDX_TAG_COLLISION: "${tag}" is already registered by "${shortPath(existingFile)}".\n` +
                            `  Conflicting file: ${shortPath(id)}\n` +
                            `  Fix: add @tag '${prefix}-unique-name'; in one of the files to disambiguate.`
                        );
                    }
                    tagRegistry.set(tag, id);
                }

                // HMR: inject hot module replacement for dev mode, and keep the source this module
                // was compiled from, which a save is compared with (#246).
                // Not for the server's copy of the module: it is rendered, never hot-replaced, and the
                // source a save is compared with is the client's.
                if (isDevMode && !ssr) {
                    if (tagMatch) output = injectHMR(output, tagMatch[1]);
                    else output = injectStoreHMR(output);
                    compiledSources.set(id, code);
                }

                // Registration is an observable top-level call, including for a
                // side-effect-only import. Allow Rollup to prune dead code inside
                // the module, in particular warnings guarded by core's DEV.
                // SourceMapJSON.sourcesContent is (string|null)[]; Vite's SourceMapInput
                // wants string[]. Genuine framework-boundary impedance — Vite accepts it.
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                return { code: output, map: map as any, moduleSideEffects: true };
            } catch (e: unknown) {
                this.error(`[pdx] ${id}: ${(e as Error).message}`);
            }
        },

        /**
         * Notice a `.pdx` that did not exist when the map was built.
         *
         * `ComponentResolver` scans the project once, at `buildStart`, and auto-import consults that
         * map. A component created while the server runs would otherwise be unknown: its tag resolves
         * to nothing, the element upgrades to nothing, and it renders EMPTY — no error, no warning,
         * nothing in the console. `vite build` is not affected, so the thing you are debugging would
         * not exist in the artefact you ship.
         *
         * `handleHotUpdate` cannot serve here: it fires for files in the module graph, and a file
         * that has just been created is in nobody's graph. The watcher's `add` is the event.
         */
        configureServer(server: ViteDevServer) {
            /** The route table scanned again, for a page created or deleted: see `rescanRouteTable`. */
            const rescanRoutes = (): void => rescanRouteTable(server);
            // Every module that uses a tag that came or went was transformed with or without its
            // import, so patching one module would leave the rest stale. Drop the compiled .pdx modules
            // and reload: adding or deleting a component is rare, and a correct page beats a cheap update.
            const reloadAll = (why: string): void => {
                for (const mod of server.moduleGraph.idToModuleMap.values()) {
                    if (mod.id && extensions.some(ext => mod.id!.endsWith(ext))) {
                        server.moduleGraph.invalidateModule(mod);
                    }
                }
                server.ws.send({ type: 'full-reload' });
                // Said out loud: a silent reload is the problem this exists to avoid.
                console.log(`[pdx] ${why}`);
            };

            server.watcher.on('add', (file: string) => {
                if (!extensions.some(ext => file.endsWith(ext))) return;
                refreshRouteTypes();

                const root = viteRoot ?? process.cwd();
                const before = componentResolver.size;
                componentResolver.registerProjectComponents(root, componentDirs, prefix);
                if (componentResolver.size === before) return;   // nothing new to tell anyone about
                rescanRoutes();
                reloadAll(`new component ${basename(file)} — reloading so its tag resolves`);
            });

            server.watcher.on('unlink', (file: string) => {
                if (!extensions.some(ext => file.endsWith(ext))) return;
                // The tag the deleted file defined is free again (#1957): left in the registry, a new
                // file with that tag failed PDX_TAG_COLLISION against a file that no longer exists.
                const gone = file.replace(/\\/g, '/');
                for (const [tag, owner] of tagRegistry) if (owner === gone) tagRegistry.delete(tag);
                if (!componentResolver.forgetProjectFile(file)) return;   // not one of ours
                // A file that lost a tag collision to the deleted one takes the tag now.
                componentResolver.registerProjectComponents(viteRoot ?? process.cwd(), componentDirs, prefix);
                refreshRouteTypes(file.replace(/\\/g, '/'));
                rescanRoutes();
                reloadAll(`${basename(file)} deleted — reloading without it`);
            });
        },

        async handleHotUpdate(ctx) {
            if (extensions.some(ext => ctx.file.endsWith(ext))) {
                // A route changed (#150): `.pdx/routes.d.ts` follows, while the server runs. Read the
                // saved text, not the module: a page that has just lost its `@page` changes the routes too.
                const file = ctx.file.replace(/\\/g, '/');
                if (/^[ \t]*@page[ \t]/m.test(await ctx.read()) || scannedRoutes.some((r) => r.file === file)
                    || typedRoutes?.some((r) => r.file === file)) {
                    refreshRouteTypes(file);
                    // The route table the server serves follows too (#1957), when this file's routes
                    // changed: a page whose `@page` path moved kept answering at the old path until a
                    // restart. The table is imported by the router at start, so the page reloads; a
                    // save that keeps the paths stays a hot update.
                    const pathsOf = (routes: readonly ScannedRoute[] | null) =>
                        (routes ?? []).filter((r) => r.file === file).map((r) => r.path).join('\n');
                    if (pathsOf(scannedRoutes) !== pathsOf(typedRoutes)) {
                        rescanRouteTable(ctx.server);
                        ctx.server.ws.send({ type: 'full-reload' });
                        console.log(`[pdx] ${basename(file)}'s @page changed — reloading with the new route table`);
                        return [];
                    }
                }
                const mod = ctx.server.moduleGraph.getModuleById(ctx.file);
                if (mod) {
                    ctx.server.moduleGraph.invalidateModule(mod);
                    // A save that changes only style blocks (#246): rewrite the style elements in the
                    // page and run no module update, so nothing re-renders. The module stays
                    // invalidated above, so a reload compiles the new CSS.
                    const id = mod.id ?? ctx.file;
                    const before = compiledSources.get(id);
                    if (before !== undefined) {
                        const next = await ctx.read();
                        const swaps = styleOnlyUpdate(before, next, id, target);
                        if (swaps) {
                            compiledSources.set(id, next);
                            if (swaps.length > 0) ctx.server.ws.send({ type: 'custom', event: STYLE_EVENT, data: { styles: swaps } });
                            return [];
                        }
                    }
                    // Let Vite's default HMR handle the update.
                    // The injected import.meta.hot.accept() in each module will:
                    //   1. Save signal state
                    //   2. Swap prototypes on the registered CE class
                    //   3. Re-render all live instances
                    //   4. Restore signal state
                    return;
                }
            }
        },
    };
    // The boot modules (#1246): the theme for an app that imports the design system's themes, the splash for a page
    // that has one — the same condition `transformIndexHtml` above writes it by.
    const boot = bootImportsPlugin(() => splash !== null && scannedRoutes.length > 0);
    // Selectors with no key written as lists that have one, on the app's stylesheets.
    const keyed = keyedSelectorsPlugin();
    // The browser's formatting data, asked for at idle by the entry of an app that formats.
    const intl = intlWarmPlugin();
    // After the stylesheets are keyed: the report reads what the app ships.
    const stylesheets: StylesheetSources = new Map();
    const report = options?.cssReport || options?.removeDeadCss
        ? [
            ...(options.removeDeadCss ? [stylesheetSourcesPlugin(stylesheets)] : []),
            cssReportPlugin(() => componentResolver.classProducers(), { report: options.cssReport === true, remove: options.removeDeadCss }, stylesheets),
        ]
        : [];
    // The scripts that run as a page starts, marked for the browser to compile ahead.
    const hints = options?.compileHints === false
        ? []
        : [compileHintsPlugin(() => scannedRoutes.flatMap((route) => route.file ? [route.file] : []))];
    return hydrate
        ? [main, designTargetPlugin(target), boot, keyed, intl, ...report, ...hints, hydrateEntryPlugin(() => scannedRoutes.length > 0, () => routePreloads)]
        : [main, designTargetPlugin(target), boot, keyed, intl, ...report, ...hints];
}

/** Result of compiling a .pdx file. */
/** The slice of Vite's dev server this plugin touches. Declared rather than imported: the compiler
 *  does not depend on vite, and a structural type keeps it that way. */
interface ViteDevServer {
    watcher: { on(event: string, handler: (file: string) => void): void };
    ws: { send(payload: { type: string }): void };
    moduleGraph: {
        idToModuleMap: Map<string, { id: string | null }>;
        invalidateModule(mod: { id: string | null }): void;
    };
}

export interface CompileResult {
    code: string;
    map: SourceMapJSON;
    /** Validation warnings (non-fatal). Empty array if none. */
    warnings: ValidationWarning[];
    /** Resolved template content (for external <template src="...">, or inline). Used by auto-import. */
    resolvedTemplate?: string;
    /**
     * The `@internal` components the script imports (#1102): their tags are registered by that
     * import, so auto-import neither adds one nor calls them unresolved.
     */
    internalTags?: string[];
    /** The tags `@lazy` names (#1778): the component loads them itself, so auto-import adds none. */
    lazyTags?: string[];
    basicForms?: ReadonlySet<string>;
    /** The controls the field types of those forms' schemas are drawn with: imported beside them. */
    formControls?: readonly string[];
}

/**
 * Compile a .pdx source string into JavaScript + source map.
 * Exported for testing and programmatic use.
 */
/** Resolves a relative src= path to file content. Injected by Vite plugin or tests. */
export type FileResolver = (srcPath: string, fromFile: string) => string;

/** Compile options beyond plugins and file resolver. */
export interface CompileOptions {
    /** Minify HTML templates. Default: false. */
    minify?: boolean;
    /** Directories for auto-resolving component imports. */
    componentDirs?: string[];
    /** Production mode: enables CSS minification and optimizations. Default: false. */
    production?: boolean;
    /**
     * Write a block's static markup as HTML where the parser keeps it exactly (#369). Default: true.
     * False keeps one DOM call per node: what the test that proves the two equal compares it with.
     */
    staticMarkup?: boolean;
    /** The browser target the output relies on, `pdx({ target })` (#121). Default: 'baseline-2026'. */
    target?: BrowserTarget;
    /** The app's component tag prefix, `pdx({ prefix })` (#136). Default: 'app'. */
    prefix?: string;
    /**
     * Compile for the server (#160): what Vite asks for a module it loads with `ssr`. The render is
     * written as html``, which core renders to a string, and the styles are imported, not injected.
     */
    ssr?: boolean;
    /**
     * Compile the client's module to take over the markup static generation wrote (#160, part 4b):
     * each block walks the server's nodes when it is handed them, and clones its markup otherwise.
     */
    hydrate?: boolean;
    /**
     * The .pdx as the app knows it, relative to its root (`src/pages/login.pdx`). Registered with the
     * component so a runtime error names its file. The dev server passes it; a production
     * build ignores it.
     */
    sourceFile?: string;
    /** Log warnings to console. Default: false (silent for programmatic use). */
    logWarnings?: boolean;
    /**
     * With `logWarnings`, print the `design` category of findings too. Default false:
     * the console prints defects. The returned `warnings` carry both either way.
     */
    logDesign?: boolean;
    /**
     * Declared props of known components (the plugin passes the UI manifest's). With it, a bound
     * name that matches a prop only case-insensitively — `:withborder` — is emitted as the prop, and
     * one that matches none warns PDX_UNKNOWN_PROP. Without it, names are emitted as written.
     * A static attribute is checked against it too (#1957).
     */
    propsOf?: PropsLookup;
    /**
     * The attribute names known components read besides their props' (the resolver's `attributesOf`):
     * a static attribute that is neither a prop nor one of these warns PDX_UNKNOWN_PROP (#1957).
     */
    attributesOf?: PropsLookup;
    /**
     * The names of the icons the component packages publish (the resolver's `iconNames`), and the
     * component props that name one (`iconPropsOf`): with both, a literal icon name outside the set
     * warns PDX_UNKNOWN_ICON (#1996).
     */
    iconNames?: ReadonlySet<string>;
    iconPropsOf?: PropsLookup;
    /**
     * Allowed values of enum props of known components (the plugin passes the UI manifest's). With
     * it, a static or literal value outside them warns PDX_INVALID_ENUM_VALUE.
     */
    enumValues?: EnumLookup;
    /**
     * The props known components declare `boolean` (the resolver's `booleanPropsOf`): with it, a bound
     * literal that is not a boolean warns PDX_BOOLEAN_PROP_LITERAL (#1996).
     */
    booleanPropsOf?: PropsLookup;
    /**
     * The known components with no slot (the resolver's `slotlessTags`): with it, content written inside
     * one warns PDX_CONTENT_NOT_RENDERED (#1996). `propsOf` names the props to give it through instead.
     */
    slotlessTags?: ReadonlySet<string>;
    /**
     * Methods library components expose (the plugin passes the UI manifest's). With it, a
     * `command="--name"` its target does not expose is PDX_COMMAND_UNKNOWN (#140).
     */
    methodsOf?: MethodsLookup;
    /**
     * Models components declare (the plugin passes the resolver's: project .pdx files and the UI
     * manifest). With it, `::x` on a component prop that is not a model is PDX_TWO_WAY_NOT_MODEL (#124).
     */
    modelsOf?: ModelsLookup;
    /**
     * The alpha events library components no longer emit (the plugin passes the resolver's `alphaOf`,
     * #478). With it, a listener on one is PDX_REMOVED_FORM naming the model's event.
     */
    alphaOf?: AlphaLookup;
    /**
     * Props components require (the plugin passes the resolver's: project .pdx files and the UI
     * manifest). With it, a use that leaves one unset is PDX_PROP_REQUIRED (#130).
     */
    requiredPropsOf?: RequiredPropsLookup;
    /**
     * Typed snippets components require (the plugin passes the resolver's: project .pdx files). With
     * it, a use that does not fill one is PDX_SLOT_REQUIRED (#489).
     */
    requiredSlotsOf?: RequiredSlotsLookup;
    /**
     * Reads a component file the script imports (`import './x.pdx'`): with it, an `@internal` one
     * imported from another folder is PDX_INTERNAL_COMPONENT (#1102). The plugin reads from disk.
     */
    readComponent?: ReadComponent;
    /**
     * The file that declares an internal component's tag, or null (the plugin passes the resolver's:
     * the project's `@internal` files). With it, a template of another folder that renders the tag
     * is PDX_INTERNAL_COMPONENT (#1102).
     */
    internalFileOf?: (tag: string) => string | null;
    /**
     * Whether the project listens to an event above a component (the plugin passes the resolver's
     * `eventHeardAbove`: the project's templates). With it, an `@event(bubbles)` nothing hears above
     * the component is PDX_EVENT_BUBBLES_UNUSED (#138).
     */
    eventHeardAbove?: (event: string, tag: string) => boolean;
    /**
     * Where a `<pdx-…>` tag's module lives, for the components a `@defer` block renders.
     *
     * The tag scan auto-imports a component with a STATIC import at the top of the module, and a
     * static import is what decides the chunk — so a chart behind `@defer` would ship in the route's
     * payload and only its RENDER would be postponed. With this, the defer emits its own
     * `import()` and the payload is postponed too.
     */
    importPathOf?: (tag: string) => string | null;
    basicFormPathOf?: (tag: string) => string | null;
    /** The tags a form draws a field type with, when the component package names them (form-imports.ts). */
    formControlsOf?: (type: string) => readonly string[] | null;
    /** The tags an inline edit draws a type's editor with, none for a native input (form-imports.ts). */
    inlineEditorsOf?: (type: string) => readonly string[] | null;
    /** The layout a `@page` renders in when it declares none; `@layout 'none'` opts out. */
    defaultLayout?: string;
    /**
     * The design package's class → stylesheet map (the resolver's `classSheets`, #1564). With it, a class
     * built at run time from a prefix no class bounds (`'pdx-' + x`) is PDX_RUNTIME_CLASS; without it,
     * nothing is checked.
     */
    classSheets?: ClassSheets;
    /**
     * Honour the file's `pdx-ignore` exemptions. Default true. A caller that adds
     * findings of its own — `pdx check`, the editor — passes false and applies them once, to
     * everything, with `applyIgnores`.
     */
    applyIgnores?: boolean;
}

export function compile(
    source: string,
    filename: string,
    plugins?: CompilerPlugin[],
    resolveFile?: FileResolver,
    options?: CompileOptions
): CompileResult {
    // One TypeScript parse per distinct text for the whole compile, shared by its passes (#1485).
    return withParseCache(() => compileModule(source, filename, plugins, resolveFile, options));
}

/** `compile`, inside the parse cache it opens. */
function compileModule(
    source: string,
    filename: string,
    plugins?: CompilerPlugin[],
    resolveFile?: FileResolver,
    options?: CompileOptions
): CompileResult {
    // A .pdx with only a <style> block (no <template>, no <script>) is not a component — it
    // would otherwise be routed to the script-only path and analyzed as if the CSS were code,
    // producing garbage. Fail with a clear message.
    if (!filename.endsWith('.pdx.ts') && source.includes('<style') && !source.includes('<template') && !source.includes('<script')) {
        throw new Error(
            'A .pdx file needs a <template> or <script> block — found only <style>.\n' +
            '  Hint: add a <template> ... </template> block (a <style>-only file is not a component).'
        );
    }

    // .pdx.ts files are script-only (no SFC parsing)
    const isScriptOnly = filename.endsWith('.pdx.ts') || !source.includes('<template');
    if (isScriptOnly) {
        return compileScriptOnly(source, filename, plugins, options);
    }

    const descriptor = parseSFC(source);

    // A block was opened but never closed — report it instead of silently degrading to a
    // <div></div> / ignored script.
    if (descriptor.errors && descriptor.errors.length > 0) {
        throw new Error(descriptor.errors.join('\n'));
    }

    if (!descriptor.template && !descriptor.script) {
        throw new Error('Missing <template> and <script> blocks');
    }
    // Template optional for @store files — use empty div
    if (!descriptor.template) {
        descriptor.template = { content: '<div></div>', start: 0, end: 17, src: null, shadow: false };
    }

    // Resolve external src= references — read content from external files
    if (descriptor.script?.src) {
        if (!resolveFile) throw new Error(
            `<script src="${descriptor.script.src}"> requires a file resolver.\n` +
            `  When using compile() directly, pass a resolveFile function.\n` +
            `  The Vite plugin provides this automatically.`
        );
        descriptor.script.content = resolveFile(descriptor.script.src, filename);
    }
    // Every block, not only the first: a file may carry a scoped block and a plain one, and each
    // may name its own file.
    for (const style of descriptor.styles ?? (descriptor.style ? [descriptor.style] : [])) {
        if (!style.src) continue;
        if (!resolveFile) throw new Error(
            `<style src="${style.src}"> requires a file resolver.\n` +
            `  When using compile() directly, pass a resolveFile function.`
        );
        style.content = resolveFile(style.src, filename);
    }
    if (descriptor.template?.src) {
        if (!resolveFile) throw new Error(
            `<template src="${descriptor.template.src}"> requires a file resolver.`
        );
        descriptor.template.content = resolveFile(descriptor.template.src, filename);
    }

    const templateLineOffset = countLines(source, 0, descriptor.template!.start);
    const tag = deriveTag(filename, options?.prefix);

    const runner = plugins?.length ? new PluginRunner(plugins, filename, tag) : null;

    // Run transformScript hooks before parsing
    let scriptContent = descriptor.script?.content ?? '';
    const writtenScript = scriptContent;
    if (runner) {
        scriptContent = runner.runTransformScript(scriptContent);
        if (descriptor.script) {
            descriptor.script.content = scriptContent;
        }
    }

    // Parse the original source. Only generated text nodes are compacted.
    const templateContent = descriptor.template!.content;

    // Collect plugin custom directive names for the parser
    const parserDirectives = new Set<string>();
    if (runner) {
        const directives = runner.getTemplateDirectives();
        for (const name of directives.keys()) parserDirectives.add(name);
    }

    // And its column, when the content starts on the `<template>` line.
    const templateColumn = templateStartInFile(source, descriptor.template!).column;
    // A `@word (` that is no directive and no plugin's: the parser leaves it as text and tells us,
    // because only here are the plugins' directives known. The first occurrence of each name (#296).
    const unknownDirectives = new Map<string, SourceLoc>();
    const ast = parseTemplate(templateContent, templateLineOffset + 1, parserDirectives, templateColumn,
        (name, loc) => { if (!unknownDirectives.has(name)) unknownDirectives.set(name, loc); });

    // Run validation pass — cross-check template vs script declarations
    // Also reuse this analysis in compileSFC to avoid double-parsing
    const allWarnings: ValidationWarning[] = [];
    for (const [name, loc] of unknownDirectives) {
        allWarnings.push({
            code: 'PDX_UNKNOWN_DIRECTIVE',
            severity: 'warn',
            message: `\`@${name}\` is not a directive: no plugin registers it, so it is written into the page as text.`,
            hint: `Register it with a plugin's \`templateDirectives\`, or write \`@@${name}\` for the text.`,
            line: loc.line,
            column: loc.column,
        });
    }
    let cachedAnalysis: ReturnType<typeof analyzeScript>;
    // The parts this component's @internal views draw, which are its own (#1110).
    const partsOfViews = options?.readComponent ? viewParts(scriptContent, filename, options.readComponent) : undefined;
    {
        // Validate even an empty script scope, including templates without a script block.
        // Where the script starts in the .pdx, so the analysis can say where each line came from and
        // the source map follows it. Not for a script read from another file, nor one a
        // plugin rewrote: its lines are no longer the .pdx's.
        const originBase = descriptor.script && !descriptor.script.src && scriptContent === writtenScript
            ? descriptor.script.start : undefined;
        // And on which line, so a development build can name an effect `file.pdx:line`.
        const lineBase = originBase === undefined ? undefined : countLines(source, 0, originBase) + 1;
        cachedAnalysis = analyzeScript(scriptContent, filename, { originBase, lineBase, production: options?.production });
        // Collect structural warnings from analyzer (@prop without type, etc.)
        allWarnings.push(...cachedAnalysis.warnings);
        // Cross-check template identifiers against script declarations
        // The tag this file registers, which a listener above it is written on another tag than.
        const ownTag = cachedAnalysis.customTag ?? tag;
        const heard = options?.eventHeardAbove;
        allWarnings.push(...validate(cachedAnalysis, ast, filename, {
            enumValues: options?.enumValues, methodsOf: options?.methodsOf, modelsOf: options?.modelsOf, requiredPropsOf: options?.requiredPropsOf,
            requiredSlotsOf: options?.requiredSlotsOf,
            viewParts: partsOfViews,
            // An external part written by a module the script imports is written (#1338).
            importedPartWrites: importedPartWrites(scriptContent, filename, options?.readComponent),
            eventHeardAbove: heard ? (event) => heard(event, ownTag) : undefined,
        }));
        // An @action offered to agents that no control of the template runs (#502, decision 31).
        allWarnings.push(...validateAgentActions(cachedAnalysis, ast));
        // A page's closed overlays outside a @defer: loaded on the first visit (CD-D4, #1209).
        if (cachedAnalysis.route?.page && descriptor.template) {
            allWarnings.push(...checkOverlaysNotDeferred(ast, options?.modelsOf, options?.propsOf, source, descriptor.template.start));
        }
        // The app's default layout, or none for `@layout 'none'`.
        if (cachedAnalysis.route?.page) {
            cachedAnalysis.route.layout = routeLayout(cachedAnalysis.route.layout, options?.defaultLayout);
        }
    }
    // `@internal` components (#1102): imported, or rendered, from another folder than theirs.
    const internalTags: string[] = [];
    if (options?.readComponent) {
        const imported = importedInternals(scriptContent, filename, options.readComponent, options.prefix ?? DEFAULT_TAG_PREFIX);
        internalTags.push(...imported.internals.map((c) => c.tag));
        allWarnings.push(...imported.warnings);
    }
    if (options?.internalFileOf) allWarnings.push(...checkInternalUses(ast, filename, options.internalFileOf));
    // `@lazy` tags (#1778): the component loads them itself, so the imports leave them out.
    const lazyTags = cachedAnalysis?.lazyTags ?? [];
    allWarnings.push(...checkLazyTagsUsed(lazyTags, templateContent));
    // A CSS-only class built at run time from a prefix nothing bounds: no sheet can be imported for it (#1564).
    if (options?.classSheets) allWarnings.push(...runtimeClassWarnings(templateContent, scriptContent, options.classSheets, source));
    // What the styles say that the browser will not read.
    allWarnings.push(...validateStyles(descriptor.styles ?? [], source));
    // The variants the script declares against the @variant rules the styles write (#153).
    // A library component's values are styled by @pdxui/design's rules too (#986).
    allWarnings.push(...validateVariants(cachedAnalysis?.variants, descriptor.styles ?? [], source, cachedAnalysis?.customTag ?? tag));
    // The component-design rules one file can decide: CD-A1, A2, D3, C2.
    allWarnings.push(...validateDesign(descriptor, cachedAnalysis, source, ast));
    // A name declared twice by runes or @prop: the output would keep one of them in silence.
    allWarnings.push(...validateDeclarations(descriptor, source));
    // A $signal's value changed in place: the signal is never set, and nothing updates.
    allWarnings.push(...validateSignalMutation(descriptor, cachedAnalysis, source, ast));
    // A signal()/computed() written by hand and read bare by the template: it shows the function (#362).
    allWarnings.push(...validateHandWrittenSignals(descriptor, cachedAnalysis, source));
    // Content inside `<component :is>`: no render path renders it (#358).
    if (descriptor.template) allWarnings.push(...validateDynamicContent(descriptor.template.content, descriptor.template.start, source));
    // A literal icon name the set does not publish: nothing is drawn (#1996).
    if (options?.iconNames && options.iconPropsOf && descriptor.template) {
        allWarnings.push(...checkIconNames(descriptor.template.content, descriptor.template.start, source,
            { iconNames: options.iconNames, iconPropsOf: options.iconPropsOf }));
    }
    // A string or number literal bound to a boolean prop: `'false'` is true (#1996).
    if (options?.booleanPropsOf) checkBooleanLiterals(ast, options.booleanPropsOf, allWarnings);
    // Content inside a component with no slot: it is not rendered in it (#1996).
    if (options?.slotlessTags) checkSlotlessContent(ast, options.slotlessTags, options.propsOf, allWarnings);
    // A form the beta removed, from the registry of language changes (#121).
    allWarnings.push(...checkRemovedForms(descriptor, source, { alphaOf: options?.alphaOf }));
    // `required` on a control bound to a form field: the schema's to say (#128).
    allWarnings.push(...checkRequiredInMarkup(source));
    // A `$` rune where the compiler does not read it: left as written, undefined at run time (#278).
    allWarnings.push(...validateRunePosition(descriptor, source));
    // An `export` in a component script: inside setup() it is a syntax error at load (#551).
    allWarnings.push(...validateScriptExports(descriptor, source, !!cachedAnalysis?.globalStore));
    // `<script setup>`: one script grammar (#158), so `setup` changes nothing. Said once, at the tag.
    if (descriptor.script?.setup) allWarnings.push(setupRedundant(source));

    // A `${` inside a bound value would be written into the module as it is, and the module would not
    // parse: the build would die in rollup, far from the line at fault. Stop here, at the line.
    const unbuildable = allWarnings.find((w) => w.code === 'PDX_RAW_INTERPOLATION_IN_BINDING');
    if (unbuildable) {
        const where = unbuildable.line !== undefined ? `${filename}:${unbuildable.line}:${unbuildable.column ?? 1}` : filename;
        throw new Error(`[PDX_RAW_INTERPOLATION_IN_BINDING] ${where} — ${unbuildable.message}\n  Hint: ${unbuildable.hint}`);
    }

    // The findings the file declares intended are neither logged nor returned.
    const ignores = options?.applyIgnores === false ? [] : parseIgnores(source);

    // Emit warnings to console only when explicitly requested (not in test/programmatic use)
    const logFrom = (from: number, list: ValidationWarning[] = allWarnings) => {
        if (!options?.logWarnings) return;
        for (const w of list.slice(from)) {
            if (exemptionFor(ignores, w)) continue;
            // A design-review question is `pdx check --design`'s, not every save's.
            if (!options.logDesign && DIAGNOSTICS[w.code]?.category === 'design') continue;
            const where = w.line !== undefined ? `${filename}:${w.line}:${w.column ?? 1}` : filename;
            console.warn(`[pdx] ${where}: ${w.message}${w.hint ? `\n  Hint: ${w.hint}` : ''}`);
        }
    };
    // Where each finding is, by the text it names.
    positionWarnings(source, allWarnings, cachedAnalysis?.body);
    logFrom(0);

    // Codegen diagnostics land here. validate() has already run above and never sees them: they are
    // discovered while GENERATING, and without this PDX_REWRITE_FALLBACK would reach a console and
    // nothing else.
    const beforeCodegen = allWarnings.length;
    const controlsOf = options?.formControlsOf;
    const editorsOf = options?.inlineEditorsOf;
    const proven = options?.basicFormPathOf
        ? provenForms(templateContent, scriptContent, ast,
            controlsOf ? (type) => type === 'text' || type === 'select' || !!controlsOf(type) : undefined,
            editorsOf ? (type) => type === 'text' || !!editorsOf(type) : undefined)
        : undefined;
    const basicForms = proven?.tags;
    const formControls = proven ? [...new Set([
        ...(controlsOf ? [...proven.types].flatMap((type) => controlsOf(type) ?? []) : []),
        ...(editorsOf ? [...proven.inlineTypes].flatMap((type) => editorsOf(type) ?? []) : []),
    ])] : [];
    const importPathOf = basicForms && options?.importPathOf
        ? (tag: string) => (basicForms.has(tag) && options.basicFormPathOf?.(tag)) || options.importPathOf!(tag)
        : options?.importPathOf;
    // What a `@defer` imports with a form it renders: the controls of the component's closed schemas,
    // or the editors of its inline edits' types.
    const pathsOf = (tags: readonly string[]): string[] => tags.map((tag) => options?.importPathOf?.(tag)).filter((path): path is string => !!path);
    const inlineEditorPaths = proven && editorsOf ? pathsOf([...proven.inlineTypes].flatMap((type) => editorsOf(type) ?? [])) : [];
    const formControlPaths = proven && controlsOf ? pathsOf([...proven.types].flatMap((type) => controlsOf(type) ?? [])) : [];
    const companionPathsOf = basicForms && (inlineEditorPaths.length || formControlPaths.length)
        ? (tag: string) => (!basicForms.has(tag) ? [] : tag === 'pdx-inline-edit' ? inlineEditorPaths : formControlPaths)
        : undefined;
    let code = compileSFC(
        descriptor, ast, filename, runner,
        { production: options?.production, warnings: allWarnings, propsOf: options?.propsOf, attributesOf: options?.attributesOf, importPathOf, companionPathsOf, mapOrigins: true,
          sourceFile: options?.sourceFile, staticMarkup: options?.staticMarkup, target: options?.target, tagPrefix: options?.prefix,
          ssr: options?.ssr,
          hydrate: options?.hydrate,
          minify: options?.minify,
          templateOrigin: descriptor.template && !descriptor.template.src ? descriptor.template.start : null },
        cachedAnalysis,
    );
    // Where they are: the rewrite has no positions, the source does. `pdx check` and the editor
    // report these by line.
    for (const w of allWarnings.slice(beforeCodegen)) {
        if (w.line !== undefined) continue;
        const at = locateBoundName(source, w.message);
        if (at) { w.line = at.line; w.column = at.column; }
    }
    positionWarnings(source, allWarnings, cachedAnalysis?.body);
    // ...and reach the dev console too: PDX_UNKNOWN_PROP is found while generating.
    logFrom(beforeCodegen);

    // The source map, from where each line came from: the code generator marked them, and the marks
    // come out of the module here — before a plugin sees it, so a plugin reads the
    // module it always read. One that moves lines moves them under the map.
    const origins = collectOrigins(code);
    code = origins.code;
    const map = mapFromOrigins(extractFilename(filename), source, origins.marks);

    // Run transformOutput hooks
    if (runner) {
        code = runner.runTransformOutput(code);
    }

    // The exemptions, applied once to everything this compile found. Unused ones are not reported
    // here: compile() does not run every check (`pdx check` does, and reports them).
    let warnings = allWarnings;
    if (ignores.length) {
        warnings = applyIgnores(source, allWarnings).warnings;
        logFrom(0, warnings.filter((w) => w.code.startsWith('PDX_IGNORE_')));
    }

    // Each finding points to where its code is explained.
    for (const w of warnings) w.url ??= diagnosticUrl(w.code);

    return { code, map, warnings, ...(basicForms ? { basicForms } : {}), ...(formControls.length ? { formControls } : {}), resolvedTemplate: descriptor.template?.content, ...(internalTags.length ? { internalTags } : {}), ...(lazyTags.length ? { lazyTags } : {}) };
}

/** Count newlines in source from `start` to `end` position. */
function countLines(source: string, start: number, end: number): number {
    let count = 0;
    for (let i = start; i < end && i < source.length; i++) {
        if (source[i] === '\n') count++;
    }
    return count;
}

/**
 * Compile a script-only file (.pdx.ts or .pdx without <template>).
 * Applies signal rewrite + rune codegen without component() wrapping.
 * Used for @store modules and other non-UI code that uses PDX reactivity.
 */
function compileScriptOnly(
    source: string,
    filename: string,
    plugins?: CompilerPlugin[],
    options?: CompileOptions,
): CompileResult {
    const tag = deriveTag(filename, options?.prefix);
    const runner = plugins?.length ? new PluginRunner(plugins, filename, tag) : null;

    // A .pdx routed here may still carry <script> tags (a no-<template> SFC, e.g. @store files):
    // strip the SFC wrapper so we analyze/lower the pure script body, not the literal tags.
    // A genuine .pdx.ts / tag-less source is used as-is.
    const sfc = source.includes('<script') ? parseSFC(source) : null;
    // A .pdx's structural errors stop it here as they stop a .pdx with a <template> (#1249): its
    // markup outside the blocks — a no-<template> file is routed here — would otherwise be dropped.
    if (sfc?.errors && sfc.errors.length > 0 && !filename.endsWith('.pdx.ts')) {
        throw new Error(sfc.errors.join('\n'));
    }
    const sfcScript = sfc?.script ?? null;
    let scriptContent = sfcScript?.content ?? source;
    const writtenScript = scriptContent;
    // Run transformScript hooks
    if (runner) scriptContent = runner.runTransformScript(scriptContent);
    // Where the script starts in the file, so the module's map follows each line: the
    // same origins the setup script of a .pdx carries. Not when a plugin rewrote it.
    const originBase = scriptContent === writtenScript ? (sfcScript ? sfcScript.start : 0) : undefined;
    // The analysis the code generator reads, with origins. compileSFC runs the plugins'
    // analyzeScript hook on it, once.
    const lineBase = originBase === undefined ? undefined : countLines(source, 0, originBase) + 1;
    const codegenAnalysis = () => analyzeScript(scriptContent, filename, { originBase, lineBase, production: options?.production });
    /** The module without its origin marks, and the map they make. */
    const mapped = (code: string) => {
        const origins = collectOrigins(code);
        return { code: origins.code, map: mapFromOrigins(extractFilename(filename), source, origins.marks) };
    };

    const analysis = analyzeScript(scriptContent, filename);
    if (runner) runner.runAnalyzeScript(analysis);
    // Positioned in the file, as compile() does for a .pdx: returned as they come, every finding of a
    // script-only file would have no line. Not when a plugin rewrote the script: its text is no
    // longer the file's.
    const warnings: ValidationWarning[] = scriptContent === writtenScript
        ? positionWarnings(source, [...analysis.warnings], analysis.body)
        : [...analysis.warnings];

    // @store files: use the full SFC pipeline (compileStoreMode in codegen)
    if (analysis.globalStore) {
        const wrappedSource = `<template><div></div></template>\n<script>\n${scriptContent}\n</script>`;
        const descriptor = parseSFC(wrappedSource);
        descriptor.script!.content = scriptContent;
        const ast = parseTemplate(descriptor.template!.content, 1);
        const out = mapped(compileSFC(descriptor, ast, filename, runner, {
            production: options?.production,
        }, codegenAnalysis()));
        let code = out.code;
        if (runner) code = runner.runTransformOutput(code);
        return { code, map: out.map, warnings };
    }

    // Pure script modules (utilities, composables): full rune lowering via SFC pipeline,
    // then strip the component() wrapper to produce a plain ES module.
    const wrappedSource = `<template><div></div></template>\n<script>\n${scriptContent}\n</script>`;
    const sfcDesc = parseSFC(wrappedSource);
    sfcDesc.script!.content = scriptContent;
    const ast = parseTemplate(sfcDesc.template!.content, 1);
    let code = compileSFC(sfcDesc, ast, filename, runner, {
        production: options?.production,
        scriptOnly: true,
    }, codegenAnalysis());

    // Strip the defineComponent() wrapper — extract imports + setup body as module exports
    // Generated code shape: import {...} from '@pdxui/core';\n...defineComponent('tag', {\n  props: {},\n  setup(ctx) {\n    BODY\n  },\n  render: ...\n}, { … });\n
    const componentIdx = code.indexOf("defineComponent('");
    if (componentIdx !== -1) {
        const imports = code.slice(0, componentIdx).trim();
        // Extract setup body between setup(ctx) {\n and \n  },\n  render:
        const setupStart = code.indexOf('setup(ctx) {\n', componentIdx);
        const renderStart = code.indexOf('\n  },\n  render:', componentIdx);
        if (setupStart !== -1 && renderStart !== -1) {
            const bodyStart = setupStart + 'setup(ctx) {\n'.length;
            let body = code.slice(bodyStart, renderStart);
            // Remove leading indentation (4 spaces) and trailing return statement
            body = body.split('\n').map(l => l.startsWith('    ') ? l.slice(4) : l).join('\n');
            // Remove the auto-return: return { ... };
            body = body.replace(/\n\s*return\s*\{[^}]*\};\s*$/, '');
            // Remove 'defineComponent' and 'html' from the core import specifier list (not
            // needed for a pure module). Only EXACT specifiers are removed — names like
            // `componentUtils` or `htmlEscape` must survive.
            const cleanImports = stripImportSpecifiers(imports, ['defineComponent', 'html']);
            code = cleanImports + '\n\n' + body.trim() + '\n';
        }
    }

    // The marks come out once the wrapper is gone, where each line will stay.
    const out = mapped(code);
    code = out.code;
    if (runner) code = runner.runTransformOutput(code);

    if (options?.logWarnings) {
        for (const w of warnings) {
            if (!options.logDesign && DIAGNOSTICS[w.code]?.category === 'design') continue;
            console.warn(`[pdx] ${filename}: ${w.message}${w.hint ? `\n  Hint: ${w.hint}` : ''}`);
        }
    }

    return { code, map: out.map, warnings };
}


/**
 * Inject HMR accept handler into compiled module output.
 * Uses prototype swapping: saves state → swaps prototype → re-renders → restores state.
 * No full page reload needed — CE instances update in-place.
 */
function injectHMR(code: string, tag: string): string {
    return code + `
// HMR — prototype swapping (no full reload); a style-only save rewrites the style element instead
if (import.meta.hot) {
${styleSwapListener()}  import.meta.hot.accept(() => {
    import('@pdxui/core').then(({ __pdx_hmr_save, __pdx_hmr_swap, __pdx_hmr_rerender, __pdx_hmr_restore }) => {
      __pdx_hmr_save(${jsQuote(tag)});
      __pdx_hmr_swap(${jsQuote(tag)});
      __pdx_hmr_rerender(${jsQuote(tag)});
      __pdx_hmr_restore(${jsQuote(tag)});
    });
  });
}
`;
}

/**
 * HMR of a `@store` module (#1468): `__pdx_store_hot('name', import.meta.hot)` before the store is
 * created. Re-executed after an edit, the module's createGlobalStore found the name in the registry
 * and returned the old store, its old effects running, until a full reload; core disposes the previous
 * store there and carries its signals' values to the one the new factory creates. Written on the lines
 * that are there — the call before the declaration, the name in the core import — so the source map
 * does not move. A module that is no store is returned as it is.
 */
function injectStoreHMR(code: string): string {
    // Match: the store's declaration, `const __store_cart = createGlobalStore(`. Groups: [1]=the store's name
    const decl = /\bconst __store_([\w$]+) = createGlobalStore\(/.exec(code);
    if (!decl) return code;
    // Match: the module's core import's specifier list. Groups: [1]=the specifiers
    const coreImport = /import \{([^}]*)\} from '@pdxui\/core';/;
    if (!coreImport.test(code)) return code;
    const withImport = code.replace(coreImport, (_m, names: string) => `import {${names.trimEnd()}, __pdx_store_hot } from '@pdxui/core';`);
    return withImport.replace(decl[0], `__pdx_store_hot(${jsQuote(decl[1])}, import.meta.hot); ${decl[0]}`);
}

/**
 * Remove the given EXACT named specifiers from `{ ... }` import lists in the code.
 * Splits the specifier list on commas (so `componentUtils` is not touched when
 * removing `component`). Leaves the rest of the code unchanged.
 */
function stripImportSpecifiers(code: string, remove: string[]): string {
    const removeSet = new Set(remove);
    return code.replace(/import\s*\{([^}]*)\}\s*from\s*(['"][^'"]+['"])\s*;?/g, (_full, list: string, from: string) => {
        const kept = list.split(',')
            .map(s => s.trim())
            .filter(Boolean)
            .filter(spec => {
                // Handle `name as alias` — match on the imported (left) name.
                const imported = spec.split(/\s+as\s+/)[0].trim();
                return !removeSet.has(imported);
            });
        if (kept.length === 0) return ''; // whole import becomes empty → drop it
        return `import { ${kept.join(', ')} } from ${from};`;
    });
}

/** Extract just the filename from a path: "/a/b/counter.pdx" → "counter.pdx" */
function extractFilename(path: string): string {
    return path.split('/').pop()?.split('\\').pop() ?? path;
}

function isPathInsideRoot(root: string, target: string): boolean {
    const rel = relative(root, target);
    return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

/**
 * Reads a block's `src=` file, relative to the `.pdx`, refusing one that resolves outside the project
 * root. One resolver for the transform and for the production style module, so the two read the same
 * file.
 */
function projectFileResolver(projectRoot: string): FileResolver {
    return (srcPath, fromFile) => {
        const dir = dirname(fromFile);
        const resolved = normalize(resolve(dir, srcPath));
        // Guard against path traversal outside project root.
        // relative() catches shared-prefix siblings such as ui-framework-evil.
        if (!isPathInsideRoot(projectRoot, resolved)) {
            throw new Error(
                `src="${srcPath}" resolves outside the project root.\n` +
                `  Resolved: ${resolved}\n` +
                `  Project root: ${projectRoot}\n` +
                `  Hint: src= paths must stay within the project directory.`
            );
        }
        // Also resolve symlinks: a symlink inside the repo pointing outside would pass
        // the lexical check above but readFileSync follows it (could embed secrets in CI).
        let realResolved: string | null = null;
        try { realResolved = normalize(realpathSync(resolved)); } catch { /* missing → readFileSync errors below */ }
        if (realResolved && !isPathInsideRoot(projectRoot, realResolved)) {
            throw new Error(
                `src="${srcPath}" resolves (via symlink) outside the project root.\n` +
                `  Real path: ${realResolved}\n` +
                `  Project root: ${projectRoot}`
            );
        }
        try {
            return readFileSync(resolved, 'utf-8');
        } catch {
            throw new Error(
                `Cannot resolve src="${srcPath}" from ${fromFile}.\n` +
                `  Looked for: ${resolved}\n` +
                `  Hint: src= paths are relative to the .pdx file.`
            );
        }
    };
}

