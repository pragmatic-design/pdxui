# Agents

How a PDX application is read and operated by an agent — a browser agent, a test agent, a model
judging a page (decisions.md, points 30–32). Each rule says what holds it: the accessibility rules A1–A6,
the description API (#271, #272, #298) and the `@action` agent options with their build check (#502,
«Capabilities in production») are **landed**; the WebMCP adapter stays **proposed**. The
baselines below come from a prototype run on four pages of the showcase application on 2026-10-11.

## Principles

1. **One perception: the accessibility tree.** An agent reads what an assistive technology reads.
   PDX adds no agent-only markup and puts no agent text into ARIA. What an agent misses is fixed in
   the page's own semantics, where a screen-reader user gains it too (WebKit's position on WebMCP;
   the W3C APA discussion of 2026-07-08).
2. **Capabilities are typed, opt-in and visible.** An action offered to an agent is a declared
   `@action` that a control on the page also runs. No capability exists only for agents.
3. **The application is a graph.** Routes, their parameters and guards are known at build time;
   the shell is shared by every page. An agent receives the map and the shell once, then each page
   as a card and an outline of its main region, then only what changed.
4. **A summary says what it left out.** Every compressed view states the count it removed and how
   to reach it (a ref, a search box, a pager).

## Accessibility the framework guarantees

Each rule is something PDX knows and today does not always put in the DOM. They are accessibility
rules first; agents benefit because they read the same tree. Each is measured in a browser
(certification, Dim 2 or a manifest rule), not in happy-dom.

