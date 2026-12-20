# The component contract

What a component declares to the outside: its props, its two-way models, its events, the templates it
accepts, its visual states, its public parts, what it binds on its host, what it exposes, and the
context it provides or reads. Each is a `.pdx` declaration **and** a field of the TypeScript
descriptor (#123): the two are one model, and a `.pdx` compiles into the descriptor, so the semantics
live once, in `@pdxui/core`.

## Communication: one way per direction

| Direction | The beta form | Replaces (alpha) |
|---|---|---|
| Parent → child, data | `@prop`; `@model` when it is two-way | setting a property through a ref |
| Child → parent | `@event`, not bubbling by default | `$emit`, `ctx.emit` in a `.pdx`, implicit bubbling |
| Parent → child, an imperative act | `@expose` + a typed `:ref`, or `commandfor`/`command` | `createChannel`, `createCommands` |
| Ancestor → descendants | `@provide Token` / `@inject x from Token` | eight runtime functions, string keys |
| The whole app | `@store` ([data.md](data.md)) | `createBus`, `provideWritable` |
| An async action a button runs | `@action` ([data.md](data.md)) + `pdx-button :action` | four wired lines per button |
| Behaviour on an element | `attach:` ([template.md](template.md)) | a ref + `onMount` + manual cleanup |

`createBus`, `createChannel` and `createCommands` — and `createCompoundParent`, which no library
component needs — have left the public exports of `@pdxui/core` in the beta (#144 — landed);
`provideWritable`, `useWritable` and their `try*` variants have left with the other context
functions (#495).

## @prop

### Syntax

```ebnf
PropDecl ::= "@prop" ( "(icon)" )? S Identifier ( S "as" S Identifier )? "?"? S? ":" S? Type ( S? "=" S? Expression )? ( S? "{" S? "attribute" S? ":" S? Reading S? "}" )? End
Reading  ::= "string" | "number" | "boolean" | "json"
```

### Semantics

Declares a prop, as in alpha. `@prop(icon) emptyIcon: string = 'inbox';` (#1317) is one whose value
names an icon, the descriptor's `prop('inbox', { iconName: true })`: the library's manifest marks it
`iconName`, and a consumer that writes a built-in icon's name in it, `<pdx-list empty-icon="trash">`,
gets that icon imported, as for `pdx-icon`'s `name`. It compiles to the same prop as without the
option.

`{ attribute: string }` (#1347 — landed; or `number`, `boolean`, `json`) says how the attribute is
read, apart from the prop's type, as on a `@model`: `@prop columns: number | 'auto' = 3 { attribute:
string };` is `prop(3, { type: String })`, and its `.d.ts` and manifest keep `number | 'auto'`. Without it
the type decides; a union of values whose attributes are read differently is an Object prop, whose
attribute is not observed, and is `PDX_PROP_ATTRIBUTE_AMBIGUOUS`. A union with an object type is a
property by intent, and is not reported.

`as` (#1239 — landed) reads a prop by another name than its public one, for a public name no script
can read: `@prop for as htmlFor: string = '';`. The attribute, the element's property, the descriptor's
key, the `.d.ts` and the manifest are `for`, as on a native `<label>`; the script and the template read
`htmlFor`, the DOM's own name for a label's `for`. A `@prop` named after a reserved word with no `as` is
`PDX_PROP_NAME_RESERVED` (error). A `@model` takes no alias (`PDX_UNKNOWN_DECLARATION`).

The beta adds **required props** with TypeScript's rule (#130 — landed):

| Written | Meaning |
|---|---|
| `@prop id: string;` | required — a parent that omits it does not compile |
| `@prop label: string = '';` | optional, with a default |
| `@prop hint?: string;` | optional; when absent it holds its runtime type's empty value, as an alpha prop with no default did |

Descriptor: `prop.required<T>()`, `prop<T>(default)`, `prop.optional<T>()`.

The empty value is `''`, `0`, `false`, `[]`, or `null` for an `Object` prop — what an alpha prop with no
default held, which this specification first wrote as `undefined`. Keeping it is what lets `pdx
migrate`'s `?` preserve the meaning of existing code exactly; TypeScript still types the read as
`T | undefined`, the wider type.

### Rules

- A parent template that uses the component without a required prop (no attribute, no binding) is
  `PDX_PROP_REQUIRED` (error), for `.pdx` components and, through the manifest, library components.
- `pdx migrate` adds `?` to every alpha `@prop` without a default, which preserves its meaning
  (optional).
- The alpha rules stay (`PDX_PROP_NO_TYPE`, `PDX_PROP_INVALID_TYPE`, `PDX_PROP_TYPE_MISMATCH`,
  `PDX_DUP_PROP`, `PDX_PROP_WRITE`).
- A name that is a reserved word of JavaScript (`for`, `class`, `default`) with no `as` is
  `PDX_PROP_NAME_RESERVED` (error), at the `@prop`.
- A union of differently read values with no `{ attribute }` is `PDX_PROP_ATTRIBUTE_AMBIGUOUS`
  (warning); a reading that is not `string`, `number`, `boolean` or `json` is
  `PDX_MODEL_ATTRIBUTE_UNKNOWN` (error), the model's code.
- `icon` is the one option: `@prop(colour) …` is `PDX_UNKNOWN_DECLARATION` (error), and so is
  `@model(icon) …`, since a model is the component's own value and not an icon a parent names.

### Examples

```pdx
<template>
  <p>{{ user.name }} · {{ label }} {{ hint ?? '' }}</p>
</template>

<script>
import type { User } from './user';
@prop user: User;
@prop label: string = 'Owner';
@prop hint?: string;
</script>
```

```pdx
<template>
  <pdx-icon :name="emptyIcon"></pdx-icon>
</template>

<script>
@prop(icon) emptyIcon: string = 'inbox';
</script>
```

### Since

alpha → beta (#130); `(icon)`, beta (#1317)

## @model

### Syntax

```ebnf
ModelDecl    ::= "@model" S Identifier S? ":" S? Type ( S? "=" S? Expression )? ( S? "{" S? "form" ( S? ":" S? Expression )? S? "}" )? End
```

### Semantics

Declares a prop **that can be bound both ways** (#124 — landed; `{ form }` is #135 — landed). It creates the prop, an event
`<kebab-name>-change` carrying `CustomEvent<{ value: T }>` (not bubbling), and makes an assignment to
the name inside the component write the prop and dispatch the event. A parent binds it with
`::name="sig"` ([template.md](template.md)). The value properties of native form elements (`value`,
`checked`, `files` of `<input>`, `<textarea>`, `<select>`) are the platform's models and bind the same
way. Descriptor: `models: { value: model<T>(default) }`.

`{ form }` makes the component **form-associated** (#135 — landed; every value component of the
library declares it):
`formAssociated`, `attachInternals()`, and
`setFormValue` on each change of the model — a string as is, a number as its string, a boolean as a
native checkbox (the component's `value` prop, or `'on'`, when true; no entry when false), an array as
one entry per item under the `name` (a native multi-select; none without a name), a `File` as the
file, `null` as no entry; a value with no rule (a plain object) is not submitted, and is reported in
development. `setValidity` from the component's own props when it declares them: `error` (a non-empty
string is a custom error) and `required` (a model that is `null`, `''`, `false` or an empty array is
`valueMissing`, as a native required control judges it, with the browser's own message). The form lifecycle callbacks write the model, so a parent's `::name` hears
them: `formResetCallback` restores the value it mounted with, `formStateRestoreCallback` the value
saved with the state; `formDisabledCallback` sets the `disabled` prop, when it declares one. One model
of a component may declare it. Descriptor: `model<T>(d, { form: true })`. A component whose form value
is not its model as it is — a number clamped into its range, a group's selection, a mention's markup —
says what it submits on the model, `{ form: () => expr }` (#751 — landed), serialized by the same
rules; reset, restore and `required` stay on the model. The expression is a function of no arguments,
read again whenever what it reads changes, its signals rewritten as the script's are; it compiles to
`ctx.formValue(…)` at the end of the setup, so it may read what the script declares after the model.
`@model value: string | null = null { form: () => value ?? '' };` submits an empty entry where a null
model would submit none, as a native select with an empty placeholder does. A component whose value
is missing by a rule of its own — an object, which the rule above never calls missing — says when, with
`{ form, missing: () => expr }` (#1039 — landed): `required` is `valueMissing` while the expression is
true. It compiles to `ctx.formMissing(…)`, the TypeScript form, read again whenever what it reads changes.
A component with a `maxlength` prop whose value's length is not its string's — a rich text's markup —
says how long it is, with `{ form, length: () => expr }` (#1865 — landed): the validity is `tooLong`
while the expression is over `maxlength` (`0` is no limit), after `error` and before `required`. It
compiles to `ctx.formLength(…)`.

`{ attribute: string }` (#753 — landed; or `number`, `boolean`, `json`) says how the attribute is read,
apart from the model's type: a select's value is one string from the attribute and an array in
multiple mode, `@model value: string | string[] | null = null { attribute: string };`. Descriptor:
`model<T>(d, { type: String })`. Without it the type decides, as for a prop; a union of differently read
values with no option is `PDX_MODEL_ATTRIBUTE_AMBIGUOUS`, because it would read the attribute as JSON.
The options are comma-separated, beside `form`: `{ attribute: string, form: () => expr }`.

A control inside another control with a form model is part
of it, as a checkbox in a checkbox group: the outer one resets and restores through its own model, and
the inner one does not reset or restore itself after it.

Every value component of `@pdxui/ui` declares its value as a model and emits exactly one change event
per model (#125 — landed, in five batches, #478–#482, and its closing step: core's two-way binding
listens to a component's model only, and the compiler refuses `::x` on a library component's prop that
is not a model); the alias events of alpha (`pdx-change`, `change`, `valuechange`, `pressedchange`,
`pdx-pressed-change`) are removed; `pdx migrate` rewrites listeners and their payload reads (migration.md).

The model event's payload is always `{ value: T }`, where `value` is the **model's** value. That is
not the alpha payload: `pdx-checkbox`'s `pdx-change` carries `{ checked, value }` or
`{ checked, indeterminate }`, where `checked` is the boolean and `value` the choice's identifier; its
beta event is `checked-change` with `{ value: boolean }`, and the identifier stays the element's
`value` property. Every component's mapping «alpha detail field → beta» is part of its manifest, and
`pdx migrate` uses it (migration.md).

A text field's model event is live: `value-change` fires on every write, every keystroke. Its
**commit**, on blur or Enter, is the inner input's native `change`, which bubbles to the host — no
second event is declared (#479). Where the field commits a value no typing produced (a stepper of
`pdx-number-input`, a clear button), it dispatches that `change` itself, as a native number input does
for its spin buttons. So `@change` on `<pdx-input>` saves on commit, reading the model on the host
(`$event.currentTarget.value`), and `::value.lazy` on a model writes the signal on that `change`, not on
the model's event. The manifest records the alpha commit event (`alphaCommit`, `@alphacommit` on the
component's JSDoc), and `pdx migrate` rewrites a listener on it to `@change`, not to the model's event.

A picker's model is the **mode's whole value** (#481): `pdx-date-picker` holds the ISO date, the date
and its time (`2026-03-14T09:30`) in `datetime` mode, `[start, end]` in a range or week mode; a
multiple `pdx-select` holds the array of values. The parts are read from the element (`getRange()`,
`getTime()`), which is where the manifest maps the alpha `rangeStart` and `rangeEnd`. What a picker
announces that is **not** its value is a declared event of its own: `pdx-autocomplete`'s query is
`query-change`, `pdx-tag-input`'s draft `draft-change`, each `{ value: string }`. The manifest records
the alpha event they replace (`alphaRename`, `@alpharename <alpha> <event>` on the JSDoc), and
`pdx migrate` rewrites `@pdx-input` on those two to the new name. `pdx-color-picker` and `pdx-mention`
commit with a native `change`, as the text fields do.

### Rules

- `::x` on a component prop that is not a `@model` is `PDX_TWO_WAY_NOT_MODEL` (error), hint «declare
  `@model x` in the child».

### Examples

```pdx
<template>
  <input ::value="value" />
</template>

<script>
@model value: string = '' { form };
</script>
```

The inner `<input>` writes `value`; writing a model inside its component sets the prop and dispatches
`value-change`, so the parent's `::value` follows.

```pdx
<template>
  <app-name-field ::value="name"></app-name-field>
  <p>{{ name }}</p>
</template>

<script>
let name = $signal('Ada');
</script>
```

### Since

beta (#124, #125, #135)

## @event

### Syntax

```ebnf
EventDecl ::= "@event" ( "(" S? "bubbles" S? ")" )? S ( Identifier | StringLiteral ) ( S? ":" S? Type )? End
```

### Semantics

Declares an event and the function of the same name that dispatches it, as in alpha — but **events
do not bubble by default** (#138 — landed): `@event saved: Item;` dispatches `CustomEvent('saved', { detail })`
with `bubbles: false, composed: false`. `@event(bubbles) saved: Item;` opts in (`bubbles: true,
composed: true`). The function is the only way to dispatch from a `.pdx` (`$emit` is removed). A
parent listens with `@saved="…"`, and the editor types `$event` as `CustomEvent<Item>`. Descriptor:
`events: { saved: event<Item>({ bubbles? }) }`; library events follow the same default.

A quoted name (#749 — landed) declares an event no identifier can spell, as the library's kebab-case
ones: `@event 'open-change': { value: boolean };` dispatches `open-change`, and its function is the
camelCase of the name, `openChange({ value: true })`. A parent listens with `@open-change="…"`; the
manifest, the `.d.ts` and the editor list the event under its quoted name. `(bubbles)` works with
both forms.

### Rules

- The alpha rules stay (`PDX_MALFORMED_EVENT`, `PDX_DUP_EVENT`, `PDX_EVENT_NAME_CASE`).
- `@event(…)` with any option but `bubbles` is `PDX_UNKNOWN_DECLARATION`, its hint the form.
- A quoted name is lowercase words of letters and digits, starting with a letter, joined by single
  hyphens (`open-change`, `step-2`). Anything else (`'Open-Change'`, `'open_change'`, `'a--b'`) is
  `PDX_UNKNOWN_DECLARATION`, its hint the form. Two events with one function — `@event 'open-change'`
  beside `@event openChange` — are `PDX_DUP_EVENT`; a function of that name written in the script is
  kept, as it is for an identifier name.
- `pdx migrate` rewrites every existing `@event` as `@event(bubbles)`, preserving behaviour;
  `PDX_EVENT_BUBBLES_UNUSED` (info) then lists the events marked `bubbles` that no ancestor in the
  project listens to. "Listens" is read off the project's templates: a listener written on any element
  other than the component's own tag. One added with `addEventListener` in a `.ts` is not read.
- Library components wrapping another one (`pdx-form-template`, `pdx-toggle-group`)
  listen to the inner element and dispatch its events again from their host; no library event is
  declared `bubbles`. Consumers that listened above a library component — a form or a section hearing
  every field's `pdx-change` — listen on the component itself.

### Examples

```pdx
<template>
  <button @click="saved({ id: 'a1' })">Save</button>
  <button @click="openChange({ value: false })">Close</button>
</template>

<script>
@event saved: { id: string };
@event(bubbles) closed;
@event 'open-change': { value: boolean };
</script>
```

### Since

alpha → beta (#138; quoted names #749)

## @slot, @generic, @render, @snippet — templates a component accepts

### Syntax

```ebnf
SlotDecl       ::= "@slot" S Identifier "?"? ( S? ":" S? SlotSignature )? End
SlotSignature  ::= "(" S? ( SlotParam ( S? "," S? SlotParam )* )? S? ")"
GenericDecl    ::= "@generic" S TypeParameter ( S? "," S? TypeParameter )* End
RenderDirective ::= "@render" S Identifier "?."? S? "(" S? ( Expression ( S? "," S? Expression )* )? S? ")"
SnippetFill    ::= "@snippet" S Identifier S? "(" S? ( Identifier ( S? "," S? Identifier )* )? S? ")" Block
GenericArgument ::= Identifier "=" AttrValue
```

### Semantics

Typed snippets replace scoped slots and template props (#131 — landed). Three words, three roles —
the three landed in #489, part 1 of #131; `@generic` with the editor's typing of snippet parameters in
#490; the library's components accept snippets since #491, and the alpha forms are removed since #492:

- **Declare** (child, script): `@slot row: (item: T, index: number);` — the contract, a function
  signature. `@slot row?: (…)` is optional; without `?` the parent must provide it.
- **Render** (child, template): `@render row(it, i)`; `@render row?.(it, i)` for an optional one,
  which renders nothing when the parent gives none — or, with a fallback, `@render row?.(it, i) @else
  { <li>{{ it.name }}</li> }`, which renders the `@else` block instead (the alpha `<slot>` fallback;
  decisions.md 22 — landed, #489).
- **Define** (parent, inside the child's tag): `@snippet row(u, i) { … }` passes a template as the
  `row` slot. Parameters are always named; there is no implicit `context`.

`@generic T extends { id: string };` declares a type parameter; `T` is inferred from the props that
use it (`:items="users"` gives `T = User`), and `T="User"` on the tag sets it where inference cannot
(landed, #490: the editor types a `@snippet`'s parameters from the signature, with `T` resolved; a
library component's from the signature its manifest records, landed, #491).
A snippet is a function the child calls, not a projection: one inside an `@if` that becomes true later
renders like anything else. A snippet is also a JavaScript property of the element (`el.row = (item,
i) => node`), so a consumer that is not PDX assigns a function. Plain `<slot>` stays, for content
**without** data (the children); a block among the children (`@if (editing) { <button
slot="actions"> }`) is projected as one unit into the slot its first element names, also when it opens
after the mount — the compiler hands it to core's `slotted()` (#1957). Descriptor: `slots: { row: slot<(item: T, index: number) => Node>() }`,
and `@generic`'s TypeScript form is `generics: { T: { extends: '{ id: string }', from: 'items' } }`
(#651): metadata for the editor only, naming the constraint and the array prop `T` is inferred from.
The manifest records `T extends { id: string }` and types that prop `T[]`, so a parent's snippet
reads the app's own item. A component fed by a DataSource names that prop too, `{ from: 'items',
source: 'source' }` (#853): the manifest types it `DataSource<T> | null`, and `:source="users"` infers
`T` as `:items` does; for TypeScript in the component's file, `T` is a local alias with the same
constraint. A list or menu that also hands its snippet the children of an item writes the signature
over them, `T | (T extends { children?: readonly (infer C)[] } ? C : never)`, since the editor pastes
it where no alias is in scope.

### Rules

- A required slot the parent does not fill is `PDX_SLOT_REQUIRED` (error).
- `let:`, the parent-side `@slot(name, { … }) { }` block, the child's scoped `<slot :x>`, the object
  form `@slot name: { … }` and template props (`itemTemplate`) are removed (language changes — landed,
  #492: each is `PDX_REMOVED_FORM`). `pdx migrate` rewrites the parent forms to
  `@snippet`. In the child, an alpha slot is optional by nature (a parent may not fill it), so the
  migration preserves that: `<slot name="row" :item="it">fallback</slot>` becomes
  `@slot row?: (item: T);` and `@render row?.(it) @else { fallback }`; with no fallback,
  `@render row?.(it)`. A slot becomes required only by a later, deliberate edit that removes the `?`.
- The editor types snippet parameters from the child's signature (#122).

### Examples

```pdx
<template>
  <ul>
    @for (items as it, i; track it.id) {
      <li>@render row(it, i)</li>
    }
  </ul>
</template>

<script>
@generic T extends { id: string };
@prop items: T[];
@slot row: (item: T, index: number);
</script>
```

```pdx
<template>
  <app-list :items="users">
    @snippet row(u, i) { <span>{{ i + 1 }}. {{ u.name }}</span> }
  </app-list>
</template>

<script>
import type { User } from './user';
let users = $signal<User[]>([]);
</script>
```

### Since

alpha → beta (#131)

## @state

### Syntax

```ebnf
StateDecl ::= "@state" S Identifier S? "=" S? Expression End
            | "@state" S StateName ( S "as" S Identifier )? End
```

### Semantics

A visual state exposed through the platform's custom states (#132): the compiler calls
`attachInternals()` once and keeps `internals.states` in sync with the boolean expression (usually a
`$derived`), in an effect. Themes and the component style it with `:state(name)`. Under
`target: 'baseline-2024'` the state is also mirrored as a `data-state-<name>` attribute and the design
build emits the attribute selector beside `:state()`. The manifest lists the states. Descriptor:
`states: ['open']` with `ctx.state('open', bool)`.

With no expression (#1436), `@state shown;` is a state the script sets by assignment: `shown = on`
compiles to `ctx.state('shown', !!(on))`, with no signal and no effect — the form for a state an
event, a timer or an observer writes. A hyphenated state is set by its camelCase (`@state at-top;`,
`atTop = on`), and `as` names the binding when the script already uses the name
(`@state blocked as held;` beside `@prop blocked`) (#1441).

### Rules

- The expression must be boolean: otherwise `PDX_STATE_NOT_BOOLEAN`, hint «use `$signal` for
  reactive data». (The name echoes Svelte's `$state`, which is a different thing; the platform's name
  wins, and this diagnostic is the guard.)
- A state with no expression is only written: a read is `PDX_STATE_READ`, a name the script also
  declares is `PDX_STATE_REDECLARED`.

### Examples

```pdx
<template>
  <button @click="open = !open">Menu</button>
</template>

<script>
let open = $signal(false);
@state expanded = open;
</script>

<style scoped>
:scope:state(expanded) button { font-weight: 600; }
</style>
```

**Landed** (#132), except the `baseline-2024` mirror: the rune, `PDX_STATE_NOT_BOOLEAN`, the
descriptor's `states` with `ctx.state`, and the manifest's `cssStates`. The `data-state-<name>` mirror
and its selector in the design build come with the `target` option (#121), which does not exist yet.
In a `<style scoped>`, `:scope:state(…)` reaches the host since #152 (landed). Certify's state rules
read it since #286: a state rule's `customState: { host, name }` asserts the host matches
`:state(name)`. The first library component with states is `pdx-input`.

### Since

beta (#132)

## @part

### Syntax

```ebnf
PartDecl      ::= "@part" ( "(external)" )? S PartName ( S? "," S? PartName )* End
PartName      ::= [A-Za-z_$] [A-Za-z0-9_$-]*
PartAttribute ::= 'data-part="' PartName '"'
```

### Semantics

A named, public element of the component (#134). `@part popup;` in the script and
`data-part="popup"` written literally on the elements it names. The part is a typed private reference in
the script (`popup: HTMLDivElement`) and an entry in the manifest. Parts, states and component tokens
are the **public styling surface** of a component; its internal classes are not. Descriptor:
`parts: ['popup']`.

A part is every element that carries it (#988), as the platform's `part` attribute is: a theme's
`[data-part="option"]` styles every option. What the script's name holds depends on how many of them
the template can render at the same time:

| The `data-part` sits on | The name is |
|---|---|
| one element, or alternative branches of one chain (`@if` / `@else if` / `@else`, the cases of a `@switch`, the states of a `@defer`, an `@await` or a `@try`) | that element, or `null` while none is rendered |
| an `@for` row, two siblings, two separate blocks, an element beside an `@for`, a `@snippet` body | the array of the rendered elements, in document order; `[]` while none is |

### Rules

- A declared part with no element: `PDX_PART_MISSING`; a `data-part` with no declaration:
  `PDX_PART_UNDECLARED`.
- The array follows every element that comes or goes, at once, and is put back in document order in a
  microtask. A row that only moves, as a keyed `@for` moves one, keeps its place in the array until an
  element comes or goes.
- A part's name the script already declares (#999): a `$signal` of that name receives the element; a
  `@prop`, a `@model`, a function or a constant keeps its meaning, and the element is not bound to it.
  The part is still the template's and the theme's (its `data-part`, the manifest). The script
  reaches the element through a `:ref` on it; without one, `PDX_PART_NAME_TAKEN` (info) says so for a
  function or a constant. A part's name is chosen by the styling contract, so it never turns a public
  prop into an element: `pdx-switch` has a `label` prop and a `label` part, and nothing is reported for
  it (#1503).
- `@part(external) panel;` (#1284) is a part the template does not draw: the script writes it with a
  literal `setAttribute('data-part', 'panel')` or `.dataset.part = 'panel'`, on elements it builds or
  on the page's own. It is in the manifest like the others, and has no ref. Written by nothing in the
  script, nor in a module it imports by a relative path (#1338): `PDX_PART_EXTERNAL_UNWRITTEN`; drawn by
  the template: `PDX_PART_EXTERNAL_DRAWN`.
- `:part=` and the HTML `part` attribute are not this: `part` is the shadow-parts attribute.

### Examples

```pdx
<template>
  <button data-part="trigger" @click="open = !open">Menu</button>
  @if (open) { <div data-part="popup"><slot></slot></div> }
</template>

<script>
@part trigger, popup;
let open = $signal(false);
</script>
```

**Landed** (#134). The part's ref is a signal holding the element (`null` while it is not rendered),
as a `:ref` to a `$signal(null)`. The editor types it `HTMLElement | null`; the tag's own type
(`HTMLDivElement`) needs the template, which is the editor's template projection (#122). A part the
template renders more than once is a signal holding the array, bound by core's `bindParts`, and the
editor types it `HTMLElement[]` (#988). A
name the script declares itself keeps its declaration, and the element is bound to it. The manifest
lists a TypeScript component's `parts` as `cssParts`.

### Since

beta (#134)

## @host

### Syntax

```ebnf
HostDecl      ::= "@host" ( S Identifier )? ( S? "{" ( S? Attribute )* S? "}" | End )
```

### Semantics

Attributes, bindings and listeners on the component's **own element** (#133), with the same attribute
grammar as an element in the template (`Attribute`, [grammar.md](grammar.md)). A static host attribute is set at connection unless the consumer
already set it (the consumer's `role` or `tabindex` wins). Descriptor:
`host: { role: 'combobox', ':aria-expanded': (ctx) => ctx.open(), '@keydown': (ctx, e) => … }`.

A name (#750 — landed), `@host el { … }` or `@host el;`, binds the element itself to a constant of
the script and the template, typed `PdxElement`: its `id` for a `<label for>`, its `labels` — the
`<label>`s that name a form-associated host, from its ElementInternals (#987) — itself to measure, to
focus, or to anchor a popup to. The host exists before setup runs, so the name is there from the
first line of the script. It is not a signal and is never rewritten.

### Rules

- A form that has no meaning on a host is `PDX_HOST_INVALID_ATTRIBUTE` (error), whose message names
  it: a two-way binding (`::x`, the host is the model's owner, not its consumer), `data-part`, a
  generic argument (decisions.md 21, landed with #133).
- A static attribute the consumer already set is not overwritten (#133).
- The name counts as a script name: a `let`, `const` or `@prop` of the same name is
  `PDX_DUP_DECLARATION`, and a reserved member of the element (`style`, `innerHTML`…) is
  `PDX_NAME_RESERVED` (#750).

### Examples

```pdx
<template>
  <span>{{ label }}</span>
</template>

<script>
@prop label: string = 'Choose';
let open = $signal(false);
@host { role="combobox" :aria-expanded="open" @keydown="onKey" }
function onKey(e: KeyboardEvent) { if (e.key === 'Enter') open = !open; }
</script>
```

**Landed** (#133): `@host` compiles into the descriptor's `host`, which core's `bindHost` applies after
setup with the render's context. A binding and a listener are built by the template's own rewrite, so
they take the same forms and modifiers; a listener is removed on disconnect; `PDX_HOST_INVALID_ATTRIBUTE`
names which of the three forms it is, and that attribute is not compiled. A generic argument is told
by its name, `T="…"`: a capitalised identifier, which an HTML attribute never is.

### Since

beta (#133)

## @expose, refs and commands

### Syntax

```ebnf
ExposeDecl ::= "@expose" S Identifier ( S? "," S? Identifier )* End
RefBinding ::= ":ref" "=" AttrValue
```

### Semantics

`@expose` defines the component's public instance type (#140): a `:ref` to the component is typed
from it, and nothing else of the component is reachable through the ref in the editor. Exposed
methods are also **invoker commands**: the runtime listens to the `command` event on the host and
calls the exposed method named by the command without its `--` prefix, so
`<button commandfor="confirm" command="--open">` opens `<app-dialog id="confirm">` with no script.
Descriptor: `expose: ['open', 'close']`.

An exposed `$signal` or `$derived` is its **value** on the element, not the function the component
keeps it in (#752): `el.selected` reads it. A `$signal` is written with `el.selected = v`, which the
component sees; a `$derived` is read-only. The `.d.ts` types a `$derived` as `readonly name: T` and a
`$signal` as `name: T`, `T` being the type the declaration was written with, `unknown` without one.

### Rules

- A `commandfor` whose target id is not in the template: `PDX_COMMAND_TARGET_MISSING`; a custom
  command that is not an exposed method of a known component: `PDX_COMMAND_UNKNOWN`; built-in commands
  (`show-modal`, `close`, `toggle-popover`, …) are checked against the target element's type.
- Guidance: a declarative prop first, `commandfor` for an action a button triggers, a ref for what a
  prop cannot express (`focus()`, `scrollTo()`).
- `PDX_EXPOSE_UNDECLARED` as in alpha.

### Examples

```pdx
<template>
  <dialog :ref="box"><slot></slot></dialog>
</template>

<script>
let box = $signal<HTMLDialogElement | null>(null);
function open() { box?.showModal(); }
function close() { box?.close(); }
@expose open, close;
</script>
```

```pdx
<template>
  <button commandfor="confirm" command="--open">Delete</button>
  <app-dialog id="confirm">Sure?</app-dialog>
</template>

<script>
</script>
```

**Landed** (#140). Core listens for `command` on every host that exposes something, and calls the
exposed method with no arguments; a built-in command (no `--`) is left to the platform. The editor
types a `:ref` declared `$signal(null)` on a component as the element plus what the component exposes —
manifest methods for a library component, `@expose` for a `.pdx` — so the element's own API
(`focus()`) stays reachable and anything else is an error. The compiler reads a library component's
methods from its manifest for `PDX_COMMAND_UNKNOWN`; a project component's commands are not checked at
compile time. `PDX_COMMAND_TARGET_MISSING` is skipped when the template binds an `:id`. The
descriptor's `expose` stays a declaration: a TypeScript component exposes with `ctx.expose`, which is
what the manifest reads.

### Since

alpha → beta (#140)

## @provide, @inject — context tokens

### Syntax

```ebnf
ProvideDecl ::= "@provide" S Identifier S? "=" S? Expression End
InjectDecl  ::= "@inject" S Identifier S "from" S Identifier ( S? "=" S? Expression )? End
```

### Semantics

A context is identified by a **token**, not a string (#139 — landed, split into #495–#498): `context<T>(name)` from `@pdxui/core`
returns one, declared in a module and imported
(`export const CurrentUser = context<User>('current-user');`). `@provide CurrentUser = me;` publishes
a value to the elements below; `@inject user from CurrentUser;` reads the nearest one, typed `User`;
`@inject theme from Theme = defaultTheme;` supplies a default. The token is the key of the Web
Components context protocol, compared by identity (#103 — landed), so a provider from another library
that uses the same token answers. With a signal as the provided value, a consumer that subscribes is
called again on each change, and a plain value is delivered once (#103 — landed). The runtime API is `provide(token, value, host)` and
`inject(token, host, default?)` (#495 — landed: `context<T>()`, `ContextValue<C>`, the two functions,
`inject` asking the protocol when no PDX provider has the token, and the library's and router's
contexts as exported tokens — `DataSourceContext`, `ErrorContext`, `RouteParams`, `<pdx-provide
:token>`, `<pdx-data-source :token>`). The runes' token form is #496 — landed: the token must be
imported, and the default is a literal or an imported name. The manifest records which tokens each
component provides and injects (#498 — landed: `provides` and `injects` in `pdx analyze`, with the
module of each token; `x-pdx-context` in the library's `custom-elements.json`).

### Rules

- No provider and no default: a run-time error naming the token and the component.
- String keys (`@provide user = …`, `@inject user;`, `@inject user as me;`) are a language change:
  `PDX_UNKNOWN_DECLARATION` (#496 — landed); `pdx migrate` generates a `contexts.ts` with one token
  per key and rewrites both sides (`@inject me from User`) (#497 — landed). A token it writes is
  `context<unknown>`: give it its type.
- `useProvided`, `tryUseProvided`, `tryInject`, `requestContext`, `provideWritable`, `useWritable`,
  `tryUseWritable` leave the public exports (#495 — landed; an import of one is `PDX_REMOVED_FORM`;
  the bus and channel APIs have left with #144 — landed).

### Examples

```ts
// contexts.ts
import { context } from '@pdxui/core';
export interface User { id: number; name: string }
export const CurrentUser = context<User>('current-user');
```

```pdx
<template><slot></slot></template>

<script>
import { CurrentUser } from './contexts';
@provide CurrentUser = { id: 1, name: 'Ada' };
</script>
```

```pdx
<template><p>{{ user.name }}</p></template>

<script>
import { CurrentUser } from './contexts';
@inject user from CurrentUser;
</script>
```

### Since

alpha → beta (#139 — landed)

## The TypeScript descriptor

### Syntax

```ts
component('pdx-select', {
  props:   { options: prop.required<Option[]>() },
  models:  { value: model<string>('', { form: true }) },
  events:  { open: event<void>() },
  slots:   { item: slot<(o: Option) => Node>() },
  states:  ['open'],
  parts:   ['trigger', 'popup'],
  expose:  ['focus'],
  host:    { role: 'combobox' },
  variants: { size: ['md', 'sm', 'lg'] },
  setup(ctx) { /* ctx typed from the fields above */ },
});
```

### Semantics

The library's components are written in TypeScript with this descriptor (owner decision 2026-10-10,
#123): every field carries the semantics of the `.pdx` declaration of the same name, and a `.pdx`
compiles into the same descriptor, so the behaviour exists once, in core. `ctx` is typed from it
(`ctx.size()` is the union; `ctx.emit('nope')` is a type error), and the manifest reads props, events,
slots, states, parts and variants from its types, not from JSDoc. The constructor form of alpha
(`props: { x: { type: String } }`) is removed: a prop is a builder's, `prop<T>()`, `prop.required<T>()` or
`prop.optional<T>()`, and a model `model<T>()`. Whether the library moves to `.pdx` was decided
by a measured pilot on three components (#137): if the medium one (`pdx-select`) needs no escape
hatch, `.pdx` becomes the default for the library. Its second run met the rule, and the owner decided
on 2026-11-10 that the library moves (#686, `packages/ui/PILOT.md`).

A library component written in `.pdx`, `src/<name>/pdx-<name>.pdx`, is in the manifest as a
TypeScript one is (#1003): the generator reads it from the compiler's description of the file, and
the two produce the same declaration. Its documentation is where the TypeScript component's JSDoc is:

- the first `/** … */` of the script, before any declaration or import, is the component's JSDoc,
  with the same tags (`@summary`, `@slot`, `@csspart`, `@cssstate`, `@cssprop`, `@capability`,
  `@fires`, `@alphaevent`, `@alphadetail`, `@alphacommit`, `@alpharename`);
- a `/** … */` directly above a `@prop`, `@model`, `@event`, `@slot`, `@state`, `@variants` axis or
  an `@expose`d function describes it; a line comment between the two does not detach it;
- a type the script imports from a package is written in the manifest as `import('pkg').Name`, so
  it resolves where the manifest is read.

**Landed** (#123): the builders `prop`, `prop.required`, `event`, `model` and `slot` (`@pdxui/core`),
every field above in the descriptor's type, and the behaviour of two of them. `props` types `ctx`
from each type argument; a `prop.required` the host does not set is reported in development. `events`
types `ctx.emit` — the name is a declared one and the detail its type — and, since #138, an event
bubbles only when declared `{ bubbles: true }`; emitting an undeclared one is reported in development
and still dispatched. A `.pdx` compiles its `@event` names into `events`, `(bubbles)` as
`{ bubbles: true }`. The manifest reads a prop's type and an event's detail type from the
type arguments; `pdx-select` and `pdx-toggle` are written this way. The other fields are typed and get
their behaviour in their own issues (`states` landed since, #132; `models`, #124; `slots`, #489: each
is a function property of the element, which `@render` calls; `variants`, #512: each axis is a String
prop typed with its values, defaulting to the first, and reflected on the host as an attribute — a
value outside the axis reflects the default — and the manifest lists the axes, from which
certification generates one scenario per value; the design build half is in [styles.md](styles.md)).

**Landed** (#300): the constructor form is removed. `props` and `models` take what a builder returns,
which carries a mark an object literal does not have: `{ type: String, default: '' }` written by hand is a
type error, and in development `component()` throws, naming the prop or the model and the builder to
use. Every library component declares its props with `prop<T>()` (#872), and a `.pdx` compiles each
`@prop` and `@model` into `prop(default, { type })`, `prop.required({ type })` or
`prop.optional({ type })`.

### Since

beta (#123, #137, #300)
