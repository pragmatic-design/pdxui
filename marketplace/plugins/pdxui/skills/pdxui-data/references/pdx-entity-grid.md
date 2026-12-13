### `<pdx-entity-grid>`

A CRUD grid: create, edit, delete, bulk.

**Use it when** a screen needs a grid with New, an edit drawer, delete and bulk actions over an ARRAY you
hold. **Not when** the list reads a server-paged `DataSource`, creates in a modal, opens a record from its
row, must ask before discarding, or offers undo, partial bulk results or live updates → `pdx-data-grid` with
`:source`, plus `pdx-edit-drawer` and `pdx-dialog`.

**Pitfalls**
- It persists nothing: it edits a local optimistic copy and emits `pdx-create` / `pdx-update` / `pdx-delete`
  for you to save. A new `:data` array replaces that copy.
- A created row without an id gets a client-only `__tmp-N`; `detail.values` stays clean, and `detail.clientId`
  is how you match the server's row back.
- Omitting `schema` hides New and the row actions, not the bulk Delete: with the default `selection="multiple"`,
  ticking rows still shows a bulk bar with Delete. Only `readonly` removes it.
- The drawer's Cancel and Escape close it with no unsaved-changes question.
- Delete asks first; `confirm-delete="false"` removes at once, for an app that confirms or offers undo itself.

**Composes with** — it renders its own `pdx-data-grid`, `pdx-edit-drawer` (from `schema`), `pdx-bulk-actions`
and `pdx-alert-dialog`; extra bulk actions go in `bulkActions` and come back as `pdx-bulk`.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `loadError` | — | Error \| null | `null` | The error of the app's last load of the rows (#1916), or null. While it is set, the error alert takes the grid's place: a failed load is not "no records". |
| `columns` | — | unknown[] | `[]` | Grid columns (ColumnDef[]). An edit/delete actions column is appended unless readonly. |
| `data` | — | unknown[] | `[]` | Entity rows. |
| `schema` | — | Record<string, unknown> \| null | `null` | FormSchema for the create/edit drawer. Without it the CRUD affordances are hidden. |
| `idField` | `idfield` | string | `'id'` |  |
| `title` | `title` | string | `''` |  |
| `addLabel` | `addlabel` | string | `''` | The create button's text. Empty: the entity-grid.add component string, «New». |
| `selection` | `selection` | 'none' \| 'single' \| 'multiple' | `'multiple'` |  |
| `rowActions` | `rowactions` | boolean | `true` | Show the per-row edit/delete actions column. |
| `bulkActions` | — | unknown[] | `[]` | Extra bulk actions (besides the built-in Delete). |
| `readonly` | `readonly` | boolean | `false` | Hide all mutating affordances (view-only grid). |
| `confirmDelete` | `confirmdelete` | boolean | `true` | Ask before deleting ("Delete Alice Johnson?", "Delete 3 records?"). `false` for an app that confirms, or offers undo, in its pdx-delete handler: the rows go at once. |
| `rowLabel` | `rowlabel` | string | `''` | The field that names a row in its action buttons and in the delete confirmation. Empty: the first text column, else the id. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `openCreate()` | Open the drawer on an empty record. |
| `openEdit(row)` | Open the drawer on this row. |
| `getSelectedIds()` | The ids currently checked. |

**Events:** `pdx-bulk` → `detail: { key: string; ids: unknown[] }` — One of `bulkActions` was pressed, over the selection.; `pdx-create` → `detail: { values: Record<string, unknown>; clientId: unknown }` — A record was created in the drawer. `clientId` names its optimistic row until the app's id replaces it.; `pdx-delete` → `detail: { ids: unknown[]; rows?: Record<string, unknown>[] }` — Rows were deleted: one from its row's button (with the row), or the selection from the bulk bar.; `pdx-retry` — Retry was pressed in the error alert: load the rows again, and clear `load-error` when they answer.; `pdx-update` → `detail: { id: unknown; values: Record<string, unknown> }` — A record was edited in the drawer.

**Slot:** `error` — Shown in place of the error alert's message and Retry while `load-error` is set: a snippet `error(err, retry)`, the error and the function that emits `pdx-retry`.

**States:** `:state(error)` — The app's load failed (`load-error`): the error alert says so, with Retry, in the place of the grid and its empty state.

**Parts:** `[data-part="toolbar"]` — The row above the grid: the title and the create button.; `[data-part="title"]` — The title, from `title`.; `[data-part="add"]` — The create button, while there is a `schema` and the grid is not `readonly`.; `[data-part="error"]` — The error alert, `role="alert"`, a message and a Retry button, in the grid's place while `load-error` is set.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Full CRUD** — Click New to create, the pencil to edit, the trash to delete — it asks first, and so does the bulk Delete. Select rows (checkboxes) to reveal the bulk bar. Every mutation appends to the event log below.

```html
<pdx-entity-grid
  title="Team"
  :columns="columns"
  :data="people"
  :schema="schema"
  id-field="id"
  selection="multiple"
  @pdx-create="onCreate"
  @pdx-update="onUpdate"
  @pdx-delete="onDelete"></pdx-entity-grid>

<div class="event-log">
  <strong class="pdx-txt-small">Events</strong>
  <div class="demo-stack" style="gap: 2px; margin-top: 6px;">
    @for (logLines as line; track line) {
      <span class="pdx-txt-mono pdx-txt-small pdx-ink-muted">{{ line }}</span>
    }
    @show (logLines.length === 0) { <span class="pdx-txt-small pdx-ink-muted">No events yet — try creating or deleting a row.</span> }
  </div>
</div>
```

```js
import { columns, people } from './state.pdx';

const schema = { fields: [
  { name: 'name', type: 'text', label: 'Name', validators: [{ type: 'required' }] },
  { name: 'role', type: 'text', label: 'Role' },
] };

let logCount = $signal(0);
let logLines = $signal([]);

function logEvent(name, detail) { logCount = logCount + 1; logLines = [...logLines, '#' + logCount + ' ' + name + ' ' + JSON.stringify(detail)].slice(-6); }
function onCreate(e) { logEvent('pdx-create', e.detail); }
function onUpdate(e) { logEvent('pdx-update', e.detail); }
function onDelete(e) { logEvent('pdx-delete', e.detail); }
```

**Read-only** — Set `readonly` (or omit `schema`) to drop every mutating affordance — no New button, no row actions, no bulk delete.

```html
<pdx-entity-grid title="Team (view)" :columns="columns" :data="people" readonly></pdx-entity-grid>
```

```js
import { columns, people } from './state.pdx';
```

