### `<pdx-edit-drawer>`

A drawer holding a schema-driven form.

**Use it when** one existing record is edited from a `FormSchema`, in a side panel its row opens.
**Not when** the record is new → `pdx-dialog` around `pdx-auto-form` (create in a modal, edit in the page); the fields are hand-written — the drawer builds them only from `schema`.

**Pitfalls**
- It is controlled and never closes itself: Escape, ✕ and the backdrop become `pdx-cancel`, Save validates and
  emits `pdx-save`. You close it by setting `open` to false, in both.
- Ask before discarding with `el.isDirty()`. The panel is re-parented to `<body>`, so a query under the host
  finds no form, and comparing `getValues()` with the record races the last keystroke.
- A new `value` or `schema` while it is open rebuilds the form: hand it a stable object, not a fresh one per
  render, or typed edits vanish.
- `getValues()` is `{}` until the form is built, a frame after opening.
- `busy` only disables the footer while you persist; closing on success is still yours.

**Composes with** `pdx-alert-dialog` (the "discard changes?" question, asked only when `isDirty()`) ·
`pdx-data-grid` (the row that opens it sets `value`) · `pdx-entity-grid` (renders one from its `schema`).

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `open` | `open` | boolean | `false` | Open state (controlled). |
| `schema` | — | Record<string, unknown> \| null | `null` | FormSchema describing the entity fields. |
| `value` | — | Record<string, unknown> \| null | `null` | Entity to edit, or null to create a new one. |
| `title` | `title` | string | `''` | Drawer title; defaults to "Edit"/"New" by mode. |
| `position` | `position` | 'left' \| 'right' | `'right'` |  |
| `size` | `size` | string | `'md'` | Forwarded to pdx-drawer — named preset (sm/md/lg) or a custom CSS width. |
| `saveLabel` | `savelabel` | string | `''` | Label of the save button. Empty: the edit-drawer.save component string, «Save». |
| `cancelLabel` | `cancellabel` | string | `''` | Label of the cancel button. Empty: the edit-drawer.cancel component string, «Cancel». |
| `busy` | `busy` | boolean | `false` | Disable the footer buttons while the parent is persisting. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `getValues()` | The form values now, `{}` while the form is not built. |
| `validate()` | Runs validation and returns the result. |
| `isDirty()` | Whether anything in the form was changed since it opened.  A drawer is not a modal — Escape and the ✕ close it, and both are easy to hit by accident — so a host has to ask before discarding, and only when there is something to discard. The host cannot work this out for itself: the panel is re-parented to <body>, so a query under the host finds no form, and comparing `getValues()` with the record races the keystroke that has not reached the form model yet. The form carries this itself. |

**Events:** `pdx-cancel` — Cancel, Escape, the ✕, the backdrop: the host decides, and closes by setting `open`.; `pdx-save` → `detail: { values: Record<string, unknown>; mode: 'edit' | 'create' }` — Save, with a valid form: the values, and whether the drawer was editing or creating.

**States:** `:state(busy)` — `busy`: the parent is saving, and the footer buttons are disabled.

**Parts:** `[data-part="header"]` — The title above the form.; `[data-part="body"]` — The form, built from `schema`.; `[data-part="actions"]` — The footer row of Cancel and Save.; `[data-part="cancel"]` — The Cancel button.; `[data-part="save"]` — The Save button.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Create & Edit** — "New" opens an empty form; "Edit" preloads an entity. Save validates (Name is required) and emits the values.

```html
<div class="demo-row">
  <button class="pdx-primary" @click="openNew"><pdx-icon name="plus" size="16"></pdx-icon> New</button>
  <button class="pdx-secondary" @click="openEdit">Edit Alice</button>
</div>

@show (lastSaved !== '') {
  <div class="event-log">
    <strong class="pdx-txt-small">Last saved</strong>
    <div class="pdx-txt-mono pdx-txt-small pdx-ink-muted" style="margin-top: 6px;">{{ lastSaved }}</div>
  </div>
}

<pdx-edit-drawer
  :ref="drawer"
  :open="drawerOpen"
  :schema="schema"
  :value="editing"
  @pdx-save="onSave"
  @pdx-cancel="onCancel"></pdx-edit-drawer>

<pdx-overlay-outlet />
```

