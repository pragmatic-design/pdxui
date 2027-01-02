/**
 * What the app weighs, as a ratchet.
 *
 * For a UI framework size is the number users judge on, and unmeasured, every commit could add to
 * it and none of them would be the one that did.
 *
 * Gzipped, because that is what a server sends and a browser downloads. Measured on `dist/` from a
 * real `vite build` of this app: the shell, three pages, one nested pair, the design system and
 * whatever @pdxui/ui the templates pulled in.
 *
 * The ratchet is the shape `tools/docs/surface-scan.mjs` uses for documentation coverage and
 * `i18n-no-literal-strings.test.ts` for hard-coded strings:
 *
 *   - the ceiling may only go DOWN. Raising it is allowed and must be argued for in the commit that
 *     raises it, because a bundle that grew is a decision, not an accident;
 *   - a ceiling left far above the measurement stops being a ratchet and becomes decoration, so
 *     there is a SLACK cap: too much headroom fails too, and the fix is to lower the ceiling.
 */
import { test, expect } from './fixture';
import { initialFiles, staticRouteFiles } from './initial-links';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const DIST = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'assets');

/**
 * What each ceiling covers, and why it is where it is.
 *
 * `entry` — the module `index.html` loads, and the one number a visitor always waits for before
 * anything renders. What belongs in it is what must exist before the first route is matched:
 *
 *   - the session. The guard redirect and the user → permissions effect must be in place before
 *     the first route is matched, or a deep-linked guarded route is decided before anything knows
 *     who the visitor is. The HTTP client is NOT: it lives in `src/api.ts`, imported by the pages
 *     that make requests, because in `src/auth.ts` it would put its middleware chain, timeout
 *     and retry in the entry — measured at 1.7 KB more;
 *   - the English strings of the shell and the landing route. English is the default, so the first
 *     screen never waits for a dictionary; every other screen's
 *     section, and the whole of Italian, is an `import()` asked for by the route that reads it
 *     (`src/locales/sections.ts`);
 *   - the route table and Vite's preload map, which is why every route costs the entry about a
 *     tenth of a kilobyte, and every new kind of record in the menu a little more (its entry, its
 *     section, its loader).
 *
 * No `@pdxui/ui` component is in the entry: the shell is the app's default LAYOUT, a chunk of its
 * own, and `entry-attribution.spec.ts` reads the entry's sourcemap and names the modules, because
 * this file can only say that a number moved.
 *
 * `js` — the sum of every chunk. A route is a chunk, and a visitor who never opens it downloads
 * none of it, so this is the honest number to report and the wrong one to optimise. Splitting moves
 * bytes out of the first request without removing them, and the same code gzips a little worse
 * split than inside one chunk — so the total rises when a module gains a second reader and Rollup
 * gives it a chunk of its own, and when a dictionary is split per route or per locale. When the
 * total and the first download disagree, the first download wins.
 *
 * `css` — the design system's foundation (tokens, layout, surfaces, typography, the CSS-only
 * tier), the one theme the app renders, and the stylesheets of the components it renders. A
 * component imports its own stylesheet, so its rules travel with it, and a route's styles are
 * extracted into a `.css` beside its chunk rather than a string its JS has to parse.
 *
 * `blocking` — what `index.html` asks for before the app can paint: the entry module, the entry
 * stylesheet, the landing route's chunk and its static imports named in
 * `<link rel="modulepreload">` (a route is a dynamic import Vite cannot see, and without the
 * preload the browser discovers it one round trip after the entry), and the stylesheets those
 * chunks import, named in `<link rel="preload" as="style">` (Vite's loader waits for them before
 * the page mounts). The ratchet is on the SUM and
 * not on the stylesheet: both resources are on the same wire, and moving a kilobyte from one to the
 * other buys nothing. `first-paint.spec.ts` holds the ordering that makes this true, and
 * `first-paint-waves.spec.ts` the wave count, so a preload that names the wrong file cannot pass by
 * making this number bigger.
 *
 * The shell is preloaded for the landing route, so what it imports is on the first paint. That is
 * why some things are deliberately NOT in it:
 *
 *   - `<pdx-breadcrumb>` (+22.9 KB, most of it the library's string registry) lives on the pages
 *     that show one;
 *   - the toast host is on the screens that can raise a toast, not in the shell (+3 KB for an answer
 *     to an action that has not happened yet); the queue is global, so they share one;
 *   - `<pdx-overlay-outlet>` is imported the first time the dialog queue holds a dialog (+2.4 KB for
 *     a dialog most visits never open).
 *
 * And some things deliberately ARE: the catalogue and the Demo panel are the shell's, because
 * behind a `@defer` each would put a round trip on the first click that opens it, the one moment
 * the visitor is waiting for it.
 *
 * Every ceiling is a ratchet, not a capacity: it may be raised only in the change that needs it,
 * with the reason beside it, and `SLACK_KB` keeps it close to the measurement. In absolute terms the
 * first paint is ~6% of the 2026 critical-path budget for a 3 s load at the 75th percentile
 * (1.2 MiB, JS-heavy, Alex Russell's «Performance Inequality Gap, 2026»).
 */
/**
 * The inline render path, measured.
 *
 * It swaps `html``` for imperative DOM construction, and since #107 it is the one render path of a
 * .pdx, so it is how this app is built and what these ceilings measure (`render-path.spec.ts` reads
 * it off the chunk). The figures below are HISTORICAL, measured before #107 while a build could
 * still select the template path — both paths, same machine, same commit:
 *
 *                     entry      JS total     CSS        blocking
 *   template          34.4 KB    360.6 KB     58.1 KB    88.3 KB
 *   inline            34.0 KB    378.4 KB     58.1 KB    87.9 KB
 *
 * So the first download is slightly SMALLER and the total is 5% bigger: imperative DOM code is more
 * instructions than a template string, and the pages carry the difference. It is not the
 * interesting number.
 *
 * The interesting number is the render, which this app cannot show: its first paint is dominated by
 * fetching and parsing the bundle. Measured instead on a 1500-row list, mounted thirty times per
 * page load in Chromium, median of 180 mounts:
 *
 *   template   19 ms      inline   5.5 ms      — 3.5×
 *
 * Time to first paint on THIS app, 47–53 cold loads interleaved between the two builds: 40 ms
 * median either way, inside one of Chromium's paint-timing ticks. Stated so the 3.5× is read with
 * its condition: it is the cost of RENDERING, and it only shows where rendering is the cost.
 *
 * The flag used to be off in this app's build, because a `<slot>` inside a component's tag was
 * dropped on the inline path. That was fixed (`compiler/tests/inline-slots.test.ts`) and the
 * override outlived it; turning it back on found three inline-path bugs no suite here ran, now
 * fixed in the compiler: a typed `const` read as a signal, `@defer` loading nothing, and a binding
 * writing its value again over a field being typed.
 */
/**
 * Diagnostics do not ship. They sit behind `DEV`, a const (`core/src/utils/env.ts`) and not a
 * function: a call the minifier will not inline is a branch it cannot fold, and the message would
 * ship to every visitor whether or not it could be printed. The bundler replaces the expression
 * behind `DEV`, and the branch goes with its string. `diagnostics.spec.ts` asserts WHICH strings left and which stayed, because
 * a number falling says nothing about what fell.
 */
