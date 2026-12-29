# UI components (@pdxui/ui)

## What it is

`@pdxui/ui` is the framework's library of ready-made components. Its [manifest](../../packages/ui/custom-elements.json) lists the Web Components (buttons, dialogs, rating, segmented control, data grid, scheduler, ...) built on `@pdxui/core` and styled with `@pdxui/design`.

Every component is a standard Custom Element: `<pdx-button>`, `<pdx-dialog>`, `<pdx-rating>`. They work in any HTML context, not only inside Pragmatic apps.

## How a component works

Every component is one `.pdx` file, `packages/ui/src/{name}/pdx-{name}.pdx`, which the compiler turns
into a `defineComponent()` call — the same language an app is written in. The library's build compiles
it with the `pdx` prefix and writes its `.d.ts`. `pdx-switch`, as it is today:

```html
<template>
  <label :class="wrapClass">
    <input type="checkbox" class="pdx-toggle" data-part="root" role="switch"
      :ref="inputEl" ::checked="checked" :disabled="disabled || loading"
      :aria-checked="String(!!checked)" />
    @if (label) { <span class="pdx-switch-label" data-part="label">{{ label }}</span> } @else { <slot></slot> }
  </label>
</template>

<script>
@model checked: boolean = false { form };
@variants { size: { md: '.pdx-toggle-md', sm: '.pdx-toggle-sm', lg: '.pdx-toggle-lg' } = md; }
@part root, label;
@state checked = !!checked;
@prop disabled: boolean = false;
@prop loading: boolean = false;
@prop label: string = '';
@prop labelPosition: string = 'right';
@expose focus, blur, clear;

let inputEl = $signal<HTMLInputElement | null>(null);
const wrapClass = $derived('pdx-switch-wrap' + (labelPosition === 'left' ? ' pdx-switch-label-left' : ''));
function focus(): void { inputEl?.focus(); }
function blur(): void { inputEl?.blur(); }
function clear(): void { checked = false; }
</script>
```

(Shortened: the real file also has a description, the error and loading states and its JSDoc.) The
declarations are the component's public surface — props, its model (whose change is `checked-change`),
its parts, states and variants, the methods it exposes — and the manifest, `custom-elements.json`, is
read from them. The script is the logic; the template, the markup with its bindings.

## Creating a new component

Creating a component takes a precise set of steps. Each one is necessary — skipping one produces silent failures (empty elements, with nothing in the console).

### Step 1 — the component's file

Create the file at `packages/ui/src/{name}/pdx-{name}.pdx`.

The naming convention is strict: the directory and the file must share the same name, prefixed with `pdx-`. That name becomes the Custom Element's HTML tag: a `.pdx` of a `@pdxui/*` package keeps its `pdx-` tag whatever app compiles it.

### Step 2 — register the component with the system

This is the step that causes 90% of the trouble when it is forgotten. It takes three actions:

**A) Generate the manifest and the exports**

```bash
pnpm --dir packages/ui run manifest
pnpm --dir packages/ui run exports
```

The first writes `custom-elements.json` from the component's declarations; the second writes the `exports` of `packages/ui/package.json`, `"./{name}"` among them. That export is what the compiler's ComponentResolver reads to build its auto-import map. Without it, when a `.pdx` file contains `<pdx-{name}>` the compiler does not know where to find the component and emits no import: the Custom Element is never registered, and the element in the DOM stays empty. Both files are generated — never edit them by hand.

**B) Add the side-effect import to index.ts**

In `packages/ui/src/index.ts`, add, with the extension:

```typescript
import './{name}/pdx-{name}.pdx';
```

This is what serves the contexts where the whole library is pulled in with `import '@pdxui/ui'`.

**C) Restart the dev server**

```bash
npx vite --port 5210 --force
```

The `--force` is necessary because the ComponentResolver builds its map at startup. Without a restart, the new export is never seen.

### Step 3 — the CSS

The styles go in `packages/design/src/components/{name}.css`. A component styled by a sheet of the CSS-only tier (the buttons, the inputs, the form controls in `packages/design/src/surfaces/`) uses that sheet instead.

**Before choosing the CSS class name**, check that it is not already taken:

```bash
grep -r "\.pdx-{name}" packages/design/
```

CSS name collisions are insidious: one component can inherit another's styles — as happened with `.pdx-toggle`, used both for the switch and for the toggle button, which produced spurious white dots.

A new sheet is added to `packages/design/src/components/_all.css` (what `@pdxui/design` loads):

```css
@import "./{name}.css";
```

