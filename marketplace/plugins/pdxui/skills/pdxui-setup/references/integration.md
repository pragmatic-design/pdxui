<!-- Copied from packages/site/content/docs/integration.md by gen-topics.mjs: edit it there. -->

# Use anywhere

PDX doesn't force a setup on you. It scales from a single `<script>` tag dropped into an existing page
to a full enterprise build. You pick the level that fits.

## Progressive levels

| Level | For | How |
| --- | --- | --- |
| **1** | A page, a prototype | `<script src="…pragmatic-core.iife.js">` → zero build |
| **2** | A small project | `npm i @pdxui/framework` → everything included |
| **3** | A medium app | `npm i @pdxui/core @pdxui/router` → cherry-pick |
| **4** | Enterprise | sub-path imports, tree-shaking, the `pdx` CLI, .NET source generation |

The rest of these docs assume the compiler (`.pdx` files). This page is about the **no-compiler** and
**interop** paths. Level 2 is for code that imports `@pdxui/framework` itself: a compiled `.pdx`
imports `@pdxui/core`, `@pdxui/ui` and `@pdxui/router` by name, so a project of `.pdx` files declares
those, as `pdx new project` does — a strict installer such as pnpm does not resolve them through
`@pdxui/framework`.

For reactivity without a router, import `signal` from `@pdxui/framework/core` (about 2 KiB gzip).
The root `@pdxui/framework` registers `<pdx-router-outlet>` and `<pdx-link>` in development and production.
Importing a signal from the root costs about 20 KiB gzip. A standalone import of `navigate`
from `@pdxui/framework/router` costs about 19 KiB.

With `pdx()`, the compiler imports the UI components a template uses. Without the plugin you
can import individual component entries. Use the following import only when the application
needs the full catalogue (about 452 KiB gzip).

```ts
import '@pdxui/framework/ui';
```

These are separate production builds. Shared code means their costs do not add up.
Run `pnpm --filter @pdxui/framework exec vitest run tests/entry-cost.test.ts` after building
the packages to reproduce the measurements.

At level 3 and 4, core's own entries cut further: `@pdxui/core/reactivity` for signals alone (one
`signal` is 1.8 KB gzip in a production Vite build), `@pdxui/core/renderer` for the template
helpers, `@pdxui/core/component` for `component()` and the context API. Each is a module of its own
that shares one reactive state with the root, so code mixing them still has one signal graph.

## Upgrading an existing app

Update `@pdxui/compiler` and `@pdxui/core` together and rebuild any precompiled component
packages. The compiler can now emit `__rowBlock` for repeated rows. This runtime helper is
generated code and needs no application import.

- A direct `@for` of `<tr>` under `<table>` gets a `<tbody>` on the client and the server.
  Change selectors such as `table > tr` to `table > tbody > tr`. Write the section yourself
  if you need to address it by class or split the rows into groups.
- With a data source, `pdx-auto-form` emits `pdx-submit` after synchronization succeeds.
  Use it to close the editor or navigate away. Remove duplicate saves from that listener.
  Handle `pdx-submit-error` to keep the draft available on failure or a missing record.
- Schema forms register their built-in controls. For a standalone tag created in JavaScript
  or a custom mapping with `registerFormFieldType`, import its definition explicitly.
  For example, pair `import '@pdxui/ui/masked-input'` with
  `registerFormFieldType('mask', 'pdx-masked-input')`. The same applies to the
  `field-group`, `field-list`, `search-input`, `checkbox-group`, `toggle` and `otp-input`
  entries. Built-in group and list fields need no extra imports.
- ICU plurals use `Intl.PluralRules`. Check fractional values and regional locales in
  translated messages. Exact selectors such as `=0` still take priority.

## Loading a grid and a record together

A dispatch board can show orders and edit a destination from the same request. Bind the
same DataSource to the views. The grid already knows the column widths, and the form
already knows the size and position of each control.

```pdx
<template>
  <pdx-data-grid :source="orders" :columns="columns" label="Dispatch orders"
    loading-mode="skeleton"></pdx-data-grid>
  <pdx-auto-form :source="orders" record-id="1" :schema="editor"
    loading-mode="skeleton"></pdx-auto-form>
  @if (orders.error()) {
    <pdx-button @click="orders.refresh()">Retry request</pdx-button>
  }
</template>

<script>
import { createDataSource, onDestroy } from '@pdxui/core';

const orders = createDataSource({ data: [{ id: 1, city: 'Lyon' }], pageSize: 0 });
const columns = [{ field: 'id', width: 100 }, { field: 'city' }];
const editor = $derived({ fields: [{ name: 'city', type: 'text', label: 'Destination' }] });
onDestroy(() => orders.dispose());
</script>
```