// css 58 → 59: a grid cell's badges keep one line and mark the cut with an ellipsis (they wrapped,
// and made the row a line taller wherever the font was wider) — 58.1 KB measured.
// blocking 83 → 88: no byte more on the wire. The landing route's stylesheets (dashboard, shell,
// dropdown menu, progress: ~5 KB) were always needed before the first page mounts, but they were
// requested a wave after the entry and this sum, read off index.html, did not see them. index.html
// now announces them, which took the first page from ~1180 to ~885 ms on slow 4G
// (first-paint.spec.ts, #31) — and the sum counts them. 87.7 KB measured.
// entry 34 → 35: `@prefetch 'viewport'` is a policy the router now has (#42) — one shared
// IntersectionObserver in `<pdx-link>`, which every page's links need. 34.1 KB measured.
// blocking 88 → 89: html``'s self-closing expansion and the router's route-pattern compiler are
// scans now, not one-line regexes that ran in polynomial time and, in the router, escaped only the
// slashes of a path (#67). A few hundred bytes of code before the first paint. 88.1 KB measured.
// js 362 → 379: the app is built the production default way now, through the inline render path
// (#44). Same commit, 360.6 KB on the template path and 378.4 KB on the inline one: imperative DOM
// code is longer than a template string, page by page. The entry and the blocking bytes went DOWN
// (34.4 → 34.0, 88.3 → 87.9). 378.4 KB measured.
// js 379 → 380: every compiled template handler runs inside batch() (#114) — `batchHandler(…)` around
// each, so an effect reading a handler's writes runs once, on the finished state. 379.1 KB measured.
// entry 35 → 36, blocking 89 → 90: one router instead of two (#108). A build used to swap the
// router for one generated as a string; now it ships the TypeScript router and a route table. That
// router builds its matcher once at start-up — static paths in a map, dynamic ones as segment lists
// — and keeps a regex only for a pattern that is not made of whole segments, so both matchers are in
// the entry, with createRouterFromTable beside createRouter. About half a kilobyte: 34.9 → 35.4
// entry, 88.7 → 89.2 blocking (main measured in CI, this branch locally, both on LF sources).
// js 380 → 381: a form field knows it is required (#249: `required()` is branded, `FormField.required`
// reads the validators) and a submit stops when a value moved under its async validation (#253: every
// field's value recorded at the start, compared after). Core's form code, in the chunks of the pages
// that have a form; the entry and the first paint did not move. 380.1 KB measured in CI.
// js 381 → 459: every icon of the set is its own chunk now (#47), 359 of them, about 84 KB gzipped in
// all — and no visitor downloads them all: a page loads the icons it draws, one ~240-byte chunk each.
// What every page with an icon paid went DOWN: the `pdx-icon` chunk carried the whole set, 16.3 KB,
// and carries pdx-icon and the map of where each icon is, 6.9 KB. This sum counts every chunk once,
// which is why it is the number to report and the wrong one to optimise. 458.0 KB measured.
// blocking 90 → 91: the dashboard's `pdx-list` brings its empty state's icon, `inbox`, which shows
// while the queue loads (#47). Loaded on demand it was a request after the first paint; it is a few
// hundred bytes of the preloaded list chunk now. 90.4 KB measured.
// entry 36 → 37: the router outlet is in the entry, and a kept-alive page is bounded and frozen
// whole now — its child components frozen with it, by an ancestor walk in core's element (#268),
// and the least recently used frozen page destroyed past `keep-alive-max` (#270). A few hundred
// bytes; the showcase keeps no page alive, so it pays them and uses none. 36.1 KB measured.
// js 459 → 467, blocking 91 → 92: each block's static markup is built once and copied per render
// (#109), which took the script time of creating 1k rows from 13.7 to 11.1 ms and of 10k from 147 to
// 117 (js-framework-benchmark, before and after in one run, median of three). The builders cost what the render's
// static DOM calls cost before; what is new is the walk to the bound nodes, one statement per node
// on a path, and a marker where each dynamic block goes. Same machine, same day: main 458.6 → 466.3
// KB in all, 90.6 → 91.2 before the first paint; 2.5 KB of the first try went back by moving each
// block's template-and-import boilerplate into core's `staticBlock`.
// js 467 → 468: a component's visual states are custom states (#132) — `ctx.state`, the internals a
// host attaches for its declared states, and the Demo panel's `@state expanded`, the showcase's first.
// A few hundred bytes on top of the typed descriptor (#123), which had left the total on the ceiling:
// 467.0 KB measured locally, 467.1 in CI.
// entry 37 → 38, blocking 92 → 93: every host that exposes something listens for invoker commands
// (#140) — `exposeOnElement`, in the entry since every component may expose — on top of `@host`
// (#133) and `@part` (#134) in the compiled pages. Measured locally: entry 37.0, blocking 92.1, js
// 467.4; CI has measured 0.1 KB above local before, and the entry sat on its ceiling.
// js 468 → 469: a `@for` that receives many rows renders them in slices (#242) — the list's slicer
// and `processInSlices` (#240), which every keyed list now reaches. Measured locally: js 468.4.
// js 469 → 470: the set has heading-1, heading-2 and heading-3, the rich-text toolbar's numbered
// headings that drew nothing (#332). Three chunks of their own, each loaded only by a page that draws
// it; the entry and the first paint did not move. Measured locally: js 469.2.
// blocking 93 → 94: a scoped slot's body is built by the inline path (#364), as the rest of a .pdx
// is since #107 — no html`` parsed at runtime, and `${…}` and comments read as everywhere else. The
// shell's two slot fills (the rail's item and actions) are in its preloaded chunk, and imperative DOM
// code is longer than the template string it replaces, as #107 measured. Measured locally: blocking
// 93.3, js 469.8.
// js 470 → 456, blocking 94 → 93: a block's static markup is an HTML string the parser reads once,
// not a builder of DOM calls (#369), where the parser keeps the tree exactly — 120 of the
// showcase's 123 blocks. Measured locally: js 455.0, blocking 92.3, entry 37.7.
// js 456 → 457: pdx-data-grid loads its editors and edit dialog on first use, and pdx-pagination its
// page-size select (#447). A list that never edits stops fetching them before its first screen; the
// cost is in the total, where each now has a chunk of its own behind a dynamic import, with the
// loaders beside them. Same machine, same day: main 455.4 → 456.6 KB in all, entry 37.7 → 37.8,
// blocking 92.4 → 92.5. The showcase's own pages still import the editors for their forms, which is
// what #407 takes on next.
// js 457 → 463, css 59 → 60: /tickets defers what an action opens (#449), and its LCP on slow 4G went
// from ~3.9 s to ~3.0 s. No byte is added: on main, the modules the page imported for its forms
// shared one chunk named after pdx-auto-form (15.1 KB); with the page no longer importing them, Rollup
// splits them into eight (pdx-form-template, color-picker, inline-edit, rating, textarea, the create
// modal…), and each gzipped alone loses the dictionary they shared. Same machine, same day, chunk by
// chunk: js 456.4 → 462.4 KB over 454 → 462 files, css 58.4 → 59.1 over 52 → 56. Merging small chunks
// back is #407's next step, in pdx() for every app.
// entry 38 → 39, js 463 → 464, blocking 93 → 94: a navigation starts every level's chunk beside its
// loader, and a hover prefetches a route's data as well as its code (#119) — the router's navigation,
// in the entry. Same machine, same day: main entry 37.9 → 38.4, js 462.4 → 463.1, blocking
// 92.6 → 93.1. The showcase declares no @loader, so it pays for the router code and gains nothing yet.
// entry 39 → 40: two-way binding is a contract with a model (#124) and has the beta's forms (#126) —
// the model signal in core's component, and `bindTwoWay`'s `{ get, set }` accessor with `.debounce`,
// `.number` and their flushes, which every page with a `::` binding reaches. Measured locally: entry
// 39.1, js 463.7, blocking 93.7.
// js 464 → 465: the app's own components register under app-, not pdx- (#136). No code is added; a
// chunk that named its tags with the library's prefix now carries a second one, and gzip pays for
// it. Measured on the built dist: js 464.1 KB, and 464.0 with every app- written back as pdx- — the
// same bytes, 85 fewer gzipped over 216 occurrences.
// blocking 94 → 95: routes are types (#150). `<pdx-link>` takes `params` as a property and points its
// href, click and active state at the filled URL; `navigate` gains `navigate.url`. Both are the router
// in the entry; the types themselves erase. Same machine, same day, from the pre-push's own line:
// main blocking 94.0, entry 39.3, js 464.2 → this branch 94.2, 39.5, 464.3.
// js 465 → 466, css 60 → 63: a scoped style stops at nested components (#152). Every scoped block is a
// `@scope (…) to (…)`, and each selector carries a second form that matches an element the template
// wrote inside a component's tag, with the specificity the ancestor form had; the template marks those
// elements `data-pdx-<hash>-in`. Same branch, same machine, the app built with `target:
// 'baseline-2024'` against the default: js 464.5 → 465.1, css 59.1 → 62.6, blocking 94.3 → 94.9.
// blocking 95 → 96: a button reads its own tokens (#154) — `--pdx-button-bg`, `-bg-hover` and `-color`,
// a rule per variant in buttons.css, which the landing route's stylesheet carries. Measured locally on
// the built dist: blocking 94.9 → 95.2, css 62.6 → 62.8; the JavaScript did not move.
// blocking 96 → 97: `@defer` has two phases (#281) — `defer()` keeps the prefetched load and reuses it,
// queues the prefetch, and arms `when (…)` triggers; the landing route's chunk carries `defer()`. From
// the CI's own line, same shard: main blocking 95.8, js 465.5 → this branch 96.1, 465.8; entry 39.9.
// js 466 → 467: the choice controls declare their model (#480). Nine components import `model`, which
// puts the descriptor's builders in a chunk of their own (component-descriptor, +296 B), and the forms
// that wire a control they create — form-template, field-list, inline-edit — share a helper that picks
// its model's event (model-event, +257 B); the pages that import them carry the imports. Same machine,
// same day, the built dist: main 465.8 → this branch 466.9 KB over 462 → 464 files; entry and blocking
// did not move.
// js 467 → 468: the editors and the upload declare their model (#482). pdx-file-upload had no `value`
// at all: its model is the files it holds, written on every change and followed when a parent sets it
// (+180 B in its chunk); core's form registry describes the choice controls by their model (+24 B).
// Same machine, same day, the built dist: main 466.9 → this branch 467.2 KB; entry and blocking did
// not move.
// entry 40 → 41: context values are keyed by typed tokens (#495). `inject` asks the context protocol
// when no PDX ancestor provides the token (what `requestContext` did, which left the exports), names
// the token and the component when nothing does, and the router and the form context create their
// tokens at start — all in the entry, which every page reaches through the outlet. Same machine, same
// day, the built dist: main entry 40.0 → this branch 40.2 KB (+172 B in the entry chunk), js 467.2 →
// 468.0 KB; main sat on the entry's ceiling already.
// js 468 → 469: mutation() takes a concurrency policy, a signal per call, cancel(), enabled() and
// keeps optimistic values as overlays (#500), and pdx-button reads the policy. Same machine, same
// day, the built dist: main js 467.8 → this branch 468.1 KB, entry 40.1 → 40.2 KB; blocking did not
// move.
// js 469 → 471: the ticket page reads its record through `@loader ticket: loadTicket;` (#507) — the
// loader's own module, the `@await` block that renders the record, and the router's `loaderSource`
// (#506) now reached by a page. Same machine, same day, the built dist: main js 468.4 → this branch
// 470.1 KB, entry 40.5 → 40.8 KB, blocking 96.8 → 97.0 KB, both still within theirs.
// entry 41 → 42, blocking 97 → 98: a loader's outcomes (#147) — the outlet renders a level's error
// page at any depth, with a retry, and the router turns what a loader throws into a redirect, a
// not-found or an error page. The outlet is in the entry, so all of it is. `redirect()` and
// `notFound()` themselves are not: the router recognises them by a marker, and only the loaders that
// throw them import them. Same machine, same day, the built dist: main entry 40.8 → this branch
// 41.1 KB, blocking 97.0 → 97.4 KB, js 470.1 → 470.4 KB.
// entry 42 → 43, js 471 → 472, blocking 98 → 99: a loader's results are kept in core's cache (#148),
// and the router imports the cache statically, so every routed app carries it in its entry. Loading
// it on demand kept the entry at 41.7 KB but put the module between a navigation and its loader's
// data — three waves where `first-paint-waves.spec.ts` (L4) holds two. Same machine, same day, the
// built dist: main entry 41.1 → this branch 42.6 KB, blocking 97.4 → 98.9 KB, js 470.4 → 472.0 KB.
// css 63 stays: a template that writes nothing inside a component's tag gets the donut scope's
// single-root form (#511). Same machine, same day, the built dist: main 63.0 → this branch 62.3 KB,
// against 59.5 KB for this branch built with `target: 'baseline-2024'` — the 2026 target's cost
// falls from 3.5 to 2.8 KB; what is left is the pages that do write inside a component's tag. The
// budgets are whole kilobytes, and 62 is under the measurement.
// js 472 → 473: the text fields declare their value as a model and commit through the native
// `change` (#479). Seven components import `model`, the clear and stepper paths dispatch the commit
// themselves, `onControlValue` waits for a control's class, and the masked input answers
// `getFormatted()` and `isValid()`. The pre-push build: main 472.0 → this branch 472.1 KB.
// js 473 → 474 (owner's OK): a control binds a form field through its model (#128) — the field's
// two-way protocol in core, its `.number` parse error, `pdx-form-field`'s `:field`. Same machine, same
// day, the built dist: main 483 836 → this branch 484 351 bytes gzip (472.5 → 473.0 KB); CI's Linux
// build measured the branch at 473.1.
// js 474 → 469: inside `<pdx-form :form>` a control binds its field through its model, and the name
// wiring the compiler injected on every named control and form field is gone (#128). The pre-push
// build: main 473.0 → this branch 468.8 KB.
// js 469 → 470, blocking 99 → 100 (owner's OK): a model declared `{ form }` makes its component
// form-associated (#135). The wiring lives in `form/form-model.ts` and reaches a bundle through
// `model()`, which the library's value components import, so the showcase carries it before any of
// them declares `{ form }`; `component()` keeps only the three form callbacks. The required message
// is the browser's own, read from a native input, so core's validators stay out. Same machine, same
// day, the built dist: main js 468.7 → this branch 469.5 KB, blocking 99.0 → 99.1 KB, entry 42.8 → 42.9 KB.
// blocking 100 → 101 (owner's OK): a descriptor declares its variant axes (#512), and `component()`
// turns each into a typed prop with the first value as default, reflected on the host through the
// same `host` bindings a descriptor writes by hand. Every component carries it before any of them
// declares `variants`. Same machine, same day, the built dist: main blocking 100.0 → this branch
// 100.1 KB; entry 43.0 and js 467.9 KB stay within theirs.
// css 63 → 64, blocking 101 → 102 (owner's OK): the text fields (#627) and the pickers (#628) are
// drawn by `@variant` rules keyed on the host's `size`, and each rule is a host selector as well as
// the native class it replaced — `:where(:is(pdx-input, …, pdx-date-picker)[size="sm"]) > [data-part="root"],
// .pdx-input-sm`. The pre-push build: main (after #627) css 63.0 → this branch 63.3 KB, blocking
// 100.9 → 101.0 KB. The remaining variant batches (#629–#632) add more of the same.
// css 64 → 65 (owner's standing OK for #631–#633, at most +1 KB a batch): the surfaces, navigation
// and display components (#632) are drawn by `@variant` rules keyed on the host, each a host selector
// beside the native class it replaced, and tabs' pills rules are written twice, once for the host's
// `variant` and once for the theme's `[pdx-tab-style="pill"]`, which shared one `:is()` before. Same
// machine, the built dist: main (after #631) css 63.9 → this branch 64.1 KB; blocking stays 101.4.
// js 470 → 471 (owner's OK): the pickers' beta contract (#287) — pdx-color-picker's states, parts,
// `open-change` and overlay verbs, and pdx-form-field's rule that finds its swatch first. Same machine,
// the built dist: main js 469.7 → this branch 470.2 KB (+466 bytes).
// blocking 102 → 103 (owner's OK): pdx-menu's beta contract (#288) — its `open` model, the `open`
// state, its parts, `show()`/`toggle()` and the focus it gives back on close. The shell's profile and
// language menus draw with it, so it ships before the first paint. The pre-push build: main blocking
// 101.9 → this branch 102.1 KB.
// js 471 → 472 (owner's OK): pdx-tabs' beta contract (#289) — its `value` model, the loading,
// bordered and overflow states, its parts and the busy active panel. Main sat on the ceiling (it
// passed 471); the built dist of this branch weighs 471.1 KB.
// css 65 → 66 (owner's OK): pdx-nav-menu's beta contract (#289) — its host classes became the ready
// and collapsed states and its entries' classes their ARIA attributes, so nav.css selects
// `pdx-nav-menu:state(collapsed)` and `[aria-expanded="true"] > .pdx-nav-chevron`, each longer than
// the class it replaced. The built dist: 66609 bytes locally, which rounds to 65.0, and 65.1 KB on
// the CI's Linux runner.
// entry 43 → 43.5 (owner's OK): pdx-icon's beta contract (#291) — its styles moved from inline to
// icon.css, which travels with the component. The icon is a chunk of its own, not in the entry; what
// the entry gains is the stylesheet's name in Vite's preload map, listed by every route that draws an
// icon. The built dist: main 43.0 KB → this branch 44090 bytes (43.057 KB, which rounds to 43.1).
// css 66 → 67 (owner's OK, for the batches of #293): pdx-form-field and pdx-field-group draw their
// conditions from their host's custom states, and each rule keeps the native class beside the
// `:where(pdx-form-field):state(…)` form, for markup written without the component. Main sat on the
// ceiling: 66 KB on the CI's line; the built dist of this branch weighs 66.1 KB locally.
// entry 43.5 → 43.6 (owner's OK): pdx-app-shell (#1023) changes no byte of the entry's code — the
// two builds are the same length, 130799 characters — only the content hashes of the chunks named in
// Vite's preload map (pdx-nav-menu, the shell), which gzip packs 14 bytes worse. The built dist:
// main 44577 → this branch 44591 bytes gzipped. Main sat on the rounding edge, 43.5 on the CI's line.
// js 472 → 473 (owner's OK): pdx-scheduler's month, year and agenda views (#1020, part 4) — their
// templates, the calendar model and the year's keys, in the scheduler's chunk, which the showcase's
// scheduler page loads. Main sat on the ceiling; CI's Linux build measured the branch at 472.1 KB.
// js 473 → 473.2 (owner's OK): no code of ours — vite 6.4.4 → 6.4.6 brings rollup 4.64.3 → 4.68.5,
// which no longer drops the default branches of a parameter every caller sets (flip()'s and shift()'s
// `padding ?? …` in core's positioning.ts, public API with documented defaults). Measured on the same
// tree: +140 bytes gzipped spread over 72 chunks, 472.9 → 473.0 KB locally, 473.1 on CI's Linux build.
// js 473.2 → 477.3: every list page defers what a click opens, as /tickets does (#1201). No code is
// added; the forms the routes imported statically now load behind `@defer (idle)`, so Rollup splits
// what the routes shared into chunks of their own, and each gzipped alone loses the dictionary they
// shared — the cost #449 measured. What a route loads before it paints fell, on top of the first
// paint: /customers 175.0 → 105.2 KB, /sites 162.3 → 96.9, /employees 161.7 → 96.3, their contracts
// 124.3 → 28.9, /assets 119.9 → 102.8, /services 105.1 → 98.0 (gzip level 9). The whole of the JS,
// same machine, same level: main 472.5 → this branch 476.5 KB; this file's own measure reads 477.2.
// entry 43.6 → 43.9 (owner's OK): static @for rows (#1233). The shell has a row that reads only its
// item, so the entry carries what builds one — the renderer of list-static.ts, the rebuild of a row
// whose kept key has a new item, collectIfAny — and list.ts's calls to it. A list without static rows
// or @empty does not bundle that code (the jfb app stayed at 14.4 KB). The built dist: this branch
// 44939 bytes gzipped locally, 43.9 KB on the CI's line, where main sat at 43.5.
// js 477.3 → 477.6 (owner's OK, standing for #1210's batches, ≤ +1 KB each): pdx-divider, pdx-spinner
// and pdx-progress moved to .pdx, each lighter alone (0.93×, 0.78×, 0.86×). While the library is half
// moved, a bundle carries both renderers — html``'s engine for the components still in TypeScript, the
// compiled render's helpers for the moved ones — and each move brings helpers no chunk had yet. The
// built dist: 477.3 KB locally, 477.5 on the CI's line. The engine (~4–5 KB) leaves when the last
// component does; the budget comes down then.
// entry 43.9 → 44.1 (owner's OK): value rows (#1237). A row that reads its item as a value is updated
// in place for a new item — core's collectRowRuns, and list-static.ts's update beside its rebuild —
// so the entry carries that code. What it buys, on js-framework-benchmark's script time (median of 3
// runs): create 1k 7.8 → 6.2 ms, replace 14.7 → 11.9, update every 10th 4.8 → 3.4. The built dist:
// 44.1 KB locally.
// entry 44.1 → 43.5, blocking 103 → 102.5 (#1246): core's modules that did work at load — viewport,
// adaptive, online, rtl, the overlay stack, the context protocol — leave an entry that does not use
// them, and the theme restore and the splash come as two boot modules the pdx() plugin imports. The
// built dist: entry 43.4 KB, blocking 102.4 KB, js 477.4 KB locally; a tenth kept for CI's line.
// entry 43.5 → 43.2, blocking 102.5 → 102.2, js 477.6 → 477.3 (#1246, second part): the inspector and
// the devtools API out of the production bundle, every call into them behind DEV and the flush's
// level-1 counters through hooks only `setTelemetryLevel` installs. The built dist: entry 43.1 KB,
// blocking 102.1 KB, js 477.2 KB locally; a tenth kept for CI's line.
// entry 43.2 → 43.0, blocking 102.2 → 102.0, js 477.3 → 476.9 (#1246, part 3a): HMR's bookkeeping —
// each setup's signal map, the live-instance registry, the state save and restore — behind DEV. The
// built dist: entry 42.9 KB, blocking 101.9 KB, js 476.8 KB locally; a tenth kept for CI's line.
// entry 43.0 → 43.2, js 476.9 → 477.1, blocking 102.0 → 102.2 (#1246, part 3b): a prop's property is
// the class's accessor, defined once, not an accessor and two closures defined on every instance at
// every mount. The accessor reads the instance's signals by index, and while unmounted holds a value
// set early or defers to the HTMLElement member a prop is named after: more code than the closures,
// once per app. What it buys, measured beside main in Chromium: 1,000 components with six props mount
// in 0.73–0.80× the time and are removed in 0.54–0.64×; the filter popover's value list mounts in 0.91×
// main's, the conditions and pdx-select in 0.94× (scenario-pilot-mount). The built dist: entry 43.1 KB,
// blocking 102.1 KB, js 477.0 KB locally; a tenth kept for CI's line.
// entry 43.2 → 43.3, js 477.1 → 477.3, blocking 102.2 → 102.3 (#1246, part 3c): a compiled component is
// defined with `defineComponent` and the features it declares, `{ expose, host }`, so an app whose
// components declare neither carries neither (the hello scenario 8,064 → 7,508 B gzip). This app uses
// both, through `@pdxui/ui`'s components, and pays the definition's indirection once and the features
// object in each component that names one. The built dist: entry 43.2 KB, blocking 102.2 KB, js 477.2 KB
// locally; a tenth kept for CI's line.
// js 477.3 → 477.4 (#1246, part 3c): the form API in FormPdxElement, the base of a form-associated
// component only (hello 7,505 → 7,237 B). This app still defines most of its library components with
// component(), which carries every feature, so it carries FormPdxElement as a subclass: entry 44,180 →
// 44,237 B. The built dist: entry 43.2 KB, blocking 102.2 KB, js 477.3 KB locally; a tenth kept.
// entry 43.3 → 43.4, blocking 102.3 → 102.4 (#1246, part 3c): slot projection in its own module, carried
// by a component whose template renders a <slot> (hello: 7,237 → 6,784 B). This app's library still
// defines most components with component(), which carries every feature: entry 44,237 → 44,303 B, a
// module's boundary and its import. The built dist: entry 43.3 KB, blocking 102.3 KB, js 477.1 KB
// locally; a tenth kept for CI's line.
// entry 43.4 → 43.5, js 477.4 → 477.6, blocking 102.4 → 102.5 (#1246, last part): a keyed list runs its
// transitions with the animation its options name, so a list with none does not carry transitions.ts
// (the benchmark 11.8 → 10.9 KB). This app carries it anyway, through when(), dynamic() and its library,
// and pays the indirection: entry 44,303 → 44,425 B, the whole JavaScript +349 B — of which board.pdx,
// its one @for with a transition, 17, and the rest the minifier's names for the entry's exports moving
// in 77 route chunks. The built dist: entry 43.4 KB, blocking 102.4 KB, js 477.5 KB; a tenth kept.
// js 477.6 → 478.0 (owner's OK, standing for #1210's batches, ≤ +1 KB each): pdx-chip,
// pdx-button-group and pdx-radio move to .pdx. Each is lighter alone, but while both forms are in the
// bundle the html`` engine stays for the other components and the compiled helpers they first use come
// in (@host :class's binder, ::checked). The built dist: entry 43.5 KB, blocking 102.5 KB (unchanged),
// js 477.9 KB locally; a tenth kept for CI's line. The budgets come down in #1210's last batch.
// js 478.0 → 479.0 (the same standing OK, at its +1 KB): pdx-button, pdx-checkbox and pdx-input, each
// lighter alone (0.83×, 0.96×, 1.04×). The entry and the blocking bytes do not move; the route chunks
// carry +0.8 KB each through the chunk they share, where the compiled two-way bindings these three are
// the first to use (::value, ::checked) come in while html`` stays for the others. js 478.9 KB locally.
// blocking 102.5 → 102.6 (owner's OK, 2026-11-21): a value that cannot change is written with no effect
// (#1270) — core's four binders take the value and a `once` flag, a branch each, in the code every app
// loads before it paints. In exchange each constant binding outside a row (a literal, a `const`
// template literal such as an id, a `:x.once`) makes no effect at mount. The built dist: blocking
// 102.6 KB, entry 43.5 KB, js 478.6 KB locally.
// js 479.0 → 480.0 (the same standing OK for #1210's batches, at its +1 KB): pdx-form-field moves to .pdx,
// 1.02× alone with its wiring module (3,513 against 3,461 B). The whole JavaScript grows while html``
// stays for the components not yet moved: CI's line read 479.7 KB before the field's $derived, which
// adds a few bytes more, so the whole kilobyte is kept.
// js 480.0 → 481.0 (the same standing OK for #1210's batches, at its +1 KB): pdx-masked-input and
// pdx-tag-input move to .pdx, each lighter alone (0.75× with its mask module, 0.93×). pdx-tag-input is
// the first of the showcase's components to render a snippet with `@render` and its chips with a keyed
// `@for`, whose runtime the showcase did not carry before: its chunk +613 B, masked-input's +127 B, the
// whole +1.0 KB. That runtime is a module of its own, core's renderer/render-snippet.ts: in
// renderer/snippet.ts, beside the `declaredSnippet` most components read, it went into the chunk that
// loads before the first paint (blocking 102.5 → 102.7). The built dist: blocking 102.5 KB (unchanged),
// entry 43.5 KB, js 480.3 KB locally.
// js 481.0 → 482.0 (the same standing OK for #1210's batches, at its +1 KB): pdx-segmented and
// pdx-color-picker move to .pdx, 1.09× and 1.03× alone (color-picker with its colour-math module). Their
// chunks grow more than they do, +410 and +594 B against +185 and +132 B alone, with the compiled code
// they are the first to use while html`` stays for the others; Rollup rearranges three shared modules
// (form-registry, own-prop, selector: net +224 B), every other chunk −351 B. The whole +0.9 KB. The
// built dist: entry 43.5 KB, blocking 102.5 KB (unchanged), js 481.2 KB locally.
// js 482.0 → 483.0 (the same standing OK, for a core fix #1210's next move waits on): a component mounts
// untracked by the effect around it (#1309). CI read js 481.8 → 482.1 KB on the same trees, twice, and
// blocking 102.5 → 102.6. The local build of both, chunk by chunk, reads the opposite: the entry +17 B,
// the whole −98 B. The difference between the two builds is not explained; it is recorded on #1287 with
// the measurements, and this budget follows CI's line, which is the one that gates.
// blocking 102.6 → 102.9 (owner's OK, 2026-11-23): pdx-dropdown-menu moves to .pdx (#1210). The shell's
// avatar menu ships it before the first paint. It is lighter alone (2,743 against 3,067 B, 0.89×), but its
// chunk grows +193 B gzip: the compiled form imports six more names from core's chunk (defineComponent,
// staticBlock, staticMarkup, onNextFrame, slotProjection, exposeOnElement), and its setup is longer than
// the TypeScript one by its prop aliases and emitters. No core runtime the first paint did not carry
// comes in. Main and this branch built the same day: blocking 102.58 → 102.77 KB; a tenth kept for CI's line.
// js 483.0 → 483.9 (the same standing OK for #1210's batches, within its +1 KB): pdx-file-upload moves to
// .pdx, 1.08× alone. Its chunk +760 B gzip: a compiled template where the TypeScript one was an html``
// string, and html`` stays for the components not moved yet. pdx-tag-input and it both render a snippet
// with `@render`, so core's render-snippet leaves tag-input's chunk for one of its own (+377 B, tag-input
// −195 B). The whole +1.1 KB; the built dist: js 483.8 KB locally.
// entry 43.5 → 43.6 (owner's OK, 2026-11-23): with pdx-file-upload the entry chunk is +17 B gzip
// (44,582 → 44,599 B), which crosses the tenth it rounds to (43.54 → 43.55 KB).
// js 483.9 → 484.1 (the same standing OK for #1210's batches): pdx-menu moves to .pdx, 0.83× alone
// (3,559 against 4,266 B). The whole +0.2 KB while html`` stays for the components not moved yet; the
// built dist: js 484.0 KB locally, entry and blocking unchanged.
// js 484.1 → 477.6 (#1346): a URL binding and a component's bound prop are one call to core each
// (`bindUrl`, `bindComponentProp`), not an effect written out at every binding site; measured 477.5 KB
// locally, entry, css and blocking unchanged.
// js 477.6 → 477.8 (the standing OK for #1210's moves): pdx-toast moves to .pdx, 0.88× alone with its
// service and icons (1907 against 2156 B). The showcase raises toasts, and html`` stays for the
// components not moved yet. Measured 477.7 KB locally; entry, css and blocking unchanged.
// js 477.8 → 478.2 (the standing OK for #1210's moves): pdx-dialog moves to .pdx, 0.97× alone (2095
// against 2151 B). The showcase opens dialogs, and html`` stays for the components not moved yet.
// Measured 478.1 KB in CI and 477.9 locally after a clean rebuild: the two agreed on the move before
// this one (477.7), and the 0.2 KB between them is not explained. The ceiling is held to CI's figure.
// Entry, css and blocking unchanged.
// js 478.2 → 478.5 (the standing OK for #1210's moves): pdx-chart moves to .pdx, 0.91× alone (3101
// against 3393 B). The showcase's dashboard draws charts, and its chunk takes the compiled template's
// code where html`` stays for the components not moved yet. Measured 478.5 KB in CI and 478.2 locally,
// the same gap as the dialog's move; the ceiling is held to CI's figure. Entry, css and blocking
// unchanged.
// js 478.5 → 478.6 (the standing OK for #1210's moves): pdx-time-picker moves to .pdx, 0.89× alone with
// its strings module (3137 against 3512 B). The showcase's forms use it; its strings and form-control
// registration are a module of their own beside it, and html`` stays for the components not moved yet.
// Measured 478.6 KB locally; entry, css and blocking unchanged.
// js 478.6 → 478.7 (the standing OK for #1210's moves): pdx-breadcrumb moves to .pdx, 0.79× alone with
// its types module (1402 against 1770 B). The showcase's shell and pages draw it, and their chunks take
// the compiled template's code where html`` stays for the components not moved yet. Measured 478.7 KB in
// CI and 478.5 locally, the gap of the moves before; the ceiling is held to CI's figure. Entry, css and
// blocking unchanged.
// js 478.7 → 479.1 (the standing OK for #1210's moves): pdx-alert-dialog moves to .pdx, 1.03× alone
// (2333 against 2256 B): its template is compiled, where the TypeScript version wired its two buttons
// imperatively, and the showcase's CRUD pages draw it. Measured 478.9 KB locally; CI has read the
// moves before 0.2 KB above the local figure, so the ceiling is held to that. Entry, css and blocking
// unchanged.
// js 479.1 → 479.2 (the standing OK for #1210's moves): pdx-command moves to .pdx, 0.93× alone (3456
// against 3701 B), but its type module and its compiled snippet land in other chunks than the
// TypeScript file did: 479.0 KB measured locally, held to CI's figure as above.
// js 479.2 → 479.3 (the same standing OK): pdx-drawer moves to .pdx, 0.91× alone (2526 against 2788
// B); the total measured 479.1 KB locally, and CI has read about 0.2 KB above the local figure.
// js 479.3 → 479.5 (the same standing OK): pdx-calendar moves to .pdx, 0.91× alone with its two
// modules (5308 against 5835 B), and the total still grew 0.2 KB, the cause not isolated: 479.3 KB
// measured locally, held to CI's figure as above.
// js 479.5 → 480.0 (the same standing OK): pdx-date-picker moves to .pdx, 0.88× alone with its
// modules (6944 against 7882 B, typed-date counted on both sides), but its chunk grows 398 B gzip
// with the same file count; the per-chunk diff and the cause are on #1287. 479.8 KB measured locally,
// held to CI's figure as above.
// js 480.0 → 480.3 (the same standing OK): pdx-bulk-actions moves to .pdx, 1.17× alone (1703 against
// 1459 B), the blocks of its template; by #1379 its weight is read here, where /customers renders it
// inside pdx-entity-grid: that route grows 0.3 KB gzip. 480.0 KB measured locally, held to CI's
// figure as above.
// js 480.3 → 481.0 (the same standing OK): pdx-nav-menu moves to .pdx, 0.81× alone with its siblings
// (4689 against 5793 B). The TypeScript version imported `declaredSnippet`, which put core's
// renderer/snippet.ts in the shell chunk every route shares; the .pdx reads its snippets as values,
// so that module leaves the shell (-59 B) for a chunk of its own, `snippet`, which the ~20 route and
// component chunks that still call it import (+181 B for the chunk, a few bytes of import in each).
// Blocking 102.6 KB is unchanged. 480.5 KB measured locally against 479.8 on main; the split is
// #1287's.
// entry 43.6 → 43.7 (the owner's OK, on #1448): the new `snippet` chunk is named in Vite's preload
// map in the entry, +25 B, which took CI's entry from 43.6 to 43.7 KB; locally it rounds to 43.6.
// js 481.0 → 481.5 (the same standing OK): pdx-autocomplete moves to .pdx, 0.95× alone (4636 against
// 4902 B gzip), but the pdx-tag-input chunk it is bundled into grows 242 B: its template compiles to
// blocks where the TypeScript version shared html``'s engine, as the moves before it found. +439 B
// over 77 files, the entry +16 B (44698 B, 43.65 KB, still under 43.7). 481.0 KB measured locally
// against 480.5 on main.
// js 481.5 → 482.4 (the same standing OK): pdx-select moves to .pdx. Its chunk is 8040 B gzip against
// 7063 on main's build: the module minifies to the length it had (19866 against 19844 B) and
// compresses worse (6782 against 5760 B gzip), its compiled template static markup and walks where
// html`` repeated one shape per binding (#1287). The `snippet` chunk is gone with it, -181 B: no
// component in the showcase reads a snippet through `declaredSnippet` any more. 482.3 KB measured
// locally, the entry unchanged at 43.6.
// js 482.4 → 484.8 and blocking 102.9 → 103.0 (the owner's OK, on #1275): a block's bindings run in
// one effect, where each made its own. A block with two or more declares its group and runs it
// (`,u=[]` … `Be(u)` minified), each binding passes it (`,u`), and core carries `bindGroup` and
// `bindText`. The trade is the effects: pdx-fieldset written declaratively went from 1.41× its
// TypeScript version's mount to 1.01×. 484.8 KB and 103.0 KB measured locally against 482.3 and 102.6
// on main; the entry unchanged at 43.6.
// js 484.8 → 485.2 and blocking 103.0 → 103.1 (the owner's OK, on #1275): the values the bindings have
// with the props at their defaults go into the static markup and to `bindGroup` (`Be(u,[…])`), which
// writes only what differs — the fieldset's whole mount, the frame after it included, 0.70–0.76× its
// TypeScript version's. 485.2 KB and 103.1 KB measured locally, held to CI's js figure, 485.4; the
// entry unchanged at 43.6.
// js 485.4 → 486.0 (#1210's standing OK, its last moves in #1454): pdx-wizard moves to .pdx. Its own
// code is not what grows: the TypeScript wizard imported core's `model()`, whose module imports
// `form/form-model.ts`, and with that importer gone Rollup takes form-model (889 B) out of the
// pdx-dropdown-menu chunk (-714 B) into a chunk of its own, which each of ~30 form-component and page
// chunks now imports by one more statement (+18 to +35 B each). +1051 B over 472 files against 471;
// blocking falls 103.1 → 102.5. 486.0 KB measured locally against 484.9 on main; the entry unchanged
// at 43.7.
// entry 43.7 → 43.8 (the owner's OK, on #1287): the block helpers make their fragment and markers in
// the inert document a block's copy lives in (`blockDocument()`), so an `@if` no longer moves its
// content into the page's document and back before the component is appended. +22 B gzip in the
// entry chunk (44737 → 44759 B at level 9), which holds when/match/repeat; the whole js −94 B. On CI,
// pdx-form-template mounted 1.10× → 0.75× its TypeScript version, pdx-wizard 1.02× → 0.87×.
// entry 43.8 → 37.3, js 486.0 → 483.4 and blocking 103.1 → 99.4: pdx-form-template, the last
// component written in TypeScript, moves to .pdx (#1454). With no component left on html`` and the
// component() path, nine of core's modules leave the entry: template.ts and template-plan.ts (the
// html`` engine), host, slots, channel, form-element, attach, gestures, two-way-value. Seven now load
// with the lazy chunks that still use them (pdx-dropdown-menu's, pdx-bulk-actions', form-element's),
// two are in no chunk. Measured locally against 43.8 / 486.0 / 102.5 on main.
// blocking 99.4 → 99.5 (the owner's OK, on the tour batches; CI's figure): the generic busy veil skips
// an element marked `data-pdx-busy="own"` (#1498) and pdx-block-ui's message sits on a surface of its
// own (#1530), a few rules in the design CSS that loads before the first paint.
// css 67 → 67.1 and blocking 99.5 → 99.6 (the owner's OK, on the tour batches; CI's figures): the
// tonal secondary derived from the primary (#1504), the toggle's sizes and pressed fill (#1515) and
// the dividers of filled button groups (#1500).
// css 67.1 → 67.2 and blocking 99.6 → 99.7 (the owner's OK, on the tour batches; CI's figures): every
// control boundary at 3:1, the slider's and the segmented control's as an inset ring (#1511), and
// the skeleton's derived fill (#1501).
// js 483.4 → 485.1, css 67.2 → 67.5 and blocking 99.7 → 100.1 (the owner's OK for this batch, above the
// standing +0.5): controls draw their icons as SVG glyphs, not text characters (#1507), and everything
// that opens in place draws one disclosure arrow (#1491). The glyphs are ten icons in one generated
// module with no import, shared/glyph-data (546 B); a first version imported the ten icon modules,
// each its own chunk, and Rollup hoisted all ten into every page that drew one glyph: +5.8 KB. The
// rest is 20–60 B per component chunk, the import and the new code (names, boolean cells, the
// arrow); css and blocking are disclosure.css, which the nav menu in the shell imports. Measured
// locally against 483.5 / 67.2 / 99.7 on main; the entry unchanged.
// js 485.1 → 487.1 and entry 37.3 → 37.4 (the owner's OK for this batch, above the standing +0.5):
// pdx-masked-input's date follows the locale and its European presets check what they hold (#1512),
// +1294 B gzip in its chunk: the IBAN lengths by country, the codice fiscale's odd-position table,
// the mod-97, check-character and Luhn checks, the locale's date order. Numbers follow the app's
// locale (#1524): shared/locale's appLocale and cached Intl formatter, +149 B, read by the grid,
// the chart, the statistic and the file upload, and the entry's +25 B. The filter operators'
// strings in the app's language (#1519): +145 B in pdx-data-grid. Measured locally against
// 37.3 / 485.1 on main built the same day; css and blocking unchanged.
// js 487.1 → 487.5, css 67.5 → 67.7 and blocking 100.1 → 100.3 (the owner's standing OK on the tour
// batches, ≤ +0.5): pdx-chart's chunk +530 B gzip — the canvas sized to its box and the gauge fitted
// to its area (#1528), labels thinned before they turn and a legend that moves under a narrow plot
// (#1529), the palette and the semantic colours a series asks for (#1520); css and blocking are the
// eight `--pdx-chart-n` tokens in tokens.css. Measured locally against 486.9 / 67.5 / 100.1 on main
// built the same day; the entry unchanged.
// js 487.5 → 488.0 (the owner's standing OK on the tour batches): pdx-data-grid's resized column
// fixed and its least width measured from its content (#1493), the filter's focus kept across a
// header rebuild (#1494), a radio per row under single selection (#1526), and an unpaged source's
// pager in pdx-pagination (#1523). Measured locally against 487.5 on main built the same day;
// entry, css and blocking unchanged. js 488.0 → 488.5 (the owner's OK for this batch): a measured
// least width written on the cells drawn instead of drawing the grid again.
// css 67.7 → 67.8 (the owner's standing OK on the tour batches): pdx-field-list's quiet remove
// (#1518) and the textarea's rows rule (#1505). Measured locally against 67.7 on main built the
// same day; entry and blocking unchanged. js 488.5 → 488.7 (the same OK), CI's figure for this batch
// and this machine's on a fresh build: form.valid()'s rules, the validators' bounds, the field list.
// css 67.8 → 68.1 (the owner's standing OK on the tour batches): the layout batch's design CSS — the
// tabs' themes (#1522), the rich-text mark's pair (#1521), segmented full (#1509), the scheduler's
// all-day label (#1495), the field tags' sizes (#1510), the flag ring (#1492), the vertical wizard's
// grid (#1531). Measured locally against 67.8 on main built the same day; entry, js and blocking
// unchanged.
// js 488.7 → 489.7 and css 68.1 → 68.3 (the owner's OK for this batch): pdx-time-picker as a field
// with a popup of arrows (#1517). Measured locally against 488.6 / 68.1 on main built the same day:
// ~600 B in the pdx-date-picker chunk, which holds the time-picker (the popup's wiring, the clock
// button, the readouts, the input's size class on the field), and ~20 B in each page chunk from
// minified names moving; the css is the field's rules. Entry and blocking unchanged.
// js 489.7 → 489.8 and css 68.3 → 68.4 (the owner's standing OK on the tour batches): the data and
// navigation batch — the data grid's own Edit/Delete as actions() icons, the edit drawer's title in its
// header and the entity grid's row name, the chart's DOM title, the menubar's Tab, the rich-text
// placeholder and table columns (#1527, #1557, #1558, #1560). Measured locally against 489.6 / 68.3 on
// main built the same day; entry and blocking unchanged.
// js 489.8 → 490.2 (CI's figure; 490.1 locally), css 68.4 → 68.5 and blocking 100.3 → 100.4 (the
// owner's standing OK on the tour batches): the tour's follow-ups — pdx-slider's labelled marks redrawn from their props (#1551),
// pdx-rating's icon (#1552) and pdx-mention reading its markup back (#1555); css and blocking are the
// marks' label rules and the rating's painted glyph. Measured locally against 489.8 / 68.4 / 100.3, the
// figures main was merged at today; the entry unchanged.
// js 490.2 → 490.6 (the owner's OK; 490.5 locally, +0.1 for CI's figure): pdx-data-grid's card layout
// (#1614) — the width observer and `cards` state, data-label on every cell, the Sort menu. CI measured
// 490.3 before the observer was made lazy, which added ~0.2; entry, css and blocking unchanged.
// js 490.6 → 491.0 (the owner's OK; 490.9 locally, +0.1 for CI's figure): pdx-pagination's `layout`
// (#1615), the parser, its per-part builders and the two groups, in every list route's pager. Entry, css
// and blocking unchanged.
// js 491.0 → 491.2 (the owner's OK; CI's figure): pdx-number-input with no steppers by default (#1617) —
// the field a spinbutton with or without them, its value said always, and the caret rule read from
// the resolved controls. Entry, css and blocking unchanged.
// css 68.5 → 69.2 (the owner's OK): pdx-spinner's seven shapes, chosen by the theme (#1618). Each
// shape's rule is written twice, for a `variant` and for the theme's `--pdx-spinner-shape`, and under
// baseline-2026 the theme's half becomes its own @container style() block. Measured locally against
// 68.5 on main built the same day; the js fell 0.4 (no SVG ring, no progress.css), entry and blocking
// unchanged.
// entry 37.4 → 37.5 (the owner's OK): named formats (#1619). initI18n, in the entry, registers an
// app's numberFormats and dateFormats, so the registry and the lookup by name are there; the unknown
// name's warning is behind DEV and leaves the build. Measured locally against 37.4 on main built the
// same day; js 491.0 within its budget, css and blocking unchanged.
// js 491.2 → 493.1 (the owner's OK): pdx-chart's point click and selection (#1620), in the chart's
// chunk — a hit-test per kind of mark, the selection model and its drawing, the keyboard's two axes.
// Measured locally against 491.0 on main built the same day; entry, css and blocking unchanged.
// js 493.1 → 493.3 (the owner's OK; 493.2 locally, +0.1 for CI's figure): the filter builder's
// saved-filters strings (#1621), in the shared strings every component loads; the showcase does not use
// the filter builder. Entry, css and blocking unchanged.
// js 493.3 → 493.9 (the owner's OK; 493.7 locally, CI's figure 493.9) and css 69.2 → 69.5 (the
// owner's OK): pdx-color-picker's `shape` (#1622) — the value's text and its ink in the picker's chunk,
// the circle and field rules with their size combinations in its stylesheet. Entry and blocking unchanged.
// js 493.9 → 494.4 (the owner's OK; CI's figure): pdx-chart split by responsibility (#1657), no
// behaviour changed — the modules' boundaries and the geometry the engine hands its interaction and plot
// modules, in the chart's chunk. Entry, css and blocking unchanged.
// css 69.5 → 69.6 (the owner's OK; CI's figure): pdx-color-picker's input shape follows the theme's
// pdx-input-style (#1661) — the filled and underlined rules in the picker's stylesheet. Entry, js and
// blocking unchanged.
// js 494.4 → 495.4 and css 69.6 → 69.7 (the owner's OK; CI's figures): toasts past maxVisible wait
// instead of being dropped, configureToasts, and swipe to dismiss (#1703) — the queue's waiting list,
// onSwipe's move/release callbacks, pdx-toast's swipe, and the touch-action rule. Entry and blocking
// unchanged (37.5, 98.9).
// js 495.4 → 497.7 and css 69.7 → 69.8 (the owner's OK; CI's figures): tree data in pdx-data-grid
// (#1670) — grid-tree.ts, core's flattenTree, the tree cell's styles, and the grid page's new demo
// section. Entry and blocking unchanged (37.4, 98.9).
// js 497.7 → 498.6 (the owner's OK; CI's figure): Ctrl+C in pdx-data-grid (#1671) — grid-copy.ts,
// useClipboard's HTML flavour and the key. Entry, css and blocking unchanged (37.4, 69.8, 98.9).
// js 498.6 → 499.7 and css 69.8 → 69.9 (the owner's OK; CI's figures): the cell range in
// pdx-data-grid (#1672) — grid-range.ts, its keys and drag, and the range's outline styles. Entry and
// blocking unchanged (37.4, 98.9).
// js 499.7 → 499.9 (the owner's OK; CI's figure): pdx-listbox (#1673), its showcase page and three
// demos. Entry, css and blocking unchanged (37.4, 69.9, 98.9).
// js 499.9 → 502.2 (the owner's OK; CI's figure): the sankey type of pdx-chart (#1674), its layout
// and drawing, and its demo section. Entry, css and blocking unchanged (37.4, 69.9, 98.9).
// js 502.2 → 504.1 (the owner's OK; CI's figure): the bullet type of pdx-chart (#1675), its layout,
// drawing and description, and its demo section. Entry, css and blocking within theirs (37.4, 69.9, 99).
// js 504.1 → 506.1 and css 69.9 → 70.0 (the owner's OK; CI's figures): the treemap type of pdx-chart
// (#1676), its layout, drawing and drill-down, the breadcrumb's styles, and its demo section. Entry
// and blocking within theirs (37.5, 99). js 506.3 with the chart's Italian strings (CI's figure).
// js 506.3 → 506.4 (the owner's OK; CI's figure): a component's URL-named prop given a function or an
// object as it is (#1731), in core's bindUrl. Entry, css and blocking unchanged.
// js 506.4 → 506.5 (the owner's OK; CI's figure): a @for row whose root is a block answers its nodes
// from the live range between its markers (#1736), in core's list. Entry, css and blocking unchanged.
// js 506.5 → 506.7 (the owner's OK; CI's figure): pdx-highlight (#1680), its showcase page and two
// demos, and the collation matcher the autocomplete now shares. Entry, css and blocking unchanged.
// js 506.7 → 507.2 (the owner's OK; CI's figure): pdx-recurrence-editor (#1681), its showcase page
// and two demos; the scheduler's editor renders it instead of its own fields. Entry, css and
// blocking unchanged.
// entry 37.5 → 37.6 (the owner's OK): the library's shipped language is a layer of the component
// strings registry, between an app's override and the English default (#1684), and the router puts
// that registry in the entry. Measured +17 bytes gzip (38435 → 38452). js, css and blocking unchanged.
// js 507.2 → 507.3 (the owner's OK; CI's figure): core counts Hindi in its own plural categories, 0
// with one (#1688), a row of the plural table every app with `$t` carries. The showcase loads none of
// the library's language modules, so the eight languages of #1688 weigh nothing here. Entry, css and
// blocking unchanged.
// js 507.3 → 508.5 and css 70.0 → 70.1 (the owner's OK; measured here, CI's figures before the
// lazy load 507.8 and 70.1): pdx-nav-menu's `filter` (#1689), which the sidebar's search uses. Its
// code — the tree walk, and the matcher it shares with pdx-autocomplete — is imported when the filter
// is first set, so it left what a first paint waits for: blocking 100.6 → 100.1 measured here, within
// its budget. That load is two chunks of their own, which is the +0.6 of the total against the static
// import (507.9 here). css: the mark and the empty state, in the menu's stylesheet. Entry unchanged.
// js 508.5 → 508.6 (the owner's OK; measured here): the English counts of pdx-autocomplete,
// pdx-select and pdx-command are ICU plurals (#1771), so one match is «1 result available» — the
// three strings are in the shared registry every component reads. Entry, css and blocking unchanged.
// js 508.6 → 513.0, css 70.1 → 71.2 (the owner's OK): the ticket's attachments are the
// attachments-panel block (#1695), which brings pdx-popconfirm (Delete is asked first, the page had no
// delete) and pdx-progress (the page drew its own bar) to that route. js 512.9 locally, 513.0 in CI.
// Entry and blocking unchanged.
// js 513.0 → 513.9, blocking 100.4 → 100.7 (the owner's OK; measured here): pdx-rich-text's toolbar
// inserts and edits tables and colours text (#1696). The showcase has no rich-text editor: what it pays
// is shared. The blocking part is the chunk a first paint preloads, which holds the registry of English
// strings every component reads (27 new ones) and the sanitizer's colour filter. The rest of the js is
// the two icons the set gained, indent-increase and indent-decrease, which the build emits as a chunk
// each, as it does every icon of the set. Entry and css unchanged.
// js 513.9 → 514.2, blocking 100.7 → 101.1 (the owner's OK; js 513.9 and blocking 100.9 measured
// here, js 514.0 in CI): pdx-rich-text's link and image popovers (#1697). The popovers are a chunk
// of their own, which the js total counts; what the first paint pays is shared — the 13 strings they
// read in the registry every component reads, and the sanitizer's branch that keeps a link's
// `target="_blank"` with its `rel`. Entry and css unchanged.
// js 514.2 → 514.5 (the owner's standing rule, no smaller design found; 514.3 in CI): pdx-rich-text's
// text alignment (#1698) — the commands, keymap and toolbar menu, the `text-align` the HTML writes and
// reads, the sanitizer's `alignment` branch, and the align-justify icon's chunk. Entry, css and
// blocking unchanged.
// entry 37.6 → 37.8, js 514.5 → 518.4, css 71.2 → 71.5, blocking 101.1 → 101.5 (the owner's standing
// rule; entry 37.6, js 518.0, css 71.4 and blocking 101.2 measured here, entry 37.7 and blocking
// 101.3 in CI, a little kept for CI's line): pdx-tabs' add, reorder
// and overflow menu (#1702). 2.5 KB of the js is two chunks the showcase never loads — the
// controller of the bar, imported once `addable`, `reorderable` or `overflow="menu"` is set (2.2),
// and the drag (0.3) — which the total counts; the rest is the three props, the ARIA wiring in its
// own module, three strings in every language, and the showcase's Italian for them. css and
// blocking: tabs.css's bar and menu rules, in the stylesheet a first paint waits for, and the
// English strings in the registry every component reads. Entry: the showcase's Italian dictionary,
// which the entry imports, gained the `tabs` namespace i18n-coverage.spec.ts requires.
// js 518.4 → 519.8 (the owner's standing rule; 519.5 here on a fresh build against 518.0, 519.3 in
// CI): pdx-file-upload's paste and folders (#1704) — the paste handler and the pasted image's name,
// a picked folder grouped by its paths, a folder refused whole over max-files, `relativePath` on
// every event and the upload, two strings in every language, and the chunk that reads a dropped
// folder, which the total counts though the showcase never loads it. Entry, css and blocking
// unchanged.
// js 519.8 → 525.4, css 71.5 → 71.9, blocking 101.5 → 102.8 (the owner's standing rule; 525.1, 71.6
// and 102.5 here on a fresh build against 519.5, 71.4 and 101.3): pdx-list's selection and virtual
// rows (#1705). The dashboard, the landing route, renders lists, so blocking pays for the rows'
// module and the list's own growth. eachVirtual is a chunk the list imports only once `virtual` is
// set: statically imported, it put the virtualizer and its module in the first paint, 106.7 KB.
// The js total also counts that chunk, the selection's chunk, and the two demo sections; css is
// list.css's option and check-box rules.
// js 525.4 → 526.7 (the owner's standing rule; 526.4 here on a fresh build against 525.1): undo and
// redo on pdx-data-grid's edits (#1706) — core's createHistory, the data source's recorder, the
// grid's keys, toolbar buttons and recorders, two strings in every language. The grid is not on the
// landing route: entry, css and blocking unchanged.
// js 526.7 → 527.6 (the owner's standing rule; 527.3 here on a fresh build against 526.4): pinned
// rows on pdx-data-grid (#1707) — grid-pinned.ts (0.88 KB alone, minified and gzipped), the prop
// wiring, the row indexes of the a11y pass, and the two section names in every language. The grid
// is not on the landing route: entry, css and blocking stay within theirs.
// js 527.6 → 534.4, css 71.9 → 72.9 (the owner's standing rule; 534.1 and 72.6 here on a fresh
// build against 527.3 and 71.9): pdx-dialog without a modal, moved and resized (#1709). The js total
// counts core's createTransformable (4.6 KB alone), which the showcase did not load before, and
// dialog-floating.ts (2.2), both in the chunk a dialog imports only once `draggable` or `resizable`
// is set; the modeless hold (0.8), the dialog's props and backdrop press, and the demo section. css
// is dialog.css's rules for the modeless backdrop and the placed panel. Entry and blocking unchanged.
// js 534.4 → 534.9, blocking 102.8 → 103.2 (the owner's standing rule; 534.6 and 102.9 here on a
// fresh build against 534.1 and 102.5): pdx-file-manager (#1710). The showcase does not render it;
// what it pays is the component's English strings, 31 of them, in the registry every component
// reads, which the first paint waits for, and matchAccept's wider parameter in file-upload. Entry
// and css unchanged.
// js 534.9 → 535.5, blocking 103.2 → 103.8 (the owner's standing rule; 535.2 and 103.5 here on a
// fresh build, 535.1 and 103.5 in CI): pdx-pdf-viewer's signature fields (#1714). The showcase does
// not render the viewer; what it pays is the 24 English strings of its fields in the registry every
// component reads, which the first paint waits for. Entry and css unchanged.
// js 535.5 → 535.8 (the owner's standing rule; 535.5 here on a fresh build, 535.6 in CI): pdx-chart's
// keyboard walk and pointer moved to their own modules (#1727), the pointer behind a port of getters
// the engine gives it. Entry, css and blocking unchanged.
// js 535.8 → 536.2 (the owner's standing rule; 535.9 in CI): pdx-data-grid's `pinned-editable`
// (#1809), the pinned row's edit in the grid's edit module, and the pinned-rows demo's second grid,
// a template row to fill in. Entry, css and blocking unchanged.
// js 536.2 → 537.3, css 72.9 → 73.3, blocking 103.8 → 104.3 (the owner's standing rule; 537.0, 73.1
// and 104.0 here on a fresh build against 535.9, 72.9 and 103.5, the same as main in CI):
// pdx-sidebar's `drawer-below` (#1773). The shell's sidebar pays the breakpoint it watches, its
// `open` model and the drawer rules of sidebar.css (blocking +0.5, css +0.2). The modal part is a
// module loaded when a sidebar first becomes a drawer (0.4), with the opener's focus it shares with
// pdx-drawer in a chunk of its own (0.2); with them in the shell, blocking was 104.7 in CI.
// js 537.3 → 537.9 (the owner's standing rule; 537.2 → 537.7 here on fresh builds of the same tree
// with and without the change): createTransformable's bounds rect or function, its bracket-key
// rotation and the second pointer that cancels a gesture (#1851), in the chunk of the primitive,
// which only a draggable dialog or a field designer loads. Entry, css and blocking unchanged.
// js 537.9 → 571.6, css 73.3 → 75.1 (the owner's standing rule; 571.3 and 74.8 here on a fresh build):
// pdx-file-upload's `edit` (#1861). The showcase uses pdx-file-upload, which imports the edit step on
// the first image edited, and the step imports pdx-dialog and pdx-image-editor: pdx-image-editor, its
// tool chunks and its stylesheet are now files of this app's dist, which the total counts though the
// showcase never sets `edit` and never loads them. Only a dynamic import reaches them: entry and
// blocking unchanged, and no route loads them before it paints.
// blocking 104.3 → 104.5 (the owner's standing rule; 104.4 in CI): pdx-rich-text's keyboard shortcuts
// (#1871). The fifteen English strings of the dialog and of the shortcuts no button names, in the
// registry every component reads, which the first paint waits for. The dialog is a chunk of its own.
// js 571.6 → 572.4 (the owner's standing rule; 572.2 in CI): pdx-data-grid's error state (#1916), the
// alert, its Retry and the focus it keeps, in the grid's chunk, and its two strings in each of the 22
// language packs, which are chunks of this app's dist. Entry, css and blocking unchanged.
// js 572.4 → 572.9, css 75.1 → 75.5, blocking 104.5 → 104.8 (the owner's standing rule; here on fresh
// builds of the same tree with and without the change: js 572.0 → 572.7, css 75.1 → 75.4, blocking
// 104.4 → 104.7): pdx-list's error state (#1916). The alert, its stylesheet and its focus handling are
// a chunk the list imports the first time a load fails, which the showcase never does (0.26 KB of css
// counted in the total); the list itself gains the code that decides when to load it, and the shared
// registry the alert's two English strings, which is the blocking part. The 22 language packs carry
// the two strings each.
// js 572.9 → 573.7, blocking 104.8 → 105.3 (the owner's standing rule; here on fresh builds of the
// same tree with and without the change: js 572.7 → 573.5, blocking 104.7 → 105.1): the error state
// of pdx-chart, pdx-entity-grid, pdx-kanban and pdx-scheduler (#1916), each one's code that shows the
// alert in its content's place, and the loader they share with the list. The dashboard, the landing
// route, draws two charts, which is the blocking part. The alert is still a chunk loaded on a failure.
// js 573.7 → 576.0 (the owner's standing rule; here on fresh builds of the same tree with and without
// the change: js 573.5 → 575.8; entry, css and blocking unchanged): pdx-data-grid's select-all scope
// and pdx-bulk-actions' result (#1917). 1.5 KB of it are the two chunks that draw them, loaded the first
// time there is something to say (bulk-result 0.60, grid-select-scope-view 0.90); the rest is the bar's
// `run` call and the grid's record of what a select-all covered, in their components' route chunks.
// js 576.0 → 576.3 (the owner's standing rule; 575.8 on main, 576.1 with the change, both on fresh
// builds): the accessibility fixes of #1920 — pdx-form's polite status and its count, pdx-menu's name
// from its trigger, the dropdown's trigger id and unwiring. Entry, css and blocking do not move past
// their budgets (blocking 105.1 → 105.2, within 105.3).
// js 576.3 → 579.4 (the owner's standing rule; 576.1 on main, 579.1 with the change, both on fresh
// builds, chunk by chunk): a closable tab closes from the keyboard and from its context menu (#1931).
// The menu is a chunk loaded the first time one opens (tabs-close-menu 0.97), and it shares the data
// grid's menu, now a chunk of its own (grid-menu 1.29, pdx-data-grid 0.70 lighter); the rest is
// pdx-tabs' Delete key and menu wiring in its route chunk (0.97) and in tabs-editing (0.56). Entry
// unchanged, blocking 105.2 → 105.3.
// js 579.4 → 579.6, css 75.5 → 75.8, blocking 105.3 → 105.6 (the owner's standing rule; here on
// fresh builds of the same tree with and without the change: js 579.2 → 579.4, css 75.4 → 75.7,
// blocking 105.2 → 105.5): every icon-only control takes the pointer in a 24px square (#1919), the
// squares' rules in adaptive.css, which a first paint waits for. Entry unchanged.
// entry 37.8 → 38.0, blocking 105.6 → 105.8 (the owner's standing rule; on fresh builds of the same
// machine main is within 37.8 and 105.6 and the change reads 37.9 and 105.7, CI 38.0 and 105.8): the
// router, which is in the entry, records a page as active before connecting it, publishes params
// only when they change, finds a layout's own slot and leaves a reload to the browser (#1957).
// entry 38.0 → 38.2, js 579.6 → 580.0, blocking 105.8 → 106.0 (the owner's standing rule; this
// machine reads 38.1, 579.9 and 105.9 with the change, and CI read 0.1 above it on the line before):
// the router, in the entry, records the answer each guard gave and asks the guards again when the
// permissions change, unless a navigation is under way (#1957).
// blocking 106.0 → 106.2 (the owner's standing rule; this machine reads 105.9 before and 106.0 with
// the change, entry 38.1 and js 579.9 unmoved, and CI reads 0.1 above it): core's renderer, which a
// first paint waits for, writes a `:style` object bound by an expression one declaration per key and
// removes the keys the next object drops (#1957).
// js 580.0 → 581.6 (the owner's standing rule; this machine reads 579.9 before and 581.4 with the
// change, entry 38.1 and blocking 106.2 unmoved, and CI reads 0.1 above it): a block among a
// component's children is projected as one unit and follows its slot when it draws later (#1957).
// 1.10 of it is core's slot-blocks, a chunk of its own that only a route writing such a block loads
// (the compiler hands the block to `slotted()`); the rest is those calls and the projection's hook.
// js 581.6 → 582.2, css 75.8 → 76.0 (the owner's standing rule; this machine reads js 582.0 and css
// 75.9 with the change, js 581.4 before it, entry and blocking unmoved): pdx-data-grid's batch of #1957
// — a filter chip labelling each value, a single-value inline filter, the selection drawn from its
// source, one body frame per settled load, and a group row that spans a scrolled table.
// js 582.2 → 578.0, blocking 106.2 → 100.0 (lowered; this machine reads js 581.8 → 577.8 and blocking
// 106.2 → 99.8 on fresh builds before and after, entry 38.1 → 38.2 within its budget): each component
// registers its own English strings when it loads, instead of one table of 85 components that every
// route's first paint waited for (#1975).
// js 578.0 → 578.4 (the owner's standing rule; this machine reads 577.8 → 578.1, entry, css and
// blocking unmoved): pdx-icon's table of every icon's loader is a chunk of its own, loaded the first
// time a name from data is drawn (#1975). Counted once either way, it packs 0.3 KB worse alone; every
// route that draws an icon stops paying it, about 5.4 KB (the route budgets below).
// js 578.4 → 580.3, css 76.0 → 77.8, blocking 100.0 → 93.9 (the owner's standing rule; this machine
// reads js 578.1 → 580.1, css 75.9 → 77.6, blocking 99.8 → 93.7, entry unmoved): the text fields' and
// the form controls' sheets are no longer in a stylesheet every first paint waits for (#1975). The
// compiler read the shell's `@pdx-toggle` event as the class `pdx-toggle` and imported the forms'
// sheet, and the shell's catalogue, a panel opened on a click, brought the text fields' with its
// search: it is loaded once the first screen is idle. Each sheet is now a file of its own, which
// packs worse than the one they shared, hence the totals. Measured on slow 4G, 7 alternated loads:
// `/` LCP 988 → 952 ms on HTTP/1.1 and 1004 → 964 on HTTP/2; /tickets and /customers +4 to +16 ms,
// one request more.
// js 580.3 → 583.1 (the owner's standing rule; this machine reads 580.1 → 582.9, entry, css and
// blocking unmoved): pdx-data-grid's export, column chooser and filter popover are chunks of their
// own, fetched once the grid is idle (#1975). The grid's chunk is 43.5 → 37.6 KB and every route with
// a grid stops waiting for them (the route budgets below); apart, the four chunks pack 2.9 KB worse.
// js 583.1 → 583.8 (the owner's standing rule; this machine reads 582.9 → 583.6, entry, css, blocking
// and the routes unmoved): five component fixes of #1957, each in its own component's chunk — the
// app shell rereading what it keeps, autocomplete's free text as its value, the drawer's non-modal
// push mode, pdx-tabs keeping lazy panels' content out (its parking runs in the setup, so it cannot
// be a lazy import) with core's lightChildren, and pdx-select's cancelable pdx-create.
// css 77.8 → 78.2 (the owner's standing rule; this machine reads 78.0 with the change, js, entry,
// blocking and the routes within their budgets): pdx-bulk-actions takes its layout from a stylesheet
// of its own instead of inline styles, and shows a refused action's reason as a line of text (#1957).
// entry 38.2 → 38.5, blocking 93.9 → 94.1 (the owner's standing rule; this machine reads 38.3 and
// 93.9, CI 38.3 and 94.0, js and css within theirs): the Data batch of #1957 — the cache, which the
// entry loads, tells each invalidation to the channel a DataSource's `tags` listen on (the source no
// longer imports the cache, which kept pdx-select and pdx-list in their framework ceiling), and a
// DataSource asks for every row with `all: true`.
// entry 38.5 → 38.7, blocking 94.1 → 94.4 (the owner's standing rule; this machine reads 38.5 and
// 94.2, js, css and the routes within theirs): the theme/i18n batch of #1957, both in modules the
// entry loads — setScheme('system') following the OS scheme (+0.1 KB), and a number in a translated
// message written in the locale's format (+0.1 KB; through the bare Intl formatter, not `$n`, which
// brought the named-format registry along and weighed three times as much).
// js 583.8 → 584.0 (the owner's standing rule; CI read 583.9, entry, css and blocking within theirs):
// core's classText, which a `:class` bound to an object needs to write a class per truthy key instead
// of "[object Object]" (#1996), and the compiled class bindings that call it.
// js 584.0 → 584.5, blocking 94.4 → 94.5 (the owner's standing rule; this machine reads js 584.3 and
// blocking 94.4, entry and css within theirs): the last batch of #1996 — the validators' messages
// and pdx-label's "(optional)" are library strings a language pack translates. The validators'
// English sits with the rules, not in the module that resolves a message, which the entry loads; the
// development error box is folded out of the build (`renderBranch`), and weighs nothing here.
// js 584.5 → 584.9 (the owner's standing rule; this machine reads 584.7, entry, css, blocking and the
// routes within theirs): pdx-rich-text's sizes, fonts and line heights from the theme (#1863), in
// the rich text's chunk, which no route loads before it paints.
// blocking 94.5 → 94.7 (the owner's standing rule; this machine reads 94.6, entry, js, css and the
// routes within theirs): pdx-rich-text's video frame (#1872) — the 16:9 frame, the player filling it,
// its remove button and the popover's provider line, in rich-text.css, which the first paint waits for.
// The player itself, the URL forms and the popover are chunks no route loads before it paints.
// This measures the deployed app, including its hash-only shared chunks and single
// layer order. Consumer builds use framework/tests/entry-cost.test.ts. Static
// icons used by the library keep their default SVG export. Other icons share
// the SVG wrapper in the lazy loader, retaining one leaf per runtime name.
// This brought JS from 571.3 to 543.8 KiB without adding a round trip.
// The file preview, extended plots, chart records and error summary load separately.
// After removing redundant imports (563.2 → 554.3 KiB), those four entries account
// for 11.7 KiB JS and the preview sheet for 640 B. Check their isolation below.
// Production build with hidden sourcemaps. The entry is 36.3 KiB. Dashboard
// controls and shared layout take the blocking graph from a 94.7 ceiling to
// 95.4 measured, with one stylesheet request before the matched route script.
// Styles measure 77.7 KiB including file preview and accessible focus and selection
// states. The initial limits are independent of total shipped JS (558.5 KiB,
// including deferred media, grid edits, form write errors and gesture cleanup).
// js 558.8 → 559.0 (the owner's standing rule; CI and this machine read 558.9, entry, css and blocking
// within theirs): a click on a column's funnel goes on from the funnel that took its place when the
// grid draws its header again while the filter panel loads. The lookup is in the panel's chunk; what
// the grid's own chunk carries is the hand-over, and the renamed chunks' hashes moved the rest.
// js 559.0 → 559.4 and blocking 95.6 → 95.9 (the owner's standing rule; this machine reads 559.2 and
// 95.8, entry and css within theirs; 0.2 and 0.1 for CI's line): list rows are built with less work — a text binding
// holds nothing beside its anchor until its value is a node, a delegated handler's property names are
// kept for the type stored last, a row's bindings are collected in one reused array, a row built
// unselected is not written for the selection — and `@for … @sync` reaches the list as an option:
// a quarter less script creating 1,000 benchmark rows, for about 0.3 KB gzip across the app's chunks.
// css 78.0 → 79.0 and blocking 95.9 → 96.7 (the owner's standing rule; this machine reads 78.8 and 96.5,
// entry and js as they were; 0.2 for CI's line): the build writes the selectors a browser cannot file
// under a class or a tag as selector lists that it can (`keySelectors`, in the compiler). A rule tried
// on every element of the page is then tried only where its key is: style recalculation takes 0.80 to 0.91 of
// the time while /customers and /intake load, and what each element computes is unchanged. A list
// repeats what `:is()` and nesting said once, which is the kilobyte.
// js 559.4 → 559.9 (the owner's standing rule; this machine reads 559.5 and CI 559.8): the form
// a grid's row is edited through is a chunk of its own, which a route with a grid no longer loads
// before it paints; a chunk more costs its own wrapper, about 0.1 KB across the app.
// js 559.9 → 563.1 and css 79.0 → 79.7 (the owner's standing rule; this machine reads 562.7 and 79.5,
// 0.4 and 0.2 for CI's line): the date picker's calendar and time picker are chunks of their own, loaded
// when its panel opens, so a route with a date field loads less before it paints (/intake 255.0 →
// 248.1 KB, ROUTE_BUDGET_KB below). More chunks compress less well than one, and each stylesheet
// repeats the field surface it shares with the picker: that is the 3.2 KB of JS and 0.5 of CSS in all.
// blocking 96.7 → 97.0 (the owner's standing rule; measured 96.8, 0.2 for CI's line): a block behind `@defer (viewport)` is in the viewport when its placeholder is, and its code is asked for at idle when the author wrote no prefetch (core's defer.ts): about 0.3 kB of core in every app with such a block.
// js 563.1 → 558.8 and css 79.7 → 79.1 (lowered; this machine read 558.1 and 78.7 before core's 0.3 for @defer (viewport), 0.4 for CI's line): a
// form whose schema is closed is imported with the controls of its field types alone, inside @defer
// too, so the app no longer carries the whole form's controls for the forms its dialogs open.
// js 558.8 → 560.3 (measured 560.1, 0.2 for CI's line): V8's compile hint, one comment line on each of
// the 76 scripts that run as a page starts, 1.5 KB of them compressed. It is what the main thread is
// busy 0.87 of the time for, on five routes at a phone's window with the processor four times slower
// (compiler/src/compile-hints-plugin.ts).
const BUDGET_KB = { entry: 38.7, js: 560.3, css: 79.1, blocking: 97.0 };
/** How much headroom a ceiling may keep before it stops measuring anything. */
const SLACK_KB = 4;

