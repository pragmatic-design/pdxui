---
title: The Compiler
description: "PDX's heart: what it generates from each declaration, dual-mode, diagnostics."
order: 3
---

# The Compiler

In most frameworks the value lives in the runtime: a library running in the browser that makes your
components work. In PDX the value lives in the **compiler**. The runtime is thin; it's the compiler
that, reading your declarations, *generates* the connecting code. Put differently: the product is the
**declaration → code** transform, not a runtime API to learn.

The practical consequence for you: if you find yourself writing repetitive "connecting code"
(registering a listener to sync a prop, manually propagating an event, remembering to update the
DOM), that's a **framework bug** — that stuff should be born from a declaration.

## What it generates, declaration by declaration

This is the mental table to keep. Here is a whole component — `counter.pdx`, every rune it can
reasonably hold:

```pdx
<template><div>{{ label }} {{ count }} {{ doubled }}</div></template>

<script>
@prop label: string = 'Hello';
@event changed: number;

let count = $signal(0);
const doubled = $derived(count * 2);
let prefs = $store({ theme: 'dark' });

function bump() { count++; changed(count); }
function reset() { count = 5; }

@expose bump, reset;
</script>
```

and here is what the compiler emits for it — not a paraphrase, the actual output:

```js
import { bindGroup, bindInterpolation, bindText, computed, defineComponent, exposeOnElement, prop, signal, staticBlock, staticMarkup, store } from '@pdxui/core';

// the template's static markup, as HTML → parsed once, on first render, then copied;
// each <!----> is an empty text node the render binds
const __blk0=staticBlock(staticMarkup('<div><!----> <!----> <!----></div>'));
// the walk → from the copy to the nodes the render binds, computed at compile time;
// a block whose nodes sit at the same places shares it
const __walk0=(r)=>{const n0=r.firstChild;const n1=n0.firstChild;const n2=n1.nextSibling.nextSibling;const n3=n2.nextSibling.nextSibling;return [n1,n2,n3];};
defineComponent('app-counter', {
  props: {
    label: prop('Hello')                             // @prop → declared prop + attribute sync;
                                                     //         its type, String, is the default's
  },
  events: { 'changed': {} },                         // @event → declared in the descriptor
  setup(ctx) {
    const changed = (detail) => ctx.emit('changed', detail);   // @event → the emit function
    const __count = signal(0, { name: 'counter:count' });      // $signal → signal + debug name
    let prefs = store({ theme: 'dark' });                      // $store → reactive proxy, keys
                                                               //          are not signals
    const doubled = computed(() => __count() * 2, { name: 'counter:doubled' });  // $derived → computed
    function bump() { __count.set(__v => __v + 1); changed(__count()); }
                                    // count++ became .set(), and `count` as an argument became a read
    function reset() { __count.setRaw(5); }                    // count = 5 → .setRaw(5): stored as is

    ctx.expose({ bump, reset });                               // @expose → the imperative API

    return { count: __count, doubled, prefs, bump, reset, changed };
  },
  render: (ctx) => (() => {                                    // the template → a copy of its markup
    const __frag=__blk0();
    const [__t1,__t2,__t3]=__walk0(__frag);
    const __g=[];                                              // the block's bindings, run by one effect
    bindText(__t1,ctx.label,__g);                              // {{ label }} → a text node that follows it;
    bindText(__t2,ctx.count,__g);                              //   a string prop and a number signal are text
    bindInterpolation(__t3,()=>ctx.doubled());                 // a $derived may be nodes: its own effect
    bindGroup(__g);
    return __frag;
  })(),
}, { expose: exposeOnElement });                               // the features it uses: @expose's
```

Three things to read off it. The variable you declared is now `__count` and every **read** of it —
including the one you wrote as a bare argument — became a call; the **template** became markup
parsed once and copied per render (a block the HTML parser would not keep exactly, a `<select>` or a
`<tr>` written straight in a `<table>` for two, is built with one DOM call per node instead), and the render does only what changes — binds what reads through
`ctx`, which is why you never write `count()` in markup; and `$store` is the one
that is *not* rewritten, because a store is a proxy and its keys are properties, not signals.

