---
name: pdxui-language
description: "The .pdx language: the file format (template, script, style scoped), the runes ($signal, $derived, $effect), the declarations (@prop, @page, @event and more), the template syntax and how a project is wired. Use before writing or editing any .pdx file, or when starting a PDX app."
---

Read this before writing a `.pdx` file. Without it an agent writes `.pdx` from memory — the SFC shape,
`:prop`, `@event`, `{{ }}`, `@if` — **before verifying anything**, and anyone without Vue's SFC shape
already in their head cannot start at all.

Everything here is read off the compiler, not remembered: the runes from `compiler/src/runes.d.ts`,
the declarations and directives from the analyzer and the template parser.

When the exact grammar of a construct matters — what `@fetch`, `@for` or `::value` accept, which
diagnostic a wrong form raises — the formal reference is
[docs/language](https://github.com/pragmatic-design/pdxui/tree/main/docs/language): one section per
construct, with its EBNF, its semantics, its rules with their `PDX_*` codes, and examples a test
compiles. This page is the working summary; the reference is the definition.

## A file

```html
<template>
  <button class="pdx-primary" @click="count++">clicked {{ count }} times</button>
</template>

<script>
let count = $signal(0);
</script>

<style scoped>
button { margin-top: var(--pdx-space-md); }
</style>
```

Three optional blocks. `<script>` is where state and logic live, and it has one grammar: every
top-level name reaches the template, props are `@prop`, events are `@event`. Write `<script>`, not
`<script setup>` (`setup` means nothing, `PDX_SETUP_REDUNDANT`); `defineProps`, `defineEmits`, a
top-level `return {}` and mixins are removed (`PDX_REMOVED_FORM`: `pdx migrate` converts the first
three and lists each mixin, which becomes an imported function you call).
`<style scoped>` is scoped by the compiler through a `data-pdx-*` attribute, and stops at the
child components the template renders: style a child through its parts, states and tokens; `:scope` is
the component's own element. Components render in the light DOM, unless the template is
`<template shadow>`, which renders into a shadow root.

**The tag comes from the filename**, behind the app prefix (`app`, or `pdx({ prefix })`):
`src/job-list.pdx` → `<app-job-list>`. Override with `@tag 'app-…'`. Never `@tag 'pdx-…'`: that
prefix is the library's, and the compiler rejects it (`PDX_TAG_RESERVED`).
A `<script>` compiles the same way whatever it holds: one with no rune — only imports, consts,
functions and an `onMount` — still returns what it declares to the template, and an empty one still
registers the component.

A component's module can also give values besides the component by re-exporting another module,
`export { TAX } from './tax';` or `export * from './tax';` (its `.d.ts` re-exports them too). An
`export` of something the script itself makes (`export const TAX = 0.2;`) is `PDX_SCRIPT_EXPORT`:
what the script declares belongs to each instance — put shared values in a `.ts` module.

### When the file gets long: split it

Every block takes a `src=`, so a screen does not have to live in one file:

```html
<template src="./work-list.html" />
<script lang="ts" src="./work-list.ts" />
<style scoped src="./work-list.css" />
```

Mix freely — an external template with an inline script is fine. The compiler treats the external
file exactly as if its contents were inline, so the runes, the declarations and the scoping all work
unchanged.

**When to reach for it**: past roughly 200 lines, when both the markup and the logic are substantial.
Below that a single file is easier to read, and splitting a small component costs you a jump.

⚠️ If a `.pdx` is getting hard to scroll, the answer is
usually [`references/structure.md`](../pdxui/references/structure.md) — extract a component —
and this is the other half: sometimes the screen genuinely is one component and just needs three
files.

The line count only tells you to look. Whether it is one component or several is decided by
[`references/component-design.md`](../pdxui/references/component-design.md): a piece with its
own state, its own markup and its own reason to change is a component (CD-B1), and logic two pages
repeat is a composable (CD-L1). Splitting a component that does five things into three files leaves
it doing five things.

## State: the runes

| rune | what it does |
|---|---|
| `$signal(v)` | reactive state. Write it like a plain variable: `count++` is an update (`.set(…)`), `name = 'x'` stores the value as it is (`.setRaw(…)`), a function too — so a `$signal` can hold a handler, and `handler()` calls it |
| `$derived(expr)` | a computed value; recomputes when what it reads changes |
| `$effect(fn)` | runs when its dependencies change; return a function to clean up |
| `onMount(fn)` / `onDestroy(fn)` | lifecycle. `onMount` is **one-shot**, not reactive |
| `onNextFrame(fn)` | from `@pdxui/core`, called at the script's top level or inside `onMount`: `fn` in the next animation frame, and nothing if the component has gone by then — for DOM work that waits for layout (a size, the element after the host), instead of a hand-written `requestAnimationFrame` |

⚠️ **A rune is read only in its place.** `$signal`, `$derived`, `$store`: the whole initialiser of a
**top-level** `let`/`const`. `$effect`, `$watch`: a **top-level** statement. Inside a function, a
callback or an `if` it is `PDX_RUNE_POSITION` (error): there, call the core function —
`signal()`, `computed()`, `store()`, `effect()`, `watch()` from `@pdxui/core`.

⚠️ **A `$signal`'s value is replaced, never changed in place.** `items.push(x)` or `user.name = v` sets
nothing, so nothing on screen updates. Write `items = [...items, x]` and `user = { ...user, name: v }`.
The compiler reports the in-place form as `PDX_SIGNAL_MUTATED_IN_PLACE` — in the script and in a
template handler (`@click="items.push(x)"`) — and `pdx check --fix` rewrites
a push and a field. A list or object you want to mutate in place is a `$store`; a `:ref` target (an
element) is not reported.

**Work that would block input.** Signals stay synchronous, and so does a loop: 100 000 items filtered
in a handler is one task, and the page answers no click until it ends. Two ways out, no new syntax:
- a long loop over data the page uses: `await processInSlices(items, work, { signal })` from
  `@pdxui/core`, which yields to input every 5 ms; collect into a plain value and write the signal
  once at the end;
- a pure computation (no DOM, no signals): a module Worker.
  `const worker = new Worker(new URL('./parse.worker.ts', import.meta.url), { type: 'module' })` (the
  form Vite bundles), `worker.postMessage(buffer, [buffer])` to send (an `ArrayBuffer` in the second
  argument is transferred, not copied), the reply written into a `$signal` in
  `worker.addEventListener('message', …)`, the failure into another in `'error'`, and
  `onDestroy(() => worker.terminate())`. Functions, DOM nodes and signals cannot cross; send plain
  values. The whole example is on the site's reactivity page, "Work that would block input".

## Declarations

Written at the top of `<script>`, one per line, ending in `;`.

```js
@prop label: string = 'Hello';     // a prop: signal + attribute sync + generated type
@prop userId: string;              // no default: REQUIRED — a parent without user-id is PDX_PROP_REQUIRED
@prop hint?: string;               // `?`: optional, its type's empty value ('' here) when absent
@prop(icon) emptyIcon: string = 'inbox';  // its value names an icon: the icon a consumer writes in it is imported
@model value: string = '';         // a prop the component writes: value = x dispatches 'value-change'
@event changed: number;            // an emitter: changed(n) dispatches 'changed' with detail n
@event(bubbles) closed;            // an event its ancestors hear too
@event(cancelable) 'before-save': Draft;  // a listener can refuse: beforeSave(d) returns false then
@page '/jobs/:id';                 // this component is a route
@tag 'app-something-else';         // override the tag derived from the filename
```

The emitter is callable from the script and the template alike, and it is the **only** way to
dispatch: there is no `$emit` (`PDX_REMOVED_FORM`). The event **stays on the component**: the parent
listens on it, `<app-counter @changed="e => total = e.detail">` — the payload is `e.detail` — and an
element further up hears nothing, unless the declaration says `@event(bubbles)`. Keep event names
lowercase: the listener is an HTML attribute, lowercased when parsed, so `@event itemPicked` is
dispatched as `itemPicked` and listened for as `itempicked` — never heard. The compiler warns
`PDX_EVENT_NAME_CASE` on such a declaration. A kebab-case name is quoted, `@event 'open-change': T;`,
and its emitter is the camelCase, `openChange(…)`.

**A step a listener may refuse is a `cancelable` event.** `@event(cancelable) 'before-save': Draft;`
makes the emitter return `false` when a listener called `preventDefault()`: write
`if (!beforeSave(draft)) return;` and act only after it. The options combine,
`@event(bubbles, cancelable)`; in TypeScript, `event({ cancelable: true })`.

**A value the component edits for its parent is a `@model`, not a `@prop`.** A prop is the parent's:
writing it is `PDX_PROP_WRITE`. `@model value: string = '';` is a prop the component may assign —
`value = x`, or an inner `<input ::value="value">` — and each change dispatches `value-change` with
`{ value }` (the model's name in kebab-case: `selectedId` → `selected-id-change`; it does not bubble).
The parent binds it with `<app-field ::value="name">`. `::x` is a contract: valid on a model and on
native `value`/`checked`/`files`; on any other component prop it is `PDX_TWO_WAY_NOT_MODEL`, «declare
`@model x` in the child». A TypeScript component declares `models: { value: model<string>('') }`.
`@model value: string = '' { form };` (`model<string>('', { form: true })`) makes the component
form-associated: a native `<form>` submits the model under the host's `name` (a boolean as a checkbox,
an array as repeated entries), `form.reset()` restores it through the model, its own `required` and
`error` props are its validity, and a disabled fieldset sets its `disabled` prop. Leave the inner
`<input>` unnamed, or the value goes twice. When the form should receive something other than the
model as it is (a clamped number, a selection), say it on the model: `{ form: () => value ?? '' }`
(in a TypeScript component, `ctx.formValue(() => …)` in the setup). A value that is missing by a rule
of its own — an object, which the empty rule never calls missing — says when:
`{ form, missing: () => value?.amount == null }` (`ctx.formMissing(() => …)`); `required` still decides
whether missing is an error. A value whose length is not its string's (a rich text's markup) says how
long it is, `{ form, length: () => count }` (`ctx.formLength(() => …)`), judged against the component's
`maxlength` prop: `tooLong` while over it. When the type unites values the
attribute reads differently — a select's `string | string[] | null` — say how the attribute is read:
`{ attribute: string }` (or `number`, `boolean`, `json`; beside `form`, comma-separated). Without it
such a union reads the attribute as JSON (`value="1"` is the number 1), `PDX_MODEL_ATTRIBUTE_AMBIGUOUS`.
A `@prop` takes the same option alone, `@prop columns: number | 'auto' = 3 { attribute: string };`:
without it such a prop does not observe its attribute, `PDX_PROP_ATTRIBUTE_AMBIGUOUS`.
A public name that is a reserved word is read by an alias, `@prop for as htmlFor: string = '';`: the
attribute stays `for`, the script and the template read `htmlFor` (`PDX_PROP_NAME_RESERVED` without it).

