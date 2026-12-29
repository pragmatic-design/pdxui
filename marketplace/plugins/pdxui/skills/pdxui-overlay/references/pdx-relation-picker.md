### `<pdx-relation-picker>`

Pick existing rows for a relation.

**Takes a DataSource:** bind one to `:source`.

**Use it when** the user picks existing rows for a relation from a list that is searched and paged at its
source. **Not when** the choices are a short preloaded list → `pdx-select`: a picker over a preloaded array
proves nothing a select would not.

**Pitfalls**
- Nothing renders until `:source` is set.
- Without `searchable` the user cannot narrow the list. `searchable` turns on the grid's filter row, which calls
  `source.setFilter()` — not a search box across columns.
- The grid is always multi-select; for one value take `e.detail.items[0]` from `pdx-pick`.
- Select rows with the checkboxes, then read `pdx-pick` to assign them.
- Bind `:create-label` to an empty string to remove the create action while retaining the grid selection.
  Handle `pdx-create` in the parent and check permission again when saving.
- It is not a form control: it has no model to bind to a form field, so a required pick is yours to check — on
  the submit click, before the form's own rules, or a submit the rules refuse never reaches you.

**Composes with** `pdx-data-source` / `createDataSource` (the `:source` it pages and filters) · `pdx-dialog` +
`pdx-form` (a create modal that also picks a customer) · `pdx-wizard` (a step that picks one).

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `source` | — | Record<string, unknown> \| null | `null` | The DataSource of the rows to pick from, handed to the grid the picker renders. |
| `columns` | — | unknown[] | `[]` |  |
| `createLabel` | `createlabel` | string | `''` |  |
| `addLabel` | `addlabel` | string | `''` | The add button's text. Empty: the relation-picker.add component string. |
| `idField` | `idfield` | string | `'id'` |  |
| `searchable` | `searchable` | boolean | `false` | Let the user narrow the list — the one thing a picker exists for.  It turns on the grid's FILTER ROW: a field under each column header, debounced, which calls `source.setFilter()`. So the narrowing happens where the rows come from and a picker over ten thousand customers works the same as one over fourteen.  ⚠️ Not the grid's toolbar, which is what this issue first proposed: measured, the toolbar is a reload button, filter chips and "+ Add Filter" — a filter builder, not a search. Whether the picker should also carry a search field of its OWN, above the grid and across every column, is a design decision and is still open. |

**Events:** `pdx-create` — The create button was pressed: the parent opens its form.; `pdx-pick` → `detail: { items: Record<string, unknown>[] }` — Add was pressed with rows picked: the rows themselves.

**Parts:** `[data-part="grid"]` — The data grid the rows are picked from.; `[data-part="foot"]` — The footer under the grid.; `[data-part="count"]` — "n selected", empty while nothing is picked.; `[data-part="create"]` — The create button, with `create-label`.; `[data-part="add"]` — The add button, disabled while nothing is picked.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Pick, or create** — Check rows, then "Add selected": the picker emits them. "New city" asks the page to open its own form. `searchable` puts a filter field under each column header.

```html
<div class="picker-box">
  <pdx-relation-picker :source="source" :columns="columns" searchable create-label="New city" @pdx-pick="onPick" @pdx-create="onCreate"></pdx-relation-picker>
</div>

<div class="event-log">
  <strong class="pdx-txt-small">Last event</strong>
  <div class="pdx-txt-mono pdx-txt-small pdx-ink-muted" style="margin-top: 6px;">{{ result }}</div>
</div>
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';

const rows = [
  { id: 1, code: 'AMS', name: 'Amsterdam' },
  { id: 2, code: 'LON', name: 'London' },
  { id: 3, code: 'PAR', name: 'Paris' },
  { id: 4, code: 'ROM', name: 'Rome' },
  { id: 5, code: 'MAD', name: 'Madrid' },
];
const source = createDataSource({ data: rows, pageSize: 0 });
const columns = [
  // 120, not 100: a header keeps ~60px for its padding, sort and filter icons, and at 100 "Code" shows as "C…".
  { field: 'code', header: 'Code', width: 120 },
  { field: 'name', header: 'Name' },
];

let result = $signal('Nothing picked yet.');
function onPick(e) { result = 'pdx-pick: ' + e.detail.items.map(i => i.name).join(', '); }
function onCreate() { result = 'pdx-create'; }
onDestroy(() => source.dispose());
```

**Assign reviewers to an order** — Search by name, select reviewers and add them to order 184. If a name is missing, create it here. Adding the same person twice keeps one assignment.

```html
<div class="demo-row">
  <pdx-switch label="Allow new reviewers" ::checked="allowed" />
</div>
<div class="picker">
  <pdx-relation-picker :source="people" :columns="columns" searchable
    :create-label="allowed ? 'New reviewer' : ''" add-label="Assign selected"
    @pdx-create="creating = true" @pdx-pick="assign($event.detail.items)" />
</div>
@if (creating && allowed) {
  <div class="demo-row">
    <pdx-form-field label="Reviewer name"><pdx-input ::value="name" ariaLabel="Reviewer name" /></pdx-form-field>
    <pdx-button :disabled="!name.trim()" @click="create()">Create and assign</pdx-button>
    <pdx-button variant="ghost" @click="cancel()">Cancel</pdx-button>
  </div>
}
<div class="order">
  <strong>Order 184 · {{ reviewers.length }} assigned</strong>
  @for (reviewers as person; track person.id) {
    <pdx-button variant="outline" size="sm" @click="remove(person.id)">Remove {{ person.name }}</pdx-button>
  } @empty {
    <span>Assign a reviewer before requesting approval.</span>
  }
  <pdx-button :disabled="!reviewers.length" @click="request()">Request approval</pdx-button>
  <output aria-live="polite">{{ result }}</output>
</div>
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';

const directory = ['Alex Park', 'Morgan Blake', 'Noor Malik'].map((name, id) => ({ id: id + 1, name }));
const people = createDataSource({ data: directory.slice(), pageSize: 0 });
const columns = [{ field: 'name', header: 'Reviewer' }];
let allowed = $signal(true);
let creating = $signal(false);
let name = $signal('');
let reviewers = $signal([]);
let result = $signal('');

function assign(items) {
  reviewers = [...reviewers, ...items.filter(item => !reviewers.some(person => person.id === item.id))];
  result = '';
}
function remove(id) {
  reviewers = reviewers.filter(person => person.id !== id);
  result = '';
}
function cancel() { creating = false; name = ''; }
function create() {
  const label = name.trim();
  if (!label || !allowed) return;
  let person = directory.find(item => item.name.toLowerCase() === label.toLowerCase());
  if (!person) {
    person = { id: directory.length + 1, name: label };
    directory.push(person);
    people.add(person);
  }
  assign([person]);
  cancel();
}
function request() {
  result = 'Approval requested from ' + reviewers.map(person => person.name).join(', ');
}
onDestroy(() => people.dispose());
```