What the compiler decides stays in the module, and what is the same in every component is a call to
core. A bound attribute on an element compiles to `bindAttribute(el, 'aria-label', () => …)`; a
property the element certainly has, `:disabled` on an `<input>`, to `bindNativeProperty`; a name the
element may or may not have to `bindAttributeOrProperty`, which asks it; `:style="…"` that is not
an object literal to `bindStyleText`, which writes a string to `style.cssText` and an object a
property per key; a URL (`:href`, `:src`, `:action`, `:formaction`, `:poster`, `:xlink:href`) to
`bindUrl`, which sanitises it and removes the attribute for a refused or null value; and a component's prop, `<pdx-dialog :title="…">`, to `bindComponentProp`, which assigns
it before the component upgrades. The compiler picks which from the element and the name; core holds the effect, the value written last, and what `null`
does. A value that cannot change — a literal, a `@for` row's key, a `const` whose value is certainly a
string or a boolean (`` const contentId = `${uid}-content` ``), or `:id.once` — has no effect: it is the
same call given the value and a last argument, `bindAttribute(el, 'id', ctx.contentId, 1)`, which core
writes once by the same rule; a `.once` passes its value read through `untracked`. A handler is `eventHandler(fn, ctx.el, 'click')`, which runs it in one batch and routes what it
throws; the `@state` runes are one `ctx.states({ … })`. Written out in every component, each of these
weighed more than the component's own markup.

The bindings of one block share one effect. A block with two or more passes each the block's group
as its last argument, `bindAttribute(el, 'aria-label', () => …, __g)`, and `bindGroup(__g)` runs them
all: each reads its value and writes it when it differs from the one it wrote last. A block's effect
per binding was the cost of a declarative template, more than the writes themselves. A block with one
binding keeps its own call. An interpolation joins the group as `bindText` when the compiler can see it
is text — a prop or `$signal` of a primitive type, a literal, a template string — and keeps
`bindInterpolation` when it may render nodes, whose value is read again only when what it reads
changes.

What a binding is with the props at their defaults is often known when the component compiles:
`legend || collapsible ? '' : 'display:none'` is `'display:none'` with `legend = ''` and
`collapsible = false`. The compiler writes such a value into the static markup and gives it to the
group, `bindGroup(__g, ['display:none', , 'true'])`, a hole for each value it does not know, and the
first run writes only what differs. It is a prediction that costs a write when it is wrong — an
attribute on the host, a signal the setup changed — never a wrong page. It reads literals, props with
a literal default and `$signal`s with a literal initial value, through `!`, comparisons, `+`,
`a ? b : c`, `||`, `&&` and `??`.

A module can also be compiled to take over markup that static generation wrote for it, instead of
building its own: that is hydration. Then each block's render starts with `hydrationRange()`, the
part of the page it is handed, if any. With one, it walks those nodes by the same paths as its copy —
`skipNode` steps over a value's place as one node, `checkNode` checks that an element is the one the
template has, `partText` makes a value's place the text node the binding follows, and
`projectedNode` finds a child in the slot of the component it was given to, and `releaseProjected`
says it is through a slot whose children it binds none of, so the server's markers around them go —
and it answers
`adoptedRange(range)` instead of a fragment. `placePart` puts a block where its marker is, or has it
take over what the server wrote there; `offerPart` hands that place to content built before its block
is, as `@show`'s is. Without a range it copies its markup as above. The option is
off unless the app is built to hydrate, and then the module is otherwise the same.

A helper's block — a branch, a list, `@defer` — is taken over by the adoption of its kind, and the
module registers the kinds its template calls, once, at the top:
`useAdoption(adoptList, adoptWhen)`, imported from `@pdxui/core/hydrate` and not from the barrel, so
an app that never hydrates is bundled as it would be without them. The adoptions are `adoptWhen`,
`adoptChain`, `adoptMatch`, `adoptShow`, `adoptPortal`, `adoptList`, `adoptVirtualList`, `adoptDefer`,
`adoptAwait`, `adoptBoundary`, `adoptSnippet`, `adoptDynamic` and `adoptHydrateOn`, so an app carries
the code of the blocks it uses: a hydrated page of one component with an `@if` weighs 11.5 KB gzip,
where it weighed 23.3 when every kind came with the hydration. A block whose kind no module
registered is not taken over; its component renders afresh, as on any mismatch.