/**
 * What `index.html` asks for before the app can paint, gzipped.
 *
 * Read off the HTML rather than guessed: a resource added to the head by a build change is a
 * resource this notices, which a hard-coded pair of filenames would not.
 */
test('a direct visit preloads its own page without paying for the dashboard', () => {
    const html = readFileSync(resolve(DIST, '..', 'index.html'), 'utf8');
    const dashboard = (file: string) => /^dashboard-.*\.js$/.test(file);
    expect(initialFiles(html, '/').filter(dashboard)).toHaveLength(1);
    const tickets = initialFiles(html, '/tickets');
    expect(tickets.some(file => /^tickets-.*\.js$/.test(file))).toBe(true);
    expect(tickets.filter(dashboard)).toEqual([]);
    expect(initialFiles(html, '/login').filter(dashboard)).toEqual([]);
});

function blockingKb(): number {
    const html = readFileSync(resolve(DIST, '..', 'index.html'), 'utf8');
    const refs = initialFiles(html, '/');
    expect(refs.length, 'index.html references nothing in assets/ — this budget measures nothing')
        .toBeGreaterThan(1);
    // The compiler places the route script after the entry stylesheet.
    // No application-specific style preload or duplicate reference is needed.
    const sheet = entryStylesheet();
    expect(refs.filter(file => file === sheet)).toHaveLength(1);
    const files = new Set(refs);
    expect(files.size).toBe(refs.length);
    const bytes = [...files].reduce((sum, f) => sum + gzipSync(readFileSync(join(DIST, f))).length, 0);
    return Math.round((bytes / 1024) * 10) / 10;
}