| # | The DOM carries | From | Today (read on 2026-10-11) |
|---|---|---|---|
| A1 | `required` / `aria-required` on a control bound to a required field | the `@form` schema | holds since #249: a field its schema requires marks its control `aria-required` and its label's marker, as the `required` prop does (`ui/tests/unit/form-field-schema-required.test.ts`) |
| A2 | `aria-invalid` and `aria-describedby` → the message, on a field in error | the field's `error()` | measured, holds (#274, `showcase/tests/a11y-rules.spec.ts`): on `/intake` an invalid email is `aria-invalid="true"` and its `aria-describedby` reaches the error shown on screen |
| A3 | `aria-rowcount` / `aria-setsize` with the source's total when a list shows a part of it | the data source, the pager | holds on the showcase, measured (#299, `showcase/tests/a11y-rules.spec.ts`): the partial lists are `pdx-data-grid`s, and `/customers`' grid, showing its first page, has `aria-rowcount` = the 24 customers + its header row; the dashboard's two lists (four KPI tiles, the queue's three tickets) render their whole source, and no item carries an `aria-setsize` that says otherwise |
| A4 | `aria-busy="true"` on the region whose source is pending; a `status` with text only while it is | the async vocabulary | holds since #299: `pdx-list`'s loading overlay — a spinner, `role="status"` «Loading» — stayed in the tree when idle, so the dashboard's loaded queue announced «Loading»; it is now `aria-hidden` unless drawn and the list is `aria-busy` only while its source loads, as `pdx-block-ui` does (`ui/tests/unit/list-busy-state.test.ts`, `showcase/tests/a11y-rules.spec.ts`) |
| A5 | `aria-sort` on a sortable column header; the header's name is its label alone | the grid's column state | `aria-sort` present; since #263 each header is `aria-labelledby` its label span — the default text or the content of its `@snippet header(column)` — so column «X» is announced as «X», not «X Filter X»; measured in `responsive/tests/integration/ui-components/data-grid-header-name.spec.ts`, and on `/customers` in `showcase/tests/a11y-rules.spec.ts` (#299) |
| A6 | the current step and the count of a multi-step flow (`aria-current="step"`, «step 1 of 4») | `pdx-wizard` | measured, holds (#274, `showcase/tests/a11y-rules.spec.ts`): on `/intake` exactly one step tab carries `aria-current="step"`, and it moves to step 2 with the wizard (`ui/src/wizard/pdx-wizard.pdx`) |

## The description API (development and test)

`window.__PDX_DEVTOOLS__` (version 1 today: `tree`, `inspect`, `errors`, `route`, `navigations`,
`stores`; `core/src/debug/devtools-api.ts:232`) grows to version 2. The order of work (decisions.md 32):
`page()` and `outline()` first, then a behavioural test — an agent completing tasks with them as often
as with full snapshots — before any other member or any other agent work.

| Member | Returns |
|---|---|
| `map()` | the route graph: each route pattern, its parameters and their types, its title, its guard; with the current user's access to each |
| `shell()` | the outline of everything outside the route's `main`, once per session |
| `page()` | the **page card**, JSON: route and params, title, the route's visible components with their state (a list: total, shown, sort, filter; a source: the async vocabulary), forms (fields, required, invalid, valid), live messages, errors, the actions available now, the routes the page leads to |
| `outline({ maxItems })` | the **outline** of `main`: the accessibility tree, with the compression rules below, each actionable node carrying a stable selector |
| `delta()` | changes to the card and outline since the last call. With `sampled: true`, either outline summarised repeated rows. An empty diff can miss a reorder outside the sample. Check the target control directly for disabled state before acting |
| `actions()`, `run(component, name, input)` | the `@action`s on the page, `enabled()`, `pending()`, `error()`, input schema; and running one |
| `sources()`, `forms()` | every async source in the vocabulary; every form's fields, values, errors |

**Landed:** `page()` and `outline()` (#271), `map()` and `shell()` (#272), and `delta()`, `actions()`,
`run()`, `sources()` and `forms()` (#298). The last five read what the components in the route
registered while their setup ran, named after the variables holding them. An `@action`'s schema is
emitted by a development build for every action, read from its parameter's type as `pdx analyze`
reads it. A route loader is a source with no component, named by its pattern. Their shapes are in
the site's devtools page (`packages/site/content/docs/devtools.md`).

**Outline rules.** The outline is a projection of the accessibility tree, never a second source:
- visibility is read from the DOM, never from component state;
- text that repeats its parent's accessible name, unnamed images and unnamed wrappers are dropped;
- a run of controls that share a role (a toolbar, a pager) is one line with **every** name kept;
- only **data repetition** is summarised — the items of an `@for` or a data source — and only above
  a threshold: two samples, then `… N more <role>` with the refs of the next ones; telling data
  repetition from controls that share a role takes the framework (the prototype's role-based rule
  hid toolbar buttons and dashboard tiles until it was narrowed);
- the route/shell boundary is the router's, not a CSS selector (`agent-browser snapshot -s` lists
  nodes the full snapshot hides).

**Addressing.** The outline's selectors stay valid across calls and across agent-browser sessions:
the element's `data-test` when it has one, otherwise a selector the runtime derives from the
component instance and the node's path in its template. Development only.

**Landed** (#271): version 2 with `page()` and `outline({ maxItems })`; the members of version 1
unchanged. The router marks the element it routes (`data-pdx-route`, development only) and the
outline starts at the outermost one; `@for` rows and `pdx-data-grid` rows are marked `data-pdx-item`,
development only. A selector is the element's unique `data-test`, id or component tag; else the
shortest unique one under the nearest such ancestor — a telling attribute (`aria-label`, `name`,
`placeholder`, `title`, `href`) or a path of tags, a path always starting at that ancestor; a
component that wraps one clickable control answers for it. The card reads forms' `required` from
`aria-required` and `required`, and leaves out the controls of a list of data or a navigation. Measured
on the four pages (`packages/showcase/tests/devtools-v2.spec.ts`, against the snapshot agent-browser
prints): cards 42–127 tokens, outlines 16–29%, every named control of `main` reachable.

**Landed** (#272): `map()` and `shell()`. The router hands `map()` the routes it was started with
(`setDevtoolsMapSource`, development only): a param's type is its constraint (`number`, `uuid`, the
pattern written) or `string`; the title is the route's crumb — a written `label`, or its `labelKey`
translated, none while that key's strings have not loaded and none for a label that is a function of the
record; `access` is the answer of the guard checker a navigation asks, over the route's guard and the
guards of the routes it renders inside, and is left out when the checker answers asynchronously.
`shell()` is the outline of the body without the outermost `data-pdx-route`, empty when there is none.
Measured on the showcase: every `@page` route listed with its params, `/tickets/:id/billing` closed to
the suite's admin; the shell holds the sidebar's links and no ref inside the route; the four-page
session costs 25% of the four full snapshots. Not done: `delta`, `actions`/`run`, `sources`/`forms`.

**Landed** (#273): the behavioural test of decisions.md 32, `scripts/agent-behaviour/run.mjs`, local
and on demand. Ten tasks on the four pages, each once with the description API and once with full
snapshots, decided by a check the script runs on the page. With `sonnet` over two runs: **20/20
with the description API, 20/20 with snapshots, at 30% of the characters.**

Driving the showcase this way found three defects of the API, fixed with it:
- An overlay mounted outside the route (a filter's popover) was in `shell()` only. It now belongs
  to `outline()`, and `shell()` leaves it out.
- `page()` counted header rows in a list's total.
- A label written after its control was repeated as text.

A fourth was fixed in #391. The outline used, as a selector, an id that a component generates from a
counter: `pdx-ff-1-input` on `/intake` opened directly, `pdx-ff-20-input` after a visit to `/tickets`.
Components now make those ids with `generatedId(prefix)` from core. In development it records them,
and the outline never uses as a selector:
- an id it recorded;
- an id built from one;
- a recorded value in a telling attribute, such as an unnamed radio group's `name`.

The selector then falls to the next candidate.

## Capabilities in production

An `@action` is offered to agents only when it says so:

```pdx
<template>
  <button @click="deleteUser.execute(id)">Delete</button>
</template>

<script>
import { api } from './api';

@prop id: number;
const canDelete = $derived(id > 0);

@action deleteUser(id: number) when canDelete with { agent: 'Deletes a user account', consequential: true } {
  await api.deleteUser(id);
}
</script>
```

- `agent` is the description the tool carries; `consequential` maps to the tool's
  `consequentialHint`; the input schema comes from the parameter's TypeScript type.
- An action with `agent` that no control in the template runs is `PDX_AGENT_ACTION_UNBOUND`
  (error): principle 2, checked at build.
- **Landed (#502):** the options are recorded in the `pdx analyze` manifest (`actions`: `name`,
  `agent`, `consequential`, `input`), and the check above runs. The input schema is read from the
  type's text — primitives, arrays and object literal types; a named type the analysis cannot
  resolve from one file is `{}` until the adapter reads types with a checker.
When the adapter is built — it waits for the WebMCP API to settle (decisions.md, «Still open») — it
behaves as follows; the options and the build check above hold from now:

- The adapter registers the tool while `when` is true and unregisters it when the component is
  disposed (the registration's `AbortSignal` is the scope's; lifecycle.md).
- A form with a schema would get the declarative attributes (`toolname`, `tooldescription`,
  `toolparamdescription`) through an `@form { agent: '…' }` option that arrives **with** the adapter,
  not before it: without the adapter it would be an option accepted and ignored (decisions.md 54).
  Field errors return through the submit's response.
- A read-only `describe_page` tool returns the card; `navigate` takes a route and its typed params.
- The adapter is a separate, opt-in module; its target API is WebMCP as Chrome ships it
  (`document.modelContext.registerTool`), which is an origin trial and still changing. Nothing is
  exposed by default.

## Acceptance criteria

Baselines from the prototype (four pages of the showcase, 2026-10-11, ~4 characters per token):

| Criterion | Prototype |
|---|---|
| every named control of `main` is reachable from the outline (listed, or through its row, search or pager) | 59 / 59 |
| card ≤ 200 tokens | 85–166 |
| outline of `main` ≤ 50% of the full snapshot | 14% (`/customers`) to 41% (`/intake`) |
| a session of four pages costs ≤ 40% of four full snapshots (shell once + outlines + cards) | 3008 / 8750 = 34% (since #272: 25%) |
| every rule A1–A6 holds on the showcase, in all 13 themes where it is visual | A1 fails today |

The behavioural measurement: an agent given only `map`, `shell`, `page` and `outline` completes a
set of tasks as often as with full snapshots. Since #273 that is `scripts/agent-behaviour/run.mjs`:
20/20 against 20/20 over two runs, at 30% of the characters.