`pdx({ hydrate: true })` builds the app that way, in dev as in a build, so the two render alike. The
page then runs `installCompiledHydration()` from `@pdxui/core/hydrate` before the app's own script, so
that a pre-rendered component takes over its markup instead of rendering over it. With `@page` routes
it also runs the outlet's `installRouteAdoption()`, described below. A page with no generated markup
renders as it would without the option. An app built without the plugin calls `installHydration()`
itself, before anything else: it registers every kind of block, for components the compiler did not
write.

A pre-rendered component waits, unmounted, until its definition runs — its route's chunk may still be
loading. A click, a submit, a key, typing or a focus on it in that time is not lost: once the
hydration has been installed, it is held and dispatched again on the same element when the component
is live, so «Open Dialog» clicked at once opens the dialog as soon as the page is ready. A click on a
link is left to the browser. What happens before the app's script has run reaches nothing yet: the
script is a module of the page, not inline.

That markup comes from `@pdxui/core/server`, kept out of the barrel so a client bundle carries none
of it. In Node, `installServerDom()` from `@pdxui/core/server-dom` goes first, before anything of
core or of the app is imported: a component's class extends the `HTMLElement` it finds when its
module is evaluated, so the server DOM has to be there by then. Then `renderToString(fn)` renders what `fn` returns, and `renderToStringWithReport(fn)` also lists the
components that could only be written as empty hosts, with the reason. Its `tags` array lists each
component tag encountered during this render once. A custom element that is not
a component writes itself through `registerServerElement(tag, render)`, building what it holds with
`serverElement(tag, attributes, props, inner)`. The router's outlet is one: import
`@pdxui/router/server`, call `serverRoute(path)` with the URL being generated, and the outlet writes
that route's layouts and page. `serverRoutes()` lists the registered patterns, and
`loadServerPages()` imports every lazy page first, so that none is written as an empty host.
`pdx build --ssg` does all of this for you (see the CLI page). In the browser, `installRouteAdoption()` from `@pdxui/router/hydrate`
has every outlet keep what the server wrote at boot instead of building it again; an app that is not
generated does not import it, and carries none of it.

The same holds for the higher-level runes: `@page` generates the route entry and the lazy import,
`@fetch` a typed `resource()`, `@form` a validated form from the schema. In every case the pattern is
identical: *you declare the intent, the compiler writes the wiring.*

## Dual mode: dev on the fly, prod with the whole project

PDX runs in two modes, and the difference is deliberate — but a component renders the same way in
both: one render path, the inline one above, so nothing the dev server shows can be missing from the
shipped app.

- **Dev** — no build to wait for: `pdx dev` compiles each `.pdx` when it is requested, with HMR.
  Optimized for the feedback loop: a save reaches the open page in tens of milliseconds, the
  component's signals kept. A save that changes only a `<style>` block rewrites the style in place
  and re-renders nothing, so focus, scroll and what is typed in an input stay as they were.
- **Prod** — the compiler has **global knowledge** of the project (all routes, components, bindings,
  communication) and generates code to measure.

What actually changes between the two:

Every row below is measured, and `packages/showcase/tests/compiler-claims.spec.ts` holds one
assertion per row against a real production build.

| Aspect | Dev | Prod | |
| --- | --- | --- | --- |
| Render | the DOM built directly, one assignment per binding | the same | **one path** — 19 ms → 5.5 ms on a 1500-row mount against the tagged template it replaced |
| Router | one router, the table from the dev server | the same router, the table compiled from `@page` | **one implementation** — a build emits the route table as data, and the router builds its matcher once at start-up: a navigation runs no regex for a whole-segment pattern (a constraint is the only one) |
| CSS | injected at runtime | extracted to a stylesheet | **yes** — a route carries its CSS in a `.css`, not in its JS chunk |
| Selectors | keyed in a stylesheet a module imports | keyed in every stylesheet | **same page** — a browser tries a rule only on the elements that have the class or the tag of its rightmost compound, and a rule with none (`:is(.a, .b)` there, or a nested `&` under a selector list) on every element. The stylesheets are rewritten into selector lists where the cascade cannot tell the difference: style recalculation takes 0.80 to 0.91 of the time while a route of the showcase loads, for about 1 KB gzip of CSS |
| Formatting data | loaded by the first formatter | asked for while the app starts | **sooner rows** — the first `Intl.NumberFormat` or `Intl.DateTimeFormat` of a page costs 7 to 8 ms, whatever its locale, and an app met it inside the first render with a number or a date in it. A build whose chunks construct one has its entry ask for a formatter the first time the browser is idle; the formatter is thrown away, so no locale depends on it. The rows of three list routes of the showcase are on screen 6 to 9 ms sooner. An app that formats nothing gets no line, and neither does a library's or a server's build |
| Unread signal | present | removed | **yes** — semantic dead-code elimination, measured on the bundle |
| Validation | runtime checks + warnings | stripped | **yes** — the diagnostics that teach the author sit behind `DEV`, a constant the bundler folds, so each leaves with its message: 209.5 → 206.2 KB gzip on the showcase. The failures an app reports about itself stay. Measured by `packages/showcase/tests/diagnostics.spec.ts` on the bundle and `packages/core/tests/diagnostics-behind-dev.test.ts` on the sources |