function gzippedKb(ext: '.js' | '.css'): number {
    const files = readdirSync(DIST).filter((f) => f.endsWith(ext));
    const total = files.reduce((sum, f) => sum + gzipSync(readFileSync(join(DIST, f))).length, 0);
    return Math.round((total / 1024) * 10) / 10;
}

test('there is a build on disk to weigh', () => {
    const files = readdirSync(DIST);
    expect(files.some((f) => f.endsWith('.js')), 'no JS in dist/assets').toBe(true);
    expect(files.some((f) => f.endsWith('.css')), 'no CSS in dist/assets').toBe(true);
    // An empty entry gzips to 20 bytes and would pass every budget below. Only the entry and the
    // stylesheet are checked: a route chunk is legitimately tiny — a page whose template is four
    // elements compiles to a few hundred bytes, and demanding a floor of it would be demanding
    // that the split not work.
    expect(statSync(join(DIST, entryChunk())).size, 'the entry is empty').toBeGreaterThan(10_000);
    const css = files.filter(f => f.endsWith('.css'));
    expect(css.reduce((n, f) => n + statSync(join(DIST, f)).size, 0), 'the stylesheets are empty')
        .toBeGreaterThan(10_000);
});

for (const ext of ['.js', '.css'] as const) {
    const key = ext.slice(1) as 'js' | 'css';

    test(`the ${key} bundle is within its budget`, () => {
        const kb = gzippedKb(ext);
        expect(kb, `${key} is ${kb} KB gzipped, the budget is ${BUDGET_KB[key]} KB — say in the commit why it grew`)
            .toBeLessThanOrEqual(BUDGET_KB[key]);
    });

    test(`the ${key} budget is held against the real number, not a stale one`, () => {
        const kb = gzippedKb(ext);
        expect(BUDGET_KB[key] - kb,
            `the ${key} budget is ${BUDGET_KB[key]} KB and the app is ${kb} KB — lower the budget`)
            .toBeLessThanOrEqual(SLACK_KB);
    });
}