then `node packages/design/scripts/gen-layered-entries.mjs` writes its layered entry, and `packages/design/package.json` exports it twice, `"./components/{name}"` and `"./components/{name}.css"`, with the same targets (`packages/core/tests/component-css.test.ts` fails without either).

**The component imports its own stylesheet**, by its `.css` name:

```html
<script>
import '@pdxui/design/components/{name}.css';
</script>
```

so an app that takes `@pdxui/design/base` ships the styles of what it renders and nothing else. The `.css` name matters: an app installed from npm pre-bundles ui's dist in `vite dev`, and Vite keeps only a `.css` specifier for the page (`packages/core/tests/design-css-specifiers.test.ts`). The CSS-only classes a template uses are imported by the compiler; a TypeScript module of the library that writes one imports its sheet itself.

The gallery and site import `@pdxui/design/base`, `@pdxui/design/native` and `@pdxui/design/themes` to support the native examples and theme switcher. Component sheets arrive with their modules. When a component reuses a public class from another component, check that the compiled import includes its sheet. For example, List builds its own empty state with `.pdx-empty-state-title`. The design package's class map covers those shared classes without registering a second component.

When a component offers a plain HTML equivalent, add its public class family to `gen-class-sheets.mjs` and run the generator. Match the names the component owns. A selector such as `.pdx-chip.pdx-primary` must not make every primary button load Chip. TypeScript helpers outside a `.pdx` file import their own sheets explicitly. A CMS that sends these component classes directly needs the corresponding component sheet as well as the native tier.

### Step 4 — the showcase demo

Every component has a demo page in the showcase. The file goes in `packages/compiler/demo/showcase-new/pages/comp-{name}.pdx`.

The demo's structure **has to follow the pattern of the existing pages** (`comp-switch.pdx`, for instance). Do not invent a custom layout — visual consistency is part of the design system's quality.

The base structure:

```html
<template>
  <div class="page">
    <h1 class="pdx-txt-title">Component Name</h1>
    <p class="pdx-txt-body pdx-ink-muted intro">
      <code>&lt;pdx-{name}&gt;</code> — a short description.
    </p>

    <section>
      <h2 class="pdx-txt-heading section-heading">Demo Section</h2>
      <p class="pdx-txt-small pdx-ink-muted">An explanation.</p>
      <div class="demo-row">
        <pdx-{name} prop="value"></pdx-{name}>
      </div>
    </section>

    <section>
      <h2 class="pdx-txt-heading section-heading">Reference</h2>
      <div class="options-table">
        <div class="opt-header"><span>Prop</span><span>Type</span><span>Description</span></div>
        <div class="opt-row"><code>prop</code><span>string</span><span>Description</span></div>
      </div>
    </section>
  </div>
</template>

<script>
@page '/components/{name}';
@title 'Component Name';
</script>

<style scoped>
  /* Only what this page draws and no other does. */
</style>
```

The page's width, its sections' spacing and the shared helpers (`demo-row`, `demo-stack`, `demo-box`, `source-block`, `options-table`…) come from `showcase-shared.css`: a page does not set them again. The demos take the content area's whole width; the intro and a section's description stop at a reading measure. A page's `<style>` is always `scoped`: an unscoped one is global and restyles every page (#1070, held by `packages/compiler/tests/showcase-scoped-styles.test.ts`).

Each demo section is its own component, and the page composes them. A section of `pages/comp-{name}.pdx` lives in `pages/sections/comp-{name}/demo-comp-{name}-{slug}.pdx`, holds the whole `<section>` (heading, demo, source block) and the styles only it uses, and the page places it with a class:

```html
<app-demo-comp-{name}-basic class="demo-section"></app-demo-comp-{name}-basic>
```

The Reference table can stay inline. State that more than one section reads — the button page's event console, for instance — goes in `sections/comp-{name}/state.pdx.ts` as a `@store`, which each section imports (`import { useButtonConsole } from './state.pdx'`); data several sections show goes in the same module as an exported constant (`export const teamItems = […]`). A page that needs both puts the data in `sections/comp-{name}/data.pdx.ts`: a `@store` module cannot also export. A section that owns its state keeps it in its own script. `packages/compiler/tests/showcase-warnings.test.ts` holds the pages not yet migrated: a new page is written in this form from the start, and a migrated page leaves that list.

The layouts available to a demo:
- **demo-row**: a horizontal flex (buttons, toggles, badges side by side)
- **demo-stack**: a vertical flex (switches, form-fields stacked)
- **demo-block**: a plain block (fieldsets, wide cards)
- **source-block**: collapsible source code
- **options-table**: the props reference table

