# The script

The `<script>` of a component: TypeScript statements, some of which are **declarations** — a
line that starts with `@` — and some of which call a **`$` rune**. The compiler reads the
declarations line by line, rewrites every read and write of a `$signal`, and wraps what is left in
the component's `setup(ctx)`. This page defines the declarations of a component and the `$` runes;
the route declarations are in [routing.md](routing.md), `@fetch`, `@form`, `@store` and `$store` in
[data.md](data.md).

## The script and its rewrite

```ebnf
Script               ::= ( S? ScriptItem )* S?
ScriptItem           ::= Declaration | Statement
Declaration          ::= ComponentDeclaration | RouteDeclaration | DataDeclaration
ComponentDeclaration ::= PropDecl | EventDecl | SlotDecl | ExposeDecl | ProvideDecl | InjectDecl
                       | TagDecl | UseDecl | SnippetDecl | I18nDecl | RawBlock
Statement            ::= /* a TypeScript statement, the $ runes included */
```

`RouteDeclaration` is any declaration of [routing.md](routing.md), `DataDeclaration` any of
[data.md](data.md); the others are defined below.

- **A declaration is a line.** The analyzer first splits the script at every `;` outside brackets,
  strings and comments, then reads it line by line: a declaration is recognised where a line starts
  with `@keyword` in code (not in a comment or a string). A declaration of a known keyword that matches
  none of its forms is dropped and raises `PDX_UNKNOWN_DECLARATION`, whose hint is the form below.
  **One reading rule** (#524): any declaration may span lines when it opens a balanced `{ … }` or
  `( … )` on its first line; it is read to the line where the blocks its first line opened have all
  closed. What that line opens next is the declaration's own — `@form`'s options after its schema —
  and a body, `@raw { … }`, `@action …(…) { … }` or `@snippet …(…) { … }`, keeps its lines and is read
  to its balanced `}`. A `//` comment on a line read onto another is dropped. A declaration with no
  block (`@guard 'x';`, `@tag 'app-x';`) is written on one line.
- **One grammar.** Every script is read this way, with or without `setup`, whatever it contains
  ([file.md](file.md#the-file)); the legacy markers and `@mixin` are removed forms.
- **What the template sees.** Every top-level `const`, `let`, `function`, rune and declared name is
  returned from `setup` to the template, except a name that starts with `_`: a template that reads
  one raises `PDX_PRIVATE_REF` (error). A prop, an event, a snippet and an import reach the template
  whatever they are called.
- **Three names can be the setup context's** (#1957). What `setup` returns is copied onto its
  context, and the code the compiler writes calls three of the context's members after that: `el` in
  the template's listeners, always; `emit` in an `@event`'s emitter, when the component declares one;
  `state` in a write to an `@state` binding, when it declares one. A declaration or a `@part` of
  one of those names would replace it, and is `PDX_NAME_RESERVED` (error); `@host el;` is allowed,
  since it names the same element, and `let state = $store({…})` is, where no `@state` is written. So is a
  declaration named after a word the template keeps for itself — `of`, `ctx`, a keyword — which the
  template would never read as the component's; a part may take one, as the template never reads a
  part. `track`, `frame`, `expose` and `states` are called only while the setup runs, and stay free.
- **The rest is TypeScript**, type-erased (file.md). A syntax error raises
  `PDX_SCRIPT_SYNTAX_ERROR`; two top-level declarations of one name (runes, `@prop`, imports,
  functions, classes, variables) raise `PDX_DUP_DECLARATION`.
- **Nothing the script makes is exported.** The script is the body of the component's setup, run once
  per instance. An `export` of a value raises `PDX_SCRIPT_EXPORT`, and the declaration is compiled
  without it; a type export is erased like any type. What other files share goes in a `.ts` module. A
  `@store` module and a `.pdx.ts` module are modules, and keep their exports.
- **A re-export is the module's** (#1352). `export { X } from './x'`, `export { X as Y } from './x'`
  and `export * from './x'`, on one line or several, are statements of the component's module: they
  are emitted beside its imports, outside the setup, and the `.d.ts` re-exports them. A component
  whose entry also gives its API, as `@pdxui/ui/data-source` gives `DataSourceContext`, keeps it there.
  An `export { a }` with no `from` is the script's own name, and stays `PDX_SCRIPT_EXPORT`.
- **An import from `@pdxui/core` joins the module's own**, the one import the compiler writes for
  what the module calls. An alias that takes a name that import binds to another export —
  `import { component as defineComponent }` — would declare it twice, and is `PDX_IMPORT_NAME_TAKEN`
  (error, #1254). Importing the export the compiler binds, `import { signal }`, is merged as it is.

**Initial values from local data.** When a `$signal` or `$store` initializer
reads a local binding from the setup body, it sees the preceding changes
to that binding. Declare the local before the initializer and read the
result after the declaration. For example, the initial count below is 2.

```pdx
<template><p>{{ count }}</p></template>
<script>
const entries = ['first'];
entries.push('second');
let count = $signal(entries.length);
entries.push('third');
</script>
```

**The signal rewrite.** One pass over the TypeScript AST (`signal-rewrite-ast.ts`) rewrites the setup
body, the bodies of `$effect`, `$watch`, `onMount` and `onDestroy`, every `$derived` expression and
every `@provide` value. A `$signal` named `count` lives in the module as `__count`; a prop or a
`$derived` named `total` is a callable `total`:

| Written | Generated |
|---|---|
| `count` (a read) | `__count()` |
| `count++`, `++count` / `count--`, `--count` | `__count.set(__v => __v + 1)` / `__count.set(__v => __v - 1)` |
| `count += x` (and `-=` `*=` `/=` `%=` `**=` `&=` `\|=` `^=` `<<=` `>>=` `>>>=`) | `__count.set(__v => __v + x)` |
| `count \|\|= x`, `count &&= x`, `count ??= x` | `(__count() \|\| __count.setRaw(x))`, likewise — the short circuit stays, and `x` is stored as it is |
| `count = x` | `__count.setRaw(x)` — `x` is stored even when it is a function |
| `count = f(count)` (the right side reads `count`) | `__count.setRaw(f(__count.peek()))` — the read on the right side is untracked, so inside an effect the assignment does not make the effect depend on what it writes |
| `count.peek()`, `count.setRaw(v)` | `__count.peek()`, `__count.setRaw(v)` — the signal's own methods |
| `handler(a)` (a `$signal` called) | `__handler()(a)` — the value is read, then called |
| `cell?.(a)`, `format(a)` (a typed `@slot`, or a `@prop` whose type is a function or a union with a function in it, called) | `cell()?.(a)`, `format()(a)` — the same: the value is read, then called (#1451, #1695) |
| `{ count }` (shorthand property) | `{ count: __count() }` |
| `total` (a prop or a `$derived`, read) | `total()` |
| `total.peek()` (a prop or a `$derived`) | `total.peek()` — its own `peek`, the value untracked, as on a `$signal` (#676) |
| `untracked(() => count)`, `untracked(() => total)` (core's `untracked`, imported by the script) | `__count.peek()`, `total.peek()` — the same value, read with no closure handed to `untracked` (#1287); any other body is left to `untracked` |

An assignment stores its value; an update (`++`, `--` and the arithmetic and bitwise compound
operators) computes the new value from the old one. So a `$signal` holds a function as it holds any
other value: `onSave = () => save()` stores the arrow, and `onSave()` calls it.

A parameter or a local of the same name shadows the signal and is not rewritten; nor is a property
name (`row.count`), a declared name, or a name inside a type (`interface Row { count: number }`,
`x as { count?: number }`), which is the type's and is erased (#675). A prop whose type has no
function in it, or a `$derived`, in callee position (`total(…)`) is left as written: it is the read
form. A union with a function among other kinds, `string | ((file: File) => string)`, is an `Object`
prop, and still read, then called: the script calls it after it has checked it holds a function.

A `@prop` whose type is a function type (`(n: number) => string`, or one in a union with `null`) is a
`Function` prop: its default is the function itself, never called as a factory, and every instance
shares it (#1451).

## Component declarations

What a component declares to the outside is also how two components reach each other: one
declaration per direction, each visible in the file.

| Direction | The declaration |
|---|---|
| Parent → child, data | `@prop`; `@model` when the child writes it back |
| Child → parent | `@event`, dispatched on the component, not bubbling unless `@event(bubbles)` |
| Parent → child, an order | `@expose` + a typed `:ref`, or `commandfor` / `command` |
| Ancestor → descendants | `@provide Token` / `@inject name from Token` |
| The whole app | `@store` ([data.md](data.md)) |

The untyped `createBus`, `createChannel` and `createCommands`, and `createCompoundParent`, are not
exported: an import of one is `PDX_REMOVED_FORM`, naming the declaration to write instead (#144).

A component documents itself in JSDoc, as a TypeScript `component()` does (#1003). The first
`/** … */` of the script, before any declaration or import, is the component's own: its prose and
its tags (`@summary`, `@csspart`, `@cssstate`, `@cssprop`, `@slot`, `@capability`, `@fires`). A
`/** … */` directly above a declaration — `@prop`, `@model`, `@event`, `@slot`, `@state`, an
`@variants` axis, a function or a `const` — describes that declaration; a line comment between the
two does not detach it. The library's manifest reads both (`describeComponent` in the compiler).

### @prop

#### Syntax

```ebnf
PropDecl ::= "@prop" S Identifier S? "?"? S? ":" S? Type ( S? "=" S? Expression )? S? ";"?
```

The analyzer's forms: `@prop name: Type;`, `@prop name: Type = default;`, `@prop name?: Type;`

#### Semantics

Declares a prop: an attribute-synced signal on the element, with TypeScript's rule (#130):

| Written | Meaning |
|---|---|
| `@prop id: string;` | required — a parent that omits it does not compile |
| `@prop label: string = '';` | optional, with a default |
| `@prop hint?: string;` | optional; when absent it holds its runtime type's empty value |

It becomes an entry of the component's `props` object, `name: { type: T, default: d }`, where `T`
is `String`, `Number` or `Boolean` for `string`, `number`, `boolean`, `Array` for a type ending in
`[]`, and `Object` for every other type. A union, `null` and `undefined` aside, takes the kind its
members share (#960): `'top' | 'bottom'` is a `String`, `1 | number` a `Number`, `true | false` a
`Boolean`; a union of kinds, or with a member that is none of these (`Favourites | null`), is an
`Object`. A `String`, `Number` or `Boolean` prop reads its attribute, kebab-case or not; an `Object`
prop is a property only. The default is emitted as written, except
an array or object literal for an `Array` or `Object` prop, which is emitted as a factory,
`default: () => ([])`, so that each instance gets its own (#677); and a
required prop carries `required: true`, which core reports in development when the host does not
set it. A prop with no default that is absent holds the empty value of `T`: `''`, `0`, `false`,
`[]`, or `null` for `Object` — and `null` when its type says `null` (`'top' | 'bottom' | null`). Where the setup reads the name, it declares `const name = ctx.name;`
and the rewrite turns each read into `name()`; in a `$signal` or `$store` initialiser the read is
`ctx.name.peek()`, the value at setup time. The `.d.ts` gets `name: Type` for a required prop and
`name?: Type` for the others. The descriptor's builders are `prop.required<T>()`, `prop<T>(d)` and
`prop.optional<T>()`.

#### Rules

- A parent template that uses the component without a required prop — no attribute, no binding,
  in camelCase or kebab-case — raises `PDX_PROP_REQUIRED` (error), at the tag. Checked for project
  components and for library components whose manifest marks the prop `required`.
- `pdx migrate` adds `?` to every `@prop` with no default: in alpha such a prop was optional, and
  the `?` keeps that meaning (#130).
- The type annotation is required: `@prop name;` raises `PDX_PROP_NO_TYPE` and nothing is generated.
- A type with unbalanced brackets or a trailing `|`, `&`, `,` raises `PDX_PROP_INVALID_TYPE`.
- A default that does not look like its type (`@prop n: number = 'x'`) raises `PDX_PROP_TYPE_MISMATCH`.
- Two `@prop` of one name raise `PDX_DUP_PROP`; a prop and another top-level declaration of the same
  name raise `PDX_DUP_DECLARATION`.
- A component that assigns its own prop raises `PDX_PROP_WRITE`.
- A prop is a property of the element: one named after a member of the element class (`body`,
  `track`, `emit`, `frame`, `attr`, the lifecycle callbacks, the form-associated API) would replace
  it, and raises `PDX_NAME_RESERVED` (#542). `form` is allowed, for a form component. So do the
  `HTMLElement` members whose replacement breaks the element for code outside it: `style`,
  `children`, `dataset`, `classList`, `className`, `innerHTML`, `textContent`, `shadowRoot` and the
  `on*` event handlers (#545). `id`, `title`, `prefix` and `offsetTop` are allowed.
- The declaration is one line: a type written across lines is not read — not checked today.

#### Examples

```pdx
<template>
  <button :disabled="disabled">{{ label }} · {{ clicks }}</button>
</template>

<script>
@prop label: string = 'Save';
@prop disabled: boolean = false;
@prop start: number = 0;
@prop tags: string[] = [];
@prop size: 'sm' | 'md' | 'lg' = 'md';
@prop id: string;
@prop hint?: string;
let clicks = $signal(start);
</script>
```

#### Since

alpha; required props and `?` since beta (#130)

### @model

#### Syntax

```ebnf
ModelDecl     ::= "@model" S Identifier S? ":" S? Type ( S? "=" S? Expression )? ( S? ModelOptions )? S? ";"?
ModelOptions  ::= "{" S? ModelOption ( S? "," S? ModelOption )* S? "}"
ModelOption   ::= "form" ( S? ":" S? Expression )? | "missing" S? ":" S? Expression | "length" S? ":" S? Expression | "attribute" S? ":" S? ( "string" | "number" | "boolean" | "json" )
```

The analyzer's form: `@model name: Type = default;`

#### Semantics

Declares a prop the component writes, which a parent binds both ways with `::name`
([template.md](template.md)). It is a prop — the same attribute, property, coercion and `.d.ts`
entry — declared in the descriptor's `models` instead of `props`: `models: { name: { type: T,
default: d } }`. In the script the name is a signal: the setup declares `const __name = ctx.name;`,
a read is `__name()` and an assignment `__name.set(…)`. Core's model signal writes the prop and
dispatches `<kebab-name>-change` with `detail: { value }`, not bubbling — `selectedId` dispatches
`selected-id-change`. A write that does not change the value dispatches nothing, and the parent
setting the property dispatches nothing either, so a value is never echoed back. The `.d.ts`
`Events` interface gets `'<kebab-name>-change': { value: Type }`, and the project manifest lists the
component's `models`.

#### Rules

- The rules of `@prop` apply: `PDX_PROP_NO_TYPE`, `PDX_PROP_INVALID_TYPE`, `PDX_PROP_TYPE_MISMATCH`,
  `PDX_DUP_PROP`, `PDX_DUP_DECLARATION`.
- Assigning a model is the point of it: it never raises `PDX_PROP_WRITE`.
- `@model name: T = d { form };` (form association, #135) is the same model with `form: true` in its
  descriptor entry; core makes the component form-associated through it
  ([components.md](components.md) → «@model»). The option is taken off before the type and
  the default are read, with or without a default. `{ form: () => expr }` (#751) also says what the
  form submits: it compiles to `ctx.formValue?.(() => expr);` at the end of the setup, rewritten as the
  script is.
- `{ form, missing: () => expr }` (#1039) says when the value counts as missing for `required`, in
  place of core's own rule (`null`, `''`, `false`, an empty array), which never calls an object missing.
  It compiles to `ctx.formMissing?.(() => expr);` at the end of the setup, rewritten as the script is.
  `required` still decides whether missing is an error, and `error` still wins. `missing` without `form`
  is `PDX_UNKNOWN_DECLARATION` (error): only a form model is judged by `required`.
- `{ form, length: () => expr }` (#1865) says how long the value is, for a value whose length is not
  its string's — a rich text counts its text, not its markup. It compiles to `ctx.formLength?.(() => expr);`
  at the end of the setup, rewritten as the script is. Core judges it against the component's
  `maxlength` prop: the validity is `tooLong`, with the `validation.maxLength` message, while the
  length is over it, and `0` is no limit. `error` still wins, and `tooLong` comes before `required`.
  `length` without `form`, or on a component with no `maxlength` prop, is `PDX_UNKNOWN_DECLARATION`
  (error): nothing would judge it.
- `{ attribute: string }` (#753) says how the attribute is read — `string`, `number`, `boolean` or
  `json` — apart from the type: it is the descriptor entry's `type`, `String`, `Number`, `Boolean` or
  `Object`, and the `.d.ts` keeps the type as written. Without it the reading is derived from the type,
  as for a `@prop`: `string` is a string, `number` a number, `boolean` a boolean, a union of one kind
  that kind (`'view' | 'edit'` a string, #960), an array or anything else JSON. The options are comma-separated, in any order, beside `form`. Another word is
  `PDX_MODEL_ATTRIBUTE_UNKNOWN` (error).
- A model whose type unites values whose attribute is read differently — two or more of a string, a
  number, a boolean and an array of them, `null` and `undefined` aside, as `string | string[] | null` —
  with no `{ attribute }`, is `PDX_MODEL_ATTRIBUTE_AMBIGUOUS` (warning): the type alone reads it as JSON,
  so `value="1"` is the number 1. A union of literals of one kind (`'sm' | 'md'`) is not.
- A `@prop` takes `{ attribute: … }` too (#1347), its one option in braces, read the same way:
  `@prop columns: number | 'auto' = 3 { attribute: string };` is `prop(3, { type: String })`, and the
  `.d.ts` keeps `number | 'auto'`. A last group holding `form`, `missing` or `length` is a model's option, so on a
  prop it stays the default it reads as (`= { form }`). Without the option, a prop whose type unites values
  whose attribute is read differently is `PDX_PROP_ATTRIBUTE_AMBIGUOUS` (warning): it is an Object prop,
  whose attribute is not observed, so a later `columns="2"` sets nothing, and the one present at mount is
  read as JSON. A union with an object type (`DataSource<T> | null`) is a property by intent and is not
  reported.

#### Examples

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

A value that is one string from the attribute, or an array of them set on the property:

```pdx
<template>
  <p>{{ Array.isArray(value) ? value.join(', ') : value }}</p>
</template>

<script>
@model value: string | string[] | null = null { attribute: string };
</script>
```

#### Since

beta (#124); `{ attribute }` beta (#753)

### @event

#### Syntax

```ebnf
EventDecl   ::= "@event" ( "(" S? EventOption ( S? "," S? EventOption )? S? ")" )? S ( Identifier | StringLiteral ) ( S? ":" S? Type )? S? ";"?
EventOption ::= "bubbles" | "cancelable"
```

The analyzer's form: `@event name: PayloadType;`, `@event(bubbles) name: PayloadType;`,
`@event(cancelable) name: PayloadType;` or both, `@event(bubbles, cancelable)`; a kebab-case name is
quoted, `@event 'open-change': PayloadType;` (#749).

#### Semantics

Declares an event the component dispatches, and a function of the same name that dispatches it:
`const name = (detail) => ctx.emit('name', detail);`, declared before the rest of the setup so any
statement can call it, and returned to the template. `ctx.emit` dispatches a `CustomEvent` on the
host with `detail`, and **the event does not bubble** (#138): `bubbles: false, composed: false`, like
Angular's `output()`, so an event named `change` or `close` is never confused, on an ancestor, with
the native events of the same name rising from the inputs inside. `@event(bubbles) name` opts in:
the emitter passes `{ bubbles: true }`, and the event bubbles and crosses shadow roots. The descriptor
declares the same (`events: { name: event({ bubbles: true }) }`). `@event(cancelable) name` (#1035)
makes it an event a listener can refuse: the emitter passes `{ cancelable: true }` and **returns** what
the dispatch returns, false when a listener called `preventDefault()`, so the component writes
`if (!beforeMove(d)) return;`, as a TypeScript component reads `ctx.emit`. The descriptor declares it
`event({ cancelable: true })`, and core makes every dispatch of that event cancelable. The two options go
together in either order, each once. Without a type the payload is
`void`. The `.d.ts` gets an `Events` interface; a parent listens with `@name="…"` on the component
([template.md](template.md)).

A quoted name (#749) declares an event no identifier can spell, as the library's kebab-case ones:
`@event 'open-change': { value: boolean };` dispatches `open-change`, and its function is the
camelCase of the name, `const openChange = (detail) => ctx.emit('open-change', detail);`. A parent
listens with `@open-change="…"`; the manifest, the `.d.ts` and the editor list it under the quoted
name.

#### Rules

- A line `@event …` that is not this form raises `PDX_MALFORMED_EVENT`. That includes an unquoted
  name that is not an `Identifier`: `@event pdx-change: T` is an error; `@event 'pdx-change': T` is
  the form.
- `@event(…)` with an option other than `bubbles` or `cancelable`, or one written twice, raises
  `PDX_UNKNOWN_DECLARATION`, its hint the forms.
- A quoted name is lowercase words of letters and digits, starting with a letter, joined by single
  hyphens; anything else raises `PDX_UNKNOWN_DECLARATION`, its hint the form.
- An event whose function would be a reserved word of JavaScript — `@event delete`, `@event 'import'`,
  `@event new` — raises `PDX_EVENT_NAME_RESERVED` (error) and is not declared (#1130): no `const` can
  be named so, and `delete({ … })` is the delete operator, not a call. The hint suggests a name, a past
  participle as a rule (`deleted`, `imported`); `remove`, `before-import` and `deleted` are fine.
- The function is the only way to dispatch from a `.pdx`. `$emit('name', x)` is removed (#138):
  `PDX_REMOVED_FORM`. `pdx migrate` rewrites it to `name(x)` and adds `@event name: unknown;` when the
  script does not declare it; a hyphenated name becomes its camelCase, with `@event 'x-y': unknown;`
  (#749), and a name that is neither is listed for a person.
- `@event name` keeps its spelling and no longer bubbles: `pdx migrate` writes `(bubbles)` on every
  existing `@event`, which keeps what it did. `PDX_EVENT_BUBBLES_UNUSED` (info) then lists each one
  that no template in the project listens to above the component, so the marker can be removed.
- Two `@event` of one name raise `PDX_DUP_EVENT`, and so do two with one function
  (`@event 'open-change'` beside `@event openChange`).
- A name with an uppercase letter raises `PDX_EVENT_NAME_CASE`: HTML lowercases the parent's listener
  attribute, which then never matches.
- A function the script declares under the same name replaces the generated one.

#### Examples

```pdx
<template>
  <button @click="save">Save</button>
</template>

<script>
@event saved: { id: string };
@event(bubbles) closed;

function save() {
  saved({ id: 'a1' });
  closed();
}
</script>
```

An event the parent can refuse:

```pdx
<template>
  <button @click="archive()">Archive</button>
</template>

<script>
@event(cancelable) 'before-archive': { id: string };
@event archived: { id: string };

function archive() {
  if (!beforeArchive({ id: 'a1' })) return;
  archived({ id: 'a1' });
}
</script>
```

#### Since

alpha; `(cancelable)`, beta (#1035)

### @slot

#### Syntax

```ebnf
SlotDecl      ::= "@slot" S Identifier "?"? S? ":" S? SlotSignature S? ";"?
                | "@slot" S Identifier ( S? ":" S? Type )? S? ";"?          /* the alpha object form */
SlotSignature ::= "(" S? ( SlotParam ( S? "," S? SlotParam )* )? S? ")"
SlotParam     ::= Identifier S? ":" S? Type
```

The analyzer's form: `@slot row: (item: T, index: number);`

#### Semantics

With a signature, `@slot` declares a **typed snippet** (#489): a template the parent provides and the
component renders with `@render row(it, i)` ([template.md](template.md)). The parent writes it inside
the component's tag, `@snippet row(u, i) { … }`; a script that is not PDX assigns a function to the
element's property of the same name, `el.row = (item, i) => node`. The descriptor declares it,
`slots: { row: slot() }`, and core keeps the function in a signal: a function assigned after the
render renders too. Without `?` the parent must provide it; with `?` it is optional, and `@render
row?.(…)` renders nothing, or its `@else` block, when the parent gives none.

A snippet is a function the component calls, not content projected into it: one rendered inside an
`@if` that becomes true later renders like anything else there — the case the alpha's scoped
`<slot>` failed.

Without a type, `@slot name;` declares a slot of plain content projection, `<slot name="name">` in the
template; the `.d.ts` gets `name: {}` in its `Slots` interface. The alpha object form,
`@slot name: { row: Item };`, which named the scope of a scoped `<slot>`, is removed (#492):
`PDX_REMOVED_FORM`, and `pdx migrate` rewrites it to the signature `@slot name?: (row: Item);`.

#### Rules

- A use of the component that does not fill a slot declared without `?` raises `PDX_SLOT_REQUIRED`
  (error), at the tag.
- The script reads a typed snippet by its name, as it reads a prop (#1291): `row` is the function the
  parent gave, or `undefined`, for a component that draws from its script (`row(item, i)` builds the
  node). A projection slot is not a value, and the script has no name for it.
- A signature whose parentheses do not close (`@slot row: (item`) raises `PDX_UNKNOWN_DECLARATION`,
  and so does `@slot` with no name.
- The name becomes a property of the element: a member of the element class (`body`, `track`,
  `emit`, …) is `PDX_NAME_RESERVED` (#542), and so is an `HTMLElement` member that breaks the
  element when replaced (`style`, `children`, an `on*` handler, … — see `@prop`) (#545).
- The name is an `Identifier`; a hyphenated slot name cannot be declared — not checked today.

#### Examples

```pdx
<template>
  <ul>
    @for (items as it, i; track it.name) {
      <li>@render row(it, i)</li>
    }
  </ul>
  @render empty?.() @else { <p>Nothing yet.</p> }
</template>

<script>
@prop items: { name: string }[] = [];
@slot row: (item: { name: string }, index: number);
@slot empty?: ();
</script>
```

#### Since

alpha; the signature form, beta (#489)

### @generic

#### Syntax

```ebnf
GenericDecl   ::= "@generic" S TypeParameter ( S? "," S? TypeParameter )* S? ";"?
TypeParameter ::= Identifier ( S "extends" S Type )?
GenericArgument ::= Identifier "=" AttrValue      /* on the component's tag: T="User" */
```

The analyzer's form: `@generic T extends { id: string };`

#### Semantics

Declares the component's type parameters (#490), for the props and the typed snippets that use them:
`@prop items: T[];` and `@slot row: (item: T, index: number);` say that the item a snippet receives
is an element of `items`. It generates nothing in the module. In a parent, the editor infers `T` from
the props bound on the tag (`:items="users"` gives `T = User`) and types the parameters of a
`@snippet` written there; `T="User"` on the tag sets it where inference cannot. `pdx check --types`
does not type them yet: it projects the template without the components' declarations.
That attribute is a type, not an attribute of the element, and is not written into the page.

The component's `.d.ts` declares each type parameter its types name as its constraint,
`type T = { id: string };`, `unknown` without one: the element in `HTMLElementTagNameMap` has no type
argument (#1335). A type the script imports and the `.d.ts` names is imported there as a type, and
re-exported when it comes from one of the component's own modules (a relative path), so the
component's entry gives the types its interface mentions.

#### Rules

- With no type parameter, `@generic ;`, it raises `PDX_UNKNOWN_DECLARATION`.
- A type argument on a tag is an attribute whose name starts with a capital letter, on a component.
- That `T="…"` names a type the parent can see, and that the inferred `T` meets its constraint, is
  not checked: an error there is not reported on the template.

#### Examples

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
@prop items: T[] = [];
@slot row: (item: T, index: number);
</script>
```

#### Since

beta (#490)

### @expose

#### Syntax

```ebnf
ExposeDecl ::= "@expose" S ( "get" S )? Identifier ( S? "," S? Identifier )* S? ";"?
```

The analyzer's form: `@expose methodA, methodB;`, and `@expose get isEmpty;` (#1423).

#### Semantics

Puts the named members on the host element, for a parent that holds a reference to it: the setup
ends with `ctx.expose({ methodA, methodB })`, which defines them as properties of the element that the
outside cannot reassign. A function or a constant is exposed as it is. A reactive name is an accessor
to its value (#752): a `$signal` gets a getter and a setter, so the outside reads `el.open` and writes
`el.open = true`, a write the component sees, the value stored as it is, as an assignment does; a
`$derived` gets a getter alone and is read-only. The `.d.ts` declares them on the element, a `$derived`
`readonly`, each with the type its declaration was written with (`$signal<T>`, `$derived<T>` or an
annotation), `unknown` without one.

`@expose get name` names a function of the script and exposes a read-only property whose getter calls
it when it is read (#1423): `get name() { return name(); }`. It is not reactive, and nothing is created
at mount, as with a TypeScript component's `get name()`; a `$derived` costs a signal and a computed per
instance, which is its price for being readable inside an effect. Use `get` for a value the outside
asks for now and then (`el.isEmpty`), and a `$derived` for one it follows. The `.d.ts` declares it
`readonly`, of the function's return type; `get` applies to every name on its line.

#### Rules

- A name the component does not declare raises `PDX_EXPOSE_UNDECLARED`.
- `@expose get` on a name that is not a function raises `PDX_EXPOSE_GET_NOT_FUNCTION`.
- Several `@expose` lines add up.
- An exposed `$signal` or `$derived` counts as used: no `PDX_UNUSED_REACTIVE`, its reader is outside.

#### Examples

```pdx
<template>
  @if (open) { <p class="panel">Details</p> }
</template>

<script>
let open = $signal(false);

function show() { open = true; }
function hide() { open = false; }

@expose show, hide, open;
</script>
```

```pdx
<script>
let text = '';

function isEmpty(): boolean { return text.length === 0; }

@expose get isEmpty;
</script>
```

#### Since

alpha; `get`, beta (#1423)

### @part

#### Syntax

```ebnf
PartDecl      ::= "@part" ( "(external)" )? S PartName ( S? "," S? PartName )* S? ";"?
PartName      ::= [A-Za-z_$] [A-Za-z0-9_$-]*
PartAttribute ::= 'data-part="' PartName '"'
```

The analyzer's form: `@part trigger, popup;`, and `data-part="popup"` on the element.

#### Semantics

A named, public element of the component. `@part popup;` in the script, and `data-part="popup"`
written literally on the elements of the template it names — the script's own `@snippet` bodies
included, which the template renders with `@render` (#1412). The attribute stays in the page, so a
theme or a test reaches the element as `pdx-menu [data-part="popup"]` — with the component's
`:state()` and its tokens, the public styling surface; its internal classes are not. In the script the
name is the element: a signal that holds it while it is rendered and `null` otherwise, as a `:ref`
written to a `$signal(null)`, so `popup?.focus()` needs no `:ref`. The descriptor declares
`parts: ['popup']`, and the manifest lists them.

A part is every element that carries it (#988). When the template can render more than one of them at
the same time — on an `@for` row, on two siblings, in two separate blocks, beside an `@for`, in a
`@snippet` body — the name is the **array** of the rendered elements, in document order, and `[]`
while none is. On alternative branches of one chain (`@if` / `@else if` / `@else`, a `@switch`'s
cases, the states of a `@defer`, an `@await` or a `@try`) at most one renders, and the name is that
element or `null`.

#### Rules

- A declared part on no element raises `PDX_PART_MISSING`; a `data-part` with no declaration,
  `PDX_PART_UNDECLARED`.
- An array part follows every element that comes or goes at once, and is put back in document order
  in a microtask; a row that only moves keeps its place until an element comes or goes.
- A name the script declares itself is that declaration (#999). A `$signal` receives the part's
  element; a `@prop`, a `@model`, a `@slot` (#1112), an import (#1066), a function or a constant keeps its meaning, the element is not bound
  to it, and a `:ref` on the element reaches it; without one, `PDX_PART_NAME_TAKEN` (info) says so —
  except for a `@prop` or a `@model` (#1503), whose name the script reads as the prop on purpose.
- A part whose name nothing reads — not the script (outside `@part`), not a `@host` value, not a
  template expression — has no ref (#1268): no signal and no binding at mount. It keeps its
  `data-part`, its descriptor entry, its manifest entry and its diagnostics. Most parts are only a
  theme's and a test's, and the ref was a signal at every mount for nothing. A name a local, a
  parameter, a destructured binding or a `catch` declares is that variable, in its scope: reading it
  there is no read of the part (#1287) — `const input = inputEl` beside `@part input` keeps no ref.
  What the compiler cannot place in a scope, a name on a rune line among them, stays a read.
- The parts an `@internal` view draws are the parts of the component that imports it (#1110): that
  component declares them, its manifest lists them, and a part only a view draws is not
  `PDX_PART_MISSING`. The view declares none, and a `data-part` it draws that its owner does not declare
  is `PDX_PART_UNDECLARED` on the owner. The owner's script does not hold such an element: reading the
  name there is `PDX_PART_IN_VIEW`; the view reaches it with a `:ref`.
- `@part(external) panel;` declares a part the template does not draw (#1284): the script writes it
  on elements it builds, or on the page's own it marks, as `pdx-wizard` marks each step panel. It is
  in the descriptor and the manifest with the others, and has no ref: no rendered element would ever
  fill it. The compiler reads the writes instead, a literal `setAttribute('data-part', 'panel')` or
  `.dataset.part = 'panel'`, outside comments, in the script or in a module the script imports by a
  relative path, at any depth (#1338): a component that builds its DOM in modules of its own writes its
  parts there, as `pdx-data-grid`'s `grid-body.ts` writes `row`. With none, `PDX_PART_EXTERNAL_UNWRITTEN`.
  Where the compiler reads no files (`pdx check`, the editor), a script that imports a relative module
  is not judged. A `data-part="panel"` in the template contradicts the declaration,
  `PDX_PART_EXTERNAL_DRAWN`.
- A part's name may have a hyphen, `@part word-count;` (#1299): a styling name, `[data-part="word-count"]`,
  which the script cannot name, as it is no identifier. It has no ref, and keeps its `data-part`, its
  descriptor entry, its manifest entry and its diagnostics.

#### Examples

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

#### Since

beta (#134)

### @host

#### Syntax

```ebnf
HostDecl ::= "@host" ( S Identifier )? ( S? "{" ( S? Attribute )* S? "}" | End )
```

`Attribute` is the attribute of an element in the template. The analyzer's form:
`@host { role="combobox" :aria-expanded="open" @keydown="onKey" }`, on one line or several; with a
name, `@host el { … }` or `@host el;` (#750).

#### Semantics

Attributes, bindings and listeners on the component's own element. In a web component the host is the
element, so `role`, `aria-expanded` or a `keydown` listener belong on it, written once rather than
reached through `ctx.el`. The block compiles into the descriptor's `host`, applied after setup with the
render's context:

- a static attribute (`role="combobox"`) is set at connection, unless the element already carries it —
  the page's own `role` or `tabindex` wins;
- a binding (`:aria-expanded="open"`) is read like the template's and written whenever what it reads
  changes; `null`, `undefined` and `false` remove the attribute;
- `:class` and `:style` are the template's, not attributes (#1242), and keep what the host's author
  wrote. `:class="{ name: cond }"` toggles each class it names; a string adds its classes, and a class
  it named last time and names no more is removed. `:style="{ width: w }"` sets each property it names
  (a camelCase key is its kebab-case property, `null` clears it); a string is written to
  `style.cssText`, `null` as `''`, as in the template;
- a listener (`@keydown.enter="onKey"`) is built like the template's — a reference, an inline mutation,
  a call, an arrow — with its modifiers, and removed when the component disconnects.

A name (#750) binds the element itself: `@host el;` compiles to `const el = ctx.el;`, declared before
the rest of the setup and returned to the template, so `el.id` and `:for="el.id"` read the host. It
is a constant, not a signal, typed with core's element class. A form-associated component (a `@model`
with `{ form }`) has a `FormPdxElement`, and reads the `<label>`s that name it as `el.labels`, from its
ElementInternals (#987): the label for a `<label for>` the page wrote, live, with no document query.
Any other host is a `PdxElement`, with no `labels`, `form` or validity, as a native element that is
not a form control has none (#1246).

#### Rules

- A two-way binding (`::x`), `data-part` and a generic argument (`T="User"`) have no meaning on a host:
  each raises `PDX_HOST_INVALID_ATTRIBUTE`, whose message says which, and is not compiled.
- A `$signal` read only by `@host` counts as read, by the diagnostics and by a production build,
  which keeps it (#1242).
- The name counts as a script name: one declared again is `PDX_DUP_DECLARATION`, and a member of the
  element is `PDX_NAME_RESERVED`.

#### Examples

```pdx
<template>
  <span>{{ label }}</span>
</template>

<script>
@prop label: string = 'Choose';
let open = $signal(false);
@host { role="combobox" :aria-expanded="open ? 'true' : 'false'" @keydown.enter="open = !open" }
</script>
```

#### Since

beta (#133)

### @hydrate

#### Syntax

```ebnf
HydrateDecl ::= "@hydrate" S Triggers S? ";"?
```

`Triggers` is `@defer`'s (template.md), without `when (…)`.

The analyzer's form: `@hydrate viewport;`

#### Semantics

On a page that static generation wrote (`pdx build --ssg`), the component's host is taken over when a
trigger fires, instead of at boot (#160). The descriptor carries the triggers (`hydrate: { trigger }`).
Until a trigger fires, the host stands as the server wrote it: its setup has not run, nothing in it is
bound, and the components inside it wait for it. The first `click`, `submit`, `input`, `change` or
`keydown` on the host does not wait. It takes the host over at once and is dispatched again on the
same element, as in a `@hydrate` block of a template.

A page is a component, so `@hydrate` on a page puts off the whole route. The layout around the page
is taken over at boot, as always.

Mounted, with no generated markup, the component mounts at once: the declaration changes nothing.

#### Rules

- A trigger the runtime does not know, and `when (…)`, raise `PDX_HYDRATE_UNKNOWN_TRIGGER`. A `when`
  would read the script, which runs only once the host is taken over.

#### Examples

```pdx
<template>
  <section class="comments">
    <button @click="open = !open">Comments</button>
  </section>
</template>

<script>
@hydrate viewport;
let open = $signal(false);
</script>
```

#### Since

beta (#160)

### @state

#### Syntax

```ebnf
StateDecl ::= "@state" S StateName S? "=" S? Expression S? ";"?
           | "@state" S StateName ( S "as" S Identifier )? S? ";"?
StateName ::= [A-Za-z] [A-Za-z0-9_-]*
```

The analyzer's forms: `@state name = booleanExpression;`, a state that follows its expression, and
`@state name;`, a state the script sets by assignment (#1436), through its binding (#1441).

#### Semantics

A visual state of the host, held in the platform's custom states (`ElementInternals.states`): the
descriptor declares it (`states: ['name']`), the host attaches its internals once, and an effect sets
the state from the expression whenever what the expression reads changes
(one `ctx.states({ name: () => …, … })` for all of a component's states, tracked in one effect: a
change of anything one expression reads re-evaluates them all, #1432). A name may hold a hyphen, as a CSS custom state's does (#1230): `@state label-left = pos ===
'left';` is the state `label-left`. CSS matches it with `:state(name)` — a theme, a page or
the component itself — instead of a class or an attribute each component names its own way. The
manifest lists a component's states.

A state with no expression (#1436) is set where the script assigns it: `shown = on` compiles to
`ctx.state('shown', !!(on))`, as a component written in TypeScript calls `ctx.state` from a handler
or a timer. It has no signal and no effect, so a mount pays nothing for it until the first
assignment. A parameter or a local of the same name is that binding, not the state. It is the form
for a state written by an event, a timer or an observer; a state that is a condition over what the
script already holds is `@state name = expression;`.

The script assigns the state's binding (#1441). It is the state's name; for a hyphenated name, its
camelCase, as a quoted `@event 'open-change'` is emitted with `openChange(…)` — `@state at-top;` is
set by `atTop = on`. `as` names the binding when the script already uses the state's name:
`@state blocked as held;` beside `@prop blocked` is set by `held = on`, and `blocked` stays the prop.

#### Rules

- The expression is a boolean. A non-boolean literal, a `$signal(…)` or `$store(…)`, or a `$signal`
  that starts as a non-boolean literal raises `PDX_STATE_NOT_BOOLEAN`. `@state` is not Svelte's
  `$state`: reactive data is a `$signal`.
- A `@state` with no name, an empty expression, or a binding that is not an identifier or is a
  reserved word (`@state label-;`, `@state delete;`, `@state open as class;`) raises
  `PDX_MALFORMED_STATE`.
- A state with no expression is written, not read: a read of its binding in the script or the
  template — `if (shown)`, `shown = !shown`, `shown ||= x`, `shown++`, `:hidden="!shown"` — raises
  `PDX_STATE_READ`. A value the script reads is a `$signal`, which `@state name = signal;` follows.
- A binding the script also declares (`let shown`, `function shown`, `@prop shown`) raises
  `PDX_STATE_REDECLARED`: its assignments would set the variable, not the state. `as` gives the
  state another binding.
- Inside the component's own `<style scoped>`, the host is `:scope` (#152), so `:scope:state(open)`
  styles the component in that state; a theme or the page write `:state()` on the tag.
- Under `target: 'baseline-2024'` the state will also be mirrored as a `data-state-<name>` attribute;
  that comes with the target option (#121).

#### Examples

```pdx
<template>
  <button @click="open = !open">Menu</button>
</template>

<script>
let open = $signal(false);
@state expanded = open;
</script>
```

```css
/* A theme, or the page: the menu while it is open. */
x-menu:state(expanded) button { font-weight: 600; }
```

```pdx
<script>
// Set from a timer: no signal, no effect at mount.
@state shown;
let timer = 0;
function arm(delay: number) { timer = window.setTimeout(() => { shown = true; }, delay); }
function disarm() { clearTimeout(timer); shown = false; }
</script>
```

#### Since

beta (#132)

### @provide, @inject

#### Syntax

```ebnf
ProvideDecl ::= "@provide" S Identifier S? "=" S? Expression S? ";"?
InjectDecl  ::= "@inject" S Identifier S "from" S Identifier ( S? "=" S? Expression )? S? ";"?
```

The analyzer's forms: `@provide Token = value;` and `@inject name from Token;`.

#### Semantics

A context is identified by a token: `context<T>(name)` from `@pdxui/core`, declared in a module and
imported (`export const Theme = context<string>('theme');`). `@provide Theme = value;` publishes a
value to the elements below this one under that token: after the setup body,
`provide(Theme, value, ctx.el)`. The value is an expression of the setup, rewritten like the body,
and evaluated once: `@provide Theme = theme;` provides the signal's value at setup time,
`@provide Density = () => density;` a getter that reads it when called.
`@inject theme from Theme;` reads the value the nearest ancestor provides under the token: before
the setup body, `const theme = inject(Theme, ctx.el);`, typed by the token in the editor.
`@inject theme from Theme = 'light';` supplies a default for when no ancestor provides one:
`inject(Theme, ctx.el, 'light')`. The name is returned to the template like any other.

The token is the key of the Web Components context protocol, compared by identity: an `@inject` with
no PDX provider above asks the protocol, so a provider from another library (Lit) that uses the same
token answers, and a PDX provider answers such a library's consumers. A provided signal is writable
by whoever injects it, and a protocol consumer that subscribes is called again on each change. The
runtime API is `provide(token, value, host)` and `inject(token, host, fallback?)`; the components a
library provides context from list their tokens in its manifest, and `pdx analyze` lists an app's.

#### Rules

- The token is a name the script imports. A string key (`@provide theme = …`, `@inject theme;`,
  `@inject theme as t;`), a name the script declares itself, or a name it does not import raises
  `PDX_UNKNOWN_DECLARATION`, and nothing is generated for the line. A token declared in the script
  is a new one for each component, so nothing else could reach it.
- `@provide` without `=` raises `PDX_UNKNOWN_DECLARATION`.
- The default is written as it is emitted: a literal, or a name the script imports. It is read
  before the setup body, so a signal of the script is not yet there to read.
- An `@inject` with no provider above and no default throws
  `No provider for context "theme" above <tag>` when the component is set up — not checked at
  compile time.
- The `@provide` value is one line.
- A `$` rune as the value (`@provide Theme = $signal('dark');`) is `PDX_RUNE_POSITION`: the value is
  an argument of `provide()`, where no rune is read. Declare the signal first and provide it by name.

#### Examples

```pdx
<template>
  <div class="invoice"><slot></slot></div>
</template>

<script>
import { Theme, Density } from './contexts';

let density = $signal('compact');

@provide Theme = 'invoice';
@provide Density = () => density;

function toggle() { density = density === 'compact' ? 'comfortable' : 'compact'; }
</script>
```

```pdx
<template>
  <p :class="theme">{{ label }}</p>
</template>

<script>
import { Theme, Density } from './contexts';

@inject theme from Theme = 'plain';
@inject density from Density;

const label = 'Total';
</script>
```

#### Since

alpha; by token since #496

### @tag

#### Syntax

```ebnf
TagDecl ::= "@tag" S StringLiteral S? ";"?
```

The analyzer's form: `@tag 'app-other-name';`

#### Semantics

Registers the component under the given tag instead of the one derived from its file name
([file.md](file.md#the-tag)): `component('app-other-name', …)`. The component resolver reads
the same line, so the tag is auto-imported where a template uses it.

#### Rules

- A tag that starts with `pdx-`, the `@pdxui/*` packages' prefix, raises `PDX_TAG_RESERVED` (#136).
- An unquoted tag raises `PDX_UNKNOWN_DECLARATION`.
- Two files that end up with one tag raise `PDX_TAG_COLLISION`.
- That the string is a valid custom-element name (lowercase, with a hyphen) is not checked today:
  `customElements.define` rejects it when the module loads.

#### Examples

```pdx
<template>
  <p>Legacy card</p>
</template>

<script>
@tag 'app-legacy-card';
</script>
```

#### Since

alpha; `pdx-` reserved since beta (#136)

### @internal

#### Syntax

```ebnf
InternalDecl ::= "@internal" S? ";"?
```

The analyzer's form: `@internal;`

#### Semantics

A component only the components of its own folder render: a view of a larger component, split out of
its file. It compiles like any other, under the tag its file name gives ([file.md](file.md#the-tag)),
and its folder is its scope:

- the component that renders it imports it, `import './scheduler-month.pdx';`. The component resolver
  never auto-imports an internal tag, and a tag the script imports this way is not reported as
  unresolved;
- in a library it is part of no public surface. A library's public components are its `pdx-*` files,
  which its manifest, exports, pages and certification list; an internal one is named without the
  prefix (`scheduler-month.pdx` registers `<pdx-scheduler-month>`) and appears in none of them.

#### Rules

- A script in another folder that imports it, or a template in another folder that renders its tag (a
  project component, which the resolver knows), raises `PDX_INTERNAL_COMPONENT` (#1102). A library's
  internal component is in no export, so another package cannot reach it at all.
- `@internal` in a file named `pdx-…` raises `PDX_INTERNAL_NAMED_PUBLIC`: in a library that name is
  what makes a component public.
- `@pdxui/ui`'s manifest generator refuses a `.pdx` under `src/` named without `pdx-` whose script
  does not declare `@internal`: a component does not leave the public surface without saying so.

#### Examples

```pdx
<template>
  <ol class="month">
    @for (weeks as w; track w.key) { <li>{{ w.label }}</li> }
  </ol>
</template>

<script>
@internal;
@prop weeks: { key: string; label: string }[] = [];
</script>
```

#### Since

beta (#1102)

### @lazy

#### Syntax

```ebnf
LazyDecl ::= "@lazy" S LazyTag ( S? "," S? LazyTag )* S? ";"?
LazyTag  ::= [a-z] [a-z0-9]* ( "-" [a-z0-9]+ )+
```

The analyzer's form: `@lazy pdx-icon;`

#### Semantics

Names tags this component loads itself. The template renders them as it renders any element, so a
server render writes them in the markup, and the component resolver leaves them out of the imports it
adds to the component: the script loads each definition where it needs it, in an effect, which runs
only in a browser. A segmented control of labels never loads `pdx-icon`; one whose option names an
icon loads it the first time it renders one.

A server render that has not loaded the tag writes the element without its props, as a client render
does before the definition arrives: a prop is the client's property, never an attribute. The client's
binding gives it its props when it hydrates, and the element takes them over when its definition loads.
Where the server has loaded the tag for another component, it renders it as that component.

`@lazy` changes nothing in the compiled module: only the imports differ.

#### Rules

- A name that is not a custom element's tag raises `PDX_LAZY_NOT_A_TAG`.
- A tag that no element of the template names raises `PDX_LAZY_UNUSED`: nothing is left out of the
  imports, and the declaration is either stale or misspelled.

#### Examples

```pdx
<template>
  @for (options as opt; track opt.value) {
    <button>@if (opt.icon) { <pdx-icon :name="opt.icon"></pdx-icon> } {{ opt.label }}</button>
  }
</template>

<script>
@lazy pdx-icon;
@prop options: { label: string; value: string; icon?: string }[] = [];
$effect(() => {
  if (options.some((o) => o.icon) && !customElements.get('pdx-icon')) void import('@pdxui/ui/icon');
});
</script>
```

#### Since

beta (#1778)

### @use

#### Syntax

```ebnf
UseDecl ::= "@use" S "'" [^']+ "'" S "from" S "'" [^']+ "'" S? ";"?
```

The analyzer's form: `@use 'sl-button' from '@shoelace-style/shoelace';`

#### Semantics

Imports the package that registers a Web Component from outside the PDX resolver: the module gets the
side-effect import `import '@shoelace-style/shoelace';`. The tag is not read: only the package is.

#### Rules

- Both strings are single-quoted; any other form raises `PDX_UNKNOWN_DECLARATION`.
- That the package registers the tag is not checked today.

#### Examples

```pdx
<template>
  <pdx-button>Save</pdx-button>
</template>

<script>
@use 'pdx-button' from '@pdxui/ui/button';
</script>
```

#### Since

alpha

### @snippet

#### Syntax

```ebnf
SnippetDecl   ::= "@snippet" S Identifier S? "(" S? SnippetParams? S? ")" S? "{" Template "}"
SnippetParams ::= SnippetParam ( S? "," S? SnippetParam )*
SnippetParam  ::= Identifier ( S? ":" S? Type )?
```

The analyzer's form: `@snippet name(arg) { <div>{{ arg }}</div> }`

#### Semantics

Declares a template function the component's own template renders with `@render name(args)`
([template.md](template.md)). The body is a **template**, compiled like the component's (#489,
decision 9): `{{ arg }}`, `:attr` bindings and blocks are read, and the parameters are its names.
It is a function of the render, so the template may also call it in an expression, `{{ name(value) }}`.
A parameter's type is for the reader; the function receives what `@render` passes.

A `${arg}` in the body is text, like anywhere in a template: the alpha form, a body copied into an
`html` tagged template where `${arg}` was the parameter, is gone (#131). `pdx migrate` turns `${arg}`
into `{{ arg }}` (`script-snippet-interpolation`).

#### Rules

- The body ends at the `}` that balances the opening `{`, counted line by line; a `}` in the markup
  ends it early.
- The body's names are not checked against the script — not checked today.

#### Examples

```pdx
<template>
  <ul>@render row('Ada')</ul>
</template>

<script>
@snippet row(name: string) {
  <li class="row">{{ name }}</li>
}
</script>
```

#### Since

alpha; the template body, beta (#489)

### @i18n

#### Syntax

```ebnf
I18nDecl    ::= "@i18n" S? "{" S? I18nOption ( S? ( "," | ";" ) S? I18nOption )* S? ( "," | ";" )? S? "}"
I18nOption  ::= "locales" S? ":" S? "[" StringLiteral ( S? "," S? StringLiteral )* S? "]"
              | "default" S? ":" S? StringLiteral
              | "translations" S? ":" S? StringLiteral
              | "detect" S? ":" S? ( "true" | "false" )
              | "persist" S? ":" S? ( "true" | "false" | "'session'" )
              | "numberFormats" S? ":" S? ObjectLiteral
              | "dateFormats" S? ":" S? ObjectLiteral
```

The analyzer's form: `@i18n { locales: ['en', 'it'], default: 'en' }`

#### Semantics

Configures internationalisation for the app. The setup starts with
`initI18n({ locales: […], default: '…', detect?, persist?, numberFormats?, dateFormats? })` and
`createI18nLoader({ mode: 'static', basePath: translations })`, which loads a locale's dictionary when
it becomes active. Without `default` it is `'en'`; without `translations` it is `'./translations'`.
`numberFormats` and `dateFormats` are the named formats `$n(x, 'money')` and `$d(x, 'short')` use, and
a component's `format` (#1619): each object literal goes to `initI18n` as written (#1655).

When a package of the project publishes the library's languages (`@pdxui/ui/locales`), the module also
imports `installUiLocales` from it and calls it once, at module level rather than in the setup: the
components' own strings then follow the app's locale, each language loaded when it becomes active
(#1684). The call is emitted for the line the block generates, not for a comment that names
`initI18n`.

#### Rules

- The block's keys are read as a set, at the top level of its braces, separated by `,` or `;`. A key
  that is not one of the seven is `PDX_I18N_UNKNOWN_OPTION` (warn), naming it, and is ignored (#1655).
  A value not in the grammar is ignored — not checked today.
- It belongs in one component that is set up before the others read a translation (the app's root) —
  not checked today.

#### Examples

```pdx
<template>
  <p>{{ $t('app.title') }}</p>
</template>

<script>
@i18n {
  locales: ['en', 'it'],
  default: 'en',
  translations: './locales',
  numberFormats: { money: { style: 'currency', currency: 'EUR' } },
}
</script>
```

#### Since

alpha; `numberFormats` and `dateFormats`, beta (#1655)

### @raw

#### Syntax

```ebnf
RawBlock ::= "@raw" S? "{" RawBody "}"
RawBody  ::= /* TypeScript statements, kept as written */
```

The analyzer's form: `@raw { … }`

#### Semantics

In the script, a block whose statements reach the module as written: no signal, prop or `$derived`
read or write is rewritten inside it. It may stand at the top of the script or inside a function.
Inside it a `$signal`'s name refers to nothing the setup declares (the signal is `__name`), so the
block is for code that must not be rewritten. The template meaning of `@raw` is in
[template.md](template.md).

#### Rules

- The block ends at the `}` that balances the opening `{`, counted line by line, strings and comments
  included.
- The editor's type check does not see inside the block.
- A `$signal` read inside the block is a `ReferenceError` at run time — not checked today.

#### Examples

```pdx
<template>
  <p>{{ count }}</p>
</template>

<script>
let count = $signal(0);

@raw {
  console.info('setup ran');
}
</script>
```

#### Since

alpha

## The `$` runes

### $signal

#### Syntax

```ebnf
SignalDecl  ::= ( "let" | "const" | "var" ) S RuneBinding ( S? "," S? ( RuneBinding | Binding ) )* S? ";"?
RuneBinding ::= Identifier S? ( ":" S? Type S? )? "=" S? Rune S? ( "<" Type ">" )? "(" Expression? ")"   /* only $signal may omit it (#186) */
Rune        ::= "$signal" | "$derived" | "$store"
Binding     ::= Identifier ( S? "=" S? Expression )?
```

The analyzer's form: `let count = $signal(0);`

#### Semantics

Declares a reactive value. `$signal()` with no argument starts at `undefined` (#186). The declaration becomes
`const __count = signal(0, { name: 'file:count' })` (the debug name is dropped in a production build),
emitted before the setup body — or, when the initialiser reads a variable the body declares, right
after that declaration. A prop read in the initialiser is `ctx.prop.peek()`, and a `$signal` read
there is `__name.peek()`. A `$derived` read waits for the computed and uses `name.peek()`. Each
reads its value at setup time, untracked (#682). The same holds in a `$store`
initialiser, and a parameter of the same name inside the initialiser is the parameter. Every other use of the
name is rewritten as the table in [The script and its rewrite](#the-script-and-its-rewrite) shows,
and the template receives the signal itself. `count++` and `count = x` are statements: the value of
the rewritten expression is `undefined`.

#### Rules

- `$signal` is read only as the whole initialiser of a named declarator, in a `let`/`const`/`var` at
  the start of a line, with or without a type argument — whatever the type holds: `Record<string,
  string>`, `(A & B)[]`, `() => void` (#275). Anywhere else — an argument (`wrap($signal(1))`), a
  function body, a callback, a block — it is `PDX_RUNE_POSITION` (error) at the call, whose hint names
  `signal()` from `@pdxui/core`, the function for that place (#278). A destructuring pattern, or a
  statement that does not parse, is `PDX_UNKNOWN_DECLARATION` (error), and nothing is generated for
  it. The same rule holds for `$derived` (`computed()`) and `$store` (`store()`).
- A rune is the call itself: a member of its name called — `$derived.by(…)`, `$effect.pre(…)`, the
  forms another framework has — is `PDX_RUNE_MEMBER` (error) at the call, for each of the five runes,
  whose hint names the PDX form (#1404). It compiled as written, and threw at mount.
- A destructuring assignment to a signal (`[count] = pair`) is not rewritten, and `count` is not
  defined at run time — not checked today.
- A plain `let` the template reads and the script changes raises `PDX_NON_REACTIVE`.
- Changing the value in place — a mutating method (`items.push(x)`, `splice`, `sort`, a `Map`'s or
  `Set`'s `set`, `add`, `delete`, `clear`) or a write to a member (`user.name = v`, `items[0] = v`,
  `user.age++`) — sets nothing, so nothing that reads the signal updates: `PDX_SIGNAL_MUTATED_IN_PLACE`
  (warning), with a fix for `push` (`items = [...items, x]`) and a one-level field
  (`user = { ...user, name: v }`). It is reported in the script and in a template event handler
  (`@click="items.push(x)"`), where a name the template binds — a `@for` item or index, a `@let`, a
  snippet's parameter, an arrow parameter — is not the signal. A `:ref` target and a `$store` are not
  reported: setting an element's properties, and mutating a store in place, is what they are for.
- A signal nothing reads raises `PDX_UNUSED_REACTIVE` (info); a leading `_` silences it.
- A signal only ever incremented and read to be discarded raises `PDX_VERSION_COUNTER`.
- A fragment the rewriter cannot parse raises `PDX_REWRITE_FALLBACK`, and the signal is not called there.

#### Examples

```pdx
<template>
  <button @click="add">{{ count }}</button>
  <p>{{ name }}</p>
</template>

<script>
@prop start: number = 0;
let count = $signal(start);
let name = $signal<string>('Ada');

function add() {
  count++;
  count += 2;
  name = name + '!';
}
</script>
```

#### Since

alpha

### $derived

#### Syntax

```ebnf
DerivedDecl ::= SignalDecl /* with Rune = "$derived" */
```

The analyzer's form: `const total = $derived(price * quantity);`

#### Semantics

Declares a value computed from others: `const total = computed(() => __price() * __quantity(), { name })`.
The expression is rewritten like the body; an object literal is wrapped, `computed(() => ({ … }))`, and
an expression that is already an arrow function is passed as it is. The value is lazy and recomputed
when what it reads changes; a reader runs again only when the new value differs (`Object.is`). Reads
of it are `total()`. It is declared before the body when the body reads it, after the declaration it
reads when it reads a body variable.

#### Rules

- `$derived` is read only as the whole initialiser of a top-level declaration, as `$signal` is;
  anywhere else it is `PDX_RUNE_POSITION` (error), naming `computed()` from `@pdxui/core` (#278).
- `$derived` values that read each other in a cycle raise `PDX_CIRCULAR_DERIVED`.
- Writing into the object a `$derived` returned raises `PDX_DERIVED_WRITE`.
- A `$derived` nothing reads raises `PDX_UNUSED_REACTIVE` (info).
- A trailing comma, `$derived(a * 2,)`, is JavaScript's and is dropped, as in `$signal` and `$store`.
- An expression the compiler cannot parse is left as written and raises `PDX_REWRITE_FALLBACK`
  (warning): the signals it names are not rewritten, so it does not update.
- The expression should only compute: a side effect is an `$effect` — not checked today.

#### Examples

```pdx
<template>
  <p>{{ quantity }} × {{ price }} = {{ total }}</p>
  <p>{{ line.label }}</p>
</template>

<script>
let price = $signal(10);
let quantity = $signal(2);
const total = $derived(price * quantity);
const line = $derived({ label: `${quantity} items` });
</script>
```

#### Since

alpha

### $effect

#### Syntax

```ebnf
EffectCall ::= "$effect" S? "(" S? Expression S? ")" S? ";"?
```

The analyzer's form: `$effect(() => { … });`

#### Semantics

A side effect that runs once at setup and again whenever a signal it read changes. The call becomes
`ctx.track(fn, { name: 'file.pdx:line' })` after the setup body (the name is dropped in production);
in a script-only file, `effect(fn, …)`. `ctx.track` disposes it when the component is disconnected.
A function the callback returns is its cleanup, run before each re-run and on dispose.

#### Rules

- `$effect(…)` is read only as a top-level statement of the script. Inside a function or a block —
  an `if` included, which it used to be lifted out of — or as a value (`const stop = $effect(…)`), it
  is `PDX_RUNE_POSITION` (error) at the call (#278); `effect()` from `@pdxui/core` is the form for
  those places. The same holds for `$watch` (`watch()`).
- An effect that writes state computed from what it reads raises `PDX_EFFECT_STATE`: that state is a
  `$derived`.

#### Examples

```pdx
<template>
  <p>{{ unread }} unread</p>
</template>

<script>
let unread = $signal(3);

$effect(() => {
  document.title = `${unread} unread`;
});
</script>
```

#### Since

alpha

### $watch

#### Syntax

```ebnf
WatchCall ::= "$watch" S? "(" S? Expression S? "," S? Expression ( S? "," S? Expression )? S? ")" S? ";"?
```

The analyzer's form: `$watch(source, (value, previous) => { … });`

#### Semantics

Runs a callback when one source changes, with the new and the previous value:
`watch(source, callback, options)` after the setup body. A source the rewrite changes (a signal, a
prop, an expression reading one) is passed as a getter, `() => __count()`; a function stays a
function; an array literal is a list of sources, each one a getter, and the callback receives arrays.
The options (`immediate`, `once`) are an expression rewritten like the body; a development build adds
`name: 'file.pdx:line'`.

#### Rules

- `$watch(…)` is read only as a top-level statement of the script, like `$effect`; anywhere else it is
  `PDX_RUNE_POSITION` (error), naming `watch()` from `@pdxui/core` (#278).
- The callback does not run at setup unless `{ immediate: true }`.
- A callback that writes a signal from what the watch reads (`$watch(query, () => { page = 1; })`)
  raises `PDX_EFFECT_STATE`, as an `$effect` does.

#### Examples

```pdx
<template>
  <input ::value="query" />
</template>

<script>
let query = $signal('');
let page = $signal(1);

$watch(query, (value, previous) => {
  console.log(previous, '→', value);
});
$watch([query, page], ([q, p]) => console.log(q, p));
</script>
```

#### Since

alpha

### $t, $n, $d, $r

#### Syntax

```ebnf
I18nCall ::= ( "$t" | "$n" | "$d" | "$r" ) S? "(" S? Expression ( S? "," S? Expression )? S? ")"
```

The forms: `$t('key', params?)`, `$n(value, options?)`, `$d(value, options?)`, `$r(value, 'day')`.

#### Semantics

The locale functions of `@pdxui/core`, imported into the module when the script or the template calls
them. `$t(key, params?)` translates a key from the active locale's dictionary; `$n(value, options?)`
formats a number with `Intl.NumberFormat`; `$d(value, options?)` a `Date`, a timestamp or a date
string with `Intl.DateTimeFormat`; `$r(value, unit)` a number of `unit`s (`'day'`, `'hour'`, …) relative
to now with `Intl.RelativeTimeFormat`. Each reads the locale signal, so a template interpolation or a
`$derived` that calls one updates when the locale changes; a call at the top of the setup is evaluated
once.

#### Rules

- A key present in one locale's dictionary and missing in another raises `PDX_I18N_MISSING_KEY`
  (`pdx check --i18n`).
- `$r` takes a number and a unit, not a date.

#### Examples

```pdx
<template>
  <p>{{ $t('cart.total') }}: {{ $n(total, { style: 'currency', currency: 'EUR' }) }}</p>
  <p>{{ $d(created, { dateStyle: 'medium' }) }} · {{ $r(-3, 'day') }}</p>
</template>

<script>
let total = $signal(1234.5);
const created = new Date(2026, 0, 5);
</script>
```

#### Since

alpha