test('the entry stylesheet is announced before route hints and fetched once', async ({ page }) => {
    const html = readFileSync(resolve(DIST, '..', 'index.html'), 'utf8');
    const href = '/assets/' + entryStylesheet();
    const hints = html.indexOf('location.pathname');
    expect(hints).toBeGreaterThan(0);
    const before = html.slice(0, hints);
    expect(before).toContain(`<link rel="stylesheet" crossorigin href="${href}">`);
    expect(before).not.toContain(`<link rel="preload" as="style" crossorigin href="${href}">`);
    await page.goto('/');
    const downloads = await page.evaluate(path => performance.getEntriesByName(new URL(path, location.href).href).length, href);
    expect(downloads).toBe(1);
});

test('the bytes before the first paint are within their budget', () => {
    const kb = blockingKb();
    expect(kb, `${kb} KB gzipped must arrive before anything is painted, the budget is `
        + `${BUDGET_KB.blocking} KB — say in the commit why it grew`)
        .toBeLessThanOrEqual(BUDGET_KB.blocking);
});

test('the blocking budget is held against the real number, not a stale one', () => {
    const kb = blockingKb();
    expect(BUDGET_KB.blocking - kb,
        `the blocking budget is ${BUDGET_KB.blocking} KB and the app is ${kb} KB — lower the budget`)
        .toBeLessThanOrEqual(SLACK_KB);
});