```js
import { guardUnsavedWork } from '@pdxui/core';
import { dialog } from '@pdxui/ui/dialog';

let drawer = $signal(null);
const schema = { fields: [
  { name: 'name', type: 'text', label: 'Name', validators: [{ type: 'required' }] },
  { name: 'role', type: 'text', label: 'Role' },
] };

let drawerOpen = $signal(false);
let editing = $signal(null);
let lastSaved = $signal('');

function openNew() { editing = null; drawerOpen = true; }
function openEdit() { editing = { id: 1, name: 'Alice Johnson', role: 'Engineer' }; drawerOpen = true; }
function onSave(e) { lastSaved = e.detail.mode + ': ' + JSON.stringify(e.detail.values); drawerOpen = false; }
function hasChanges() {
  return drawerOpen && !!drawer?.isDirty();
}
guardUnsavedWork(hasChanges);
async function onCancel() {
  if (!hasChanges() || await dialog.confirm({
    title: 'Discard changes?',
    message: 'Your edits have not been saved.',
    confirmLabel: 'Discard changes',
    cancelLabel: 'Keep editing',
    variant: 'danger',
  })) drawerOpen = false;
}
```

**Recover a draft after a conflict** — Edit the shipping contact. A second editor can save a change before you. Compare the two versions and choose which one to keep. Cancel keeps your draft in this page until you discard it.

```html
<div class="record">
  <strong>Shipping contact · v{{ version }}</strong>
  <span>{{ saved.name }}</span>
  <pdx-switch label="Simulate another editor" ::checked="concurrent" />
  <div class="demo-row">
    <pdx-button @click="edit()">{{ draft ? 'Resume draft' : 'Edit contact' }}</pdx-button>
    @if (draft) { <pdx-button variant="ghost" @click="discard()">Discard draft</pdx-button> }
  </div>
  @if (conflict) {
    <div role="alert">
      <p>Another editor saved {{ saved.name }}. Your draft contains {{ draft.name }}.</p>
      <div class="demo-row">
        <pdx-button @click="commit(draft)">Use my draft</pdx-button>
        <pdx-button variant="outline" @click="discard()">Keep saved contact</pdx-button>
      </div>
    </div>
  }
  <output aria-live="polite">{{ status }}</output>
</div>
<pdx-edit-drawer :ref="drawer" :open="opened" title="Shipping contact" :value="editing" :schema="schema"
  @pdx-save="save($event.detail.values)" @pdx-cancel="close()" />
```

```js
import { guardUnsavedWork } from '@pdxui/core';

const schema = { fields: [
  { name: 'name', type: 'text', label: 'Contact name', validators: [{ type: 'required' }] },
] };
let saved = $signal({ name: 'Avery Hill' });
let version = $signal(1);
let base = 1;
let editing = $signal(null);
let draft = $signal(null);
let drawer = $signal(null);
let opened = $signal(false);
let concurrent = $signal(true);
let conflict = $signal(false);
let status = $signal('Ready');
guardUnsavedWork(() => !!draft || (opened && !!drawer?.isDirty()));

function edit() {
  if (!draft) base = version;
  editing = draft || saved;
  conflict = false;
  opened = true;
}
function close() {
  if (drawer?.isDirty()) draft = drawer.getValues();
  opened = false;
  status = draft ? 'Draft kept in this page' : 'No changes';
}
function discard() {
  draft = null;
  conflict = false;
  status = 'Saved version kept';
}
function commit(values) {
  saved = values;
  version++;
  discard();
  status = 'Contact saved';
}
function save(values) {
  opened = false;
  if (concurrent) {
    saved = { name: 'Jordan Lee' };
    version++;
    concurrent = false;
  }
  if (base === version) { commit(values); return; }
  draft = values;
  conflict = true;
  status = 'Choose a version';
}
```

