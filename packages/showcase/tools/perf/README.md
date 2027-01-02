# Performance tools

The tools a performance survey is made with: build a scenario, profile one of its actions, read the
profile top-down and bottom-up, and time a hand-patched build against the one it was copied from. They
are how #685 found that a `@defer` whose code had arrived cost the `.pdx` filter popover most of its
gap, where the self-time list pointed at the per-binding work.

They use the showcase's own `vite` and `@playwright/test`, and the scenario suite's table of scenarios
(`tests/scenarios-build.ts`), so a scenario is built here as the suite builds it. Every command below
runs from the repository root; the outputs are from one run on the `pilot-mount` scenario, the
`.pdx` pilot's components against their TypeScript versions.

| Tool | What it does |
|---|---|
| `build-scenario.mjs <scenario> <out> [--no-minify] [--config <vite config>]` | a production build of a scenario into `<out>`, emptied first |
| `profile.mjs <dir> <action> [runs] [--out <file>]` | a CDP CPU profile of `runs` calls of an action, saved as a `.cpuprofile` |
| `tree.mjs <profile> <root> [minMs] [depth]` | the top-down call tree from a function, merged by function |
| `callers.mjs <profile> <fn> [depth]` | bottom-up: the caller chains a function's self time is spent under |
| `compare.mjs <action> <dirA> <dirB> […] [--samples <n>]` | several builds of one page, timed alternated in one run |
| `compare-pairs.mjs <action> <base> <candidate> [--couples <n>] [--cpu <rate>]` | two builds timed as the port spec times a row on CI: fresh pages in couples of both orders |
| `detached.mjs <dir> [tag …] [--mounts <n>]` | detached elements each component leaves alive after its removal ([Memory](#memory)) |
| `retainers.mjs <dir> <tag> [paths] [--mounts <n>]` | the strong reference chains that keep a removed component alive |
| `heap-diff.mjs <dir> <tag> [rounds]` | the kinds of object that grow between two heap snapshots of a tag's mounts |
| `bench-heap.mjs <jfb clone> <page> [top]` | what a js-framework-benchmark row costs in the heap, by kind of object ([bench-heap.mjs](#bench-heapmjs)) |
| `bench-retainers.mjs <jfb clone> <page> [min per row]` | what holds each of those objects: the function, array or scope a row's bytes belong to ([bench-retainers.mjs](#bench-retainersmjs)) |
| `css-retention.mjs <css> [from to] \| --each … \| --inner …` | bisects a stylesheet for the rules that make Chromium keep removed elements |
| `mount-survey.mjs <dir> [n] [samples]` | every component of the library mounted `n` at a time, ranked by what one instance costs ([Surveys](#surveys)) |
| `style-cost.mjs <dir> <tag> [n] [samples]` | what the page's stylesheets cost the browser on a component's markup: the same inert markup with them on and off |
| `selector-stats.mjs <dir> <tag> [n] [top]` | which selectors style recalculation tries and how often, from Chromium's selector statistics |
| `style-same.mjs <dirA> <dirB> <tag …> \| all` | whether two builds draw the same: every computed value of every element of a mounted instance, compared |
| `route-style.mjs <urlA> <urlB> <route> [samples]` | style recalculation and layout while a signed-in route of the showcase loads, on two running servers, alternated |
| `route-layout.mjs <url> <route> [runs]` | what a route's load is made of on the main thread, and which function forced each layout |
| `route-survey.mjs <url> [--runs <n>] [--viewport <w>x<h>] [--cpu <n>] [route …]` | every route of the showcase: the main thread's time while it loads, by script, style, layout, paint, garbage collection and parsing, with its layouts, elements, listeners and heap; `--viewport 390x844 --cpu 4` reads a phone |
| `route-profile.mjs <url> <route> [runs] [top]` | a CPU profile of a route's load, by file and by function; on an unminified build |
| `route-trace.mjs <url> <route> [runs] [top] [css]` | a route's load by kind of work — script, style, text shaping, layout, the tasks themselves — as the self time of every trace event, with its requests and tasks |
| `route-compare.mjs <urlA> <urlB> [--runs <n>] [--viewport <w>x<h>] [--cpu <n>] [--settle <ms>] <route …>` | two builds on the same routes, alternated: the main thread's time by script, style, layout and paint, and the ratio; `--settle` is how long after the network is idle the page is still read, since a build whose script ends sooner brings later work into a short window |
| `interaction-survey.mjs <url> [--runs <n>] [--viewport <w>x<h>] [--cpu <n>] [route]` | what a user's actions cost: another route and back, theme, scheme and density, sorting a grid and typing in its search |
| `idle-work.mjs <url> [--settle <ms>] [--window <ms>] <route …>` | what a loaded page goes on doing untouched: style recalculations, layouts, paints and the animations running |
| `page-census.mjs <url> <route> [route to leave for] [top]` | the listeners and observers a route registers, by event and by tag, and what is still registered after leaving it |
| `entry-survey.mjs [top] [tag …]` | what every component costs an app that imports it alone: the gzipped JavaScript loaded at once and in all, ranked; where a part loaded on demand could be |
| `bundle-by-source.mjs "<consumer code>" \| app:<dir> [top] [--functions <source>]` | what a bundle keeps in minified bytes, by source file and by declaration of one source: where the weight of an import, or of an app, comes from |

An **action** is `name[:arg,arg…]`, a call of the page's `window.__<name>(…args)`: `mount:conditions,100`
is `window.__mount('conditions', 100)`. An argument that parses as JSON is passed as that value, any
other as a string. A scenario says it is ready with `window.__ready = true`. When the function returns
a number, that number is the action's time (a scenario's `__mount` times itself, up to the moment
every instance has drawn); otherwise it is the time the call took to settle.

## build-scenario.mjs

```
node packages/showcase/tools/perf/build-scenario.mjs pilot-pdx packages/showcase/scenarios/dist/perf/pilot-pdx --no-minify
```

`pilot-ts` is built the same way, into `dist/perf/pilot-ts`, for `compare.mjs` below.
`<scenario>` is a name of the suite's table: `hello`, `memory`, `lifecycle`, `crud`, `dashboard`,
`benchmark`, `pilot-ts`, `pilot-pdx`, `component-mount`. `--config` builds the same root with another of its Vite configs
(`pilot-ts` with `--config vite.pilot.config.ts` is `pilot-pdx`). Build under `scenarios/dist/`, which
git ignores. **Profile an unminified build**: a minified one names its functions with one letter. Time
a minified one when the number itself matters.

Its last line (Vite's warnings and the compiler's diagnostics come before it):

```
pilot-pdx → packages/showcase/scenarios/dist/perf/pilot-pdx (unminified)
```

## profile.mjs

```
node packages/showcase/tools/perf/profile.mjs packages/showcase/scenarios/dist/perf/pilot-pdx mount:conditions,100 30
```

Serves the build, warms it up with 10 calls, then records a profile sampled every 50 µs over `runs`
calls (30 by default). It saves `<dir>/<name>.cpuprofile` (or `--out`), which DevTools also opens, and
prints the median and the functions with the most self and inclusive time. The profile covers the
whole call, the instances' removal included, which `__mount` leaves out of the time it returns.

```
mount:conditions,100: median 132.80 ms over 30 runs; 5060 ms sampled
profile → packages\showcase\scenarios\dist\perf\pilot-pdx\mount.cpuprofile
— self —
   716.6 ms  14.2%  (garbage collector):0
   449.4 ms   8.9%  body:3357 index-CrpETu4q.js
   316.5 ms   6.3%  dispose:518 index-CrpETu4q.js
   290.6 ms   5.7%  hydrateAttributes:1460 index-CrpETu4q.js
   226.4 ms   4.5%  (program):0
   153.3 ms   3.0%  importNode:0
   126.5 ms   2.5%  appendChild:0
   103.4 ms   2.0%  removeChild:0
    97.8 ms   1.9%  cloneNode:0
    96.6 ms   1.9%  querySelectorAll:0
    95.0 ms   1.9%  insertBefore:0
    92.2 ms   1.8%  read.dispose:462 index-CrpETu4q.js
    91.0 ms   1.8%  remove:0
    90.2 ms   1.8%  addEventListener:0
    84.3 ms   1.7%  setAttribute:0
— inclusive —
  4073.6 ms  80.5%  (anon):1
  4073.6 ms  80.5%  evaluate:284
  4070.6 ms  80.5%  mount:11089 index-CrpETu4q.js
  3253.6 ms  64.3%  add:11058 index-CrpETu4q.js
  3249.6 ms  64.2%  buildFilterPopoverContent:11036 index-CrpETu4q.js
  3227.5 ms  63.8%  appendChild:0
  3217.9 ms  63.6%  connectedCallback:3329 index-CrpETu4q.js
  3215.4 ms  63.5%  connectedCallback:2911 index-CrpETu4q.js
  2838.0 ms  56.1%  collectDisposers:231 index-CrpETu4q.js
  2838.0 ms  56.1%  collectScope:253 index-CrpETu4q.js
  2836.8 ms  56.1%  (anon):2936 index-CrpETu4q.js
  2836.8 ms  56.1%  (anon):255 index-CrpETu4q.js
  2778.2 ms  54.9%  body:3357 index-CrpETu4q.js
  1090.9 ms  21.6%  effect:473 index-CrpETu4q.js
   999.0 ms  19.7%  html:1354 index-CrpETu4q.js
```

The median here is higher than the one `compare.mjs` reports: the profiler slows what it samples.
Read a profile for where the time goes, and time with `compare.mjs`.

## tree.mjs

```
node packages/showcase/tools/perf/tree.mjs packages/showcase/scenarios/dist/perf/pilot-pdx/mount.cpuprofile mount 150 4
```

Starts at every outermost call of `<root>` (a name, or `name:line` to pick one of several), merges the
calls of one function under one parent into a row of total and self milliseconds, leaves out rows
under `minMs` (5) and stops at `depth` (8). This is the reading a self-time list does not give: which
call a cost belongs to.

```
4070.6 (self 2.7)  mount:11089
  3253.6 (self 1.4)  add:11058
    3249.6 (self 2.5)  buildFilterPopoverContent:11036
      3223.9 (self 6.0)  appendChild:0
        3217.9 (self 2.5)  connectedCallback:3329
  754.1 (self 91.0)  remove:0
    663.2 (self 56.5)  disconnectedCallback:2987
      246.2 (self 16.3)  dispose:238
      203.7 (self 197.0)  dispose:518
```

## callers.mjs

```
node packages/showcase/tools/perf/callers.mjs packages/showcase/scenarios/dist/perf/pilot-pdx/mount.cpuprofile dispose 4
```

Groups every sample taken inside `<fn>` itself by its chain of callers, up to `depth` (6) frames,
nearest first, and prints the ten heaviest chains. A bare name matches every function with it, here
the two `dispose`s, at lines 238 and 518; `dispose:518` would take one.

```
dispose: 343.1 ms of self time
   213.4 ms  disconnectedCallback:2987 < remove:0 < mount:11089 < (anon):1
    84.8 ms  dispose:238 < disconnectedCallback:2987 < remove:0 < mount:11089
     7.4 ms  dispose:238 < (anon):2464 < dispose:238 < (anon):2393
     7.2 ms  dispose:238 < (anon):2364 < dispose:238 < disconnectedCallback:2987
     5.5 ms  dispose:238 < dispose:518 < dispose:238 < (anon):2364
     5.2 ms  (anon):2364 < dispose:238 < disconnectedCallback:2987 < remove:0
     4.5 ms  disposeAll:3939 < (anon):7125 < disconnectedCallback:2987 < remove:0
     4.1 ms  dispose:238 < (anon):2393 < dispose:238 < dispose:518
     3.1 ms  dispose:238 < (anon):2464 < dispose:238 < disconnectedCallback:2987
     2.9 ms  (anon):7125 < disconnectedCallback:2987 < remove:0 < mount:11089
```

## compare.mjs

```
node packages/showcase/tools/perf/compare.mjs mount:conditions,100 packages/showcase/scenarios/dist/perf/pilot-ts packages/showcase/scenarios/dist/perf/pilot-pdx
```

Opens each build in its own page of one browser, warms each up with 10 calls, then takes 31 samples
(`--samples`): one call per build, in an order that reverses every other sample, so that no build
always runs first. Prints each build's median and its ratio to the first.

```
mount:conditions,100: 31 samples per build, alternated
packages/showcase/scenarios/dist/perf/pilot-ts      91.20 ms  1.00×
packages/showcase/scenarios/dist/perf/pilot-pdx     97.50 ms  1.07×
```

**A ratio is read only against a baseline timed in the same run**: two runs of the same pair move by
about 10% against each other. To estimate a change before writing it, copy an unminified build, patch
the copy's bundle by hand, and compare the copy with the build it was copied from.

## compare-pairs.mjs

```
node packages/showcase/tools/perf/compare-pairs.mjs mount:pdx-fieldset,1000 <base dir> <candidate dir> [--couples 4] [--cpu 4]
```

Two builds timed as `scenario-port-mount.spec.ts` times a row on CI, with its own arithmetic
(`tests/port-ratio.ts`, imported as it is: Node 22.18 or later strips its types). Each pair is two
fresh pages, warmed up with 3 calls each. Pairs come in couples, one opened candidate first and one base
first. Inside a pair the samples alternate, read in turns of two. The ratio is the median of the
couples, candidate over base, and each couple's ratio is printed beside it.

`compare.mjs` keeps one page per build for the whole run, and the page opened first reads slower:
the same build read 1.28× and then 0.995× against itself, and reversing the order flipped the sign
(#1280). With this tool, on one Windows machine (#1287):

```
mount:pdx-badge,1000: 4 couples; candidate / base = 0.99 (couples 0.994, 0.987, 1.018, 0.964)       — the same build on both sides
mount:pdx-fieldset,1000: 4 couples; candidate / base = 1.30 (couples 1.278, 1.296, 1.318, 1.299)    — a declarative fieldset before #1275 against the TypeScript one
```

A change worth a few per cent is read here, not with `compare.mjs`.

Neither a component's mount nor a pilot row is held to a recording: `scenario-component-mount.spec.ts`
mounts each tag on `main`'s build beside this tree's (#950), and `scenario-pilot-mount.spec.ts` mounts `main`'s
pilot beside this tree's, built from a worktree of `origin/main` (`tests/pilot-main.ts`), and fails when
this tree's `.pdx` side is the slower of the two (#938). A recording of `main` over a calibration moved
up to 38% between runs of an unchanged build.

## Memory

Four tools for what a removed component leaves behind. `memory.mjs` holds what they share: a page
with a CDP session, a forced GC, a heap snapshot, and the live detached elements. They work on the
`component-mount` scenario, whose `window.__mount(tag, n)` mounts any tag of the library and removes
it. `tests/scenario-component-retention.spec.ts` holds every tag to keeping no instance. When a row of
that spec goes red, these tools are how to find out why. They found the five causes of #881 and the
leak of #889.

Build the scenario unminified first:

```
node packages/showcase/tools/perf/build-scenario.mjs component-mount packages/showcase/scenarios/dist/perf/component-mount --no-minify
```

### detached.mjs

Each tag gets a fresh page and 5 × 100 mounts and removals, then a forced GC. The tool prints every
detached element still alive, by `tag[data-part].class`. The retention spec counts a component's own
instances, and a component can leak part of its tree while the instance goes: `pdx-avatar-group`
kept 500 root `<div>`s that way (#887). With no tag named, it runs the whole manifest and prints only
the tags that leave something. On `main` today:

```
node packages/showcase/tools/perf/detached.mjs packages/showcase/scenarios/dist/perf/component-mount
```
```
0 of 114 tags leave detached elements after 500 mounts
```

### retainers.mjs

The tool takes a heap snapshot after the tag's mounts and walks it backwards from each live
`<tag …>` element to the GC roots. It follows strong edges only: weak and shortcut edges keep
nothing, and a `WeakMap`'s value edge keeps its value only while the key is reachable some other way.
It prints the most frequent chains, root first. On a build of the scenario from before #888, it shows
the cause that PR fixed: a resolver created inside the first error boundary kept that boundary's
`fallbackFn`, `ctx` and element, and through the detached container all its siblings.

```
node packages/showcase/tools/perf/retainers.mjs <a build from before #888> pdx-error-boundary 1
```
```
pdx-error-boundary: 100 live elements in the snapshot

1× synthetic:  --[n]-->
    synthetic:(GC roots)  --[n]-->
    synthetic:(Global handles)  --internal:1 / V8PerContextData::context_-->
    hidden:system / NativeContext / http://127.0.0.1:56184  --internal:global_object-->
    object:Window (global*) / http://127.0.0.1:56184  --property:__mount-->
    closure:mount  --internal:context-->
    object:system / Context  --context:ownerResolver-->
    closure:  --internal:context-->
    object:system / Context  --context:fallbackFn-->
    closure:  --internal:context-->
    object:system / Context  --context:ctx-->
    object:Object  --property:el-->
    native:<pdx-error-boundary data-pdx-root="">  --[n]-->
    native:<div>  --[n]-->
    native:<pdx-error-boundary data-pdx-root="">  --[n]-->
    native:<pdx-error-boundary data-pdx-root="">  --[n]-->
    native:<pdx-error-boundary data-pdx-root="">
```

On `main` the same command for any tag prints `0 live elements in the snapshot`.

### heap-diff.mjs

A leak can keep no element at all. This tool takes two snapshots, the second after twice as many
mounts again, and lists the kinds of object whose size grew most, with the count added per mount. A
kind that grows by a steady count per mount is what the leak is made of. Here, on `main` before #890,
it is the 14 computeds a `pdx-rich-text` mount left behind: `closure recompute`, `markDirty`, `read`
and the `Set` of their subscribers. That was #889.

```
node --max-old-space-size=8192 packages/showcase/tools/perf/heap-diff.mjs packages/showcase/scenarios/dist/perf/component-mount pdx-rich-text 5
```
```
pdx-rich-text: 1000 mounts between the two snapshots
   1297 KB  +  13662   13.66/mount  array 
   1227 KB  +  27324   27.32/mount  object system / Context
   1121 KB  +  40986   40.99/mount  closure 
   1017 KB  +  13662   13.66/mount  array (object elements)
    534 KB  +  27324   27.32/mount  hidden system / PropertyArray
    438 KB  +  14254   14.25/mount  object Object
    427 KB  +  13662   13.66/mount  closure recompute
    427 KB  +  27324   27.32/mount  object Array
    374 KB  +  13662   13.66/mount  closure markDirty
    374 KB  +  13662   13.66/mount  closure read
    213 KB  +  13662   13.66/mount  object Set
     57 KB  +     45    0.04/mount  code 
     20 KB  +    127    0.13/mount  code system / TrustedByteArray
      9 KB  +    590    0.59/mount  object WeakRef
      8 KB  +     45    0.04/mount  code system / ProtectedFixedArray
      7 KB  +    101    0.10/mount  hidden system / WeakArrayList
      3 KB  +     45    0.04/mount  code (code)
      3 KB  +     25    0.03/mount  native PerformanceScriptTiming
      2 KB  +     45    0.04/mount  code system / TrustedWeakFixedArray
      2 KB  +      1    0.00/mount  code (instruction stream for reapplyUiAttrs)
```

### bench-heap.mjs

What a row of js-framework-benchmark costs beyond its DOM (#1204): two snapshots of a framework's
benchmark page, one with the table cleared and one after "Create 1,000 rows", diffed by kind of object,
per row. The table is filled and cleared once first, so the code a row runs is loaded in both. The pages
load their assets by absolute path from the benchmark's clone, so the clone is served; `pnpm bench:jfb`
prints where it is. A build with `--minify false` names the closures (`read`, `run`, `dispose`).

```
node packages/showcase/tools/perf/bench-heap.mjs <jfb clone> frameworks/keyed/pdx/dist/index.html
node packages/showcase/tools/perf/bench-heap.mjs <jfb clone> frameworks/keyed/vanillajs/index.html
```

Measured 2026-11-19: vanillajs adds 220 B of JS heap a row, PDX 2308 on `main` before #1204. Their DOM
costs the same; PDX's difference is three signals and two effects a row.

### bench-retainers.mjs

Where a row's bytes come from. `bench-heap.mjs` counts the objects a row adds; this one names them and
says what holds each: a closure by its function and its `line:column` in the bundle, a closure scope by
the variables it keeps, and beside each the edges that retain it (`--property:deps`, `--context:cleanups`,
`--internal:elements`). Read the line in the bundle and the object is a line of the runtime or of the
code the compiler emitted for the row.

```
cd <jfb clone>/frameworks/keyed/pdx
npx vite build --minify false --outDir dist-debug --base /frameworks/keyed/pdx/dist-debug/
node packages/showcase/tools/perf/bench-retainers.mjs <jfb clone> frameworks/keyed/pdx/dist-debug/index.html
```

The second fill's objects are told from the page's by their id, which is above every id of the snapshot
taken before the fill. A backing store allocated with room to spare shows as `array (object elements)`
held by `object Array --internal:elements`: an empty array that was pushed to once holds 17 slots.

Measured 2026-12-30 on `main`, JS heap a row: vanillajs 220 B, thane 218, ivi 525, Solid 988, Svelte
1011, PDX 1793, React 1896. Of PDX's bytes beyond the DOM, a row's two effects, its selector entry (a
whole signal) and the room to spare of four arrays are three quarters.

### css-retention.mjs

Chromium can keep a removed element alive when the page's CSS has a sibling combinator beside an
attribute selector, and the attribute was set while the element was in the page. Whether it does
depends on how the elements sit in the tree (#891). This tool loads a stylesheet's top-level rules
`from`..`to` into `about:blank` and inserts 20 `<div>`s one by one. Once each is in the page it sets
`--attr` (`data-part`), then removes it. It then counts how many are still alive after a GC.

To bisect, halve the range until a single top-level rule is left. `--each <from> <to>` probes the
rules of a range one at a time, and `--inner <index>` probes the rules inside one `@layer` block. That
is how `[data-part="item"] + [data-part="item"]` was found in the list dividers (#887). On the
scenario's stylesheet today it finds nothing:

```
node packages/showcase/tools/perf/css-retention.mjs packages/showcase/scenarios/dist/perf/component-mount/assets/<the built .css>
```
```
rules 0..138 of 138: 0 of 20 alive; with no CSS: 0 of 20
```

`core/tests/design-sibling-attribute.test.ts` keeps the shape out of the design system's own CSS.

## Surveys

Six tools for where a component's or a route's time goes when no single function stands out. They
found that for a simple component the stylesheets cost the browser more than the component's script,
and why: rules with no class or tag in their rightmost compound, which a browser tries on every
element.

Build the `component-mount` scenario first, as for [Memory](#memory). The numbers below are from an
unminified build on one Windows machine: read the proportions and the ranking.

### mount-survey.mjs

```
node packages/showcase/tools/perf/mount-survey.mjs packages/showcase/scenarios/dist/perf/component-mount 100 7
```

A fresh page a tag, three warm-up calls, then the median of the samples, for every tag of the
manifest. `sync` is the scenario's synchronous mount, an instance; `drawn` is until the subtree
stopped changing, for what a component draws after its connect.

```
156 tags, 100 instances a call, median of 7: ms an instance
median tag 0.067 ms, sum of all 30.6 ms
   4.186 sync   31.482 drawn  pdx-scheduler
   1.464 sync    1.766 drawn  pdx-file-manager
   0.072 sync   13.794 drawn  pdx-rich-text
   0.080 sync    0.082 drawn  pdx-button
```

### style-cost.mjs

```
node packages/showcase/tools/perf/style-cost.mjs packages/showcase/scenarios/dist/perf/component-mount pdx-button 1000
```

Takes the markup one mounted instance ends with, renames its host so that nothing upgrades, and
attaches `n` inert copies with the page's stylesheets on and with them off, alternated. The
difference is what the stylesheets cost on that markup, with none of the component's script.

```
pdx-button ×1000: 3 elements an instance, 197 characters; the page has 1 stylesheets, 169 rules
attach + style + layout, stylesheets on   30.3 ms
attach + style + layout, stylesheets off  4.7 ms
```

### selector-stats.mjs

```
node packages/showcase/tools/perf/selector-stats.mjs packages/showcase/scenarios/dist/perf/component-mount pdx-button 1000 5
```

The same inert copies, under a trace with Chromium's selector statistics: every selector style
recalculation tried, how many times and how many matched. A selector tried once an element and never
matched has no key. The trace inflates the times; read the counts.

```
pdx-button ×1000: UpdateLayoutTree 1801.1 ms, Layout 2.5 ms
618 selectors tried, 81.6 ms in selector matching
   8.89 ms    54108 tried      0 matched  &:hover
   3.23 ms    27054 tried      0 matched  &:disabled
   2.74 ms     3006 tried   3003 matched  ::highlight(pdx-rt-find)
```

### style-same.mjs

```
node packages/showcase/tools/perf/style-same.mjs <build A> <build B> all
```

Mounts one instance of each tag in both builds and compares every computed value of every element,
with its `::before` and `::after`, and its size. `all` runs the whole manifest and prints only the
tags that differ. It reads resting pages: a component with an animation running differs by where the
animation was, and hover, focus, states and themes are the certification's.

```
156 tags compared, 2651373 computed values; 4 tags differ
```

### route-style.mjs and route-layout.mjs

Both read a route of the showcase as a signed-in user sees it, from servers already running, since
the showcase needs its mock API: `pnpm --dir packages/showcase exec vite preview --port 5391
--strictPort`, with `--outDir <dir>` for a second build on another port. The route is given without
its leading slash (Git Bash rewrites an argument that starts with one).

```
node packages/showcase/tools/perf/route-style.mjs http://localhost:5391 http://localhost:5392 customers 14
```
```
A /customers: style 38.9 ms, layout 53.4 ms; 957 elements, 21 stylesheets, 1140 characters of text
B /customers: style 33.8 ms, layout 52.8 ms; 957 elements, 21 stylesheets, 1140 characters of text
style B / A = 0.87, style + layout B / A = 0.93
```

`route-layout.mjs` breaks one build's load down: the main thread's time by kind of work, how many
layouts and style recalculations, and for each layout a script forced, the function that asked.

```
node packages/showcase/tools/perf/route-layout.mjs http://localhost:5391 customers 5
```
```
/customers, mean of 5 loads, ms on the main thread:
   117.0  FunctionCall
    60.3  Layout
    45.9  UpdateLayoutTree
12 layouts a load, 3 of them forced by script; 31 style recalculations
```

A preview server stopped from the shell that started it can leave its Vite process listening: find
it by its port and stop that process.
