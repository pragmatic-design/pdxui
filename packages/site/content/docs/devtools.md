---
title: DevTools
description: "Inspect the component tree, signals and a reactivity trace — in the browser, in dev."
order: 22
---

# DevTools

PDX DevTools helps you answer three questions about a live page. Which
instance owns this value? What changed after an action? Why does this box
scroll? The overlay and the console use the same development snapshots.

## The overlay

In development, open the **PDX** badge or press **Ctrl + Shift + D**.
The badge stays out of the way on touch devices and narrow screens. Use
`__PDX_DEVTOOLS_TOGGLE__()` from the development console there.
Press **Escape** to leave an inspection, then again to close the panel.

- **Components** lists mounted instances with their declared props. Filter by
  tag, source file or instance ID before selecting **Inspect**. The live tree
  skips setup state, computed values and layout measurements.
- **Signals** shows named values and the number of readers. Filter by name
  or value. A high count can help explain why one change runs many effects.
- **Trace** links signal writes to the effects they triggered. Choose
  **Enable Tracing**, reproduce the problem and choose **Stop tracing**.
  Only the latest 50 rows are shown. Closing the panel stops tracing that
  you started there. A trace started separately can continue.
- **Events** records runtime notifications such as component mount, signal
  change and list reconciliation. Choose **Record events**, reproduce one
  action and stop. Filter by event name or payload, or choose **Clear events**.
  The panel keeps 50 previews of up to 1,000 characters, newest first. Leaving
  the tab disconnects the listener. Closing the panel drops its previews.

### Inspect an order

Put this in `inspection-order.pdx` and mount it on a page in your dev app.

```pdx
<template>
  <button @click="count++">Add one</button>
  <span>{{ order.name }}</span>
  <output>{{ total }}</output>
</template>

<script>
const order = $signal({ name: 'Avery', lines: [{ sku: 'A-25', price: 12 }] });
let count = $signal(2);
const total = $derived(count * 12);
</script>
```

1. In **Components**, filter by `inspection-order` and choose **Inspect**.
   In **Objects**, search for `A-25`. The path
   `/state/order/lines/0/sku` identifies the first item. The paths use
   JSON Pointer escaping, so a literal `/` in a key appears as `~1` and
   `~` appears as `~0`. Use **Show more** to reveal another 50 rows.
2. Click **Add one**. The page shows 36. The panel still holds the first
   capture. Choose **Refresh snapshot** and **Changes** to see `count`
   move from 2 to 3 and `total` from 24 to 36. This compares the two most
   recent captures of the same instance. Going back or leaving the tab
   releases both. Array items are compared by index.
3. In **Dependencies**, read each row from left to right. Inputs feed the
   named value in the middle, followed by its readers. Select **total** to
   filter the graph and see where the value goes. Anonymous effects can
   appear as `(anonymous)`.
4. In **Layout**, compare the viewport bounds with the client area and
   check horizontal and vertical overflow. Resize the page, then refresh.
   The previous bounds stay visible for comparison. An inline or
   `display: contents` host may have no useful client dimensions.
   Measurements refer to the host, not its descendants.

Filtering or changing views reuses the capture. **Snapshot JSON** shows the
data the console receives. Use **Back** to return to the same instance in
the filtered tree.

The inspector only records at **telemetry level 2**, and a signal is recorded when it is created.
So the devtools raise the level to 2 as the page loads, before your app runs, and the panel says so;
the dev server puts their script first in the page for that reason.
A normal `pdx build` omits both the overlay and the development hook.
If you run Vite through its JavaScript API, use a fresh process for the
production build. Starting a dev server first in the same process can leave
`NODE_ENV` set to `development` and retain the inspection hook. Check the
built page for `window.__PDX_DEVTOOLS__` before deploying.

One level is meant for production: **level 1** counts the flushes, the effects that threw and the
cycles the runtime broke. An app that wants those numbers turns it on and reads them itself:

```ts
import { setTelemetryLevel, __pdx_debug } from '@pdxui/core';

setTelemetryLevel(1);
// later
const { errorCount, cycleDetections, avgFlushTimeMs } = __pdx_debug.perf();
```