Route pre-linking ships: the built `index.html` preloads the landing route's chunks — see *The first
screen, in one round-trip less* below.

The flattening of single-use components is **not implemented**: it measures at ~1.2% of the bundle in exchange for the element leaving
the DOM, which is not worth it.

`pdx({ inlineBindings })`, which used to select the tagged template instead, no longer selects
anything: a build or a dev server given it says so once, as `PDX_INLINE_BINDINGS_IGNORED`. Remove it.
It has left the type of the options, so a typed `vite.config.ts` that still sets it does not compile,
and `pdx migrate` lists it ([CLI](/docs/cli)). The tagged template, `html`, stays in `@pdxui/core`
for components written by hand in TypeScript, where a bound value still goes through `setProp()`'s
dispatch.

`pdx({ target })` names the browsers the output may rely on: `'baseline-2026'`, the default, or
`'baseline-2024'` for an app whose users run older browsers, where the beta's output needs a 2026
feature. Under the default a `<style scoped>` block is a donut `@scope` that stops at nested
components, and the stylesheets of `@pdxui/design` read a theme's behaviours (filled inputs, pill
tabs, elevated cards) through container style queries — which is why `pdx()` is two Vite plugins,
the second rewriting those stylesheets between Vite's CSS steps. `'baseline-2024'` keeps the ancestor
selector and the behaviour attributes `setTheme` writes on `<html>`. It is maintained frozen — fixed,
not developed — and retired when `@scope` is Baseline widely available, in September 2028.

## The CSS an app cannot match: a report

`pdx({ cssReport: true })` adds a report to a build. The build is the same build: no rule is removed
and no stylesheet is changed. Beside the app it writes `pdx-css-report.json`, and it says the totals
on the console.

It reads the built scripts and pages, the one place where everything the app can write is in a
single text, and says of every style rule one of three things:

| | |
| --- | --- |
| **named** | Every name the rule needs — a class, a custom element's tag, a `data-` or `aria-` attribute — is written somewhere, or a script builds a name that can be it: a string that ends in a dash begins it (`'pdx-alert-' + kind` makes every `pdx-alert-…`), or one that begins with a dash ends it (`kind + '-panel'`). What the other part is — a number, a value that comes with the data — cannot be read, and is not asked. An attribute's and a tag's name are read without case, as HTML reads them. Nothing says the rule matches; nothing says it cannot |
| **held** | A name is written nowhere, and only a class built from the bare prefix (`'pdx-' + variant`) could be it. Such a class can be any class, so the rule is kept for as long as the values that reach those places are not known |
| **dead** | No string of the app can be the name |

For each verdict it counts the rules, what the stylesheets would weigh less without them (each file
compressed again whole, since what gzip saves on one rule depends on the rest), and the names that
decide the most CSS. It lists the places that build a class from the bare prefix — four components
of `@pdxui/ui` take a button variant that way — with what the app's templates give each: the values
written out, the uses bound to something the compiler cannot read, the uses that leave the default.

On the showcase: 2,331 rules and 78.3 KB gzip of CSS, 133 rules dead
(1.9 KB) and 316 held (5.4 KB more).

What it does not see is a name that arrives from outside the scripts: HTML a server writes, content
an editor holds, a class that comes with the data. That is why the report removes nothing.

### Shipping without the dead rules

