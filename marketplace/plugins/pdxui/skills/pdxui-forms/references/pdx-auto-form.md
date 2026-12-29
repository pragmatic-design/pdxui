### `<pdx-auto-form>`

A form generated from a schema.

**Takes a DataSource:** bind one to `:source`.

**Use it when** the whole form comes from data: a `FormSchema`, or the same `FieldDefinition[]` that drives
the grid's columns and the filter builder. **Not when** you lay the fields out by hand or split a long form
into section components → `<pdx-form :form>`; editing a grid row in a side panel → `pdx-edit-drawer`.

**Pitfalls**
- With `:source` and `record-id`, add `loading-mode="skeleton"` to reserve the real fields during
  the first read. A refresh keeps the draft editable. The record must be in the current page.
  Handle a failed read with `source.error()` and retry with `source.refresh()`.
- `schema` names a field `name`; `FieldDefinition`, `ColumnDef` and `FilterField` name it `field`. A filter
  field written with `name` is dropped without a word.
- The form is built a frame after it connects: `getValues()` and `validate()` answer `undefined` until then.
- A change to `fields`, `schema`, `source`, `record-id`, `layout`, `columns` or `show-actions` rebuilds the form
  from scratch: what the user typed is gone.
- With `:source` and no `record-id`, every Save is `add()` + `sync()`: a second click creates a second record.
  A missing record or failed sync emits `pdx-submit-error`. Only a successful save emits `pdx-submit`.

**Composes with** `pdx-dialog` (the create modal) · `pdx-data-grid` + `pdx-filter-builder` (one field list for
all three) · `pdx-data-source` (`:source` load and save).

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `fields` | — | unknown[] \| null | `null` | Field definitions (FieldDefinition[]). Converted to FormSchema internally. |
| `schema` | — | Record<string, unknown> \| null | `null` | FormSchema JSON (alternative to fields). |
| `source` | — | import('@pdxui/core').DataSource<T> \| null | `null` | DataSource for auto-load/save. |
| `loadingMode` | `loadingmode` | 'none' \| 'skeleton' | `'none'` | With a record ID, mask the actual fields on first read and keep them usable during refresh. |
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
  <pdx-auto-form :fields="formFields" layout="grid" :columns="12" @pdx-submit="e => saved = e.detail.values.name"></pdx-auto-form>
  <output>{{ saved ? 'Saved ' + saved : 'No profile saved' }}</output>
</div>
```

```js
let saved = $signal('');
const roles = ['Engineer', 'Designer', 'PM', 'DevOps', 'QA'];

const formFields = [
  { field: 'name', label: 'Full Name', type: 'text', required: true, validators: [{ type: 'required' }] },
  { field: 'email', label: 'Email', type: 'email', validators: [{ type: 'email' }] },
  { field: 'role', label: 'Role', type: 'enum', options: roles.map(function(r) { return { label: r, value: r }; }) },
  { field: 'salary', label: 'Salary', type: 'currency', currency: 'EUR', editorProps: { min: 0 } },
  { field: 'active', label: 'Active', type: 'boolean' },
];
```

**Skeleton loading for a grid and two forms** — One DataSource feeds all three views. Set `loading-mode="skeleton"` on each. The demo holds the response so you can inspect the layout. Show the data, edit a city and refresh to see how the form protects your draft.

```html
<div class="board">
  @defer (viewport) {
    <div class="tools">
      <output><span :class="orders.isLoading() ? 'pending' : ''"></span>{{ orders.isLoading() ? (revision ? 'Refreshing orders' : 'Loading orders') : orders.error() ? 'Request failed' : 'Orders loaded' }}</output>
      @if (orders.isLoading()) {
        <pdx-button size="sm" @click="respond()">Show data</pdx-button>
        <pdx-button size="sm" variant="outline" @click="fail()">Simulate error</pdx-button>
      } @else {
        <pdx-button size="sm" @click="orders.refresh()">{{ orders.error() ? 'Retry request' : 'Refresh data' }}</pdx-button>
        <pdx-button size="sm" variant="outline" @click="restart()">Restart demo</pdx-button>
      }
    </div>
    @for ([orders] as dataset; track dataset) {
      <h3>Data Grid</h3>
      <pdx-data-grid :source="dataset" :columns="columns" label="Dispatch orders"
        loading-mode="skeleton" mobile-layout="cards" :show-footer="false"></pdx-data-grid>
      <div class="editors">
        <div>
          <h3>Form</h3>
          <pdx-form :form="draft" :source="dataset" record-id="1" loading-mode="skeleton">
            <pdx-form-field label="Order 1 destination" :field="draft.city">
              <pdx-input ::value="draft.city"></pdx-input>
            </pdx-form-field>
          </pdx-form>
        </div>
        <div>
          <h3>Auto Form</h3>
          <pdx-auto-form :schema="destinationSchema" :source="dataset" record-id="2" loading-mode="skeleton"
            :show-actions="false"></pdx-auto-form>
        </div>
      </div>
    }
  } @placeholder {
    <div class="initial" aria-hidden="true"><span class="pdx-skeleton"></span><span class="pdx-skeleton"></span><span class="pdx-skeleton"></span></div>
  } @loading {
    <div class="initial" role="status">Preparing the views<span class="pdx-skeleton"></span><span class="pdx-skeleton"></span><span class="pdx-skeleton"></span></div>
  } @error (error, retry) {
    <p role="alert">Could not load the demo. <button type="button" class="pdx-outline" @click="retry">Retry</button></p>
  }
</div>
```

```js
import { createDataSource, createForm, onDestroy, type DataResponse } from '@pdxui/core';

type Order = { id: number; city: string; dock: string };
const columns = [
  { field: 'id', header: 'Order', width: 110, frozen: 'left' },
  { field: 'city', header: 'Destination' },
  { field: 'dock', header: 'Dock', width: 105 },
];
const destinationSchema = $derived({ fields: [{ name: 'city', label: 'Order 2 destination', type: 'text' }] });
const draft = createForm({ initialValues: { city: '' } });
let revision = $signal(0);
let reply: (result: DataResponse<Order>) => void;
let reject: (error: Error) => void;

// Only the demo transport waits for a button. An app supplies its usual read function.
function source() {
  return createDataSource<Order>({
    pageSize: 2,
    transport: { read: () => new Promise<DataResponse<Order>>((resolve, refuse) => {
      reply = resolve;
      reject = refuse;
    }) },
  });
}
let orders = $signal(source());
function restart() {
  const prior = orders;
  revision = 0;
  draft.reset({ city: '' });
  orders = source();
  prior.dispose();
}
function respond() {
  revision++;
  reply({ data: [
    { id: 1, city: revision % 2 ? 'Lyon' : 'Nice', dock: 'A4' },
    { id: 2, city: revision % 2 ? 'Milan' : 'Turin', dock: 'B8' },
  ], total: 2 });
}
function fail() { reject(new Error('Dispatch is offline')); }
onDestroy(() => { orders.dispose(); draft.dispose(); });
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
  @defer (viewport) {
    <pdx-data-grid :source="triDS" :columns="triColumns" hover striped></pdx-data-grid>
  } @placeholder {
    <div class="pdx-skeleton" style="block-size:16rem" aria-hidden="true"></div>
  } @error (error, retry) {
    <button type="button" class="pdx-outline" @click="retry">Retry loading the grid</button>
  }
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

