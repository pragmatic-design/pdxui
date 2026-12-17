---
title: Use anywhere (CDN & frameworks)
description: "From a single <script> tag to enterprise: progressive usage, no-build CDN, framework interop."
order: 16
---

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

`@pdxui/framework` exports the API and registers no `<pdx-*>` component: code that takes one `signal`
from it ships about 13 KB gzip in a production build, the router's root with its outlet and link
included, against about 2 KB from `@pdxui/framework/core`. Built with the `pdx()` plugin, an app
needs nothing more: the compiler imports each component its templates use. Built **without** the
plugin, the entry registers every component with one import:

```ts
import '@pdxui/framework/ui'; // every <pdx-*> registered, about 440 KB gzip
```

Only a page built without the compiler pays that, all of it, in its first download. An app built
with `pdx()` pays for the components its templates use, each loaded with the route that renders it.
`packages/framework/tests/entry-cost.test.ts` holds these numbers.

At level 3 and 4, core's own entries cut further: `@pdxui/core/reactivity` for signals alone (one
`signal` is 1.8 KB gzip in a production Vite build), `@pdxui/core/renderer` for the template
helpers, `@pdxui/core/component` for `component()` and the context API. Each is a module of its own
that shares one reactive state with the root, so code mixing them still has one signal graph.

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

**See it running.** The [Integration](/integrations) page embeds three real apps — React, Vue 3 and
Angular — each installing `@pdxui/*` from a registry the way an external consumer does, and each
wiring the same four components: `pdx-button`, `pdx-select` (object `options` plus the `value-change`
event), `pdx-data-grid` (`columns` + `data`), and `pdx-dialog` opened through its imperative
`.show()`. The sources live in `integrations/{react,vue,angular}` and the page shows the wiring code
beside each demo.

> **Not there yet.** Typed wrappers (per-framework packages with prop and event typings) and SSR
> notes are still to come. The foundation is in place — every component ships a Custom Elements
> Manifest, which is what generates those wrappers — but today the integration is the plain custom
> element plus the few lines of glue shown above.