`pdx({ removeDeadCss: true })` is the other thing a build can ask for: its stylesheets ship without
the rules the report calls dead. Only those. A held rule stays, and so does everything that is not a
style rule: keyframes, fonts, layers. A media or container block left with nothing in it goes with
its rules. It is a build's option and it is off by default.

An app that writes names where no script says them declares them, and they count as written:

```ts
export default defineConfig({
    plugins: [pdx({ removeDeadCss: { keep: ['cms-*', '.legacy-banner', '[data-from-server]', /^ext-/] } })],
});
```

A name as it is, with or without its dot or its brackets; a start, with `*`; or a pattern.

On the showcase it leaves out 132 rules, and the CSS goes from 80.1 to 78.2 KB gzip. Most of them
are the layout tags the app never writes (`pdx-stack`, `pdx-grid`, `pdx-row`): an app pays for the
ones it uses. Nothing it draws changes: the computed style of every element is the same with and
without, on each of its 18 routes without a parameter (9,999 elements) and on one instance of each
of the library's 157 components, and its browser suite passes on the build without them.

**A file's name still says what is in it.** Vite names a stylesheet by the hash of its source, and a
hashed file is served as one that never changes. Which rules are dead depends on the app's scripts,
so the same CSS ships two texts in two builds, one that writes a class and one that does not. A
build that removes therefore gives each stylesheet it changed a name with the hash of what it now
holds, writes that name wherever the old one was (the scripts, the page, the manifest), and puts
the set of dead names in the hash of every script, so a script that names a stylesheet has another
name when that set is another. A release that starts using a class is never served the stylesheet
of the one before. The price: the release in which the set of dead names changes renames every
script, once. A build whose asset names carry no hash keeps its names.

Two things it cannot know, which is why it is asked for and not assumed. A name that arrives from
outside, as above: declare it. And a class joined from two pieces with a dash of its own
(`base + '-' + size`): only a string that ends in a dash, or begins with one, is read as a part of
a name, so write the dash with a part (`'card-' + size`) or declare the names.

## The first screen, in one round-trip less

A built `index.html` names the landing route's chunk, the chunks that chunk imports statically, and
the stylesheets they import:

```html
<link rel="modulepreload" crossorigin href="/assets/dashboard-CMcP70OD.js">
<link rel="modulepreload" crossorigin href="/assets/pdx-icon-CXs78fgR.js">
<link rel="preload" as="style" crossorigin href="/assets/dashboard-BJbnitW9.css">
```

Vite emits those for what it can SEE — and a route is a dynamic import the router resolves, so it
sees none of them. The compiler does: the route table is built at compile time, and it is the same
table the router reads.

Measured on the showcase: without the preload, a cold first screen fetches its JavaScript in **three
waves** — the entry, then the route's chunk once the browser has run the entry and learnt of it, then
what that chunk imports. With it, **two**, and the round-trip saved is paid by every first-time visitor.

The stylesheets matter as much as the scripts: Vite's loader waits for a chunk's CSS before the
import resolves, so the page cannot mount until it is in. Found only once the entry has run, the
route's stylesheets were the last wave of a cold load; announced, they download beside the entry.
On the showcase, under slow 4G, that took the first page from ~1180 ms to ~885 ms. `as="style"`
downloads them without blocking the first paint, and the link Vite inserts later finds them in the
cache.

`/` by default, because that is the URL an app is usually entered at. For an app that lands
somewhere else, or to turn it off:

```ts
export default defineConfig({ plugins: [pdx({ preloadRoutes: ['/dashboard'] })] });   // or []
```

Set `preloadRoutes: 'matched'` for an app with several common entry points. The inline script
uses the current URL, so opening a ticket directly skips the dashboard's downloads. If your CSP
blocks that script, navigation still works and starts loading the page after the entry runs.
Generated pages keep their own per-page links.

For a list of paths, PDX follows each named route's static imports, including the styles of
indirect dependencies. This works even when Rollup's `hoistTransitiveImports` is disabled.
Dynamic imports such as an optional editor stay out of the route's preload list.

A visitor who lands anywhere else — a link someone sent, a bookmark, a reload on `/tickets` — gets
the same `index.html`. So the build also writes a small inline script before the entry: it matches
`location.pathname` the way the router will and preloads that route's files, the routes it renders
inside included, so they download beside the entry instead of once it has run. On the showcase a
cold `/tickets` asked for its JavaScript in two round trips without it and in one with it. The
landing routes' own links stay as they are. A page built with `pdx build --ssg` names its route's
files itself and skips that preload script.

