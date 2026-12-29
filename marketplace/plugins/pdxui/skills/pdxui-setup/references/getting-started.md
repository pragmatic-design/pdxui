<!-- Copied from packages/site/content/docs/getting-started.md by gen-topics.mjs: edit it there. -->

# Getting Started

## What PDX is (and why a compiler)

PDX is a framework for building UIs with **Web Components**, but with one substantial difference
from a runtime library: at its heart PDX is a **compiler**. You write `.pdx` files where you
*declare* what you want — a piece of state, a prop, an event — and the compiler generates the wiring
(signals, attribute sync, event dispatch, custom-element registration). You never write
"boilerplate": if you notice you're writing it, that's a framework bug.

Why this matters:
- In **dev**, everything is interpreted → no build, instant feedback.
- In **production**, the compiler knows the whole project and generates code optimized to measure
  (inlined bindings, pre-compiled templates, dead code removed).
- The output is **standard Web Components**: they run anywhere, even outside PDX.
- An **agent** writes it as well as a person: one way to write each thing, little wiring left to
  write, and every mistake the compiler sees comes back as a diagnostic with a code and a place
  ([Using PDX with an AI agent](agents.md)).

If you've never seen signals, read [Reactivity](https://pdxui.com/docs/concepts) first: it's the mental model
everything else builds on. Here we focus on getting something working.

## The 30-second version

```pdx
@page '/';
let count = $signal(0);
```

This file is already a page (`@page '/'`) with reactive state (`count`). No imports, no `return`, no
manual registration. The rest of this guide simply expands on it.

## Installation

```bash
pnpm add @pdxui/core @pdxui/compiler
```

The compiler is a Vite plugin. Add it to your config:

```ts
import { pdx } from '@pdxui/compiler';

export default {
  plugins: [pdx()],   // auto-discovers @pdxui/* and auto-imports the <pdx-*> you use
};
```

The look comes from `@pdxui/design` (`pnpm add @pdxui/design`): import its base and one theme once, in
the page's entry, and each `<pdx-*>` brings its own CSS when the compiler imports it — as does a
class like `pdx-table` written on plain markup, whose sheet the compiler imports too.

```ts
import '@pdxui/design/base';
import '@pdxui/design/themes/neutral';   // applies with no pdx-theme on <html>
```

That is what `pdx new project` writes. `import '@pdxui/design'` loads every component's CSS and all
thirteen themes instead — for a page that does not know what it will render
([Theming](https://pdxui.com/docs/theming#shipping-one-instead-of-thirteen)).

## Your first component, layer by layer

A `.pdx` file has three blocks: `<template>` (what you see), `<script>` (state and logic),
`<style scoped>` (styles that apply inside this component). The file name becomes the tag:
`counter.pdx` → `<app-counter>`. All three are optional, and the two extra words are worth knowing
exactly: `setup` is intent — the *runes* are what the compiler reads — and `scoped` decides whether the
CSS is confined to the component or lands in the page globally.
[The three blocks, precisely](https://pdxui.com/docs/components#the-three-blocks-precisely) spells both out.

**Layer 1 — reactive state.** Start with a counter:

```pdx
<template>
  <p>You clicked {{ count }} times</p>
  <button @click="inc">+1</button>
</template>

<script>
let count = $signal(0);
function inc() { count++; }
</script>
```

`{{ count }}` is a subscription: when `inc` runs `count++` (which the compiler rewrites to
`__count.set(v => v + 1)`), that text node rewrites itself. There's no "render" to call.

**Layer 2 — a prop coming in.** Make it configurable from the outside:

```pdx
<script>
@prop start: number = 0;
let count = $signal(start);
function inc() { count++; }
</script>
```

Now `<app-counter start="10">` starts at 10. Primitive props sync with the HTML attribute
automatically.

**Layer 3 — an event going out.** Let the parent know when it changes:

```pdx
<script>
@prop start: number = 0;
@event changed: number;

let count = $signal(start);
function inc() { count++; changed(count); }
</script>
```

From the consumer: `<app-counter @changed="onChanged">`. `@event changed: number` generates the emit
function and the typed `CustomEvent`.

You've just seen PDX's central pattern: every feature is a **declaration** (`@prop`, `@event`,
`$signal`) that the compiler turns into wiring.

## Dev and production

```bash
pnpm add -D @pdxui/cli   # the pdx CLI, a dev dependency
npx pdx dev      # interpreted, HMR — for development
npx pdx build    # compiled and optimized — for production
```

There's no build to wait for while you develop: `pdx dev` interprets `.pdx` on the fly.

## Upgrading an application

Update the compiler and core together and rebuild the application. Generated code may
refer to runtime helpers that an older core does not export. If the application uses
the UI library, update UI and design with the same release. For a project with an
existing lockfile, check the installed versions before debugging a missing import.

When upgrading an existing screen, check these defaults.

- [Data Grid](https://pdxui.com/components/pdx-data-grid) now resizes adjacent columns in the default
  `fit` mode. Choose `resize-mode="flex"` to keep the outermost resize handle and
  the previous distribution. Double-click a divider to reset a pair.
- [File Upload](https://pdxui.com/components/pdx-file-upload) and [File Manager](https://pdxui.com/components/pdx-file-manager)
  start up to three uploads per control. Set `concurrency="1"` if the server expects
  files in sequence.
- Custom element bindings preserve property names. Bind `:max-length` on
  `pdx-tag-input` to reach `maxLength`. Native elements keep DOM aliases.
- Calling `click()` on Button, Checkbox, Radio, Switch or Toggle activates
  the native control. Remove duplicate manual calls. Action buttons disable
  while their guard is false. Show a reason beside the button.
- A button bound to an `@action` with a required string, number or boolean parameter
  must bind an `:action-arg` of that type: the build stops with `PDX_ACTION_ARG_TYPE`
  otherwise. Give the button a `:ref` if a script sets the argument.
- Approve commands with a synchronous boolean `true`. Complete asynchronous
  checks before granting approval.
- A repeated toast ID replaces the notification in place. Use different IDs
  to show independent actions.
- Async form validators receive an `AbortSignal` as the second argument.
  Wrap existing functions that use that position for options.
- With a data source, [Auto Form](https://pdxui.com/components/pdx-auto-form) waits for synchronization
  before emitting `pdx-submit`. Show the saved state from that event. A rejected
  write should leave the editor available for a retry.

## Where to go next

- [Reactivity](https://pdxui.com/docs/concepts) — the mental model (signal/derived/effect).
- [Components](https://pdxui.com/docs/components) — props, events, slots, imperative API.
- [Template & directives](https://pdxui.com/docs/template) — bindings, `@if`/`@for`, lazy loading.
- [Router](../../pdxui-routing/references/router.md) — turn a component into a page with `@page`.
