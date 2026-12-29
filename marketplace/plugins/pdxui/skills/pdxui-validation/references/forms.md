<!-- Copied from packages/site/content/docs/forms.md by gen-topics.mjs: edit it there. -->

# Forms

> **Formal reference:** [docs/language/data.md](https://github.com/pragmatic-design/pdxui/blob/main/docs/language/data.md) defines the grammar of what this page teaches: what each construct accepts, what it generates, which diagnostic it raises.

Forms are where complexity piles up: every field's value, validation errors, touched/dirty state,
overall validity, when to save. Handling it by hand with one signal per field and validation
scattered around quickly becomes unmanageable. `@form` starts from a **schema** and generates all of
that for you.

## Inline schema

Describe the fields and rules; the compiler generates the form:

```pdx
@form user: {
  name: string { required, minLength: 3 },
  email: string { required, email },
  age: number
}
```

Three things are easy to get wrong, and the compiler accepts none of them:

- the **colon** after the name (`@form user: {`, not `@form user {`);
- fields separated by **commas**, not semicolons;
- rules in **braces** after the type (`string { required, email }`), not bare.

A missing colon **drops the whole declaration** — there is no form, and every read of `user` below
finds nothing: `PDX_UNKNOWN_DECLARATION`, an error naming the keyword and the shape it expected. A
semicolon or bare rules drop **the field**: the form is generated without it, and the control bound
to it swallows what is typed — `PDX_FORM_FIELD_UNPARSED`, a warning naming the field. The grammar is
in the [reference](https://github.com/pragmatic-design/pdxui/blob/main/docs/language/data.md#form).

That line becomes:

```ts
createForm({
  initialValues: { name: '', email: '', age: 0 },
  validators: { name: [required(), minLength(3)], email: [required(), email()] },
})
```

`user` is a `Form`: `user.name` (each with `value()`, `error()`, `touched()`, `onChange(v)`,
`onBlur()`), `user.valid()`, `user.errors()`, `user.getValues()`, `user.handleSubmit(fn)`,
`user.reset()`, `user.array(name)`. They are **signals** — `user.valid()` with parentheses, and
`user.errors()` gives the whole record.

`valid()` is the rules applied to the current values, whatever the fields show: an untouched form with
an empty required field is not valid, so `:disabled="!user.valid()"` keeps its submit disabled from
the start. An async rule counts as passing until it answers. What a field shows is `errors()` and its
`error()`, which appear by `validateOn` and `touched`: read those, not `valid()`, to decide whether to
show messages.

In the editor and in `pdx check --types`, `user` has that type with the fields you declared:
`user.age.value()` is a `number`, and `user.nmae` or `user.values` is an error.
Fields are keyed the way the form keys them. A nested object's fields are dotted:
`user['address.street']`. A row's fields carry their index: `user['lines.0.qty']`.
`user.getValues()` gives the nested object back. A form on an external schema (`@form user: UserSchema`)
is a form whose fields the editor does not know.

Each field is a member of the form, beside the form's own members — so a field cannot be called like
one of them: a field named `reset`, `valid`, `errors`, `state`, `touched` or another member is
`PDX_FORM_FIELD_RESERVED`, and `createForm` refuses it when the page runs. A name you know only at run
time — read from a list, a column, a schema — goes through `formField(user, name)`, which returns the
field or `undefined`, never one of the form's members; `formFieldNames(user)` lists the fields. Before
#128 the fields lived under `user.fields`; `pdx migrate` rewrites `user.fields.name` to `user.name`.

## Binding the fields

Wrap the fields in `<pdx-form :form>`, bind each control to its field through the control's model —
`::value="user.email"` on a text input, `::checked="user.accepted"` on a checkbox or a switch,
`::pressed="user.bold"` on a toggle — and give each `<pdx-form-field>` its field, `:field="user.email"`.
The binding writes the field, marks the control invalid while the field shows an error and required
when the schema requires it, and leaving the control touches the field; the form field shows the
error, warning and required marker. The control keeps its `name`: it is what a native form submits
and what a test selects. A component of your own is submitted by a native form the same way when
its model is declared `@model value: T { form }` (Components → «`{ form }`»). A misspelled field is an error in the editor, and so is a field of the wrong
type for the model (`::checked` on a `string` field):

```pdx
<pdx-form :form="user" @pdx-submit="save($event.detail.values)">
  <pdx-form-field :field="user.name" label="Name"><pdx-input name="name" ::value="user.name" /></pdx-form-field>
  <pdx-form-field :field="user.email" label="Email"><pdx-input name="email" ::value="user.email" type="email" /></pdx-form-field>
  <pdx-button type="submit" :disabled="!user.valid()">Save</pdx-button>
</pdx-form>

<script>
@form user: {
  name: string { required, minLength: 3 },
  email: string { required, email },
  age: number
}

function save(values) { /* already validated */ }
</script>
```

The binding needs no `<pdx-form>` around it, and a form field needs no `name`:

```pdx
<template>
  <pdx-form-field label="Email" :field="user.email">
    <pdx-input type="email" ::value="user.email" />
  </pdx-form-field>
  <pdx-form-field label="Age" :field="user.age">
    <pdx-input ::value.number="user.age" />
  </pdx-form-field>
</template>
<script>
@form user: {
  email: string { required, email },
  age: number
}
</script>
```

`.number`'s parse error («Enter a number.») is the field's error, until an entry parses. A
`::value.debounce(300)` binding writes what was typed before the form submits or validates, even when
`handleSubmit` or `validate()` is called from code rather than by a submit. Whether a field is required
is the schema's to say: `required` on a bound control is `PDX_FORM_REQUIRED_IN_MARKUP`, since the field
already marks its control required from its rules. Before #128
a control was wired to its field by its `name` alone; that is `PDX_REMOVED_FORM` now, and
`pdx migrate` writes the binding from the control's manifest — flagging a control with no manifest or
with several models, such as `pdx-checkbox` (`checked`, `indeterminate`). A form section binds the
same way, through the form it inherits (below), and a named control in it is `PDX_REMOVED_FORM` too;
`pdx migrate` flags a section that only calls `tryUseForm()`, which names no values type.

**A group of checkboxes or radios outside a form** binds to one signal with `::group`: checkboxes to
an array of the values that are checked, radios to the value of the one selected — no handler per
input:

```pdx
<template>
  @for (options as t; track t) {
    <label><input type="checkbox" :value="t" ::group="toppings" /> {{ t }}</label>
  }
  <label><input type="radio" value="small" ::group="size" /> Small</label>
  <label><input type="radio" value="large" ::group="size" /> Large</label>
</template>
<script>
const options = ['cheese', 'ham'];
let toppings = $signal<string[]>([]);
let size = $signal('small');
</script>
```

On submit `<pdx-form>` validates every field and emits `pdx-submit` with the clean values **only if**
the form is valid; otherwise it focuses the first field in error and says, once, in a polite status,
how many fields are left to fix («2 fields to fix», the `form.invalid` component string). A field's
own error is no announcement: its control is `aria-describedby` it, so it is read when the user
reaches the field. Never a value it did not validate: a field
edited while the submit waits for an async validator (a «username is free» check) cancels that
submit — the form stays where it is, the new value's errors show, and the next submit validates it.

**Cancel obsolete checks.** A field in `asyncValidators` receives its value and an
`AbortSignal`. Pass the signal to the request. The form cancels a superseded check,
including on field removal, reset and disposal. A validator that only reads the
value still works. An answer for an old value cannot approve a submit.

For nested fields use the same path for validation, errors and navigation.
The [order example](https://pdxui.com/components/pdx-form) lists each message from
`form.errors()` as a button. It selects the panel containing the control named
`customer.email` before focusing its input on the next frame. That example sets
`:scroll-to-error="false"` because its summary handles navigation.

**Give `<pdx-form>` its save** and the server's answer comes back to the fields:

```pdx
<template>
  <pdx-form :form="user" :save="save"> … </pdx-form>
</template>
<script>
import { getDefaultClient } from '@pdxui/core';
const http = getDefaultClient();
@form user: {
  email: string { required, email },
  age: number
}
function save(values: ReturnType<typeof user.getValues>) {
  return http.post('/users', values);
}
</script>
```

The save runs through the form's own submit, `user.handleSubmit`. While it runs the form is
`submitting`. When it resolves, the saved values become the form's clean state and `pdx-submit`
fires with `saved: true`. When it rejects with a body that names fields — `{ errors: { email:
['Taken'] } }`, the problem details a 422 carries — each message lands on its field, and a message
whose path names no field becomes the form's own error. A `source` saves the same way, with its
`sync()` as the save. Without either, `pdx-submit` hands the values to your handler, and what that
handler's save rejects stays there.

Without `<pdx-form>`, `user.handleSubmit(save)` builds the same handler for a `<form>` of your own:
make it once in the script, `const onSubmit = user.handleSubmit(save);`, and bind it,
`<form @submit="onSubmit">`. Written inline, `@submit="user.handleSubmit(save)"` only builds a
handler on each submit and never calls it.

**A second submit waits for the first.** The handler returns the submit's promise. Pressed again
while a submit runs, it sends nothing and returns the running one's promise, so whatever awaits it —
a «saved» message, a test — runs after the save, not before.

**Autosave writes drafts.** A field can still be invalid or awaiting validation when
`onFieldSave` runs. Use submit when the server needs a validated form. In
`immediate` mode, edits in the same task coalesce and the callback runs on the
next timer task. In `onChange` mode the configured debounce applies. Resetting one
field cancels its pending edits and checks. It cannot retract a request already sent.

**An autosave keeps one save per field in flight.** With a `saveMode` other than `onSubmit`, a
callback given to `onFieldSave` that returns its save's promise lets the form hold the next save of
that field until the one in flight settles; then it sends the field's newest value, once. Two writes
of one field never race, so the older can no longer land last. A callback that returns nothing is
called on every debounce, as before.

| Save mode | When to use it | Before leaving |
| --- | --- | --- |
| `onSubmit` | Several fields must pass validation together | Wait for the accepted write. Offer to stay after a conflict. |
| `onBlur` | Commit a single field after editing | Include the focused field even if no blur ran. |
| `onChange` | Debounced drafts | Wait for the queue, then compare the latest values with the stored record. |

When a transport writes entire records, serialize writes **across** fields too.
A successful edit to another field cannot clear a failed write. Keep the failed
draft available for comparison with the server version before retry or discard.

### Retry an autosave

Send the latest draft through the same field on retry. Returning the promise from
the callback keeps retries and edits in one queue. This example saves a single profile.
Create a new form when switching records and dispose the old one. Aborting a request
cannot undo a write already accepted by the server.

```pdx
<template>
  <label>Name <input :value="profile.name.value()" @input="edit($event)" /></label>
  <output>{{ status }}</output>
  @if (status === 'Failed') { <button type="button" @click="retry">Retry</button> }
</template>
<script>
import { createForm, onDestroy } from '@pdxui/core';
const profile = createForm({ initialValues: { name: '' }, saveMode: 'immediate' });
const lifetime = new AbortController();
let status = $signal('Ready');

function edit(event: Event) {
  profile.name.onChange((event.target as HTMLInputElement).value);
}
function retry() {
  profile.name.onChange(profile.name.value());
}
profile.onFieldSave(async () => {
  const name = profile.name.value();
  if (!name.trim()) { status = 'Required'; return; }
  status = 'Saving';
  try {
    const reply = await fetch('/api/profile/name', {
      method: 'PUT', body: name, signal: lifetime.signal
    });
    if (!lifetime.signal.aborted && name === profile.name.value()) {
      status = reply.ok ? 'Saved' : 'Failed';
    }
  } catch {
    if (!lifetime.signal.aborted && name === profile.name.value()) status = 'Failed';
  }
});
onDestroy(() => { lifetime.abort(); profile.dispose(); });
</script>
```

This input edits a live draft. Use `@change` instead of `@input` to wait for the
native commit, for example when a keyboard composes a word in several steps.

**The server's field errors land on their fields.** When the submit function rejects with
validation problem details (RFC 9457) — an `errors` member keyed by field path, as ASP.NET Core and
most servers send it, in an `HttpError`'s body or thrown as it is — each message shows on the field
it names: `Email` reaches `email`, `Items[0].Name` reaches `items.0.name`. What names no field is
`formError()`, for a line above the buttons. A field's server message clears when it is edited, and
all of them when the next submit starts; `submitError()` is still the rejection itself.

```ts
// The server answers 422 with { "errors": { "Email": ["Already registered"], "": ["Try later"] } }
signup.email.error();          // 'Already registered'
signup.formError();            // 'Try later'
```

**A required field says so, from the schema.** A field whose rules include `required` is marked
required with no prop on its `<pdx-form-field>`: its control gets `aria-required="true"`, so a screen
reader announces «Name, required» before any error, and its label gets the required marker (` *` by
default). The `required` prop still does the same for a field the form does not require. Code that
needs the answer reads `form.name.required`; it is `true` when the field's validators include
`required()`, the rows a field list adds included, and always `false` for a form validated by an
external Standard Schema, which does not say generically which fields it requires. A component that
holds a validator list of its own asks `isRequiredValidator(v)`: only `required()` counts, not a
hand-written function that happens to reject empty values.

The marker is presentation and is set in CSS, with one inherited custom property: on a `<pdx-form>`
for the whole form, on a `<pdx-form-field>` for one field, or in a theme. `aria-required` stays
whatever the marker is, and the marker is kept out of the field's accessible name: the field is
«Name», announced as required, not «Name star».

```css
pdx-form.compact { --pdx-field-required-marker: ' (required)'; }
pdx-form.quiet   { --pdx-field-required-marker: none; }
```

A field marked `optional` says so in words, and words are translated: `pdx-form-field` and `pdx-label`
write «(optional)» from the library string `field.optional`, which a shipped language turns into
«(facoltativo)» and `setComponentStrings('field', { optional: '…' })` changes for the app. It is the
label's part `optional`. A native `<label class="pdx-field-optional">`, with no script, draws it from
`--pdx-field-optional-text`.

**A section in its own component binds the form it inherits.** `@form profile: ProfileValues from
parent;` makes the component a section of the `<pdx-form>` it is placed in: it creates no form, and
`profile` is that one. Its controls bind the fields exactly as the ones beside `<pdx-form>` do. The
form is not there yet when the section sets up — a child connects before its parent — so each
`profile.x` follows the form from the moment it is found: the value shows, typing writes the field,
leaving touches it, and the form's reset reaches it. Outside any form the section renders and writes
nowhere. `ProfileValues` names the form's values: the editor types `profile.phone` from it. The
declaration compiles to core's `inheritedForm(ctx.el)`, which a component written in TypeScript calls
itself.

```pdx
<template>
  <pdx-form-field :field="profile.phone" label="Phone"><pdx-input ::value="profile.phone" /></pdx-form-field>
</template>
<script>
type ProfileValues = { name: string; phone: string };   // the page's form's values, or imported from its module
@form profile: ProfileValues from parent;
</script>
```

### Language tabs beside the text

For one long translation, use [Localized Input](https://pdxui.com/components/pdx-localized-input)
with `layout="rail"` and `multiline`. The current language comes first.
The codes sit on the right in LTR and the left in RTL. Up, Down, Home and End
switch languages. The editor keeps each language's writing direction and
marks missing translations. A single-line field falls back to horizontal tabs.

Add `rotated` to show language names vertically in place of codes. Use `flags`
with either style. A region subtag or an explicit `regions` mapping chooses
the flag. Bare language codes without a mapping keep their text alone.

```pdx
<template>
  <pdx-localized-input layout="rail" multiline rotated flags rows="14" label="Description"
    :regions="regions" :cultures="cultures" ::value="description"></pdx-localized-input>
</template>

<script>
const cultures = ['en', 'it', 'ar'];
const regions = { en: 'GB', it: 'IT', ar: 'EG' };
let description = $signal<Record<string, string> | null>({ en: 'Table lamp', it: 'Lampada da tavolo' });
</script>
```

For several fields per language, use [vertical Tabs](https://pdxui.com/components/pdx-tabs)
with one panel per language. Keep the tablist first in the DOM for keyboard
navigation and use CSS `order: 1` to place it at the inline end.

### Review translated fields before saving

The All languages dialog of `pdx-localized-input expandable` edits the live
model. Escape closes it. To offer **Cancel**, open a separate dialog and bind
a stacked localized input to a copy. On confirmation, focus the first missing
language and compare the record version you opened with the latest version.
If it changed, keep the draft available until the user chooses to reload.
The [working example](https://pdxui.com/components/pdx-localized-input) uses immutable object
identity for that version. A remote save also needs a server-side version check.

### A floating label in Material

For one plain text input, put `class="pdx-floating-label"` on
`pdx-form-field` and `placeholder=" "` (one space) on the inner `pdx-input`.
Keep the field's label. It names the input and floats when the field has
focus or a value. Other themes keep the usual label above the control.
Use the normal layout for prefixes, descriptions and multiple controls.

## External schema (and .NET integration)

The schema can live outside the component and be imported:

```pdx
@form contact: ContactSchema;
```

This is the contact point with the backend: a schema generated by Pragmatic's .NET Source Generator
becomes the *same* source of truth for frontend and backend validation — no duplicate rules that
drift apart.

## Field arrays

A field that is a list of sub-objects — order lines, addresses, rooms — is declared with `[{ … }]`:

```pdx
@form order: {
  customer: string { required },
  lines: [{ product: string, qty: number }]
}
```

⚠️ **A rule inside the array's object is not applied.** `[{ product: string { required } }]` parses,
the form is built, and that `required` is dropped: the form's validators are keyed by field name, and
a row's path (`lines.0.product`) does not exist until the row does. The compiler says so —
`PDX_FORM_ARRAY_RULES_IGNORED` — rather than losing it quietly. To validate a row's fields, declare
the rows with `<pdx-field-list>` and mark them there:

```pdx
<template>
  <pdx-field-list name="lines" :form="order"
    :item-fields="[{ name: 'product', label: 'Product', required: true }, { name: 'qty', type: 'number' }]" />
</template>
<script>
@form order: {
  customer: string { required },
  lines: [{ product: string, qty: number }]
}
</script>
```

It registers the validator as each row is added, so an empty required cell fails `validate()` and
blocks the submit.

The list itself is reached with `order.array('lines')`, which is a `FieldArray`:

```pdx
<template>
  @for (order.array('lines').items() as line, i; track line.__id) {
    <pdx-input :value="line.value.product" />
    <pdx-button @click="order.array('lines').remove(i)">×</pdx-button>
  }
  <pdx-button @click="order.array('lines').append({ product: '', qty: 1 })">Add line</pdx-button>
</template>
<script>
@form order: {
  customer: string { required },
  lines: [{ product: string, qty: number }]
}
</script>
```

Three things that are easy to assume and are not so:

- it is **`append()`**, not `add()`;
- **`remove` takes an index**, not the item;
- an item is a **wrapper**: `{ __id, value }`. Read `line.value.product`, and track `line.__id` — that
  id is stable across removal and reorder, which is what keeps a row's DOM, focus and error attached
  to the right row. Writing one field of one row is `update(i, { ...values[i], qty: 2 })`; going
  through `replace()` re-keys every row.

If the rows are plain fields and you want the table, the add and remove buttons and the dialog mode
for free, use **`<pdx-field-list name="lines" :form>`** instead — it manages the same rows as dotted
paths in the form. The two do not compose: pick one per field name.

## A rule that reads two fields

A validator takes one value, so "the end must be after the start" has no home among them.
`validate` is the form's own rule: it sees **every** value and returns messages **by field**.

```pdx
@form booking: {
  starts: string { required },
  ends: string { required },
} {
  validate: windowRule
};

function windowRule(v) {
  return v.starts && v.ends && v.ends < v.starts
    ? { ends: 'The end precedes the start' }
    : {};
}
```

The braces of an inline `@form` are its fields, so its options go in a **second block** after
them. An external form has one too: `@form order: OrderSchema { validate: rule }`.

What it buys, and each half matters:

- the message is **the field's own error** — it renders in that field's `<pdx-form-field>`, beside
  the input, like every other message. Not a paragraph the page puts somewhere;
- **`valid()` knows**, so a submit that never went near your wizard or your guard still fails;
- it runs on the **same schedule as the field validators** — as the user types or leaves a field,
  per `validateOn`, and again on submit. Not only at the end.

Two rules of precedence, and they are worth knowing:

- a field's **own** validator wins while it is failing. "Required" and "the end precedes the
  start" at once is noise, and a cross-field rule is about a pair that are each individually fine;
- a message keyed to a name that is **not** a field still lands in `errors()` and still makes the
  form invalid. A typo in the key would otherwise read exactly like a rule that passed.

The rule is a recompute, not an accumulation: return `{}` and the message goes.

## When to save

The moment of saving is configurable, globally or per field:

- `onSubmit` (default) — save on submit.
- `onChange` / `onBlur` — save as the user edits or when they leave the field.
- `immediate` — save the latest draft on the next timer task.

They go in the options block after the fields, as `save`; per field, `fields` takes a `save` and a
`saveDebounce` in milliseconds (500 by default) — `fields` written on one line. `warnUnsaved` asks
before the user leaves with unsaved changes. Options are separated by `;` or a line break, not by
commas:

```pdx
@form profile: {
  name: string { required },
  bio: string
} {
  save: 'onBlur';
  fields: { bio: { save: 'onChange', saveDebounce: 400 } };
  warnUnsaved
}
```

The grammar of the options is in the [reference](https://github.com/pragmatic-design/pdxui/blob/main/docs/language/data.md#form).

Unsaved work that is not a form, such as an editor, a canvas or a draft in a store, takes the same
question from `guardUnsavedWork`, called in the component's setup with its own test:

```ts
import { guardUnsavedWork } from '@pdxui/core';

guardUnsavedWork(() => draft() !== saved());
```

### A section, a summary and one writer per record

Use `validateFormGroup(form, ['contact'])` to check a step before leaving it. It touches
the fields under that path, waits for asynchronous validators and leaves other steps
alone. A dotted path selects its descendants, including current array rows.
`<pdx-form-section fields="contact,delivery.city">` exposes the same check as
`await section.validateSection()`. Checking a group does not simulate blur or schedule
a blur save. Call `await form.validate()` before submitting the whole record.

The parent owns `active`. With the default `validate="onSubmit"`, switching steps leaves
the fields untouched. Use `validate="onLeave"` to show errors after a visible section
becomes inactive. An initially hidden section skips this check. To keep the current step
open until its fields pass, set `validate="blocking"` and call
`if (await section.canLeave()) step++` in the parent's Next handler. Assigning `active`
directly always follows the parent, so Back or Cancel can still leave without a check.

Set `summary` on `pdx-form` to a heading in your app's language. The list brings
errors in hidden tabs into view without changing tabs while the user types.
A refused submit focuses the summary. Tab to a message and press Enter to open
the enclosing PDX tabs and focus the field. Set `:scroll-to-error="false"` to
leave focus in place. With no heading, the form keeps its usual first-error focus
and polite count. Use the full path as the control's `name`.

```pdx
<template>
  <pdx-form :form="order" summary="Fields to correct">
    @snippet issueContent(path, message) { <strong>Email</strong> {{ message }} }
    <pdx-form-field :field="order.email" label="Email" required>
      <pdx-input type="email" name="email" ::value="order.email" />
    </pdx-form-field>
    <button type="submit">Continue</button>
  </pdx-form>
</template>
<script>
@form order: {
  email: string { required, email }
};
</script>
```

A server rejection can include errors for specific fields and a general message.
Only field messages become buttons. Use `@snippet issueContent(path, message)`
inside the form to add context such as a row number to repeated messages.
Keep the content inside the button non-interactive.

For a separate list or a single step, `formIssues(form)` returns the current
`{ path, message }` pairs in field registration order. Pass an array of paths as
a second argument to include only those fields and their descendants.
Import `focusFormField` from `@pdxui/ui/form` and pass the element that owns
one form and the issue path. It looks up the current control on each click,
including after a row moves.

The [nested order](https://pdxui.com/components/pdx-form) uses a summary with an email and a multiline
address in different tabs. In the [order workspace](https://pdxui.com/infra/forms), **Check shipping**
validates only the current step. The summary remains available when switching tabs.

If the built-in summary cannot focus a field it emits `pdx-reveal` with
`$event.detail.path`. Open the drawer or mount the lazy panel, then call
`focusFormField(root, path)`. It returns false if the field is unavailable. It cannot reach a control
that has been removed from the DOM or is behind a disabled tab.

If several fields write one document, share a `createDraftSaver` across their save
callbacks. Give it the confirmed snapshot, an async writer and optionally an equality
function (default `Object.is`). Submit immutable snapshots. The writer must reject
on failure and should forward its abort signal to the transport.

```ts
import { createDraftSaver } from '@pdxui/core';

const draft = createDraftSaver<string>('Original', async (title, signal) => {
  const response = await fetch('/api/title', { method: 'PUT', body: title, signal });
  if (!response.ok) throw new Error('Save failed');
});
```

`await draft.save(title)` resolves to true only for the latest confirmed request.
One write runs at a time and only the latest waiting edit is kept. A rejection
stops the queue. Show `draft.error()` and let the user retry the current edit.
Compare the live draft with `draft.saved()` to detect edits made during a request.
Include `draft.saving()` in the leave guard. Call `draft.dispose()` on teardown
and before switching records. Aborting cannot undo a write already accepted by a server.

Try [Forms and drafts](https://pdxui.com/infra/forms) in two tabs. The demo keeps sample drafts in
session storage and simulates a shared record with local storage. In an application,
check revisions atomically on the server and keep a conflicting draft until the user
decides which version to save.

## One form, several components

A section that becomes its own `.pdx` does not need the form passed down as a prop — `<pdx-form>`
provides it to its whole subtree, and the section names it with `from parent` (see *Binding the
fields*):

```pdx
<template>
  <pdx-form-field :field="payment.iban" label="IBAN"><pdx-input ::value="payment.iban" /></pdx-form-field>
</template>

<script>
type PaymentValues = { holder: string; iban: string };

@form payment: PaymentValues from parent;
</script>
```

A child can set up before its form, which is why `payment.iban` is read when it is asked rather than
when the section starts: the binding catches up when the form appears. Code of the section's own that
needs the form object reads it the same way, `tryUseForm(ctx.el)` inside `ctx.track()`;
[Component Communication](../../pdxui-data-layer/references/provide-inject.md) covers that ordering with the rest of the context
mechanisms.

Inside a `<pdx-field-group name="address">`, a control reports itself as `address.city` rather than
`city` — within one file. A group written in the PARENT does not prefix the controls of a section
component inside it: put the `<pdx-field-group>` in the section, around its controls. A hand-written
row that builds its own path uses `useFieldGroupPath()` — that is how `pdx-field-list` names the
controls in a row.

**Several forms, one submit** is the other shape, and a different tool: when the sections are
genuinely separate forms — a wizard step, a master-detail screen — put a `createFormCoordinator()`
above them and give each `<pdx-form>` a distinct `name`. A form joins the group when it gets a
name. Changing the name moves its registration to the new key. Clearing the name removes it from
the group without resetting its fields. The coordinator aggregates `dirty`, `valid` and
`submitting`. Its `submitAll()` validates every registered form **before** calling your save handler.

## In practice

| You want… | Do |
| --- | --- |
| a validated form | `@form user: { name: string { required } }` — the **colon** is not optional |
| read a field | `user.name.value()` |
| write a field | `user.name.onChange(v)` |
| show a field error | `@if (user.errors().name) { … }` |
| disable submit when invalid | `:disabled="!user.valid()"` |
| save only if valid | `<pdx-form :form="user" :save="save">`, which puts the server's field errors on the fields; or `const onSubmit = user.handleSubmit(save)` bound to your own `<form @submit="onSubmit">` |
| a list of rows | `[{ … }]` in the schema, then `user.array('lines')` → `append()` / `remove(i)` |
| the same validation as the backend | `@form x: ExternalSchema` |
| one form across several components | `<pdx-form :form>` + `@form x: Values from parent;` in each section, whose controls bind `::value="x.field"` |
| several forms, one Save | `createFormCoordinator()` above them, `name` on each `<pdx-form>` |