When a route loader chooses a view for a particular URL, the generated page includes the CSS of
the components the server rendered and their static imports. For example, two paths matching
`/gallery/:name` can start with different styles. A relative `import('./chart.pdx')` in the loader
resolves from the route file. Keep unrelated views in separate chunks to avoid sharing their CSS.
The inline CSS adds bytes to the HTML so the browser can lay out the view before hydration.

A Content Security Policy that forbids inline scripts blocks it, and the app loads as it did before.
To allow it, add the hash the build prints to `script-src`:

```text
[pdx] the landing route's preload is an inline script; a CSP allows it with script-src 'sha256-…'
```

The hash changes when the build's file names do, so take it from each build.

## Scripts the browser compiles ahead

A browser compiles a function the first time it is called. A script that runs nearly all of itself
as it loads pays that on the main thread, function by function, while the page waits. A build marks
the scripts a page runs as it starts with V8's
[explicit compile hint](https://v8.dev/blog/explicit-compile-hints), one comment as their first line:

```js
//# allFunctionsCalledOnLoad
```

Chrome 136 and later then compile those functions ahead and off the main thread, while the script is
still arriving. To every other engine it is a comment.

Which scripts: the entry, each route's chunk, and what those import statically. Not a chunk reached
only by a dynamic import from those (a part of a component loaded on demand, a `@defer` block): it
may never run, and V8's own advice is to mark only what does. Nor a script under 2 KB, which has
little to compile and would carry the same 29 bytes.

On the showcase that is 76 of its 538 scripts, 95% of the code that runs at startup, for 1.5 KB more
compressed JavaScript. Against the same build unmarked, alternated, on five routes at a phone's
window with the processor four times slower, the main thread is busy 0.87 of the time
(`/login` 0.86, `/` 0.85, `/customers` 0.84, `/tickets` 0.88, `/assets` 0.94).

The comment is written after the minifier and before a file's name is hashed, so a marked script has
a name of its own, and its source map points where it did. To leave the scripts as the minifier
wrote them:

```ts
export default defineConfig({ plugins: [pdx({ compileHints: false })] });
```

## Number and date formats, ready before the first row

The first `Intl.NumberFormat` a page constructs costs 8 ms on a desktop and 42 with the processor
four times slower, and the first `Intl.DateTimeFormat` 1.4 and 9: the browser loads its formatting
data then, and an app meets that inside the render of its first rows. That data is loaded once for
the page, whichever of its threads asks first. So when a build finds a formatter in the app's chunks
(`$n`, `$d`, a grid with a number column), it ships a worker of one line that constructs the two
and closes, and the entry starts it: the page's own first formatters then cost under a millisecond.
An app that formats nothing gets neither the file nor the line.

On the showcase, three routes at a phone's window with the processor four times slower, the main
thread is busy 0.92 to 0.95 of the time for it.

The worker is a file of the build beside the entry (`assets/intl-warm-….js`, some 50 bytes), so a
Content Security Policy that allows the app's own scripts allows it: nothing to add to
`script-src 'self'`. Where it cannot start, a browser without workers or a file that does not
arrive, the entry asks for one formatter the first time the browser is idle, which is what it did
before.

## Structured diagnostics

Compiler errors aren't text strings to interpret: they're `PDX_*` **codes** with a message, a *hint*
and often a suggested *fix*. The same mechanism powers the command-line check, the editor LSP, and the
quick-fixes.

Every code, what it means and what to write instead, is on [Diagnostics](/docs/diagnostics) —
generated from the compiler's catalog, so it lists exactly the codes that exist. From a terminal,
`pdx explain PDX_RAW_INTERPOLATION` prints one entry, and `--json` prints it for an agent.

The point: the compiler doesn't leave you with a cryptic error, it tells you *what* and *how* to fix.

## Why it's also "agent-native"

Because every component has a machine-readable output (a JSON manifest) and diagnostics are structured,
an AI agent can generate a component, read the manifest to verify it, and fix on deterministic
diagnostics — on the first try. It isn't an add-on: it comes from the fact that the compiler is a
*semantic tool*, not just a build step.
