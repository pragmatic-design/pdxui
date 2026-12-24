### `<pdx-auto-form>`

A form generated from a schema.

**Takes a DataSource:** bind one to `:source`.

**Use it when** the whole form comes from data: a `FormSchema`, or the same `FieldDefinition[]` that drives
the grid's columns and the filter builder. **Not when** you lay the fields out by hand or split a long form
into section components → `<pdx-form :form>`; editing a grid row in a side panel → `pdx-edit-drawer`.

**Pitfalls**
- `schema` names a field `name`; `FieldDefinition`, `ColumnDef` and `FilterField` name it `field`. A filter
  field written with `name` is dropped without a word.
- The form is built a frame after it connects: `getValues()` and `validate()` answer `undefined` until then.
- A change to `fields`, `schema`, `source`, `record-id`, `layout`, `columns` or `show-actions` rebuilds the form
  from scratch: what the user typed is gone.
- With `:source` and no `record-id`, every Save is `add()` + `sync()`: a second click creates a second record.
  With a `record-id` that is not in the source, Save updates nothing and still emits `pdx-submit`.

**Composes with** `pdx-dialog` (the create modal) · `pdx-data-grid` + `pdx-filter-builder` (one field list for
all three) · `pdx-data-source` (`:source` load and save).

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `fields` | — | unknown[] \| null | `null` | Field definitions (FieldDefinition[]). Converted to FormSchema internally. |
| `schema` | — | Record<string, unknown> \| null | `null` | FormSchema JSON (alternative to fields). |
| `source` | — | Record<string, unknown> \| null | `null` | DataSource for auto-load/save. |
| `recordId` | `recordid` | string | `''` | Record ID to load from DataSource. |
| `layout` | `layout` | string | `'stack'` | Form layout. |
| `columns` | `columns` | number | `12` | Grid columns (when layout='grid'). |
| `showActions` | `showactions` | boolean | `true` | Show submit/reset buttons. |
| `submitLabel` | `submitlabel` | string | `''` | Submit button label. Empty: the auto-form.submit component string, «Save». |
| `resetLabel` | `resetlabel` | string | `''` | Reset button label. Empty: the auto-form.reset component string, «Reset». |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `form` _(read-only)_ | Read-only, via a ref: `el.form`. |
| `getValues()` | The form values now, undefined while the form is not built. |
| `reset(values?)` | Resets to the initial state. |
| `validate()` | Runs validation and returns the result. |

**Events:** `pdx-submit` → `detail: { values: Record<string, unknown>; valid: true }` — Validated values after a successful sync, or immediately when no source is set.; `pdx-submit-error` → `detail: { error: unknown }` — A missing record or failed save. The form stays available for correction and retry.

**Parts:** `[data-part="root"]` — The wrapper that holds the generated form and its actions.; `[data-part="actions"]` — The bar of the two buttons, with `show-actions`.; `[data-part="reset"]` — The reset button.; `[data-part="submit"]` — The save button.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**From FieldDefinition[]** — Pass the same field definitions used for the grid. The form auto-generates inputs with labels, types, and validation from the field schema.

```html
<div class="demo-container">
  <pdx-auto-form :fields="formFields" layout="grid" :columns="12"></pdx-auto-form>
</div>
```

```js
const roles = ['Engineer', 'Designer', 'PM', 'DevOps', 'QA'];

const formFields = [
  { field: 'name', label: 'Full Name', type: 'text', required: true, validators: [{ type: 'required' }] },
  { field: 'email', label: 'Email', type: 'email', validators: [{ type: 'email' }] },
  { field: 'role', label: 'Role', type: 'enum', options: roles.map(function(r) { return { label: r, value: r }; }) },
  { field: 'salary', label: 'Salary', type: 'currency', currency: 'EUR', editorProps: { min: 0 } },
  { field: 'active', label: 'Active', type: 'boolean' },
];
```

**Server-side Lookup (autocomplete)** — A `type: 'lookup'` field with `optionsSource` loads its options from the server as you type (a remote autocomplete). Type "ro" in City; the multi-value lookup below it picks several, as chips.

```html
<div class="demo-container">
  <pdx-auto-form :schema="lookupSchema"></pdx-auto-form>
</div>
```

```js
// Server-side lookup field (type: 'lookup') — options loaded on demand while typing.
const allCities = ['Milano', 'Roma', 'Torino', 'Napoli', 'Bologna', 'Firenze', 'Venezia', 'Genova', 'Palermo', 'Bari', 'Verona'];

function loadCities(query) {
  return new Promise(function(resolve) {
    setTimeout(function() {
      const q = (query || '').toLowerCase();
      resolve(allCities.filter(function(c) { return c.toLowerCase().includes(q); }).map(function(c) { return { label: c, value: c }; }));
    }, 200);
  });
}

const lookupSchema = {
  fields: [
    { name: 'name', label: 'Name', type: 'text', required: true, validators: [{ type: 'required' }] },
    { name: 'city', label: 'City (server lookup)', type: 'lookup', optionsSource: loadCities, placeholder: 'Type to search…' },
    { name: 'cities', label: 'Cities (multi-value)', type: 'lookup', multiple: true, optionsSource: loadCities, placeholder: 'Pick several…' },
  ],
  layout: 'grid', columns: 12,
};
```

**One JSON — Grid + Form + Filter** — The same `FieldDefinition[]` drives all three components. Filter the grid, then edit the first record in the form below and save: the grid shows the change.

```html
<div class="demo-container" style="max-width:100%">
  <p class="pdx-txt-small pdx-weight-medium">Filter</p>
  <pdx-filter-builder :fields="triFields" :source="triDS"></pdx-filter-builder>
  <p class="pdx-txt-small pdx-weight-medium" style="margin-top:var(--pdx-space-md)">Grid</p>
  <pdx-data-grid :source="triDS" :columns="triColumns" hover striped></pdx-data-grid>
  <p class="pdx-txt-small pdx-weight-medium" style="margin-top:var(--pdx-space-md)">Form (edit first record)</p>
  <pdx-auto-form :fields="triFields" :source="triDS" record-id="1" layout="grid" :columns="12"></pdx-auto-form>
</div>
```

```js
import { createDataSource, toColumnDefs, type FieldDefinition } from '@pdxui/core';

const roles = ['Engineer', 'Designer', 'PM', 'DevOps', 'QA'];

// Tri-component demo: same fields drive filter + grid + form
const triFields: FieldDefinition[] = [
  { field: 'name', label: 'Name', type: 'text' },
  { field: 'role', label: 'Role', type: 'enum', options: roles.map(function(r) { return { label: r, value: r }; }) },
  { field: 'salary', label: 'Salary', type: 'currency', currency: 'EUR' },
];

const triColumns = toColumnDefs(triFields);

var triData = [
  { id: 1, name: 'Alice', role: 'Engineer', salary: 95000 },
  { id: 2, name: 'Bob', role: 'Designer', salary: 82000 },
  { id: 3, name: 'Carol', role: 'PM', salary: 105000 },
  { id: 4, name: 'David', role: 'DevOps', salary: 91000 },
  { id: 5, name: 'Eve', role: 'QA', salary: 78000 },
];

const triDS = createDataSource({ data: triData, pageSize: 0 });
```

