---
title: Components
description: "Props, events, slots and the imperative API: the anatomy of a .pdx component."
order: 5
---

# Components

> **Formal reference:** [docs/language/components.md](https://github.com/pragmatic-design/pdxui/blob/main/docs/language/components.md) and [docs/language/script.md](https://github.com/pragmatic-design/pdxui/blob/main/docs/language/script.md) define the grammar of what this page teaches: what each construct accepts, what it generates, which diagnostic it raises.

A component is the brick you build with. In PDX a component is a `.pdx` file, and it becomes a
**standard Web Component** (an `<app-name>` custom element). That means once defined you use it
anywhere — in another `.pdx`, in plain HTML, inside React or Vue — with no adapters.

Search the [component catalogue](/components) by name or tag in the component sidebar.
To find a behavior shared across controls, open [Services and infrastructure](/infra)
or use the [service guide](/docs/composables#shared-services). For example, start at
[File Upload](/components/pdx-file-upload) and follow **Related services** to the transfer examples.

Choose a feature tab above the examples, then use an **On this page** link to share
that section. A [frozen columns example](/components/pdx-data-grid#data-grid-toolbar--sec-frozen-columns)
opens on the Toolbar tab. Expand **Source** under an example for the code. Save any
additional files beside it under the names shown, including workers and nested views.

For a runnable example, expand **Source** and choose **Open Playground**. The editor
opens the bundled example and loads its dependencies. Change the main file to update
the preview. Press **Ctrl + Space** to see suggestions at the cursor. Supporting
files are read-only. The link reopens the original example without sharing your edits.
Examples that need an application, a worker or a custom backend may only offer source.

To try settings without editing code, select the **Playground** tab on a component page.
Change a prop or the slot text, then copy the example with its setup. **Right to left** changes
the preview direction. **Host state** lets you replace the preview with an empty, loading or
error message. Returning to **Ready** mounts a new instance. These states belong to the
example's container. **Last event** shows the event name without logging the user's input.

A file has three blocks:

```pdx
<template>  <!-- what you see -->        </template>
<script>  // state and logic
</script>
<style scoped>  /* isolated styles */ </style>
```

The file name determines the tag, behind the application prefix: `user-card.pdx` → `<app-user-card>`.
The prefix is `app` unless the project names its own, `pdx({ prefix: 'shop' })` (or `prefix` in
`pdx.config.ts`). To force a different tag use `@tag 'app-other-name'`. The `pdx-` prefix belongs to the
`@pdxui/*` packages: `@tag 'pdx-…'` is an error, `PDX_TAG_RESERVED`, and `pdx migrate` renames an
alpha project's `pdx-` tags. A library component written in `.pdx` keeps its `pdx-` tag when your app
compiles it from source: `@pdxui/ui`'s switch is `<pdx-switch>` under any prefix.

A component that grows too large splits into **internal** views: each view file declares `@internal;`,
and the component that renders it imports it from the same folder (`import './month-view.pdx';`).
An internal component is never auto-imported, and a template or script of another folder that uses it
is an error, `PDX_INTERNAL_COMPONENT`: its props are its owner's business, and can change with it.

A tag the component loads itself, only when it needs it, is declared **`@lazy`**: `@lazy pdx-icon;`
lets the template render `<pdx-icon>` (a server render writes it too, its props given on hydration) while
the compiler leaves it out of the component's imports, and an effect in the script loads it the first
time it is drawn. A segmented control of labels never loads the icons this way.

A library component can leave a part of itself out of its module in the same way, and your markup
says when the page needs it at once. `<pdx-date-picker>` loads its calendar when its panel is first
opened; `<pdx-date-picker inline>` draws the calendar as content, so the compiler imports it with the
picker and it is there when the page paints. The same holds for `mode="datetime"` or `show-time` and the
time picker. An attribute bound to a value the compiler cannot read (`:inline="wide"`) imports nothing,
and the component loads the part itself: it works either way, a written attribute only makes it arrive
in time. A component package lists these in a `parts.json` beside its manifest.

Each block is optional — a `.pdx` with just a `<template>` is a valid component — and one
`<template>` and one `<script>` is the limit. **`<style>` you may write more than once**, which is how
a component ships its own scoped CSS *and* the page-level CSS it owns. The next section says what the
two words after the block names actually do; if you want to start writing,
[skip to `@prop`](#prop-the-data-a-component-receives) and come back.

## The three blocks, precisely

### `<template>` — the markup

Everything inside is [template syntax](/docs/template): bindings, `@if`, `@for`, slots. The component
renders into **light DOM** by default: its elements are ordinary children of `<app-user-card>` in the
page, visible to `querySelector`, stylable by the page, inspectable in devtools.

`<template shadow>` opts into Shadow DOM instead — the markup goes into a shadow root and the page's
CSS can no longer reach it. That isolation is the point, and it changes what the file's own styles
mean: the component's CSS is put **inside the root**, as one stylesheet shared by every instance, and
the selectors are not rewritten. Under `shadow` the root *is* the scope, so `scoped` makes no
difference there — nothing can reach in from outside either way.

The trade is the one Shadow DOM always asks for, and it is worth saying out loud: the design system's
stylesheet does not reach in either. A shadow component styles itself, or imports what it needs inside
its own block. Light DOM is the default because most components want the theme.

### `<script>` — the logic

The script has one grammar. What the compiler reads are the **runes** — `@prop`, `@event`, `$signal`,
`$derived`, `@expose` — and every top-level name the script declares reaches the template, whatever
else the script contains:

```pdx
<script>
@prop start: number = 0;
let count = $signal(start);
</script>
```

`<script setup>` compiles the same: `setup` has no meaning, and the compiler says so as an info,
`PDX_SETUP_REDUNDANT`. The pre-rune syntax — `defineProps`, `defineEmits`, a top-level
`return { … }` — and `@mixin` are removed: each is `PDX_REMOVED_FORM`. `pdx migrate` rewrites
`defineProps` to `@prop`, `defineEmits` and its calls to `@event`, drops the `return`, and lists what
it cannot convert.

The script is **TypeScript**: annotations, `as`, generics (`$signal<User | null>(null)`), `import type`,
`interface` and `type` are checked by the editor and erased by the compiler, which replaces them with
spaces so every line and column of the module stays where you wrote it. TypeScript that does something
at runtime — an `enum`, a `namespace`, a constructor parameter property, `import x = require()` — has
nothing to erase it to and stops the compile (`PDX_TS_UNSUPPORTED`): write it as JavaScript.
`<script lang="js">` opts out, and the script is compiled as written.

A component's module can give values besides the component by re-exporting another module:
`export { TAX } from './tax';` or `export * from './tax';` is emitted beside its imports, and the
generated `.d.ts` re-exports it. Exporting a value the script itself makes (`export const TAX = …`) is
`PDX_SCRIPT_EXPORT`: everything the script declares belongs to the component's instance.

A script can also live in its own file, which is useful when the logic outgrows the markup:

```pdx
<script src="./user-card.logic.ts" />
```

The other two blocks take one too: `<template src="./user-card.html" />` and
`<style scoped src="./user-card.css" />`. The compiler reads the file as if its contents were inline,
so bindings, form wiring and scoping work unchanged. That is how a component that is genuinely one
component, but long, becomes three files instead of three components ([Component
Design](/docs/component-design)).

### `<style scoped>` — the styles

Without `scoped`, the CSS is injected into `document.head` **verbatim**: it is global, exactly as if you
had written a stylesheet. That is a real option — a component that deliberately sets page-level CSS — not
an oversight. And the two go together in one file, which is the reason more than one `<style>` block is
allowed:

```pdx
<style scoped>
  .row { display: flex; gap: 8px; }        /* this component's own chrome */
</style>

<style>
  .v-item { position: absolute; left: 0; }  /* rows this component creates imperatively,
                                               which carry no scope attribute */
</style>
```

Each block becomes its own `<style>` element, so one does not overwrite the other on a hot reload.

> **In a build, the CSS leaves the JavaScript.** What is written above is the **dev** path: the block
> is a string inside the module and lands in `document.head` when the module is evaluated, which is
> what makes editing a style block feel instant. `pdx build` emits an *import* of the block instead,
> and the bundler extracts it into a stylesheet like any other — so a route's CSS is a `.css` file
> the browser fetches in parallel, not a string its JavaScript chunk has to parse first. You write
> the same block either way; only where it travels changes.

With `scoped`, the compiler puts an attribute on the host element and wraps the block in a CSS
`@scope` that starts at the host and **stops at the child components you render**:

```css
/* you write */          .title { font-weight: 600; }
/* the browser gets */   @scope ([data-pdx-a1b2c3]) to ([data-pdx-root] > *) {
                           :scope .title { font-weight: 600; }
                         }
```

When your template writes content inside a child's tag, the scope gets a second root for it,
`[data-pdx-a1b2c3-in]`, and each selector a second form that matches that content itself.

Every component host carries `data-pdx-root`, so the scope ends where a child begins. What follows:

- A rule styles **your own elements** — the ones your template writes, and the ones your script
  creates inside them. `.title` here does not reach the `.title` inside a `<pdx-badge>` you placed:
  style a child through its parts (`[data-part]`), its states (`:state()`) and its tokens.
- Content **you write inside a child's tag** stays yours: the compiler marks it (`data-pdx-…-in`), so
  your rules still reach it after the child projects it into its own subtree.
- Use `:scope { display: block; }` for a host that wraps a page or a table. Custom elements start as inline boxes. A block host gives the page a single layout box and keeps its height measurable. Leave inline components such as badges inline.
- A rule weighs what `[data-pdx-a1b2c3] .title` weighed, so it beats a global `.title` as before.
- **`@keyframes` names are not scoped**, and cannot be: a keyframe name is not a selector. Two components
  that both define `@keyframes fade` will collide, so prefix them.

`pdx({ target: 'baseline-2024' })`, for browsers without `@scope`, keeps the older ancestor form,
`[data-pdx-a1b2c3] .title`, which also reaches into child components. `pdx migrate` flags a scoped
selector that relied on reaching inside a child.

`scoped` is also not protection *from* the outside: the page's CSS, and an enclosing component's scoped
CSS, both reach your elements. If you need real isolation, that is what `<template shadow>` is for.

Two extras live in this block, both resolved at compile time with no runtime cost:

```pdx
<template><div class="bar"></div></template>
<script>
let pct = $signal(42);
</script>
<style scoped>
.bar {
  width: calc(bind(pct) * 1%);         /* → var(--pdx-a1b2c3-pct), updated when pct changes */
  font-size: responsive(16px, 64px);   /* → clamp(16px, calc(…), 64px) */
}
</style>
```

`bind(name)` is the bridge from a signal to CSS: the compiler emits a custom property and keeps it in
sync, so the stylesheet stays static and the browser does the work. The value is written as it is, with
no unit: a number becomes a length through `calc(… * 1%)` or `calc(… * 1px)`. `responsive(min, max)` becomes a
`clamp()` — see [Responsive](/docs/device).

And like the script, the styles can live in their own file:

```pdx
<style scoped src="./user-card.css" />
```

Let's build a `user-card` layer by layer, introducing one feature at a time.

## @prop — the data a component receives

A component almost always needs data from the outside. You declare it with `@prop`:

```pdx
@prop name: string = 'Anonymous';
@prop role: string = '';
@prop verified: boolean = false;
```

What the compiler generates from each: a signal for the prop, **sync with the HTML attribute**, and
the type. You read them in the template as normal values:

```pdx
<template>
  <div class="card">
    <strong>{{ name }}</strong>
    @if (verified) { <span class="badge">✓</span> }
    <span class="role">{{ role }}</span>
  </div>
</template>
<script>
@prop name: string = 'Anonymous';
@prop role: string = '';
@prop verified: boolean = false;
</script>
```

From the outside: `<app-user-card name="Ada" role="Engineer" verified>`.

**Required, defaulted, optional.** The rule is TypeScript's. A prop with no default is
**required**: a parent that uses the component without it — no attribute, no binding — does not
compile, `PDX_PROP_REQUIRED`, at the tag. A default makes it optional; so does `?`, and then a prop
that is absent holds its type's empty value (`''`, `0`, `false`, `[]`, `null`):

```pdx
@prop userId: string;          // required: <app-user-card> without user-id is an error
@prop label: string = 'Owner'; // optional, with a default
@prop hint?: string;           // optional
```

Code written before required props existed meant "optional" by a `@prop` with no default:
`pdx migrate` adds the `?` that keeps it so.

**A prop that names an icon.** `@prop(icon) emptyIcon: string = 'inbox';` is a prop like any other,
marked as holding an icon's name. A component published with one tells the compiler so, and a page
that writes `<pdx-list empty-icon="trash">` gets the `trash` icon imported, as `<pdx-icon
name="trash">` does. `icon` is the one option.

**Gotcha about types.** `string`/`number`/`boolean` props reflect as HTML **attributes** (so you set
them with `name="..."`). `Object`/`Array`/`Function` props can't live in an attribute: they're passed
as **properties**, i.e. with the `:items="list"` binding from another PDX template. A
`<pdx-list items="[...]">` as a string **won't** work; you need `:items`.

## @model — a value the parent binds both ways

A prop belongs to the parent: the component reads it and does not write it. When the component
*edits* a value its parent owns — a field, a picker, a stepper — declare it with `@model` instead:

```pdx
<template>
  <input ::value="value" />
  <button @click="clear()">Clear</button>
</template>

<script>
@model value: string = '';
function clear() { value = ''; }
</script>
```

A model is a prop — the same attribute, property and type — that the component may assign.
Assigning it (here, the inner input through `::value`, and `clear()`) sets it and dispatches
`value-change` with `{ value }`; the event does not bubble. The parent binds it with `::`:

```pdx
<template>
  <app-name-field ::value="name"></app-name-field>
  <p>Hello, {{ name }}</p>
</template>

<script>
let name = $signal('Ada');
</script>
```

The event is the model's name in kebab-case: `@model selectedId` dispatches `selected-id-change`, and
a parent that wants to listen without binding writes `@selected-id-change="…"`. `::x` on a prop the
child does not declare `@model x` is an error, `PDX_TWO_WAY_NOT_MODEL`: nothing would bring the value
back.

### `{ form }` — the model is what a native form submits

A component a native `<form>` should submit declares its model `{ form }`:

```pdx
<template>
  <input ::value="value" :disabled="disabled" />
</template>

<script>
@model value: string = '' { form };
@prop required: boolean = false;
@prop disabled: boolean = false;
</script>
```

`<app-name-field name="first">` inside a `<form>` is then in its `FormData` as `first`, with the
model's value: a string as is, a number as its string, a boolean as a checkbox does (the component's
`value`, or `on`, when true; nothing when false), an array as one entry per item, a `File` as the file,
`null` as nothing. `form.reset()` puts the model back to the value it mounted with — through the model,
so the parent's `::value` follows. The component's own `required` and `error` props, when it has them,
are its validity: `form.checkValidity()` is false while a required model is empty (`null`, `''`,
`false`, an empty array — what a native required control counts as empty, with the browser's message)
or the error is set. A disabled `<fieldset>` sets its `disabled` prop. Leave the inner `<input>` without a `name`: the
host is what the form reads. In TypeScript: `models: { value: model<string>('', { form: true }) }`.
Either way the model carries core's `wireFormModel`, which `component()` calls once the props exist;
you never call it yourself, and a component without `{ form }` does not load it.

When what the form should receive is not the model as it is — a number clamped into its range, the
selection of a group — say so on the model: `@model value: string | null = null { form: () => value ?? '' };`
submits an empty entry while the model is `null`. The value goes through the same rules, and reset,
restore and `required` stay on the model. A TypeScript component says it in its setup,
`ctx.formValue(() => clamped())`. A control placed inside another
one that has a form model, as a `pdx-checkbox` inside a `pdx-checkbox-group`, is part of it: the group
resets, and the checkbox follows the group instead of resetting itself.

A component whose value is missing by a rule of its own says when, with `missing`: an object, which
the empty rule above never calls missing, is missing while the expression is true —
`@model value: Money | null = null { form, missing: () => value?.amount == null };`. `required` still
decides whether missing is an error, and `error` still wins. In TypeScript, `ctx.formMissing(() => …)`.

A component with a `maxlength` prop says how long its value is with `length`, when that is not the
string's length — a rich text counts its text, not its markup:
`@model value: string = '' { form, length: () => getCharacterCount() };`. The validity is `tooLong`
while the length is over `maxlength` (`0` is no limit), with the `validation.maxLength` message;
`error` still wins, and it comes before `required`. In TypeScript, `ctx.formLength(() => …)`.

### `{ attribute }` — how the attribute is read

A model's type also says how its attribute is read: `string` as a string, `number` as a number,
`boolean` as a boolean, anything else as JSON. A select's value is one string from the attribute and
an array in multiple mode, and `string | string[] | null` alone would read `value="1"` as the number 1.
Say how the attribute is read, and keep the type true:

```pdx
<template>
  <p>{{ Array.isArray(value) ? value.join(', ') : value }}</p>
</template>

<script>
@model value: string | string[] | null = null { attribute: string };
</script>
```

The reading is `string`, `number`, `boolean` or `json`, beside `form` and comma-separated:
`{ attribute: string, form }`. A union like that with no option is `PDX_MODEL_ATTRIBUTE_AMBIGUOUS`. In
TypeScript: `model<string | string[] | null>(null, { type: String })`.

A `@prop` takes the same option, alone: `@prop columns: number | 'auto' = 3 { attribute: string };`
reads `columns="2"` as the string `'2'` and keeps `number | 'auto'` as the type. Without it such a prop
does not observe its attribute, `PDX_PROP_ATTRIBUTE_AMBIGUOUS`. In TypeScript: `prop(3, { type: String })`.

A public name no script can read, a reserved word such as a label's `for`, is read by an alias:
`@prop for as htmlFor: string = '';`. The attribute and the property are `for`; the script and the
template read `htmlFor`. Without `as` it is `PDX_PROP_NAME_RESERVED`.

## @event — what a component communicates

A component shouldn't know *what* the parent does when something happens: it just **emits an event**.
You declare it with `@event`:

```pdx
@event selected: { id: string };

function pick(id: string) { selected({ id }); }
```

The compiler generates the `selected(payload)` function and the dispatch of a typed `CustomEvent`.
That function is the only way to dispatch: there is no `$emit`. The consumer listens on the
component, like any DOM event:

```pdx
<template>
  <app-user-card @selected="onSelect" />
</template>
<script>
function onSelect(event: CustomEvent) { console.log(event.detail); }
</script>
```

**The event stays on the component.** It does not bubble, so a `<section @selected>` around the card
hears nothing — and an event named `change` or `close` is never confused, further up, with the
native one of an input inside. When ancestors do need to hear it, say so:

```pdx
@event(bubbles) selected: { id: string };   // bubbles, and crosses shadow roots
```

An event a listener can **refuse** is `cancelable`: its function returns `false` when a listener
called `preventDefault()`, so the component asks before it acts —

```pdx
@event(cancelable) 'before-archive': { id: string };
@event archived: { id: string };

function archive() {
  if (!beforeArchive({ id: 'a1' })) return;   // a listener said no
  archived({ id: 'a1' });
}
```

The parent refuses with `@before-archive="e => e.preventDefault()"`. The two options combine,
`@event(bubbles, cancelable)`. In TypeScript, `events: { 'before-archive': event({ cancelable: true }) }`.

The library's components follow the same rule: `value-change` stays on the `<pdx-input>` that sent
it. `pdx migrate` writes `(bubbles)` on the `@event`s of an alpha project, which keeps what they did;
`PDX_EVENT_BUBBLES_UNUSED` then lists the ones nothing hears above the component.

The library's event names: a model's change is `<name>-change` (`value-change`, `open-change`);
the newest components name the rest plainly, `before-*` for the ones a listener can refuse
(`pdx-scheduler`'s `before-move` and `event-open`, `pdx-kanban`'s `move`); the others keep a `pdx-`
prefix (`pdx-select`, `pdx-clear`). Each component's page lists its events. For your own app
components, pick meaningful names. A plain `@event` name is a JavaScript identifier, since it is also
the function that emits it. A name with hyphens is written in quotes, and its function is the
camelCase of it:

```pdx
@event 'open-change': { value: boolean };   // a parent listens with @open-change; openChange({ value: true }) sends it
```

### Live and committed: `value-change` and `change`

A text field of the library announces its value live: `value-change` on every keystroke. Its
**commit**, on blur or Enter, is the inner input's native `change`, which bubbles to the host; a
field that commits a value no typing produced — `pdx-number-input`'s stepper, a clear button —
dispatches that `change` itself. So a field that saves when the user is done listens to `change`
and reads the host:

```pdx
<template>
  <pdx-input ::value="name" @change="e => save(e.currentTarget.value)" />
</template>
<script>
let name = $signal('');
function save(value: string) { localStorage.setItem('name', value); }
</script>
```

`::value.lazy="name"` writes the signal on that `change` instead of on every keystroke.
`pdx-color-picker` and `pdx-mention` commit the same way.

## Slots — content decided by the parent

Sometimes it isn't the component that knows what to show inside it, but whoever uses it. **Slots**
are "holes" the parent fills:

```pdx
<template>
  <div class="card">
    <header><slot name="header"></slot></header>
    <slot></slot>                <!-- default slot -->
    <footer><slot name="footer"></slot></footer>
  </div>
</template>
```

Usage:

```pdx
<app-user-card>
  <h3 slot="header">Ada Lovelace</h3>
  <p>First programmer.</p>
  <button slot="footer">Contact</button>
</app-user-card>
```

### Keeping part of the content out until it is needed

In the script, before the slots place them, the children the parent wrote are out of the page:
`lightChildren(el)`, from `@pdxui/core`, returns them. A component that should not mount part of
that content yet (the panels of tabs that are not open, say) moves the content of a child into a
fragment there, and puts it back when it is wanted; the components in it mount only then. The child
itself is still projected, so move what is inside it, not the child. `pdx-tabs`' `mount="lazy"` is
built this way.

```ts
import { lightChildren } from '@pdxui/core';
const later = document.createDocumentFragment();
const panel = lightChildren(el).find((n) => n instanceof Element && n.matches('[data-later]'));
if (panel) later.append(...panel.childNodes); // back with panel.append(later)
```

### Typed snippets (a template the component calls with data)

When the component has the data but the parent decides *how* to show it (think of a list that lets
you customize the row), the component declares a **snippet**: a template, with a signature, that the
parent provides and the component renders where it wants, with the values it chooses.

```pdx
<!-- app-user-list.pdx -->
<template>
  <ul>
    @for (items as it, i; track it.name) {
      <li>@render row(it, i)</li>
    }
  </ul>
  @render empty?.() @else { <p>No users.</p> }
</template>

<script>
@prop items: { name: string }[] = [];
@slot row: (item: { name: string }, index: number);
@slot empty?: ();
</script>
```

The parent writes it inside the component's tag, naming the parameters:

```pdx
<template>
  <app-user-list :items="users">
    @snippet row(u, i) { <span>{{ i + 1 }}. {{ u.name }}</span> }
  </app-user-list>
</template>
<script>
const users = [{ id: 1, name: 'Ada' }];
</script>
```

A snippet is a function the component calls, not content projected into it: one rendered inside an
`@if` that becomes true later renders like anything else. `@slot row: (…);` without `?` must be given
— a use without it is `PDX_SLOT_REQUIRED`; `@slot empty?: ();` is optional, and `@render empty?.()`
renders nothing, or its `@else` block, when the parent gives none. Outside PDX, a snippet is a property
of the element: `list.row = (item, i) => node`. `@render` compiles to core's `renderSnippet()`, which
renders the function again when the parent gives another one or an argument changes.

A `@snippet` in the component's own `<script>` is a template it renders with `@render` too:
`@snippet badge(n: number) { <b>{{ n }}</b> }`.

A list that works for any item says so with a type parameter. With `@generic T extends { id: string };`,
`@prop items: T[];` and `@slot row: (item: T, index: number);`, the editor knows that `u` in the
parent's `@snippet row(u, i)` is an element of whatever `:items` was given — `u.nmae` on a `User` is an
error where it is written. Where nothing bound tells it, set it on the tag: `<app-user-list T="User">`.

The library's menus and pickers take snippets the same way (#491), each with the arguments its
reference lists: `pdx-select`'s `item(option, index)` and `selected(option)`, `pdx-autocomplete`'s
`option(option, index, highlighted)`, `pdx-cascader`'s `option(node, level, selected)`,
`pdx-tree-select`'s `node(node, level, expanded)`, `pdx-command`'s `item(item, index, active)`, and
`item(item)` for `pdx-menu`, `pdx-dropdown-menu` and `pdx-context-menu`:

```pdx
<template>
  <pdx-select :options="countries" ::value="country">
    @snippet item(o, i) { <span>{{ o.label }}</span> <small>{{ o.value }}</small> }
  </pdx-select>
</template>
<script>
const countries = [{ label: 'Italy', value: 'IT' }, { label: 'France', value: 'FR' }];
let country = $signal('IT');
</script>
```

So do the lists and the navigation (#595): `pdx-list`'s `item(item, index)` and `empty()`,
`pdx-sortable-list`'s `item(item, index)`, `pdx-description-list`'s `value(item, index)`,
`pdx-timeline`'s `content(item, index)`, `pdx-tree`'s `node(node, level, expanded)`,
`pdx-breadcrumb`'s `item(item, index, isLast)`, and `pdx-nav-menu`'s `item(item, level, expanded,
active)`. Two alpha slots shared their name with a prop, so their snippets are named apart and the
prop stays what it was: `pdx-pagination`'s `page` slot is the snippet `item(page, active)`, and
`pdx-nav-menu`'s `actions` slot is `itemActions(item, level, active)`. And so do the remaining
inputs and media (#596): `pdx-carousel`'s `slide(slide, index, active)`, `pdx-field-list`'s
`row(item, index, remove)` — `remove()` deletes that row —, `pdx-file-upload`'s `file(file, status,
progress)`, `pdx-mention`'s `suggestion(item, index, active)` and `pdx-tag-input`'s `tag(tag, index)`.

`pdx-data-grid` takes one snippet for every column (#597), since a snippet's name cannot carry a
field the way the alpha `col:price` slot did: `cell(row, column, value)` and `header(column)`, which
switch on `column.field`, and `detail(row)`. A column the snippet draws nothing for — no element, no
text — is drawn by the grid as usual, so a page writes only the columns it changes; `value` is what the
grid would show, a computed column's included. A command column the snippet draws nothing for keeps
its Edit and Delete buttons.

The grid's other templates are snippets too (#673). `editCell(row, column, value, form)` draws the
editor of the cell being edited; Enter, Tab and a click outside commit the value of its first control,
as with the grid's own editor, and `form` is null, since only a row edit has one.
`filter(column)` draws a column's input in the filter row, `filterPopover(column, apply, clear)` a
column's filter popover: `apply()` applies the grid's filters and closes it, `clear()` drops the
column's filter and closes it. The three draw nothing for a column to leave it the grid's.
`toolbarStart(grid)` and `toolbarEnd(grid)` draw at the two ends of the toolbar, with `grid` the
grid's `DataGrid`, and `empty()` replaces the empty state.

```pdx
<template>
  <pdx-data-grid :columns="columns" :data="orders">
    @snippet cell(row, column) {
      @if (column.field === 'customer') { <a :href="'/customers/' + row.customerId">{{ row.customer }}</a> }
    }
  </pdx-data-grid>
</template>
<script>
const columns = [{ field: 'customer', label: 'Customer' }];
const orders = [{ id: 1, customerId: 7, customer: 'Ada' }];
</script>
```

```pdx
<template>
  <pdx-pagination :total="total" :page-size="20" :page="page">
    @snippet item(p, active) { <b :class="{ current: active }">{{ p }}</b> }
  </pdx-pagination>
</template>
<script>
const total = 120;
let page = $signal(1);
</script>
```

A snippet's parameter is the **app's own item** (#651): the library's lists, menus, trees and the data
grid are generic over what `:items` (or `:data`, `:options`) is given, so in
`@snippet item(it) { {{ it.lable }} }` the misspelt field is an error where it is written, and a field
your items carry reads with its type. A menu or a tree also types its snippet over an item's children,
and leaves out the entries it draws itself: write a header's or a separator's `type` as a literal —
`{ key: 's1', type: 'separator' as const }` — and it is not part of the snippet's type.

A component written in TypeScript reads the parent's template with core's `declaredSnippet(ctx,
name, args)`: the snippet when the parent gave one, called with the arguments `args` takes from the
scope, and nothing otherwise (#492); every component of the library reads its snippets with it. To
make its own snippets generic in the same way, its descriptor declares the type parameter and the
prop it is inferred from: `generics: { T: { extends: '{ id: string }', from: 'items' } }`.

### Scoped slots, removed

The alpha passed data to a slot with `<slot :row="item">` in the child and `<slot let:row>` or
`@slot(row, { row }) { … }` in the parent. Typed snippets replace them, and they are removed (#492):
each is the error `PDX_REMOVED_FORM`, and so are the object form `@slot row: { row: User };` and a
template prop such as `:item-template`. `pdx migrate` rewrites them — the parent's fill to a
`@snippet` with the child's parameters, the child's outlet to `@render row?.(item) @else { … }` with
an optional `@slot row?: (row: User);`. Core's `snippetOrSlot`, `renderSlot` and `slotCarrier` and the
context's `ctx.slot()` are gone with them.

## @expose — an imperative API, when you need it

90% of the time props and events are enough. But some components have actions that aren't "data":
opening a dialog, focusing. For those you expose methods on the element with `@expose`:

```pdx
@expose open, close;

let isOpen = $signal(false);
function open() { isOpen = true; }
function close() { isOpen = false; }
```

From the parent, with a reference to the element: `dialogRef.open()`. Use it sparingly: if you can
get the same result with a prop (`:open="..."`), prefer the prop — it's more declarative.

Exposing a `$signal` or a `$derived` puts its **value** on the element: `@expose isOpen` lets the
parent read `dialogRef.isOpen`, and write `dialogRef.isOpen = true`. A `$derived` is read-only.

A value the parent only asks for now and then needs no signal: `@expose get isEmpty` over
`function isEmpty() { … }` is a read-only property that calls the function when it is read. It is not
reactive, and costs nothing at mount, where a `$derived` costs a signal and a computed per instance.

## @part — named, public parts

A component's inner elements are its own business, except the ones it names. `@part` declares them,
and `data-part="…"` marks the elements each one names:

```pdx
<template>
  <button data-part="trigger" @click="open = !open">Menu</button>
  @if (open) { <div data-part="popup"><slot></slot></div> }
</template>

<script>
@part trigger, popup;
let open = $signal(false);
function close() { open = false; trigger?.focus(); }
</script>
```

The page or a theme styles a part by its name, `my-menu [data-part="popup"] { … }`, instead of an
internal class that may be renamed; parts, `:state()` and the component's tokens are what is public.
In the script the name is the element (`null` while it is not rendered), so it needs no `:ref`. A
part nothing reads costs nothing at mount: the compiler gives a ref only to the parts the script or a
template expression names.

A part is every element that carries it, as the platform's `part` attribute is. When the template can
render more than one at once — every row of an `@for`, two siblings, an element beside the rows — the
name is the array of the rendered elements, in document order:

```pdx
<template>
  <ul>
    @for (items as item; track item.id) { <li data-part="option">{{ item.label }}</li> }
    @if (creating) { <li data-part="option">Create “{{ query }}”</li> }
  </ul>
</template>

<script>
@part option;
let items = $signal([]);
let creating = $signal(false);
let query = $signal('');
function focusFirst() { option[0]?.focus(); }
</script>
```

The compiled template adds each element through core's `bindParts`: it is in the array as soon as it
renders, `onMount` included, and the array is put back in document order in a microtask. A row that
only moves keeps its place in the array until an element comes or goes. On alternative branches of one
`@if` / `@else` chain at most one renders, and the name stays that element or `null`. A declared part on no element is `PDX_PART_MISSING`, and a `data-part` with no
`@part` is `PDX_PART_UNDECLARED`. When the part's name is already a prop, a model, a function or a
constant of the script, that declaration keeps its meaning: a `label` part beside a `label` prop
leaves `label` the text, and the element is reached with a `:ref` on it. A part named like a prop or a
model is styled and nothing more, and the compiler says nothing; one named like a function or a
constant, with no `:ref`, is `PDX_PART_NAME_TAKEN`, info. A
`$signal` of the part's name receives the element. A TypeScript component lists them as `parts: ['trigger', 'popup']`,
and the manifest lists a component's parts.

A part can sit on elements the template does not draw: ones the script builds, or the page's own
markup the component marks, as a wizard marks each of its step panels. `@part(external) panel;`
declares it. It is listed with the other parts and has no element in the script; the script writes it
with the name as a literal, `el.setAttribute('data-part', 'panel')` or `el.dataset.part = 'panel'`.
With no such write, it is `PDX_PART_EXTERNAL_UNWRITTEN`; with `data-part="panel"` in the template,
`PDX_PART_EXTERNAL_DRAWN`.

## @host — the component's own element

In a web component the element on the page **is** the component. Its role, its ARIA state and a
listener for its keys go on it, declared in the script with the same attribute syntax as an element in
the template:

```pdx
@prop label: string = 'Choose';
let open = $signal(false);
@host { role="combobox" :aria-expanded="open ? 'true' : 'false'" @keydown.enter="open = !open" }
```

A static attribute (`role="combobox"`) is set when the element connects, **unless the page already
set it**: `<my-combo role="listbox">` keeps its `listbox`. A bound one (`:aria-expanded`) follows what
it reads; `null`, `undefined` and `false` remove it. `:class` and `:style` work as in the template and
keep the page's own: `:class="{ 'is-vertical': vertical }"` toggles that class and leaves
`<my-group class="toolbar">`'s `toolbar`, and `:style="{ width: w }"` sets `width` and leaves the
rest of the inline style. A listener (`@keydown.enter`) takes the same forms
and modifiers as in the template, and is removed when the element leaves the page. `::x`, `data-part`
and a generic argument mean nothing on a host and are `PDX_HOST_INVALID_ATTRIBUTE`. A TypeScript
component declares the same thing in its descriptor:
`host: { role: 'combobox', ':aria-expanded': (ctx) => ctx.open(), '@keydown.enter': (ctx, e) => … }`,
with `:class` and `:style` wrapped in core's `hostClass(…)` and `hostStyle(…)`, as a compiled `@host`
writes them: a component that binds neither does not carry their code.

When the script needs the element itself — its `id` for a `<label for>`, its size, a place to anchor a
popup — give it a name. The name is the element, from the first line of the script and in the template:

```pdx
@host el { role="combobox" }   // or @host el; with no attributes
const wide = $derived(() => el.offsetWidth > 320);
function focusMe() { el.focus(); }
```

A form component (a `@model` with `{ form }`) finds the `<label>`s that name it in `el.labels`: the
page's `<label for="email">` for `<my-field id="email">`, read from the element's form association,
so the component never searches the document for it. `el.labels[0]` is the first, and the list is
empty when no label points at the element. A component that is not a form component has no `labels`,
`form` or validity, as a native element that is not a form control has none.

## @state — a visual state of the host

Open, selected, invalid, loading: a state the outside styles. Declare it with the condition it is on
for, and the element carries it as one of the platform's custom states, which CSS matches with
`:state(name)`:

```pdx
let open = $signal(false);
@state expanded = open;
```

```css
/* In a theme or the page: the menu while it is open. */
my-menu:state(expanded) button { font-weight: 600; }
```

The compiler keeps the state in sync with the expression, so there is no class to toggle and no
attribute to name. The expression has to be a boolean: `@state count = 0;` is `PDX_STATE_NOT_BOOLEAN`
(reactive data is a `$signal`).

A state an event, a timer or an observer writes is declared with no condition, and the script sets
it by assignment:

```pdx
@state shown;
function arm(delay: number) { setTimeout(() => { shown = true; }, delay); }
```

`shown = true` sets the state, as `ctx.state('shown', true)` would: there is no signal behind it, so
a mount pays nothing until it is set. Such a state is only written — reading it is
`PDX_STATE_READ` — and CSS reads it with `:state(shown)`. A hyphenated state is set by its
camelCase, `@state at-top;` by `atTop = on`, and `as` names it when the script already uses the
name: `@state blocked as held;` beside `@prop blocked` is set by `held = on`. A TypeScript component declares `states: ['expanded']` in its
descriptor and sets one with `ctx.state('expanded', true)`. The manifest lists a component's states as
`cssStates`. Inside the component's own `<style scoped>` the host is not reachable yet, so `:state()`
is written from a theme or the page.

## A component carries the features it declares

`@expose`, `@host`, a form model and a `<slot>` are features of the definition, and the code that
implements them ships only with a component that declares them. A compiled `.pdx` is defined with core's
`defineComponent(tag, descriptor, features)`, naming the features its declarations use: a component
with an `@expose` passes `{ expose: exposeOnElement }`, one with `@host` or `@variants` (whose axes
are reflected on the host) passes `{ host: bindHost }`, and one with a `@model` `{ form }` passes
`{ form: FormPdxElement }`, the class a form-associated component extends, with its ElementInternals
and the platform's form API; one whose template renders a `<slot>` passes
`{ projection: slotProjection }`, which places the host's children there; one with none passes
nothing. An app none of whose components exposes anything does not carry `exposeOnElement`, one with
no host bindings does not carry `bindHost`, one with no form component does not carry the form API,
and one with no `<slot>` does not carry slot projection. A component with no `<slot>` still takes its
children out of the host when it mounts, as one always has.

A block written among a component's children — an `@if`, `@for`, `@switch`, `@await` or `@defer` — is
projected as one unit, into the slot its first element names (#1957): an `@if (editing) { <button
slot="actions"> }` inside a `<pdx-page-header>` draws its button in the `actions` slot whenever it
opens, also when it was closed at mount, and a block holding only text goes to the default slot. The
compiler hands such a block to core's `slotted(block)`, and only there: an app that writes no block
among a component's children does not carry it. A block whose slot the component does not render is
drawn nowhere, as a plain child for that slot is.

A component written in TypeScript is defined with `component(tag, descriptor)`, which is
`defineComponent` with every feature, so a hand-written descriptor never names one. `defineComponent`
given a `host` or variant axes without `{ host: bindHost }` throws in development, as it does for a
form-associated descriptor without `{ form: FormPdxElement }`; a render with a `<slot>` and no
projection is reported when it mounts. A class that extends `PdxElement` by hand declares
`static slotProjection = slotProjection` to project its children.

## Play and trim a video

Use [Video Player](/components/pdx-video-player) for product tours, lessons or
reviewing a recording. The poster can load immediately. No video element or
media request is created until playback, a seek or an explicit `load()`.
Browse the transcript before deciding to download the video.

```pdx
<template>
  <pdx-video-player label="Orbits" src="/demo-images/orbit.webm"
    poster="/demo-images/orbit.webp" :cues="cues"></pdx-video-player>
</template>

<script>
const cues = [
  { start: 0, end: 6, text: 'Three moons circle a blue planet.' },
  { start: 6, end: 12, text: 'The violet moon moves into the foreground.' },
];
</script>
```

Replace the example URLs with your own media. For a local file bind `:file`
to a File or Blob. The player releases the URL it creates when the source
changes or the player disconnects. Your app retains ownership of a URL
you pass through `src`. The two inputs are alternatives, with `file` taking
precedence. Browser codec support determines which recordings play. For
reliable seeking, serve remote recordings with HTTP byte-range support.
Check that a range request returns 206 and a matching Content-Range.

Use seconds for cue times. The same plain text becomes a native caption
track and a searchable transcript in the page. A transcript button plays
from its start. Include speech, meaningful sounds and visual information.
With a player button focused, K toggles playback, Left and Right skip five
seconds, C toggles captions, M toggles mute and F requests full screen.
Native controls keep their own keyboard behaviour. Handle `pdx-video-error`
for blocked playback, an unsupported source or unavailable full screen.

[Video Editor](/components/pdx-video-editor) adds two handles, precise time
fields, a playhead, mark in and mark out, preview, reset, undo and redo.
Use **Load timeline** to trim without starting playback, or start with Play.

```pdx
<template>
  <pdx-video-editor label="Highlight" src="/demo-images/orbit.webm"
    poster="/demo-images/orbit.webp" ::value="cut"></pdx-video-editor>
  <output>{{ cut ? cut.start + ' – ' + cut.end + ' s' : 'Full video' }}</output>
</template>

<script>
let cut = $signal<{ start: number; end: number } | null>({ start: 2, end: 6 });
</script>
```

Persist the interval alongside a stable asset ID. A null value selects
the full source. Wait for `pdx-video-ready` before calling `setClip(start, end)`
or `preview()`. The player alone also offers `playClip(start, end)` after
metadata arrives. It pauses at the out point and emits `pdx-clip-end`.
Preview timing follows the browser media clock and is not frame accurate.
A source replacement clears the editor's undo history. Live sources without
a finite duration cannot be trimmed.

### Render a selected clip

For a review workflow the interval alone is enough. To render a new file
provide `:exporter`. An application can load its encoder on demand or request
a cut from an authorised server. The library ships no codec or multitrack
timeline. The following adapter uses an asset already stored on your server.

```ts
import type { VideoExporter } from '@pdxui/ui/video-editor';

const exportHighlight: VideoExporter = async ({ start, end }, signal) => {
  const response = await fetch('/api/videos/orbits/clip', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ start, end }),
  });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('video/')) {
    throw new Error('Cannot render the selection');
  }
  return response.blob();
};
```

Validate access, bounds and resource limits on the server. Use the
`pdx-clip-export` event's `detail.blob` to preview or download the result,
for example with `saveBlob` from `@pdxui/core`. Handle `pdx-clip-error` to
offer a retry. The signal is aborted on cancellation, a changed interval
or adapter, a source switch or disconnect. A late result is discarded.
Local recordings stay on the device unless your own adapter sends them.

## Edit a linear gradient

Use [Color Gradient](/components/pdx-color-gradient) when someone needs to
design a background and save it as one CSS value. For a solid color use
[Color Picker](/components/pdx-color-picker) on its own. It does not import
the gradient editor.

```pdx
<template>
  <form>
    <pdx-color-gradient name="background" label="Cover" ::value="cover"></pdx-color-gradient>
    <output dir="ltr">{{ cover }}</output>
  </form>
</template>

<script>
let cover = $signal('linear-gradient(115deg, #155e75 0%, #2dd4bf 55%, #fef08a 100%)');
</script>
```

The live model is a string. Save the named field through FormData or use
`::value` for a live preview. Listen to `change` to commit a completed
drag. Assign the saved string back to `value` to restore it.

- Use `linear-gradient` with an angle in degrees and 2–16 stops in
  nondecreasing order. Each stop needs a hex color (3, 4, 6 or 8 digits)
  and an explicit percentage from 0 to 100. Angles and percentages accept
  up to two decimal places. The editor normalizes angles to one turn and
  writes six hex digits plus an alpha byte when needed.
- Two stops at the same percentage create a sharp edge. The circles
  below the strip let you select either color even when handles coincide.
  Change opacity independently. The editor keeps the alpha byte when you
  choose a new color.
- Click the strip to insert a stop there. **Add stop** chooses the largest
  gap. Drag, use the number field or move a focused handle with the arrow
  keys. Shift plus an arrow moves ten points. Home and End reach the
  neighboring boundaries. Delete removes a stop while at least two remain.
  The strip runs from 0 on the left to 100 on the right, including in RTL.
- Call `selectStop(index)` with a zero-based index, `addStop(percent)`,
  `removeStop()` or `reverseGradient()` from your own controls.
  `readonly` allows inspection, and `disabled` locks interaction.
- Unsupported values show a reset action. This includes radial gradients,
  named colors, variables and omitted positions. The editor only paints
  parsed stops. Validate saved strings before using them elsewhere as CSS.

## Find a place

Use [Map](/components/pdx-map) for a pickup point, a branch directory or an
event guide. The list is available immediately, including in generated HTML.
A map is optional. Choosing a pin or a list entry changes the same ID.

```pdx
<template>
  <pdx-map label="Milan" provider="openstreetmap" :items="places"
           ::selected="destination"></pdx-map>
  <output>Destination · {{ destination }}</output>
</template>

<script>
const places = [
  { id: 'duomo', label: 'Duomo di Milano', lat: 45.46417, lng: 9.19139 },
  { id: 'brera', label: 'Pinacoteca di Brera', lat: 45.47194, lng: 9.18806 },
];
let destination = $signal('duomo');
</script>
```

- Give each place a unique string `id` and a `label`. The optional
  `description` appears in the list. Missing or invalid decimal coordinates
  leave the place in the list. Use `pdx-select` to read `event.detail.item`.
- Bind `:source` to a DataSource to follow its current page. Search and
  filter on the source. The component's `pageSize` (12 by default) paginates
  just the list. Pins represent all valid positions on the loaded page.
- Omit both provider and adapter for a directory without a map. Opening the
  map loads the renderer and requests visible tiles. Explain who serves the
  map and what they receive, including the visitor's IP and the requested
  area. Call `showMap()` only after agreement. `hideMap()` releases the
  current layer. A new provider requires a new activation. On `pdx-error`
  the list remains available and the visitor can retry.
- Drag, pinch or use Ctrl/⌘ + wheel. A plain wheel scrolls the page.
  Focus the map for arrow keys, +, − and Home to fit. Select a group
  to zoom in, or choose any individual place in the list.

The OpenStreetMap option uses the public
[standard tiles](https://operations.osmfoundation.org/policies/tiles/).
Keep [attribution](https://www.openstreetmap.org/copyright) visible, allow
the normal referrer and browser cache, and avoid bulk downloads. For a service
with availability requirements use a suitable tile host or your own adapter.

Pass `:adapter` an object with `name`, `attribution`, optional HTTPS `href`
and either of the following methods. Keep the object stable across renders.

- `tile(z, x, y)` returns a URL for a 256 px XYZ tile in Web Mercator.
  Set `maxZoom` for the provider. Use HTTPS or same-origin HTTP in development.
- `connect(host, context)` mounts your own layer, possibly asynchronously.
  Load any SDK here. Return `update(points, selectedId)` and `dispose()`,
  with optional `reveal(id)`, `fit()` and `zoom(factor)`. Points include only
  `id`, `number`, `label`, `lat` and `lng`. Use `context.select(id)` for a pin,
  `context.fail(error)` for outages and `context.signal` to cancel work.
  Release resources in `dispose()`. See the local floor plan in the demo.

## Read a barcode or QR code

Use [Code Scanner](/components/pdx-code-scanner) when people can scan a label
instead of typing a reference. It handles permission, preview, duplicate
frames and cleanup. The generators for [barcodes](/components/pdx-barcode)
and [QR codes](/components/pdx-qr-code) work independently.

```pdx
<template>
  <pdx-code-scanner formats="code_128,ean_13" @pdx-scan="receive"
                    @pdx-scan-start="reference = ''"></pdx-code-scanner>
  <label>
    Product reference
    <pdx-input aria-label="Product reference" ::value="reference"></pdx-input>
  </label>
</template>

<script>
let reference = $signal('');
function receive(e: CustomEvent) {
  const codes = e.detail.codes;
  if (codes.length === 1) reference = codes[0].rawValue;
}
</script>
```

Choose **Start camera** on a secure page or **Choose image** for a local
photo. Keep manual entry available. Use `source="file"` for photos only,
`source="camera"` for live video only, or omit it to offer both.
The default camera preference is rear-facing. Set `facing-mode="user"`
to prefer the front camera. No microphone is requested.

Use [BarcodeDetector format names](https://developer.mozilla.org/en-US/docs/Web/API/BarcodeDetector/getSupportedFormats_static)
such as `qr_code`, `ean_8` or `upc_a`. Without a list, the scanner uses all
available formats. With a list, the browser must support every requested
format or the app must supply a decoder through `:fallback`. An unsupported
format is reported before asking for the camera. Browser support varies.

- `pdx-scan-start` identifies the source. Clear any old confirmation or link.
- `pdx-scan` provides `detail.source` and `detail.codes`, an array of
  `{ format, rawValue }` entries. A frame can contain several labels.
  The camera stops before dispatch by default. A photo without a matching
  code produces a status message and no result event.
- `pdx-scan-error` provides `detail.source` and `detail.code`. Handle
  `denied`, `camera`, `unsupported`, `image` and `decode` as appropriate.
  The scanner never includes the decoded payload in its live status.

For inventory, add `continuous` to keep scanning until the user chooses
**Stop** or presses **Escape** on a control. Adjacent frames are deduplicated.
A code can appear again once absent, so keep a set of accepted IDs when a
bin should count once per order. Call the element's `stop()` to cancel.
Switching inputs releases the previous session. Hiding the document,
suspending the page or unmounting stops the camera. Resuming requires a new
gesture.

Keep the data as text. For an address, verify the destination against
allowed links and let the user decide whether to follow it. Never inject
decoded markup or automatically open a URL.

### Use a custom scanner layout

[createCodeReader](/docs/api-browser#createcodereader) works independently
of the component. Call `reader.scan(file)` for a photo or
`reader.scan(video, { formats: ['qr_code'] })` on a user gesture with a
dedicated video element. Await the array of results. An empty array means
no match in the photo. A null result means cancellation or a failure
described by `reader.error()`. Show progress with `reader.state()`. To keep
the camera running, supply a `continuous` callback that receives new results
and call `reader.cancel()` to finish. Outside component setup, call
`reader.dispose()` when leaving the screen.

Pass a `fallback(formats, signal)` function to either API for unsupported
devices. It may import a local decoder on demand and must return an object
with an async `detect(source)` method yielding the same code entries.
An empty format list passed to the function means all formats. For a photo
the method receives an upright ImageBitmap. For live video it receives an
HTMLVideoElement. Read the pixels during the call, release workers or
buffers on abort, and keep images on the device. PDX ships no third-party
decoder with these controls.

## Make a QR code

Use [QR Code](/components/pdx-qr-code) for a ticket, a plain text note or a
public address. The component encodes the string locally and renders SVG on
the server and in the browser. The QR contains exactly the data supplied.
Give visitors a link or readable reference so they can continue on the
same device. Choose a descriptive label without repeating private content.

```pdx
<template>
  <pdx-qr-code :value="guide" level="Q" label="Scan for the shore guide"
               :size="246" :module-width="1.5"></pdx-qr-code>
  <a :href="guide">Read the shore guide</a>
</template>

<script>
const guide = 'https://example.org/guide/shore';
</script>
```

The encoder selects a version from 1 to 40 for one numeric, QR alphanumeric
or byte segment. Non-ASCII text uses UTF-8 with its encoding declaration.
Capacity depends on the characters, their encoded length and the chosen
correction level. Raise `level` for more redundancy, at the cost of density.

| Level | Maximum ASCII bytes in byte mode |
|---|---:|
| L | 2,953 |
| M (default) | 2,331 |
| Q | 1,663 |
| H | 1,273 |

Empty input clears the symbol. Overflow or malformed text sets the
`invalid` state and replaces the previous image with an error. Specify
`size` in pixels for the preview. For print, `module-width` is the side of
one cell in millimetres, defaulting to 0.5. Both include the clear margin of
four cells on every edge. Keep it white. Avoid overlays. Make dense codes
larger or use shorter data and check a sample with your intended readers.

Call `toSvg()` after rendering to obtain standalone vector artwork with
physical dimensions. It returns `null` when no symbol is present.
A QR code is readable by anyone who can see it. Avoid putting credentials
or private records in a public label or in generated HTML.

## Print a barcode label

Use [Barcode](/components/pdx-barcode) for shelf labels and product numbers.
Pass a string so that leading zeros survive. Each symbol includes its own
white margins. Keep them clear when placing artwork beside a label.

```pdx
<template>
  <label>Stock reference <input type="text" ::value="sku" /></label>
  <pdx-barcode :value="sku"></pdx-barcode>
  <pdx-barcode format="ean8" value="9638507" :module-width="0.4"></pdx-barcode>
</template>

<script>
let sku = $signal('B-12-03');
</script>
```

| Format | Accepts |
|---|---|
| `code128` (default) | 1–128 printable ASCII characters. Numeric runs can use Code Set C. For internal IDs, without GS1 application identifiers. |
| `ean8` | 7 digits to compute the check digit, 8 to verify it |
| `ean13` | 12 digits to compute, 13 to verify |
| `upca` | 11 digits to compute, 12 to verify |

An empty value clears the symbol. Invalid input replaces it with a localized
error and sets the `invalid` state. With `:show-text="false"` the number stays
available as the accessible name. Pass `label` to replace that name.

Screen previews shrink to fit their container. For printing, `module-width`
sets the narrowest bar in millimetres, defaulting to 0.33. Allow enough paper
for the whole label. At 0.4 mm the 81 modules of the example EAN-8 take 32.4 mm.
Call `toSvg()` on the rendered element to get a standalone SVG with physical
dimensions. It returns `null` when there is no label. The print example uses
`saveBlob` to download it. Print at actual size, disable fit-to-page and test
the result on the target printer and reader. A matching check digit alone
does not establish product assignment or print quality.

## Build a public navigation bar

Use [Navigation Menu](/components/pdx-navigation-menu) for site destinations.
A link navigates directly. Adding a `panel` snippet turns the item into a
disclosure. Give each panel a stable value so its key survives a label change.
Use a command menu for actions such as deleting a row.

```pdx
<template>
  <pdx-navigation-menu label="Museum" panel-width="full" ::value="open">
    <pdx-navigation-menu-item label="Visit" value="visit">
      @snippet panel() {
        <a href="/visit/hours">Opening hours</a>
        <a href="/visit/tickets">Buy tickets</a>
      }
    </pdx-navigation-menu-item>
    <pdx-navigation-menu-item label="Collection" href="/collection"></pdx-navigation-menu-item>
  </pdx-navigation-menu>
</template>

<script>
let open = $signal('');
</script>
```

By default a desktop panel fits its content and aligns with the start of the
trigger, subject to the available space. Use `panel-width="full"` to span the
bar. The bar is as wide as its container. Inside a flex header, allow the
menu to grow if you want to use the available width. Below 768 CSS pixels
each section opens in place.

Keep anchors in the snippet for static generation. When scripting is disabled,
browsers supporting the CSS scripting media feature display the groups in
normal reading order. To defer a decorative image, wrap just the image in
`@if (open === 'visit') { … }` and give it explicit dimensions. The links
stay available and no image request is needed before opening. The journal
example combines this with a shared article link and a moving cover.

Tab follows document order. Enter, Space or Down opens the panel and moves
focus into it. Escape returns focus to the trigger. Following a link closes
the panel. To close it from application code, set the bound value to an empty
string.

## Public site blocks

The [public sites gallery](/blocks/public-sites) includes the source of each
block. Copy a block with `npx pdx add` followed by its name. Replace example
paths with your routes and pass translated content through the properties.

| Block | Where it fits | Configure |
|---|---|---|
| `site-masthead` | Site header and expandable directory | `home`, `links`, `current` and `groups` |
| `story-page` | An article with a sticky share rail | `headline`, `byline`, `summary`, `paragraphs`, `permalink` and optional child content |
| `release-hero` | Product editions with separate order links | `editions` with stable IDs, name, formatted price, delivery and href |
| `resource-library` | A searchable list of documents | `items` with title, format in `kind` and a unique href |

The order link goes to the selected edition. Pricing and checkout belong
to the merchant. The directory uses native disclosure and the resource
links are available in generated HTML before search starts.

## Cookie preferences

Copy the [Legal block](/blocks/legal) with `npx pdx add cookie-consent`. Mount
`app-cookie-consent` in a persistent layout. Include your policy with
`policy-url`, describe required cookies with `essential-description` and
pass `:purposes` as an array of unique, stable IDs with a label and description
for each purpose. Use `expanded` to show the switches immediately.

Keep optional scripts, pixels and iframe sources out of the initial HTML.
Bind `@pdx-consent` on the host. On every event, reconcile active services
with `$event.detail.allowed` (the complete list of permitted IDs). Start
only newly allowed services. Stop those in `revoked`, remove their embeds
and clear their optional data using the provider's API. Recheck permission
when an asynchronous import resolves. An external player, for example,
can be mounted with `@if (videoAllowed)` where the handler sets
`videoAllowed = $event.detail.allowed.includes('video')` and the initial value is false.

Without a `storage-key`, choices last only while the block is mounted.
A site-specific key opts into local storage and synchronisation across tabs.
Change `version` when a purpose changes meaning. A different version, a
different list of IDs or an unreadable record leaves optional services off.
`reason` is `restore`, `save` or `sync`. The detail also contains `version`,
`decidedAt` (epoch milliseconds, zero when undecided) and `persisted`.
The storage record has no built-in expiry. Set the retention policy for
your site and record decisions on your server if needed. The block supplies
the controls. Your application enforces the choices.

## Share a public page

Use [Share](/components/pdx-share) for a public article, product or event.
Use a normal link to visit a profile and a sign-in button to start authentication.
For an arbitrary value such as an order number, use [Copy Button](/components/pdx-copy-button).

```pdx
<template>
  <pdx-share url="https://example.org/journal/coast" subject="Salt and light"
             :channels="['native', 'copy', 'email', 'linkedin']"></pdx-share>
</template>
```

Pass a public, absolute HTTP or HTTPS permalink. PDX removes the query and fragment
and rejects credentials. It never reads the current page address. Give pages that
depend on query parameters a stable public path first. Check that the **path**,
`subject` and `text` are safe to send. A private path stays private only if you
keep it out of the component.

The default order is `native`, `copy`, `email`. Bind `:channels="['copy']"` for
a single action. Use `size`, `variant` and `icon-only` for compact layouts.
`label` names the group, and each action keeps its own accessible name.

| Channel | What the recipient's app gets |
|---|---|
| `email` | Subject and a body containing the optional text and link |
| `linkedin`, `facebook` | Link only. The destination controls the preview |
| `whatsapp`, `line`, `bluesky`, `mastodon` | One message with the subject, excerpt and link |
| `x`, `threads`, `telegram` | Link and optional message |
| `reddit`, `hackernews`, `tumblr` | Link and optional title |
| `pinterest` | Page URL and description. The reader chooses an image |
| `native` | The device receives the title, text and link where supported |
| `copy` | Only the public link |

To keep actions alongside a story, put the article inside Share. The rail
sticks while the article scrolls. `placement="start"` follows the reading
direction and `end` uses the opposite side. Below 32rem of available width
the buttons wrap above the story. Use `--pdx-share-offset` to clear a sticky
header and `--pdx-share-max-height` to fit a shorter scrolling panel.

```pdx
<template>
  <pdx-share placement="start" icon-only url="https://example.org/stories/coast"
             :channels="['telegram', 'bluesky', 'mastodon', 'native', 'copy']">
    <article><h2>Before the first ferry</h2><p>A walk along the coast.</p></article>
  </pdx-share>
</template>
```

For another app, offer `native` and `copy`. The reader's device decides
which apps can receive a link. A sign-in button and a profile link serve
different purposes and should sit outside the share group.

**Follow a profile.** Copy the `social-links` block with `npx pdx add social-links`.
Set `profiles` to an array of `{ network, url, label }` records. The publisher
supplies public HTTPS profile URLs, including any public account ID in the
query. For a custom layout import `socialProfiles` from
`@pdxui/ui/share/profiles` to resolve local icons and labels without
registering the Share element. It accepts the 13 social channels above and
`instagram`, `youtube`, `tiktok` and `github`. It omits duplicate URLs.

**Sign in.** Copy `login-sso` with `npx pdx add login-sso`. The
`providers-only` attribute embeds just the buttons. Handle `@pdx-sso` in
the app, matching `event.detail.provider` to a configured provider. The
event records a choice. Only the identity flow can establish the session.

Email and social links work in generated HTML. They open external composers
without loading an SDK. Providers can change their URL formats. Native sharing
and copying need JavaScript and browser permission. Cancellation leaves the
clipboard alone. If a browser action fails or is unavailable, the reader can
select the address manually.

Read `event.detail.channel` and `event.detail.result` in `@pdx-share`.
Results are `link`, `shared`, `copied`, `cancelled` and `unavailable`. Neither
opening a link nor handing off to another app confirms publication. Handle
`@pdx-error` for rejected actions with `detail.channel` and `detail.error`.

For a custom anchor, import `shareHref` from `@pdxui/core` and call
`shareHref('email', { url, title, text })`. It returns `null` for an invalid
address. `canonicalShareUrl(url)` applies the same address rules.
For an article identified by `?p=42`, bind `:public-query="['p']"` on
`pdx-share`, pass `publicQuery: ['p']` in the share content, or call
`canonicalShareUrl(url, ['p'])`. Only list keys whose values are public.
Call
`shareContent('native', { url, title, text })` or `shareContent('copy', { url })`
directly from the user gesture. Catch permission failures in your own UI.

## Reusing actions across a region

Wrap a grid and a board in one `pdx-context-menu`. Its `items` can be a
fixed list or a synchronous function of the element that received the
gesture. Resolve the closest row (`[data-row-id]`), field (`[data-field]`)
or card (`[data-part="card"]` with `data-key`) when the menu opens. Look
up the business record by that key. The row number can change on sort.
Return an empty list for areas without commands.

The [context menu example](/components/pdx-context-menu) shares one action
across a row and a card and adds a field-specific action. A right click,
Menu, Shift+F10 or a touch hold invokes the same resolver. Inputs and
editable text keep their own menus. Escape restores the previous focus.
FileManager uses the same gestures and filters its commands by the
selection and provider capabilities.

### Place frequent actions around the pointer

When reviewing many records, put the same short actions at predictable positions
around the pointer. The first is at the top. The rest follow clockwise, or
counterclockwise in RTL. A press and release in the middle makes no selection.
Select an action with a separate click, tap or Enter.

```pdx
<template>
  <pdx-context-menu :ref="menu" :layout="radialMenu" :items="actions" @pdx-select="e => status = e.detail.item.label">
    <button type="button" aria-haspopup="menu" @click="menu.show()">Review order</button>
  </pdx-context-menu>
  <output>{{ status }}</output>
</template>
<script>
import { radialMenu } from '@pdxui/ui/context-menu/radial';

let menu = $signal(null);
let status = $signal('Pending');
const actions = [
  { key: 'approve', label: 'Approve' },
  { key: 'hold', label: 'Hold' },
  { key: 'reject', label: 'Reject', danger: true },
];
</script>
```

Omit the layout binding and import to ship the list alone.
The ring fits three to six ordinary commands. The menu checks the actual labels
and available room at each opening. Near an edge, with large text, shortcuts,
separators or a custom item snippet, it can show the same commands as a list.
Disabled commands keep their positions. Up and Down follow the command order.
Left and Right follow the ring. Tab closes the menu and continues from the trigger.

## Icons: a page ships the ones it draws

`<pdx-icon name="search">` needs no setup: the built-in set registers itself. It is not loaded whole.
Each icon is its own module, `@pdxui/ui/icons/<name>`, and the compiler imports the ones it can see —
a literal `name`, a literal icon prop (`<pdx-fab icon="edit">`), a literal `icon` in the script's
`actions([{ icon: 'eye' }])` or menu items. A name it cannot see, computed or written in a `.ts`
module, loads the first time it is drawn, a round trip later; to have it on the first screen,
import it:

```ts
import { defineIcons } from '@pdxui/ui/icon/icon-map';
import trash from '@pdxui/ui/icons/trash';
defineIcons({ trash });
```

`@pdxui/ui/icon/icon-map` is the map alone; `@pdxui/ui/icon/pdx-icon` exports the same `defineIcons`
and registers the component too.

`registerPragmaticIcons()` from `@pdxui/ui/icon/pragmatic-icons` puts the whole set on the page.
A `name` the set does not have renders nothing, and in development says so in the console;
`pdx-icon`'s page lists the names.

## Putting it all together

```pdx
<template>
  <article class="card" :class="{ verified: verified }">
    <header>
      <strong>{{ name }}</strong>
      @if (verified) { <span class="badge">✓</span> }
    </header>
    <slot></slot>
    <footer>
      <button @click="pick">Select</button>
    </footer>
  </article>
</template>

<script>
@prop name: string = 'Anonymous';
@prop verified: boolean = false;
@prop id: string = '';
@event selected: { id: string };

function pick() { selected({ id }); }
</script>
```

Props coming in, an event going out, slots for free content: that's the vocabulary you'll compose the
whole app from. For *what* you can write in the `<template>` (conditions, lists, lazy loading),
continue with [Template & directives](/docs/template).