**A button that runs a component's method needs no script**: every `@expose`d method is an invoker
command. `<button commandfor="d" command="--show">` calls `show()` on `<pdx-dialog id="d">`. The
compiler checks it: no `id="d"` in the template is `PDX_COMMAND_TARGET_MISSING`, a `--name` the target
does not expose is `PDX_COMMAND_UNKNOWN`. Prefer a prop for state, `commandfor` for an action a button
triggers, a `:ref` for what neither expresses (`focus()`). A `:ref` declared `$signal(null)` on a
component is typed in the editor by what it exposes: `dlg.nope()` is an error.

**An exposed `$signal` or `$derived` is its value on the element, not a function.** With
`@expose count;`, a parent reads `counter.count` and writes `counter.count = 5` (a `$derived` is
read-only). `counter.count()` is the alpha form: `pdx migrate` flags it on a `:ref`
(`expose-reactive-call`). A read-only value nothing follows reactively is `@expose get isEmpty;` over
`function isEmpty() { … }`: a plain getter that calls it, with no signal or computed per mount.

**`@part trigger, popup;`** names a component's public inner elements: write `data-part="popup"` on
the elements it names. A page or theme styles a part as `my-menu [data-part="popup"]` — parts,
`:state()` and the component's tokens are the public styling surface, its internal classes are not. In
the script `popup` is the element (`null` while not rendered), so it needs no `:ref`. A part the
template renders more than once — every `@for` row, two siblings, an element beside the rows — is the
array of the rendered elements, in document order (`option[0]?.focus()`); on alternative branches of
one `@if` chain it stays one element. A part on no element, or a `data-part` with no `@part`, are
`PDX_PART_MISSING` / `PDX_PART_UNDECLARED`. A part named like a prop, a model, a function or a
constant leaves that name its meaning (a `label` prop stays the text): reach the element with a
`:ref` to another `$signal` (`PDX_PART_NAME_TAKEN`, info, for a function or a constant; a prop's name is
not reported). A part on elements the template does not
draw (built by the script, or the page's own) is `@part(external) panel;`, written by the script as
`el.setAttribute('data-part', 'panel')` or `el.dataset.part = 'panel'` (`PDX_PART_EXTERNAL_UNWRITTEN`
when nothing writes it).

**`@host { role="combobox" :aria-expanded="open" @keydown.enter="onKey" }`** puts attributes, bindings
and listeners on the component's own element — the template's attribute syntax, one line or several.
Use it instead of `ctx.el.setAttribute(…)` or `ctx.el.addEventListener(…)` in the script. A static
attribute is set only if the page did not set it (the page's `role` wins); a binding follows its signal;
a listener keeps the template's handler forms and modifiers. `::x`, `data-part` and `T="…"` are
`PDX_HOST_INVALID_ATTRIBUTE`. **`@host el { … }`** or **`@host el;`** also names the element itself —
use `el` (its `id`, its size, `el.focus()`) instead of `ctx.el`. A form-associated host's
`el.labels` is the `<label for>`s that name it: never query the document for its label.

**`@state name = condition;`** is a visual state of the host — open, selected, invalid — held in the
platform's custom states and matched in CSS with `:state(name)` (`my-menu:state(expanded) button { … }`,
written in a theme or the page). The compiler keeps it in sync with the condition: no class to toggle.
It takes a boolean only; `@state count = 0;` is `PDX_STATE_NOT_BOOLEAN` — reactive data is a `$signal`.
A state a handler, a timer or an observer writes is **`@state name;`**, set by assignment
(`name = on;` is `ctx.state('name', !!on)`, no signal, no effect); it is never read
(`PDX_STATE_READ`) — don't mirror it in a `$signal` just to feed `@state name = signal;`.
A hyphenated one is assigned by its camelCase (`@state at-top;` → `atTop = on`); beside a prop of the
same name, `@state blocked as held;` → `held = on`.
A TypeScript component declares `states: ['open']` and calls `ctx.state('open', on)`.

**`@variants { variant: { primary, ghost } = primary; size: { sm, md } = md; }`** declares the
component's variants once: each axis is a prop typed with its values (`variant: 'primary' | 'ghost'`),
reflected on the host (`variant="ghost"`). The `<style scoped>` keys rules by it —
`@variant variant(ghost) { [data-part="root"] { … } }`, `@variant variant(ghost) and size(sm) { … }`,
`@variant size(sm) { :scope { … } }` for the host itself, `@variant variant(ghost, danger) { … }` for
any of several values — instead of a class assembled from the prop. A value outside the axis is
reflected as the default. A value may name its native selector, `size: { md: '.pdx-input-md', sm:
'.pdx-input-sm' } = md;` (every value or none), as the library's components do.
A rule for a value that does not exist is `PDX_VARIANT_UNKNOWN`; a value (other than the default) no
rule styles, `PDX_VARIANT_UNSTYLED`.

The full vocabulary the analyzer accepts:

`@prop` `@model` `@event` `@page` `@tag` `@guard` `@loader` `@store` `@form` `@fetch` `@action` `@slot` `@generic` `@title` `@meta`
`@params` `@search` `@redirect` `@provide` `@inject` `@expose` `@part` `@host` `@state` `@variants` `@scroll`
`@i18n` `@raw` `@layout` `@outlet` `@snippet` `@use` `@hydrate` `@internal` `@lazy`

**`@internal;`** splits a large component by view: the view file says it, the component that renders
it imports it from the same folder (`import './month-view.pdx';`, never auto-imported), and a template
or script of another folder that reaches it is `PDX_INTERNAL_COMPONENT`.

**`@lazy pdx-icon;`** names a tag the component loads itself: the template renders it (on the server
too) and it is not imported with the component. The script loads it in
an effect, `if (!customElements.get('pdx-icon')) void import('@pdxui/ui/icon');`, so only in a browser.
A `@lazy` tag the template does not render is `PDX_LAZY_UNUSED`.

**`@page` holds every route field**: `@page '/users', '/people' { prefetch: 'hover', transition: 'fade', meta: { requiresAuth: true } };`
— further paths are aliases; the options are `keepAlive`, `preload`, `prefetch`, `label`, `transition`,
`meta`, and any other is `PDX_PAGE_UNKNOWN_OPTION`. `@route { … }`, `@alias`, `@prefetch`, the script's
`@transition`, `@meta { … }` and `@head { … }` are removed forms (`PDX_REMOVED_FORM`; `pdx migrate`
rewrites them); `@meta name: '…'` writes the head only.

**`@form f: Schema { … }`** builds a form (`createForm` underneath). Its options: `save` (when a field
saves), `source`, `parent`, `fields` (per-field save), and **`warnUnsaved`** — written bare,
`@form owner: OwnerSchema { warnUnsaved }` — which asks before leaving a page whose form has unsaved
changes. Every create and edit screen declares it; the recipe is «Do not leave with unsaved work» in
`pdxui/references/recipes.md`.

Types map to the runtime as: `T[]` → Array, the primitives → their counterparts, **everything else
(objects, functions, `any`) → Object**.

## Template

| syntax | meaning |
|---|---|
| `{{ expr }}` | text interpolation |
| `:prop="expr"` | bind a property (**never** `${…}` in an attribute — the compiler warns `PDX_RAW_INTERPOLATION`). Write the prop's name — `:withBorder` or `:with-border`, not the attribute form `:withborder`: on a `pdx-*` component the compiler maps it and warns `PDX_PROP_NAME_CASE`, a name it does not declare warns `PDX_UNKNOWN_PROP` |
| `@event="expr"` | a handler: a reference, an inline mutation (`count++`), a call, a lambda, or several statements |
| `::name="sig"` | two-way binding: on native `value`/`checked`/`files`, and on a component's `@model name`. Modifiers, a closed list (`PDX_BINDING_MODIFIER` otherwise): `.lazy`, `.trim`, `.number` (empty → `null`, invalid → nothing written and `aria-invalid`), `.debounce(300)` (flushed on blur and submit). The general form `::value="{ get: () => fmt(c), set: (s) => c = parse(s) }"` converts both ways |
| `:name.once="expr"` | a binding assigned once, with no effect |
| `::group="sig"` | a checkbox group bound to an array of the checked values, or a radio group to the selected value; each input gives its own `value` (`:value` in a `@for`). On a component, it binds its one `@model` |
| `:class="{ active: on }"` / `:class="expr"` | classes toggled by condition, or a string of classes. `:class.x` is removed (`PDX_REMOVED_FORM`). A CSS-only class of the design system (`pdx-table`, `pdx-input`, `pdx-alert-info`), static or in a binding, makes the compiler import the sheet that draws it; a class built from `'pdx-' + x` alone could be any of them, `PDX_RUNTIME_CLASS`: write a longer prefix (`'pdx-alert-' + kind`) or import the sheet yourself |
| `:style="{ color: c, '--gap': g }"` | style properties, a custom property as a quoted key. `:style.x` is removed |
| `:innerHTML="html"` | an HTML string as the element's content (rendered markdown): written into the page by `pdx build --ssg` too, unlike a ref + `innerHTML` in an effect. Markup you produced or sanitised only — text goes in `{{ }}` |
| `:ref="name"` | a DOM reference — the way to reach an element, never `getElementById`. Bare `ref=` is removed |
| `attach:name="value"` | behaviour on the element: `name(el, () => value)` runs when it is rendered, its returned cleanup when the value changes and when the element goes. Core's `attach:autofocus`, `attach:trapFocus`, `attach:clickOutside="close"` need no import; any other name is a function of the script or an import (`PDX_ATTACH_UNKNOWN` otherwise). Use it instead of a ref + `onMount` + cleanup |
| `@show (cond) { … }` | hide in place, kept in the DOM (`@if` removes). The `:show` attribute is removed |

`pdx migrate` rewrites each removed form; `{{ a | f }}` with one pipe is `PDX_PIPE_SINGLE` (info),
fixed to `{{ f(a) }}` by `pdx check --fix`.

Use a declared function by name, or `@click="save()"` to call a function held in a signal.
A handler can write a signal. For a field of a signal object, supply a getter and a setter
that replaces the object. Combining `.passive` with `.prevent` raises `PDX_EVENT_MODIFIER`.
- Route a key through one handler per element. Repeated key filters raise `PDX_DUP_SHORTCUT`. For Ctrl or Cmd shortcuts use `matchesPrimaryShortcut(event, key)` from `@pdxui/core` and claim the event with `preventDefault()` when the action is available.

Event modifiers include `.prevent .stop .self .once .capture .passive`, plus key filters. The raw event
is `$event`.

**What the editor types in a template** (and `pdx check --types`): `$event` is the DOM event by its
name, its `target` the element the handler is on (`$event.target.value` on an `<input>` is fine), or
the `CustomEvent<Payload>` a `.pdx` component declares with `@event` — `unknown` detail when it gives
no payload. The error of `@catch (e)` and `@await … @error (e)` is `unknown`: narrow it,
`e instanceof Error ? e.message : String(e)`, since a template cannot write a cast. A `@snippet`'s
parameters have the types of the component's `@slot` signature, its generics inferred from the props
that use them. A library component's event details are not typed yet, so they are not checked.
An arrow handler's parameter (`@input="e => …"`) is the event too. Template expressions are checked
under `strict` (the script is not): a possibly-`null` read, `user.name` on a `$signal<User | null>`,
is an error — write `user?.name` or guard it with `@if`.

A component with no content may be written self-closing, `<pdx-autocomplete … />`: the compiler (and
core's `html` tag) expands it to `<pdx-autocomplete …></pdx-autocomplete>`. The browser alone would not — it
would open the element and swallow what follows. Void elements (`<input />`, `<br />`) stay as written.

**Listen on the element that owns the event.** A model's `value-change` and an ordinary
`@event` stay on that element. Opt into ancestor listeners with `@event(bubbles)`. Native
events such as `input`, `change` and `click` follow DOM rules. Some controls dispatch a
bubbling `pdx-load-error` when a lazy module or filter request fails. Handle that error
once, either on its source or at a shared ancestor. Check `event.target` for the source.

⚠️ **In the template a `$signal` is read by its name**: `@if (open)`, `{{ count }}`. With
parentheses it is *called* — `open()` reads the value and calls it, which is right for a `$signal`
that holds a function (`{{ format(n) }}`) and a TypeError for one that holds a boolean. A `$derived`,
a prop, a function of the script and a `const` keep their own form (`{{ total }}`, `{{ label() }}` for a
function). An import used in a template is called as written: `{{ fmt(n) }}` calls the imported `fmt`,
and an imported signal is read with its parentheses, `{{ shared() }}`.

### Values inside a block

Use `@let` inside a row to name a calculation that depends on that row. Each row has its
own reactive value, including after a reorder. Use `$derived` in the script when the
calculation is shared across the component or called from script code.

```pdx
<template>
  @for (lines as line; track line.id) {
    @let total = line.price * line.quantity;
    <p>{{ line.title }} — {{ total }}</p>
  }
</template>
<script>
let lines = $signal([{ id: 1, title: 'Notebook', price: 4, quantity: 2 }]);
</script>
```

Use `@raw` for static markup you author. The browser still interprets its HTML. Keep
user text in an interpolation and bind URLs with `:href` or `:src` so the URL policy
applies. Media previews can use a blob URL. An iframe source cannot.

```pdx
<template>
  @raw { <strong>Profile</strong> }
  <a :href="profileUrl">{{ displayName }}</a>
</template>
<script>
let profileUrl = $signal('/profile');
let displayName = $signal('Ada');
</script>
```

### Block directives

```pdx
<template>
  @if (ready) { … } @else { … }
  @for (jobs as job; track job.id) { … } @empty { … }
  @switch (status) { @case ('open') { … } @default { … } }
  @await (users as list) { … } @loading { … } @error (e, retry) { … }
  @defer (viewport) { … } @placeholder { … }
  @defer (when (tab === 'sales'); prefetch idle) { … } @error (err, retry) { … }
  @hydrate (viewport) { … }
</template>
<script>
let ready = $signal(true);
let jobs = $signal([{ id: 1 }]);
let status = $signal('open');
let tab = $signal('sales');
@fetch users: 'GET /api/users';
</script>
```

`@try { … } @catch (e, retry) { … }` is an error boundary. A block right after `@try` takes its
options, each an expression: `@try { maxRetries: 3, autoRetry: true, retryDelay: 2000, onError: report,
onRecover: clear } { … }`. `onRecover` runs when the content renders again after an error, and is where
a state `onError` set is cleared. An unknown key, a key twice or a key with no value stops the compile.

`@defer` has two phases: the triggers before `;` render the block, the ones after `prefetch` only load
its code ahead of time. Triggers: `viewport`, `idle`, `idle(ms)`, `interaction`, `timer(ms)`,
`immediate`, `when (expr)` (fires once, the first time `expr` is true), joined with `|`. `hover` is
removed — write `interaction`.

`@hydrate (trigger) { … }` is for a page generated by `pdx build --ssg`: the server writes the content, and
the client takes it over when the trigger fires instead of at boot. The triggers are `@defer`'s, with no
`; prefetch`. The first click, submit or keystroke on the part takes it over at once and is run again.
On a page that is not generated, it renders as if the block were not there. `@hydrate viewport;` in a
script does the same for the whole component (a page included), without `when (…)`.

The complete set the parser knows: `if · else · for · empty · switch · case · default · await ·
loading · catch · try · error · defer · hydrate · placeholder · show · require · portal · raw ·
snippet · render`, and `slot` and `let`, which it reads only to report the alpha scoped slots as
`PDX_REMOVED_FORM`.

### Templates a component accepts: snippets

A component that draws a piece the parent decides — a row, an option, an empty state — takes a
**typed snippet**. The child declares the signature and renders it; the parent writes it inside the tag:

```html
<!-- child: app-user-list.pdx -->
<template>
  <ul>@for (items as it, i; track it.id) { <li>@render row(it, i)</li> } @empty { @render empty?.() @else { <li>Nothing yet</li> } }</ul>
</template>
<script>
@generic T extends { id: string };
@prop items: T[];
@slot row: (item: T, index: number);   // required: the parent must give it
@slot empty?: ();                      // optional: @render empty?.() draws nothing without it
</script>
```

```html
<!-- parent: in the page's template -->
<app-user-list :items="users">
  @snippet row(u, i) { <strong>{{ i + 1 }}.</strong> {{ u.name }} }
</app-user-list>
```

```ts
const users = [{ name: 'Ada' }, { name: 'Grace' }];
```

`T` is inferred from `:items` (so `u.nmae` is an error where it is written); where nothing bound tells
it, set it on the tag, `T="User"`. The library's lists, menus, pickers and the data grid take snippets
the same way, each with the arguments its reference lists (`pdx-select`'s `item(option, index)`,
`pdx-data-grid`'s `cell(row, column, value)`), typed by your items. A plain `<slot>` stays, for
children without data. The alpha forms are `PDX_REMOVED_FORM`, and `pdx migrate` rewrites them: `let:`,
the child's `<slot :x>`, the parent's `@slot(name, { … }) { }` block, and template props such as
`:item-template`.

**Whitespace at an element's edges is not rendered.** `<li> <b>x</b> </li>` is `<li><b>x</b></li>`, as
is the space after an `@if` branch's `{`; between two nodes a run of whitespace is one space.
`<pre>`, `<textarea>` and `@raw` keep theirs. A text that must start or end with a space writes
`&nbsp;` or `{{ ' ' }}`.

⚠️ **A block body must start with `{`.** `@if (x)` followed by markup is a parse error — the message
says so, with the line and column.

**`@for` rows follow their item.** With `track job.id`, a row whose object is replaced — an immutable
update, same id, new fields — keeps its DOM and shows the new values. The key is the identity, not
the content: do not put changing fields in it, that recreates the row on every update.

**Many rows at once arrive in slices.** A `@for` that appends more than 1 000 rows, or replaces the
list with one sharing no row, renders 250 in the same task and the rest in slices that yield to
input. Do not read the DOM for the last row right after the write: wait for it, or ask for every
row in the same task with `@sync`: `@for (rows as r; track r.id) @sync { … }`. That holds the page
while a large list renders, so use it only where the code after the write reads the whole list (a
measure, a print, an export); not with `@virtual`. A `@for` with `@transition` keeps a single pass
too.

**A long list is `@for … @virtual`.** `@for (posts as p; track p.id) @virtual(64) { <li>…</li> }`
renders only the rows in view; the number is the estimated row height in px, and without it the
first row is measured. A page generated on the server writes the first 40 rows;
`@virtual(64, serverRows: 60)` says how many (the only named option). The shape is fixed, and the compiler checks it (`PDX_VIRTUAL_SHAPE`):
- the `@for` is the **only** content of a **native** element — that element scrolls, so give it a
  height and `overflow: auto`;
- each row is **one** element.

Example: `<ul class="feed">@for (…) @virtual { <li>…</li> }</ul>`, and the same for
`<tbody>` with `<tr>` and `<div>` with `<div>`. No `@transition`, `@stagger`, `@mode` or `@move` on it
(`PDX_VIRTUAL_TRANSITION`). A `DataSource` works as the collection: reaching its last row calls
`loadMore()`. Find-in-page and print see only the rendered rows. Accessibility follows the
container's role:
- `aria-setsize`/`aria-posinset` under list, listbox and tree, and `aria-rowindex`/`aria-rowcount`
  under table and grid;
- arrow keys and a roving tabindex under listbox, tree and grid — a `listbox` still needs
  `aria-selected` from the template;
- a focused row that scrolls away is kept.

**`@await` waits for data, and `as` names it.** It takes an `@fetch`, a resource, `useQuery` or a
promise, and decides by the state, never by truthiness:
- `@loading` while there is no data yet; `@error` when the first load fails (or the promise
  rejects), and `retry` calls the source's `refetch()`; the body otherwise, with the `as` name bound
  to `data()` (or the promise's value), typed.
- a refresh keeps the body, and so does a refresh that **fails**: the data stays, and the body reads
  `users.error()` to say so. `@error` is only for no data at all.
- a plain value: `null`, `0` and `''` render the body; `undefined` and `false` wait. `@await (ready)`
  on a boolean is still a condition.
- a type assertion in the expression goes in its own parentheses — `@await ((x as T) as list)` —
  because the last `as` is the binding.
- a promise must be the same on every evaluation: `@await (loadUser())` makes a new one each time the
  block re-runs and never settles. Keep it in a signal, or use a resource.

```html
<template>
  @await (users as list) {
    <ul>@for (list as u; track u.id) { <li>{{ u.name }}</li> }</ul>
    @if (users.error()) { <p role="alert">Could not refresh.</p> }
  } @loading { <pdx-spinner></pdx-spinner> } @error (e, retry) {
    <p>{{ e instanceof Error ? e.message : String(e) }}</p>
    <pdx-button @click="retry()">Retry</pdx-button>
  }
</template>
<script>
interface User { id: number; name: string }
@fetch users: 'GET /api/users' as User[];
</script>
```

With timing — `minMs` is a delay, so a fast answer never flashes `@loading`; `maxMs` is a timeout:
with no result by then `@error` shows an `AwaitTimeoutError` (`e.name === 'AwaitTimeoutError'`), and
the body replaces it when the result arrives. Without `@error`, `@loading` stays. `maxMs` not greater
than `minMs` is `PDX_AWAIT_TIMING`.

```pdx
<template>
  @await (users as list) { minMs: 200, maxMs: 5000 } { <p>{{ list.length }} users</p> } @loading { <pdx-spinner></pdx-spinner> } @error (e) { <p>{{ e instanceof Error ? e.message : String(e) }}</p> }
</template>
<script>
interface User { id: number; name: string }
@fetch users: 'GET /api/users' as User[];
</script>
```

## Putting a project together

The layout of a project and its wiring: without them an agent goes reading `node_modules` first.

```
my-app/
├── index.html
├── vite.config.js
├── package.json
└── src/
    ├── main.js            imports the design CSS and the routes
    ├── app-shell.pdx      the chrome + <pdx-router-outlet>
    └── routes/*.pdx       one @page each
```

```js
// vite.config.js
import { pdx } from '@pdxui/compiler';
export default { plugins: [pdx()] };
```

```html
<!-- index.html -->
<!doctype html>
<html pdx-scheme="light">
  <head><meta charset="utf-8"><title>…</title></head>
  <body>
    <app-app-shell></app-app-shell>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>
```

```js
// src/main.js
import '@pdxui/design/base';              // tokens, layout and the @layer order, once
import '@pdxui/design/themes/neutral';    // one theme; each component brings its own CSS
import './app-shell.pdx';
import './routes/job-list.pdx';   // importing a route registers its @page
```

**No `import '@pdxui/ui'`.** The compiler imports every `pdx-*` tag it finds in a `.pdx` template,
one `@pdxui/ui/<name>` each, so the app bundles the components it uses and nothing else. The
barrel registers **all** of them. Removing it from an app of four routes takes its JavaScript from
908 to 504 KiB, with the same 36 components defined and the same text on every screen.

Import a component by hand only when no template names it — when your JavaScript creates it:

```js
import { toast } from '@pdxui/ui/toast';   // a toast is created by the call, not by a tag
```

The same goes for a `document.createElement('pdx-…')` in a plain `.js` file. A route split into
`.html` + `.js` (`<template src>`) needs nothing: the compiler reads the external template.

That app is still one 504 KiB chunk, over Vite's 500 kB warning, because it imports all its routes
up front; the rest is the app and what it uses. Component-string overrides (`setLocaleStrings`) set
**before** a component's module loads survive it.

**Nobody registers the router by hand.** A component carrying `@page` adds itself to the route table
when its module is imported; `<pdx-router-outlet>` renders the match. Importing the route files is
what makes the routes exist — a route nothing imports is a route that is not there.

**A route reads its own params with `currentParams()`** from `@pdxui/router`, inside a
`$derived` so the page follows when only the param changes (`/patients/1` → `/patients/2` reuses the
component):

```html
<template>
  <h1>Patient {{ id }}</h1>
  <a href="/patients">All patients</a>
</template>
<script>
@page '/patients/:id';
import { currentParams } from '@pdxui/router';
const id = $derived(currentParams().id);
</script>
```

The values are strings, as in the URL. `currentQuery()` and `currentPath()` sit beside it.

**A plain `<a href="/patients">` is a router navigation**, not a reload, where the browser has the
Navigation API (`'navigation' in window`, measured in Chromium): the router takes every same-origin link
click, asks `onBeforeNavigate` first, and renders the match. `target="_blank"` still opens a new tab —
that navigation belongs to the other tab. Without the Navigation API a plain `<a>` reloads the page;
`<pdx-link to="…">` and `navigate()` are router navigations in every browser. `download` is an exit
too: a same-origin `<a href="/exports/visits.csv" download>`, with or without a file name, is left to
the browser, which saves the file and keeps the page.

**The «PDX» badge in the corner is the dev devtools**, injected by `pdx()` on the dev server and never
in a build. It opens a panel with the component tree, the signals and a trace; **Ctrl+Shift+D** toggles
it from anywhere. The badge is not shown on a touch device or below 768px, where it would cover a
bottom navigation — the shortcut still works there. Turn it off with `pdx({ devtools: false })`. If
the panel says «Debug hook not found», core is not running as a dev build (the page is a production
build, or `process.env.NODE_ENV` is `production`).

`npx @pdxui/cli new project <name>` scaffolds a project to start from: `@pdxui/core`, `@pdxui/design`,
`@pdxui/router` and `@pdxui/ui` — what the compiled `.pdx` and `index.html` import by name, each
declared, so pnpm resolves them — and `@pdxui/cli`, `@pdxui/compiler` and `vite` as dev dependencies, at the CLI's own
version (vite at the range the CLI supports); the design system
imported once in `index.html`; an `AGENTS.md`. Then `npm install` and `npm run dev`.

## Things that will cost you an hour otherwise

- **Design tokens have a NAMED scale, not a numeric one.** `--pdx-space-4` is not a token: `var()`
  resolves to nothing, **the whole app loses its padding, and nothing errors**. The scales are
  `2xs xs sm md lg xl 2xl 3xl` for `--pdx-space-*` and `--pdx-text-*` (plus `--pdx-text-base`,
  `--pdx-text-display` and `--pdx-text-hero`, the figure of a result page), and `sm md lg xl full`
  for `--pdx-radius-*`. No text step is under 12px, and a literal font size fails the token lint.
- **`:disabled` sets the PROPERTY, not the attribute.** `el.hasAttribute('disabled')` is false while
  `el.disabled` is true — a check written against the attribute passes always.
- **A new `.pdx` is picked up without restarting the dev server**; the server says so
  on the console when it happens.
- **`onMount` is one-shot.** For anything reactive use `$effect`, and for a route whose params change
  without remounting use `onRouteChange` — two URLs on the same route do **not** re-create the
  component.
- **A frozen page costs no CPU** (a `keepAlive` page left, a `<component :is @keepAlive>` view
  switched away): its effects and bindings pause and each runs **once** on return if something it
  reads changed; `useQuery` polling, focus and reconnect refetch stop; `@await` `minMs`/`maxMs` and
  `@defer` `idle`/`timer(n)` keep their remaining time; no request starts, and a stale `@fetch` or
  `useQuery` refreshes on return; a dynamic `@title` is not written. Do not stop these in `onHide`.
  **A timer you start in `onMount` keeps running** — the framework cannot see it: put it in an
  `$effect` and clear it in the effect's cleanup. The cache is bounded: `<component :is @keepAlive>`
  keeps at most 10 views, the least recently shown out first, and `@keepAlive(n)` sets the maximum
  (`PDX_KEEPALIVE_MAX` for anything but a whole number of at least 1); the outlet's is `keep-alive-max`.