### Step 5 — the sidebar link

Add the link to the page in `app.pdx`, in the right section of the sidebar.

## Development patterns

### A declarative template

What the component draws is the template, with bindings and block directives (`@if`, `@for`,
`@switch`). A condition picks a branch in the template, not in the script:

```html
<!-- Right -->
@if (variant === 'fancy') { <span class="fancy">…</span> } @else { <slot></slot> }
```

A class that depends on a prop is a `@variants` axis keyed in CSS, not a string assembled in the
script (`PDX_VARIANT_*` check it).

### Internal state through signals

State the component keeps for itself (not a prop) is a `$signal`; a value derived from others is a
`$derived`:

```html
<script>
let isOpen = $signal(false);
function toggle() { isOpen = !isOpen; }
</script>
```

### Imperative DOM work

When the DOM has to be changed in a way the template cannot express (measuring sizes, positioning
elements), read the signals in a `$effect` first, then touch the DOM — in the next frame when it
must wait for layout, with `onNextFrame` from `@pdxui/core`:

```html
<script>
import { onNextFrame } from '@pdxui/core';
@part container;

$effect(() => {
  // First: read the signals (so the effect re-runs when they change)
  const text = legend;
  // Then: work on the DOM once the frame has laid it out
  onNextFrame(() => { if (container) container.textContent = text; });
});
</script>
```

An element the script reaches is a `@part` or a `:ref`, never a `querySelector` on the host.

### Child Custom Elements in a flex layout

When a wrapper component (a toggle-group, say) contains child CEs that have to take part in the flex layout:

```css
/* The wrapper CE is an inline-flex container */
.pdx-toggle-group {
    display: inline-flex;
}

/* The child CEs have to be transparent to the layout */
.pdx-toggle-group > pdx-toggle {
    display: contents;
}
```

Without `display: contents` the child CE defaults to `display: block` and breaks the flex layout. With it, the CE's box is eliminated and its content (the inner button) takes part in the parent's flex directly.

### Form integration

A component that holds a value a form submits declares its model `{ form }`: the host is then
form-associated, a native `<form>` submits the model under the host's `name`, `form.reset()` restores
it, and a disabled fieldset disables it — no hidden input:

```html
<script>
@model value: number = 0 { form };
</script>
```

### Events

A model announces its change by itself: writing `value` dispatches `value-change { value }`. Any
other event is declared, and the declaration gives the script a function of its name in camelCase
that emits it:

```html
<script>
/** The user cleared the field. */
@event 'pdx-clear': void;
function clear() { value = 0; pdxClear(); }
</script>
```

Whoever uses the component listens with `@value-change="handler"` in a `.pdx` file, or with
`addEventListener('value-change', ...)` in JavaScript. A component's events do not bubble unless
declared `@event(bubbles)`.

## Common mistakes, and how to avoid them

### An empty element, and nothing in the console

**Cause**: the component is not registered, because the export is missing from `@pdxui/ui`'s `package.json`. The compiler generates no auto-import, the Custom Element is never defined, and the HTML tag stays an unknown element — which the browser renders empty, without an error.

**Prevention**: follow all 3 registration steps. When in doubt, check in the browser:
```javascript
customElements.get('pdx-name')  // it must return the class, not undefined
```

### Another component's styles "bleeding" into the new one

**Cause**: a CSS class name collision. Two different components use the same class (`.pdx-toggle`, say), and the styles overlap.

**Prevention**: always `grep` for the name before choosing it. If it is taken, add a suffix (`.pdx-toggle-btn`, to tell it apart from the toggle switch).

### An effect that does not react to changes

**Cause**: the `$effect` returns before reading any signal — typically because an element is `null` on the first run and there is an early `return`. The effect has no dependencies and will never re-run.

**Prevention**: ALWAYS read the signals before doing anything else. DOM work that waits for layout belongs inside `onNextFrame()`.

### A doubled visual style on the active state

**Cause**: both the CSS (through a selector like `[aria-checked="true"]`) and the JavaScript (through a dynamic indicator) style the same state. The two overlap visually.

**Prevention**: pick one approach. Prefer plain CSS with ARIA selectors where possible — it is simpler and faster.

### CSS that does not match the component's ARIA attributes

**Cause**: the CSS was written with selectors like `[aria-selected="true"]` while the component sets `[aria-checked="true"]` (or the reverse). The active state gets no styling.

**Prevention**: write the component and its CSS together, checking that the CSS selectors match exactly the ARIA attributes the JavaScript sets.