test('the numbers are reported, whether or not they pass', () => {
    // A budget nobody can read is a budget nobody lowers.
    const js = gzippedKb('.js');
    const css = gzippedKb('.css');
    const entry = Math.round((gzipSync(readFileSync(join(DIST, entryChunk()))).length / 1024) * 10) / 10;
    console.log(`[bundle] entry ${entry} KB (budget ${BUDGET_KB.entry}) · js ${js} KB total (budget ${BUDGET_KB.js})`
        + ` · css ${css} KB (budget ${BUDGET_KB.css}) · blocking ${blockingKb()} KB (budget ${BUDGET_KB.blocking})`);
    expect(js).toBeGreaterThan(0);
    expect(css).toBeGreaterThan(0);
});

test('the ENTRY is within its budget, which is the number a visitor waits for', () => {
    const kb = Math.round((gzipSync(readFileSync(join(DIST, entryChunk()))).length / 1024) * 10) / 10;
    expect(kb, `the entry is ${kb} KB gzipped, the budget is ${BUDGET_KB.entry} KB`)
        .toBeLessThanOrEqual(BUDGET_KB.entry);
    expect(BUDGET_KB.entry - kb, `the entry budget is ${BUDGET_KB.entry} KB and the entry is ${kb} KB — lower it`)
        .toBeLessThanOrEqual(SLACK_KB);
});