An app that never calls `setTelemetryLevel` carries none of the inspector in its production bundle.
Level 2's registries and trace record in development only.

## The console namespace: `__PDX_DEVTOOLS__.debug`

The overlay reads the object core installs in development, and you can use it in the console:

```js
const d = __PDX_DEVTOOLS__.debug;
d.signals()        // [{ name, value, subscriberCount }, …]
d.effects()        // [{ name, deps, active }, …] — every live effect and what it read
d.stores()         // [{ id, snapshot }, …] — each @store and its state now
d.componentTree()  // [{ tag, el, props, children }, …] — live elements; tree() below is the JSON one
d.trace(true)      // start recording; trace(false) to stop
d.traceLog()       // [{ trigger, oldValue, newValue, effect, timestamp }, …]
```

Handy when you want to script a check or grab state at a breakpoint. The same object is the
`__pdx_debug` export of `@pdxui/core`, for code that imports it.

## For agents: `__PDX_DEVTOOLS__` v2

An agent driving a browser asks the running app what it is showing through the global itself — a
versioned API whose every answer is JSON. It is there from page load in development, with no level
to set, and absent from a production build.

Start with the members made for an agent's budget. The map and the shell are what every page shares,
read once per session; the card and the outline are read on each page:

```js
__PDX_DEVTOOLS__.map()             // the routes: pattern, params and their types, title, guard, access
__PDX_DEVTOOLS__.shell()           // the outline of everything outside the route: the navigation, the bar
__PDX_DEVTOOLS__.page()            // the page card, JSON, a couple of hundred tokens
__PDX_DEVTOOLS__.outline()         // the outline of the route's content, a fraction of a full snapshot
__PDX_DEVTOOLS__.outline({ maxItems: 10 })   // show more rows before summarising them
```

**`map()`** is the route graph the router was started with — on an app with `@page`, the build's
route table:

```js
[
  { path: '/customers', title: 'Customers' },
  { path: '/tickets/:id', params: [{ name: 'id', type: 'string' }] },
  { path: '/tickets/:id/billing', params: [{ name: 'id', type: 'string' }], guard: 'tickets.billing', access: false },
]
```

A param's `type` is its constraint — `number`, `uuid`, or the pattern written — and `string` without
one. The `title` is the route's crumb: its `label`, or its dictionary key translated; a label that is a
function of the record, or a key whose strings have not loaded yet, gives none. A route with no crumb
is named by its page's `@title` when the compiler can read it without the page: a string, or
`$t('key')` with nothing but the key. A title that needs the params or a record —
`$t('ticket.title', { id })`, `record?.name` — gives none. `access` is on a route
that declares a guard, or renders inside one that does: whether the current user would be let in,
asked of the same guard checker a navigation asks. A route without it is open.

**`shell()`** is `outline()` applied to everything outside the routed element, with the same rules
and selectors. It leaves out an open overlay, which belongs to the outline. It is empty when no
router marks a route.

**`page()`** is the page card: the route and its params, the title, the lists shown (how many rows,
with the total, the sort and the filter where the page says them), the forms (their fields, the
`required` and the `invalid` ones), live messages, errors, the actions available now (the buttons,
and apart the row actions), and the routes the page links to. Everything is read from the routed
element and its ARIA — what the user is shown — and an empty member is left out.

For each form, read `valid` first. The optional `invalid` list names visible controls
marked with `aria-invalid`. Check `nativeInvalid` for visible browser constraint failures
and `hiddenInvalid` for blockers outside the visible set. Reveal a hidden field's section
before trying to focus it.

**`outline()`** is the accessibility tree of the route's content — the router's boundary, never the
shell around it — compressed for an agent. An overlay open over the page is part of it even when it
is mounted outside the route: a filter's popover, a select's list, a menu. The user is looking at
it now. The rules:

- what a reader cannot perceive (`hidden`, `aria-hidden`, `display: none`) is left out;
- a wrapper with no role or name gives way to its children, and text that repeats its parent's name,
  or the name of the control it labels, is dropped;
