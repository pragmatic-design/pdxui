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