// ─── Route splitting ────────────────────────────────────────────
//
// The framework's documentation says `@page` implies lazy loading and code splitting: one chunk
// with every page in it would mean opening `/` downloads the whole application.
//
// The subject is the ENTRY — what a visitor waits for before anything renders — not the total.
// Splitting does not remove bytes, it moves them out of the first request, so the total is expected
// to stay roughly the same and the entry is expected to fall.

/** The entry chunk: the one index.html loads directly. */
function entryChunk(): string {
    const html = readFileSync(resolve(DIST, '..', 'index.html'), 'utf8');
    const m = html.match(/src="\/assets\/([^"]+\.js)"/);
    if (!m) throw new Error('index.html loads no module script — nothing to measure');
    return m[1];
}

test('the registered grid ships without its development-only diagnostics', () => {
    const scripts = readdirSync(DIST).filter(f => f.endsWith('.js')).map(f => readFileSync(join(DIST, f), 'utf8'));
    expect(scripts.some(code => /\(["']pdx-data-grid["'],\{/.test(code))).toBe(true);
    expect(scripts.filter(code => code.includes('rowHeight is set, but it applies only')).length).toBe(0);
});

test('the build produces more than one JavaScript chunk', () => {
    const js = readdirSync(DIST).filter((f) => f.endsWith('.js'));
    expect(js.length, 'one chunk means every route is in the first download').toBeGreaterThan(1);
});

test('the entry does not carry a route the visitor has not asked for', () => {
    // A marker only the intervention PAGE emits. Not its title and not its nav label: the shell
    // links to it, so "Intervention 2" is in the entry legitimately.
    //
    // Not a sentence of the page's either: every sentence in the app is in `locales/*.json`, and
    // where a dictionary is loaded is the dictionaries' business, not the route's. Only the page's
    // markup is the page's own.
    const MARKER = 'intervention-ticket';
    const entry = readFileSync(join(DIST, entryChunk()), 'utf8');
    expect(entry, 'the intervention page is in the chunk that loads on `/`').not.toContain(MARKER);

    // And the control: it IS somewhere, in a chunk of its own.
    const elsewhere = readdirSync(DIST)
        .filter(f => f.endsWith('.js') && f !== entryChunk())
        .some(f => readFileSync(join(DIST, f), 'utf8').includes(MARKER));
    expect(elsewhere, 'the page is in no chunk at all — the assertion above proves nothing').toBe(true);
});

// ─── What a list route loads before it can paint ────────────────
//
// A route mounts once its whole static graph has arrived. On a list page the create modal and the
// record drawer open only on a click, but their forms — the auto form, its date picker, its relation
// pickers — were most of that graph: /tickets painted at 3.9 s on slow 4G, and 3.0 s once its
// overlays were in `@defer (idle)` (#407). Every list page defers them the same way (#1201).
//
// The closure is what the route table says to load for the route: its chunk and the entries of
// Vite's preload map listed beside it. That is what the router waits for before it mounts the page.

const LIST_ROUTES = ['/customers', '/sites', '/employees', '/employees/:id/contracts', '/assets', '/services', '/tickets'];
/** The modules only an overlay of a list page needs. */
const FORM_CHUNKS = ['pdx-auto-form', 'pdx-edit-drawer', 'pdx-date-picker'];
// A registration is observable even when Rollup folds it into another chunk or emits just a hash.
function registers(file: string, tag: string): boolean {
    return file.endsWith('.js') && readFileSync(join(DIST, file), 'utf8').includes('("' + tag + '",{');
}

/** A route's chunk and the files Vite's preload map lists beside it, read off the entry's route table. */
function routeClosure(path: string): string[] {
    const entry = readFileSync(join(DIST, entryChunk()), 'utf8');
    const preloadMap = entry.match(/m\.f=(\[[^\]]*\])/);
    if (!preloadMap) throw new Error('the entry has no preload map (`__vite__mapDeps`) — nothing to read');
    const files: string[] = JSON.parse(preloadMap[1]).map((p: string) => p.replace(/^assets\//, ''));
    const escaped = path.replace(/[/:()]/g, (c) => `\\${c}`);
    // A page whose module exports more than the component is loaded as `import(…).then(e=>e.d)`.
    const route = entry.match(new RegExp(`"${escaped}":\\(\\)=>\\w+\\(\\(\\)=>import\\("\\./([^"]+\\.js)"\\)(?:\\.then\\([^)]*\\))?(?:,__vite__mapDeps\\(\\[([\\d,]*)\\]\\))?`));
    if (!route) throw new Error(`the route table has no loader for ${path}`);
    const deps = route[2] ? route[2].split(',').map((i) => files[Number(i)]) : [];
    return [route[1], ...deps];
}

test('the forms a list page opens on a click are not in what the route loads before it paints', () => {
    // The control: the forms are in the build, so a closure without them means something.
    const all = readdirSync(DIST);
    for (const name of FORM_CHUNKS) {
        expect(all.some((f) => registers(f, name)), `${name} has no registration — the check below proves nothing`)
            .toBe(true);
    }
    const found: string[] = [];
    for (const path of LIST_ROUTES) {
        const closure = routeClosure(path);
        const gz = closure.reduce((sum, f) => sum + gzipSync(readFileSync(join(DIST, f))).length, 0);
        console.log(`[bundle] route ${path}: ${closure.length} files, ${(gz / 1024).toFixed(1)} KB gzipped`);
        for (const name of FORM_CHUNKS) {
            if (closure.some((f) => registers(f, name))) found.push(`${path} loads ${name}`);
        }
    }
    expect(found, 'put the page\'s overlays inside one `@defer (idle)`, as tickets.pdx does').toEqual([]);
});

/** A rule only `surfaces/inputs.css` writes: the text field's wrapper as it takes the focus. */
const INPUTS_RULE = '.pdx-input-wrap:focus-within';

test('the stylesheets a first paint waits for carry no text field the landing route draws none of (#1975)', () => {
    // The shell's catalogue, a panel that opens on a click, searches in a `.pdx-input`; the compiler
    // imports that class's sheet, `inputs.css`, with the shell, and it was in every route's blocking
    // stylesheets: 5.4 KB gzip of rules for fields no first screen draws.
    const html = readFileSync(resolve(DIST, '..', 'index.html'), 'utf8');
    const sheets = initialFiles(html, '/').filter(f => f.endsWith('.css'));
    expect(sheets.length, 'index.html links no stylesheet: nothing is being measured').toBeGreaterThan(0);
    const carrying = sheets.filter((f) => readFileSync(join(DIST, f), 'utf8').includes(INPUTS_RULE));
    expect(carrying, 'the text fields\' rules are in a stylesheet the first paint waits for').toEqual([]);
    // The control: the rules are in the build, loaded with whatever draws a field.
    const all = readdirSync(DIST).filter((f) => f.endsWith('.css'));
    expect(all.some((f) => readFileSync(join(DIST, f), 'utf8').includes(INPUTS_RULE)), 'no stylesheet has the text fields\' rules')
        .toBe(true);
});

// ─── What a visitor pays to paint one route ─────────────────────
//
// `js` counts every chunk once, and a fifth of it is reached by no route's first paint: the icons,
// the editors and the dictionaries loaded behind a dynamic import or a `@defer`. It rises for an icon
// nobody draws. What a visitor waits for is one route's closure: the entry, the stylesheet
// index.html links, and what the route table says to load for that route — its chunk, its layout and
// the files Vite's preload map lists beside it. The heaviest route says what the worst deep link
// pays; the median, what a typical screen does. The total stays above as a ceiling.

// Set at the measurement of the change that brought them (#1975): /intake 262.6 KB heaviest, /sites/:id
// 143.3 KB median, of 30 routes; two tenths kept for CI's line.
// heaviest 262.8 → 257.3, median 143.5 → 137.1 (lowered; /intake 257.1 and /sites/:id 136.9 on this
// machine): each route loads the strings of the components it renders, not the whole table (#1975).
// heaviest 257.3 → 251.9, median 137.1 → 131.6 (lowered; /intake 251.7 and /sites/:id 131.4 on this
// machine): pdx-icon no longer carries the loader of every icon, only a name from data loads it (#1975).
// heaviest 251.9 → 254.0 (the owner's standing rule; /intake 251.7 → 253.8), median unmoved
// (131.4): the forms' and text fields' sheets are files of their own, loaded by the routes that
// draw them and no longer by every first paint (#1975, the blocking budget above).
// heaviest 254.0 → 244.8 (lowered; /intake 253.8 → 244.6 on this machine, /tickets 186.1 → 180.6),
// median unmoved (131.4 → 131.5): pdx-data-grid's export, column chooser and filter popover are loaded
// once the grid is idle, not before the route paints (#1975).
// heaviest 244.8 → 245.2, median 131.6 → 131.8 (the owner's standing rule; /intake 244.9 here and
// 245.0 on CI, the median 131.6 here and 131.7 on CI): the Data batch of #1957 in the entry (the
// budget above) and in the grid, which hides its rows under a failed reload.
// median 131.8 → 132.0 (the owner's standing rule; CI read 131.9), heaviest within its budget: core's
// classText, which the median route's renderer carries so a `:class` object writes its classes (#1996).
// heaviest 245.2 → 245.8, median 132.0 → 132.5 (the owner's standing rule; /intake 245.2 → 245.6 and
// the median 131.9 → 132.3 on this machine): the routes with a form carry the validators' strings and
// pdx-label's and pdx-form-field's "(optional)", read through the library's strings (#1996).
// Intake renders remote grid pickers, a wizard and two coordinated forms.
// More capable grid, upload and field controls bring that route to 254.5 KiB.
// Form routes (including autosave and error navigation) move the median from a 132.5 KiB ceiling to 134.8 KiB measured.
// heaviest 255 → 255.2 (the owner's standing rule; /intake's scripts and styles were 260,991 B, 129 B
// under the ceiling, and are 261,108 B here; CI read 261,149 B before the lookup moved to the panel's
// chunk): the same hand-over in the grid's chunk, which /intake loads for its pickers.
// heaviest 255.2 → 255.5 (the owner's standing rule; /intake reads 255.3 KB here, 261,432 B of scripts
// and styles, the median within its budget): list rows are built with less work — a text binding
// holds nothing beside its anchor until its value is a node, a delegated handler's property names are
// kept for the type stored last, a row's bindings are collected in one reused array, a row built
// unselected is not written for the selection — and `@for … @sync` reaches the list as an option:
// a quarter less script creating 1,000 benchmark rows, for about 0.3 KB gzip across the app's chunks.
// heaviest 255.5 → 256.4 and median 135.5 → 136.2 (the owner's standing rule; /intake reads 256.2 KB
// here, 262,347 B of scripts and styles, and the median 136.0): the stylesheets with keyed selectors,
// as BUDGET_KB above says, for 0.80 to 0.91 of the style recalculation while these routes load.
// heaviest 256.4 → 248.3 (/intake reads 248.1 KB here): its date fields no longer bring the calendar
// and the time picker before anyone opens one.
// median 136.2 → 136.5 (measured 136.3, 0.2 for CI's line): the same 0.3 kB of core.
const ROUTE_BUDGET_KB = { heaviest: 248.3, standard: 245.8, median: 136.5 };

/** Every path in the entry's route table. */
function routePaths(): string[] {
    const entry = readFileSync(join(DIST, entryChunk()), 'utf8');
    const paths = [...entry.matchAll(/"(\/[^"]*)":\(\)=>\w+\(\(\)=>import\("\.\//g)].map((m) => m[1]);
    expect(paths.length, 'the route table lists no route — nothing to weigh').toBeGreaterThan(1);
    return paths;
}

/** The stylesheet index.html links, which every route waits for. */
function entryStylesheet(): string {
    const html = readFileSync(resolve(DIST, '..', 'index.html'), 'utf8');
    const m = html.match(/<link rel="stylesheet"[^>]*href="\/assets\/([^"]+\.css)"/);
    if (!m) throw new Error('index.html links no stylesheet — nothing to measure');
    return m[1];
}

test('route modules stay compact and preload their entire static dependency graph', () => {
    const manifest: Record<string, { file: string; imports?: string[]; css?: string[] }> =
        JSON.parse(readFileSync(join(DIST, '..', '.vite', 'manifest.json'), 'utf8'));
    const byFile = new Map(Object.entries(manifest).map(([key, chunk]) => [chunk.file, key]));
    const pages = new Set<string>();
    for (const path of routePaths()) {
        const [page, ...deps] = routeClosure(path);
        pages.add(page);
        const key = byFile.get('assets/' + page);
        if (!key) throw new Error('Missing route module in manifest for ' + path);
        const loaded = new Set([page, ...deps, entryChunk(), entryStylesheet()].map(f => 'assets/' + f));
        // Walk Rollup's graph independently. A smaller preload table that leaves
        // a second round trip for a static import does not count as a saving.
        const assets = staticRouteFiles(manifest, key);
        if (path === '/tickets' || path === '/') {
            const hints = new Set(initialFiles(readFileSync(join(DIST, '..', 'index.html'), 'utf8'), path));
            expect(assets.filter(file => !hints.has(file.replace(/^assets\//, ''))), path).toEqual([]);
        }
        expect(assets.filter(file => !loaded.has(file)), path).toEqual([]);
    }
    expect(pages.size).toBeGreaterThanOrEqual(30);
    const total = [...pages].reduce((sum, file) => sum + gzipSync(readFileSync(join(DIST, file))).length, 0);
    // 113,549 bytes with the repeated side-effect imports, 109,100 without.
    // 110 → 117 KiB (measured 119,106 B): a page whose form has a closed schema imports the controls of
    // its field types, and a control one page alone uses is written into that page's chunk, where it
    // was in the chunk of the whole form. The page that edits a person holds its autocomplete, tag
    // input, rating and radios: 16.6 kB. What each route loads before it paints went down with it
    // (ROUTE_BUDGET_KB above), which is the weight this moved out of.
    // 117 → 117.2 KiB (measured 119,823 B): the compile hint on the pages' chunks above 2 kB, as
    // BUDGET_KB says.
    expect(total).toBeLessThanOrEqual(117.2 * 1024);
});

test('optional file, chart and validation tools grow only the deferred budget', () => {
    const manifest: Record<string, { file: string; name?: string; css?: string[]; isDynamicEntry?: boolean }> =
        JSON.parse(readFileSync(join(DIST, '..', '.vite', 'manifest.json'), 'utf8'));
    const initial = new Set([entryChunk(), entryStylesheet(), ...routePaths().flatMap(routeChain)]);
    const deferred = new Set<string>();
    for (const name of ['pdx-file-preview', 'special-plots', 'chart-records', 'form-summary']) {
        const matches = Object.values(manifest).filter(chunk => chunk.name === name && chunk.isDynamicEntry);
        expect(matches, name).toHaveLength(1);
        const chunk = matches[0];
        deferred.add(chunk.file.replace(/^assets\//, ''));
        // Other sheets (e.g. chart controls) are shared with initial routes.
        if (name === 'pdx-file-preview') {
            for (const css of chunk.css ?? []) deferred.add(css.replace(/^assets\//, ''));
        }
    }
    expect([...deferred].filter(file => initial.has(file))).toEqual([]);
    // The remaining JS measures 546.759 KiB, and the remaining CSS 77.023 KiB with
    // nested theme guards and high-contrast controls. Each cap rounds its figure up
    // to tenths and reserves 0.2 KiB for CI. Keep the four lazy entries independently bounded.
    // js 547.0 → 547.5: the remaining JS measures 547.262 KiB with the lighter row build and `@sync` in
    // core (the budgets above say why), rounded up to tenths with the same 0.2 KiB for CI.
    // css 77.3 → 78.4: the remaining CSS measures 78.103 KiB with keyed selectors (BUDGET_KB above says
    // why), rounded up to tenths with the same 0.2 KiB for CI.
    // js 547.5 → 547.9 (measured 547.620 here and 547.846 on CI): the grid's row form as a chunk of its own, as above.
    // js 547.9 → 551.0 (measured 550.745, 0.25 for CI's line): the date picker's calendar and time picker as chunks, as BUDGET_KB says.
    // css 78.4 → 79.1 (measured 78.871, 0.2 for CI's line): the calendar's and the time picker's stylesheets as files of their own.
    // js 551.0 → 546.7 (lowered; measured 546.424, 0.25 for CI's line): the forms' controls, as BUDGET_KB says, less the 0.3 of core that asks at idle for the code behind @defer (viewport).
    // js 546.7 → 548.4 (measured 548.137, 0.25 for CI's line): the compile hint, as BUDGET_KB says.
    const REST_CAP_KB = { js: 548.4, css: 79.1 };
    for (const ext of ['js', 'css'] as const) {
        const rest = readdirSync(DIST).filter(file => file.endsWith('.' + ext) && !deferred.has(file));
        const bytes = rest.reduce((sum, file) => sum + gzipSync(readFileSync(join(DIST, file))).length, 0);
        console.log(`[showcase] remaining ${ext} ${(bytes / 1024).toFixed(3)} KiB gzip`);
        expect(bytes / 1024, ext).toBeLessThanOrEqual(REST_CAP_KB[ext]);
        expect(REST_CAP_KB[ext] - bytes / 1024,
            `the remaining ${ext} cap is ${REST_CAP_KB[ext]} KB and the app is ${(bytes / 1024).toFixed(3)} KB — lower the cap`)
            .toBeLessThanOrEqual(SLACK_KB);
    }
});

test('a nested page also pays for its parent outlet', () => {
    const child = new Set(routeChain('/tickets/:id(number)/billing'));
    const parent = routeClosure('/tickets/:id(number)');
    expect(parent.filter(file => !child.has(file))).toEqual([]);
});

// Only pages with an outlet remain mounted above their children. A common URL
// prefix by itself (for instance /customers and /customers/import) is not enough.
function routeChain(path: string): string[] {
    const parents = ['/employees/:id', '/tickets/:id(number)'].filter(parent => path.startsWith(parent + '/'));
    return [...new Set([...parents, path].flatMap(routeClosure))];
}

test('the six nested routes fit the full-route ceiling with shared chunks counted once', () => {
    const nested = routePaths().filter(path => {
        const leaf = new Set(routeClosure(path));
        return routeChain(path).some(file => !leaf.has(file));
    });
    expect(nested).toHaveLength(6);
    for (const path of nested) {
        const bytes = (files: string[]) => [...new Set([entryChunk(), entryStylesheet(), ...files])]
            .reduce((sum, file) => sum + gzipSync(readFileSync(join(DIST, file))).length, 0);
        const chain = bytes(routeChain(path));
        console.log(`[bundle] ${path} leaf ${bytes(routeClosure(path))} B, chain ${chain} B gzip`);
        expect(chain / 1024, path).toBeLessThanOrEqual(ROUTE_BUDGET_KB.standard);
    }
});

test('the full static graph of every route includes the document and counts shared assets once', () => {
    const html = gzipSync(readFileSync(resolve(DIST, '..', 'index.html'))).length;
    const sizes = new Map<string, number>();
    function bytes(file: string) {
        if (!sizes.has(file)) sizes.set(file, gzipSync(readFileSync(join(DIST, file))).length);
        return sizes.get(file)!;
    }
    const routes = routePaths().map(path => ({
        path, files: new Set([entryChunk(), entryStylesheet(), ...routeChain(path)]),
    }));
    expect(routes.length).toBeGreaterThanOrEqual(30);
    const common = [...routes[0].files].filter(file => routes.every(route => route.files.has(file)));
    const shared = common.reduce((sum, file) => sum + bytes(file), 0);
    expect(shared).toBeGreaterThan(0);
    for (const { path, files } of routes) {
        let js = 0, css = 0;
        for (const file of files) {
            if (file.endsWith('.css')) css += bytes(file);
            else js += bytes(file);
        }
        console.log('[graph]', path, { html, js, css, shared, requests: files.size + 1 });
        const intake = path === '/intake';
        const limit = intake ? ROUTE_BUDGET_KB.heaviest : ROUTE_BUDGET_KB.standard;
        expect(js + css, path).toBeLessThanOrEqual(limit * 1024);
        // Intake alone includes both coordinated forms and remote grid pickers.
        // 4,740 B HTML + 214,702 B JS + 45,870 B CSS = 265,312 B gzip.
        // Intake 266,000 → 266,500 B (the owner's standing rule; it reads 266,180 B here: 4,748 B HTML +
        // 215,465 B JS + 45,967 B CSS): the lighter row build and `@sync` in core, as the budgets above say.
        // Intake 266,500 → 267,400 B (it reads 267,095 B here: 4,748 B HTML + 215,465 B JS + 46,882 B CSS):
        // the stylesheets with keyed selectors, as BUDGET_KB above says.
        expect(html + js + css, path).toBeLessThanOrEqual(intake ? 267400 : 257000);
    }
});

function routeCostsKb(): { path: string; kb: number }[] {
    return routePaths().map((path) => {
        const files = new Set([entryChunk(), entryStylesheet(), ...routeClosure(path)]);
        const bytes = [...files].reduce((sum, f) => sum + gzipSync(readFileSync(join(DIST, f))).length, 0);
        return { path, kb: Math.round((bytes / 1024) * 10) / 10 };
    }).sort((a, b) => a.kb - b.kb);
}

test('the board loads list movement code without charging the entry or dashboard for it', () => {
    // The reconciler calls options.animate.flipAnimate(...) on demand. Only the module
    // that supplies the implementation defines the pair of methods on listAnimation.
    const hasFlip = (file: string) => file.endsWith('.js')
        && /recordPositions:\w+,flipAnimate:\w+/.test(readFileSync(join(DIST, file), 'utf8'));
    expect(hasFlip(entryChunk())).toBe(false);
    expect(routeClosure('/board').some(hasFlip)).toBe(true);
    expect(routeClosure('/').some(hasFlip)).toBe(false);
});

test('what the heaviest route and the median route load before they paint is within its budget', () => {
    const costs = routeCostsKb();
    const heaviest = costs[costs.length - 1];
    const median = costs[Math.floor(costs.length / 2)];
    console.log(`[bundle] routes: heaviest ${heaviest.path} ${heaviest.kb} KB (budget ${ROUTE_BUDGET_KB.heaviest})`
        + ` · median ${median.path} ${median.kb} KB (budget ${ROUTE_BUDGET_KB.median}) · lightest ${costs[0].path} ${costs[0].kb} KB`);
    expect(heaviest.kb, `${heaviest.path} loads ${heaviest.kb} KB gzipped before it paints, the budget is `
        + `${ROUTE_BUDGET_KB.heaviest} KB — say in the commit why it grew`).toBeLessThanOrEqual(ROUTE_BUDGET_KB.heaviest);
    expect(median.kb, `the median route loads ${median.kb} KB gzipped before it paints, the budget is `
        + `${ROUTE_BUDGET_KB.median} KB — say in the commit why it grew`).toBeLessThanOrEqual(ROUTE_BUDGET_KB.median);
    expect(ROUTE_BUDGET_KB.heaviest - heaviest.kb, `the heaviest route's budget is ${ROUTE_BUDGET_KB.heaviest} KB `
        + `and ${heaviest.path} is ${heaviest.kb} KB — lower the budget`).toBeLessThanOrEqual(SLACK_KB);
    expect(ROUTE_BUDGET_KB.median - median.kb, `the median route's budget is ${ROUTE_BUDGET_KB.median} KB `
        + `and the median is ${median.kb} KB — lower the budget`).toBeLessThanOrEqual(SLACK_KB);
});

test('and the entry is smaller than the whole of the JavaScript', () => {
    const all = readdirSync(DIST).filter((f) => f.endsWith('.js'));
    const total = all.reduce((s, f) => s + gzipSync(readFileSync(join(DIST, f))).length, 0);
    const entry = gzipSync(readFileSync(join(DIST, entryChunk()))).length;
    console.log(`[bundle] entry ${(entry / 1024).toFixed(1)} KB gzipped of ${(total / 1024).toFixed(1)} KB total`);
    expect(entry, 'the entry is the whole bundle — nothing was split out of it').toBeLessThan(total);
});

test('runtime-only icons share their SVG frame without importing another chunk', () => {
    const manifest: Record<string, { file: string; imports?: string[] }> =
        JSON.parse(readFileSync(join(DIST, '..', '.vite', 'manifest.json'), 'utf8'));
    const icons = Object.entries(manifest).filter(([id]) => id.includes('/icon/pragmatic/'));
    expect(icons.length).toBeGreaterThan(250);
    const leaves = icons.filter(([, entry]) => !entry.imports?.length);
    expect(leaves.length).toBeGreaterThan(250);
    const framed = leaves.filter(([, entry]) =>
        readFileSync(join(DIST, '..', entry.file), 'utf8').includes('viewBox="0 0 24 24"'));
    // A module used by a static import also exposes its complete default SVG.
    expect(framed.length).toBeLessThan(leaves.length / 4);
});

test('the dashboard list reaches no DataSource engine through its static imports', () => {
    // A shared module can import further chunks missing from Vite's preload map.
    const manifest: Record<string, { name?: string; file: string; imports?: string[] }> =
        JSON.parse(readFileSync(join(DIST, '..', '.vite', 'manifest.json'), 'utf8'));
    const entries = Object.keys(manifest).filter(key => manifest[key].name === 'dashboard');
    expect(entries).toHaveLength(1);
    const files = new Set([...entries, 'index.html']);
    const sources = new Set<string>();
    for (const key of files) {
        const chunk = manifest[key];
        for (const dep of chunk.imports ?? []) files.add(dep);
        const map: { sources: string[] } = JSON.parse(readFileSync(join(DIST, '..', chunk.file + '.map'), 'utf8'));
        for (const source of map.sources) sources.add(source);
    }
    expect([...sources].some(s => s.endsWith('/list/pdx-list.pdx'))).toBe(true);
    expect([...sources].filter(s => s.endsWith('/core/src/data/data-source.ts'))).toEqual([]);
});