- a table row is one line, cells separated by `|`;
- a run of controls sharing a role — a toolbar, a pager — is one line that keeps every name;
- only **data** repetition is summarised: the rows of an `@for` or of a data grid, which the runtime
  marks in development. Above `maxItems` (5) they show two samples, then `… N more`, with the
  selectors of the next ones;
- every control carries a **selector** in brackets: its `data-test` or id when unique, else the
  shortest path that stays unique from the nearest component or `data-test` — the same DOM gives the
  same selector, call after call. The outline never uses an id that a component made with
  `generatedId(prefix)`, or an id built from one. Such an id comes from a counter, so the same field
  can be `pdx-ff-1` on one visit and `pdx-ff-20` on the next. A component you write that makes up
  ids for `aria-controls` or `for` should make them with `generatedId` too.

On the showcase the card is 40–130 tokens and the outline 16–29% of agent-browser's full snapshot of
the page. A session over four pages — the shell once, then a card and an outline per page — costs a
quarter of their four full snapshots. Both are measured in `packages/showcase/tests/devtools-v2.spec.ts`.

After a step, ask what changed instead of reading the page again; and read the page's writes, sources
and forms by what they are:

```js
__PDX_DEVTOOLS__.delta()           // what changed since the last page(), outline() or delta()
__PDX_DEVTOOLS__.actions()         // the @actions in the route: [{ component, name, enabled, pending, error, schema }]
await __PDX_DEVTOOLS__.run('app-orders', 'remove', 7)   // { state, data, error }, once the call settles
__PDX_DEVTOOLS__.sources()         // the async sources: [{ component, name, key, state, pending, stale, error, size }]
__PDX_DEVTOOLS__.forms()           // the forms: [{ component, name, valid, dirty, submitting, fields }]
```

**`delta()`** compares with the last card and outline the agent was given — by `page()`,
`outline()` or `delta()` itself. `card` holds only the keys whose value changed, a key that is gone
as `null`; `outline` holds the lines `added`, `removed` and `changed`, a changed line being one whose
selector was there with other text. With nothing to compare with, it returns the whole card and
outline and `full: true`; after a navigation, `route: true` as well. On `/customers`, after choosing a
status in the filter, the delta is about two thirds of `page()` plus `outline()`: the rows changed.

**`actions()`** lists every `@action` of the components in the route: `component` is the component's
selector, as the outline gives it; `error` the last error's message or `null`; `schema` the JSON schema
of its parameter, read from its type (`id: number` is `{ type: 'number' }`; a type the file alone
cannot say is `{}`). A development build registers every `@action`, with a `devAction()` line the
compiler writes after it; a production build none.
**`run(component, name, input)`** calls it as its control would, and resolves with `{ state, data,
error }` once the call settles. A disabled action is not called: `{ state: 'error', error:
'ActionDisabledError' }`. A component or action that is not there rejects, naming it.

**`sources()`** lists the `@fetch`, `resource()` and `useQuery` sources of the components in the route,
and the route's loaders (`component: null`, named by their pattern), in the async vocabulary: `state`,
`pending`, `stale`, the error's message, and `size` when the data is an array. The data itself is not
in it: read the page for that.

**`forms()`** lists the forms the components in the route created — `@form`, `createForm()` — with
`valid`, `dirty`, `submitting` and each field's `{ name, value, required, error, touched, dirty }`. A
field bound to a password control (an `<input type="password">` or a `pdx-password-input` of that
`name`) reports its value as `'***'`.

A source, an action and a form are named after the variable the component's setup holds them in.

The members of version 1 are unchanged:

```js
__PDX_DEVTOOLS__.v                 // 2 — check it before relying on a shape
__PDX_DEVTOOLS__.tree()            // [{ id, tag, file, children }] — the PDX components, nested
__PDX_DEVTOOLS__.props('pdx-login')    // declared props only
__PDX_DEVTOOLS__.inspect('pdx-login')
__PDX_DEVTOOLS__.details('pdx-login')  // layout and signal dependencies on demand
// { id, tag, file, props: { … }, state: { … }, deriveds: { … } } — by id, element or CSS selector
__PDX_DEVTOOLS__.errors()          // the last 50: [{ time, tag, file, source, message, stack }]
__PDX_DEVTOOLS__.route()           // { path, params, query, matched }
__PDX_DEVTOOLS__.navigations()     // the last 20: [{ time, from, to, matched, error }]
__PDX_DEVTOOLS__.stores()          // [{ id, snapshot }]
__PDX_DEVTOOLS__.connect({ emit(event, payload) { … } })   // returns the disconnect
```

Choose **Inspect** in the component tree for a stable snapshot. **Refresh snapshot** reads
the selected host again. Only `details()` measures layout, so polling `inspect()` does
not force a layout read. Use telemetry level 2 before mounting to see signal dependencies
and the trace of changes.

Object snapshots skip getters and limit traversal to four levels, 50 items per collection
and 1,000 values. Common credential fields such as `accessToken` and `password` are masked.
This is a development aid. Free text, URLs and arbitrary field names can still contain
secrets, and proxies and reactive computations can run application code. Review a capture
before sharing it.

Use the numeric ID from `tree()` to inspect one mounted instance. After the component is destroyed,
`inspect(id)` returns `null`. Reconnecting the same element restores that ID. A hidden keep-alive
instance keeps its ID while suspended.

`state` is what the component's setup declared with `$signal`, by variable name, and `deriveds` its
`$derived`s; `file` is the `.pdx` it was compiled from. An error's `source` is `setup`, `render`,
`handler`, `effect` or `global` (nothing caught it). Values that are not JSON are described within
bounds: four levels deep, fifty items with a `…n more` marker, a function as `[function name]`, a DOM
node as `<tag#id>`.

With `agent-browser`:

```bash
agent-browser eval "JSON.stringify(__PDX_DEVTOOLS__.map())"
agent-browser eval "__PDX_DEVTOOLS__.shell()"
agent-browser eval "JSON.stringify(__PDX_DEVTOOLS__.page())"
agent-browser eval "__PDX_DEVTOOLS__.outline()"
agent-browser eval "JSON.stringify(__PDX_DEVTOOLS__.inspect('pdx-login'))"
agent-browser eval "JSON.stringify(__PDX_DEVTOOLS__.errors())"
```

`@pdxui/router` reports the route, the route graph and its loaders by itself. A router of your own
reports through `setDevtoolsRouteSource(() => ({ path, params, query, matched }))`,
`recordDevtoolsNavigation({ from, to, matched, error })`,
`setDevtoolsMapSource(() => [{ path, params, title, guard, access }])` and
`setDevtoolsLoaderSource(() => [{ key, state, pending, stale, error, data }])`, all from `@pdxui/core`.

## Naming things for readability

Signals declared with `$signal` carry a debug name, the file then the variable, so they show up as
`counter:count`, `cart:user`, … in the inspector — not `anon`. A `$effect` or `$watch` is named after where you
wrote it, `cart.pdx:12`, so `effects()`, the trace and a signal's subscribers say which one ran. That
naming is automatic in dev, and a production build carries none of it. An effect you create by hand
takes the same name as an option: `effect(fn, { name: 'sync-cart' })`.

## Manual init (rare)

If you embed PDX without the compiler (the CDN path) and still want the overlay:

```js
import { initDevTools } from '@pdxui/core/devtools';
initDevTools();   // the badge, the Ctrl+Shift+D shortcut, and telemetry level 2
```

Call it before your app creates its signals, or the Signals tab has nothing to list.

## Gotchas

- **Dev only.** Don't call `initDevTools()` in production builds — and the Vite plugin won't inject it
  there either. The overlay escapes app-controlled values when rendering them, but it's still a
  debugging surface, not a shippable feature.
- **Trace is opt-in** because recording every write has a cost. Turn it on around the interaction
  you're debugging, then off. Only **named** signals are recorded — a `$signal` is named after its
  variable automatically.
- A signal with a **0 subscriber count** that you expected to drive UI usually means you snapshotted
  it (`const v = sig()`) instead of reading it reactively in the template.