Local data can resolve before the first paint. Use your usual transport for remote data.
Look for **Skeleton loading for a grid and two forms** in [Data Grid](https://pdxui.com/components/pdx-data-grid),
[Form](https://pdxui.com/components/pdx-form), [Auto Form](https://pdxui.com/components/pdx-auto-form) or the
[Skeleton tab](https://pdxui.com/components/pdx-spinner). Choose **Show data**, edit a destination,
then **Refresh data** and **Show data** again. The untouched form gets the new city.
The app that creates the source owns its lifetime.

- The grid reserves up to six rows, limited by page size. Provide columns for accurate widths
  before the first response. The final row count and wrapping can change the height.
  With rows already present, the grid shows a progress line and keeps its rows usable.
  Omit the option for the default spinner.
- On a hand-written `pdx-form`, bind `:form`, `:source` and `record-id` and use the same
  loading mode. Wrap custom controls in `pdx-form-field` for the mask. Both form types
  keep the controls mounted but inert on first read. Refresh preserves a dirty draft.
  A create form with no record ID stays usable during reads.
- The ID must be in the loaded page. A form does not fetch another page to find it.
  Handle read errors on the source and save errors with `@pdx-submit-error`. A successful
  save updates the existing row, retaining fields omitted from the editor.

## Keeping a small form small

For a fixed form, declare the schema locally with `const schema = $derived({ fields: [...] })`
and bind it directly with `:schema="schema"`. Literal field types let the compiler load just the
controls those types are drawn with, beside `pdx-auto-form`, `pdx-edit-drawer` or
`pdx-form-template`: a form with a date, a number, a long text and a checkbox loads 62 KB of
JavaScript where every built-in control is 90, and 14 KB of CSS where it is 23. The schema may also
name `validate`, `columns` and a `layout` other than the wizard.
Labels and option lists can still change with the locale or record. A fixed
`<pdx-inline-edit type="number">` is imported with the editor of its type alone: 18 KB of
JavaScript where every editor is 40. A text, a date or a boolean needs none.

Keep the schema in the component that renders the form. A wrapper can project the form
through a slot. If the schema comes from a server or a prop, pass it through normally.
The compiler keeps the full set of built-in controls for open schemas, including
wizard layouts, sections and unknown field types. A form inside a delayed block is read the same
way: the block loads the form, the controls of its field types and their styles before mounting,
and the component that holds the block imports none of them.

If JavaScript replaces the schema or editor type through a DOM reference, import the
normal entry explicitly, for example `import '@pdxui/ui/auto-form'`. This registers
all built-in controls. The `/basic` paths are for compiler output. Keep the compiler
and UI versions aligned when distributing precompiled components.

## Preparing the first interaction

For a frequently used dialog, `@defer (when (open); prefetch idle)` downloads the code
at idle and waits for `open` before mounting. To respect a user's data preference, substitute
`prefetch when (prepare)` with a browser-side flag computed using `prefetchAllowed()` from
`@pdxui/router`. The prefetch queue runs at idle. A plain `@defer (when (open))` leaves the
request to the gesture. Provide loading and recovery states for a click before the code arrives.

A data grid prepares the column chooser and export when it has a toolbar, and the filter
popover for eligible columns. Save-Data and 2G connections skip this work. Measure the first
screen, bytes after idle and the first action separately. The showcase build shortens shared
chunk names and writes the design layer order once because its base stylesheet loads first.
Those savings depend on the app's build and stylesheet order.

## Level 1 — drop-in, no build (like jQuery)

Include the runtime from a CDN and you get a global `Pragmatic`. No bundler, no build step — you
define components by hand with the runtime API (the same API the compiler targets).

```html
<script src="https://unpkg.com/@pdxui/core"></script>

<my-counter start="3"></my-counter>

<script>
  const { component, html, signal, prop, event } = Pragmatic;

  component('my-counter', {
    props: { start: prop(0) },
    events: { changed: event() },
    setup(ctx) {
      const count = signal(ctx.start());
      return { count, inc: () => { count.set(v => v + 1); ctx.emit('changed', count()); } };
    },
    render: (ctx) => html`
      <button @click=${ctx.inc}>Clicked ${ctx.count} times</button>
    `,
  });
</script>
```

That registers a real custom element `<my-counter>` you can use anywhere on the page.

`prop(default)` declares a prop — an attribute is read as the type its default has, so `start="3"`
is the number 3 — and `event()` an event the element dispatches. They are the same declarations a
`.pdx` file compiles into. In TypeScript they also type the context: with
`props: { size: prop<'sm' | 'md'>('md'), options: prop.required<Option[]>() }` and
`events: { changed: event<number>() }`, `ctx.size()` is `'sm' | 'md'`, `ctx.emit('changed', 'x')` is a
type error, and so is emitting an event the component does not declare. A required prop the page
does not set, and an undeclared event emitted anyway, are reported in development. The alpha form,
`props: { start: { type: Number, default: 0 } }`, is removed: TypeScript refuses it, and in development
`component()` throws naming the prop.

**The trade-off, honestly:** without the compiler you don't get the sugar. You write the runtime API
explicitly — `signal()` instead of `$signal`, `count.set(v => v + 1)` instead of `count++`,
`ctx.start()` instead of reading `start` directly. It's more verbose, but it's zero-setup and fully
standard. Move up to Level 2+ (the `.pdx` compiler) when you want the declarative sugar and the
production optimizations.

## Prebuilt components from a CDN

`@pdxui/ui` ships a browser build beside its library build: core bundled in, nothing left for a
bundler to resolve. Link the design system's stylesheet, import the library as a module, and the
custom elements register themselves — then use them as plain HTML:

```html
<link rel="stylesheet" href="https://unpkg.com/@pdxui/design">
<script type="module">
  // Registers every <pdx-*>, and gives core's API from the same module: one core on the page.
  import { signal, effect } from 'https://unpkg.com/@pdxui/ui';

  const clicks = signal(0);
  document.querySelector('pdx-button').addEventListener('click', () => clicks.set(n => n + 1));
  effect(() => { document.querySelector('pdx-badge').value = clicks(); });
</script>

<pdx-button variant="primary">Click me</pdx-button>
<pdx-badge value="0"></pdx-badge>
```

`https://unpkg.com/@pdxui/ui` is `dist/browser/pdx-ui.js`, every component at once. A page that uses a
few loads them one by one from the same folder, at the path the library build uses, and takes core's
API by the part it needs:

```html
<script type="module">
  import 'https://unpkg.com/@pdxui/ui/dist/browser/button/pdx-button.js';
  import { signal, effect } from 'https://unpkg.com/@pdxui/ui/dist/browser/core/reactivity.js';
</script>
```

Pick the file by what the page calls: `core/reactivity.js` for signals, effects and resources,
`core/i18n.js` for the locale the components speak, `core.js` for anything else. `core.js` is all of
core's API at once, about 100 KB gzip more than a button; a sub-path costs what it holds. Every file
shares one copy of core. `https://unpkg.com/@pdxui/design` is the flattened stylesheet, every
component's styles and the 13 themes. Pin the version in the URL (`@pdxui/ui@1.0.0-beta.2`) for a
page that must not change under you. The browser build carries no development diagnostics, as core's
script does not.

## In any framework (Angular, React, Vue)

Because the output is **standard Web Components**, a `<pdx-*>` element works in any framework's
templates with no adapter:

```html
<!-- Angular / Vue templates -->
<pdx-button variant="primary" (click)="save()">Save</pdx-button>
```

```jsx
// React
<pdx-button variant="primary" ref={btn}>Save</pdx-button>
```

A few framework-specific notes apply. React (≤18) stringifies object and array props onto
attributes and does not wire hyphenated events, so both go through a `ref`; Vue needs
`isCustomElement` in its Vite config, and takes object props with `:prop.prop`; Angular needs
`CUSTOM_ELEMENTS_SCHEMA`.

**See it running.** The [Integration](https://pdxui.com/integrations) page embeds three real apps — React, Vue 3 and
Angular — each installing `@pdxui/*` from a registry the way an external consumer does, and each
wiring the same four components: `pdx-button`, `pdx-select` (object `options` plus the `value-change`
event), `pdx-data-grid` (`columns` + `data`), and `pdx-dialog` opened through its imperative
`.show()`. The sources live in `integrations/{react,vue,angular}` and the page shows the wiring code
beside each demo.

> **Not there yet.** Typed wrappers (per-framework packages with prop and event typings) and SSR
> notes are still to come. The foundation is in place — every component ships a Custom Elements
> Manifest, which is what generates those wrappers — but today the integration is the plain custom
> element plus the few lines of glue shown above.
