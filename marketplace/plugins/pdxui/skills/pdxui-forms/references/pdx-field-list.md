### `<pdx-field-list>`

Repeatable arrays of fields.

**It is one of TWO ways to build repeating rows, and they do not compose.** This component keeps each
row as dotted paths in the form (`rooms.0.type`), so a row is addressed by its INDEX and removing one
re-indexes every row after it. The other way is `createFieldArray` / `form.array(name)`, whose items
are `{ __id, value }` wrappers keyed by an id that survives a removal — and which draws nothing.

⚠️ **Never both on one name**: `form.getValues()` merges the field arrays back last, so one call to
`form.array('rooms')` on a name this component manages discards everything it has written. The full
comparison, and which to choose, is in the recipe "Rows that repeat".

`itemFields` builds **plain controls only** — text, email, number, textarea, checkbox, switch. A
`select` gets no options, and anything else becomes a text input: a row that needs a picker, a select
with options or a component of its own goes in the `row` snippet, `@snippet row(item, index, remove)
{ … }`: `item` holds that row's values, and `remove()` removes the row.

**Use it when** a form field is a list of plain sub-records — order lines, contacts, addresses — and you want
the rows, add and remove, min and max drawn for you; or a row field must be `required`: a rule written inside
`@form`'s `[{ … }]` is dropped (`PDX_FORM_ARRAY_RULES_IGNORED`), while `itemFields` registers it as each row is
added. **Not when** you want keyed rows that survive a removal → `createFieldArray` / `form.array(name)`.

**Pitfalls**
- It needs a form: `:form`, or an enclosing `<pdx-form>`. Without one the add button does nothing, silently.
- A row's fields are not fields of the form until the row exists; a per-step check reads them by dotted path,
  `lines.${i}.activity`.
- `form.<name>` — the array itself — mirrors the rows only when the array was seeded EMPTY; a filled
  initial array has no such leaf, and the dotted fields are the only state.
- Inside a `<pdx-field-group>` its rows are prefixed with the group's path.

**Composes with** `pdx-form` (the form it writes into) · `pdx-field-group` (a nested path) · `pdx-wizard` (rows
inside a step) · `pdx-select` and other components in the `row` snippet.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `name` | `name` | string | `''` | Array field name in the form (e.g., 'items'). |
| `label` | `label` | string | `''` | Optional label rendered above the list. |
| `form` | — | import('@pdxui/core').Form<any> \| null | `null` | Form instance. If not provided, uses form context. |
| `itemFields` | — | unknown[] | `[]` | Field definitions per array item. Builds one plain control per `type` — text, email, number, textarea, checkbox, switch (a `select` gets no options; anything else is a text input). A row that needs a component of its own, a picker or a select with options, goes in the `row` slot. |
| `itemDefault` | — | Record<string, unknown> \| null | `null` | Default values for a new item. |
| `minItems` | `minitems` | number | `0` | Minimum number of items (default: 0). |
| `maxItems` | `maxitems` | number | `999` | Maximum number of items (default: 999). |
| `addLabel` | `addlabel` | string | `''` | Label for the add button. Empty: the `field-list.add` component string ("+ Add" in English). |
| `addPosition` | `addposition` | 'bottom' \| 'top' | `'bottom'` | Where the one add button is: under the rows (`bottom`), or in the header beside the label (`top`), for a long list. |
| `removable` | `removable` | boolean | `true` | Allow removing items (default: true). |
| `display` | `display` | string | `'inline'` | Display mode: inline (default), dialog. |

**Renders:** roles `dialog`

**Slot:** `row` — Renders one row: a snippet `row(item, index, remove)` (`item` holds that row's values; `remove()` removes the row, for a row that draws its own button — the list also draws its remove button after the row's content).

**States:** `:state(empty)` — `empty`: the list has no rows.

**Parts:** `[data-part="root"]` — The list's wrapper.; `[data-part="header"]` — The line above the rows: the label, and the add button with `add-position="top"`.; `[data-part="label"]` — The list's label, with `label`.; `[data-part="add"]` — The add button: in the footer, or in the header with `add-position="top"`.; `[data-part="columns"]` — The column headers.; `[data-part="rows"]` — The box that holds the rows.; `[data-part="row"]` — One row.; `[data-part="cell"]` — One cell: a `pdx-form-field` around its control, or a summary in dialog mode.; `[data-part="actions"]` — A row's buttons: edit (dialog mode) and remove.; `[data-part="empty"]` — The message shown with no rows.; `[data-part="footer"]` — The line under the rows, with the add button (not with `add-position="top"`).; `[data-part="dialog"]` — The dialog that edits one row, in dialog mode.

**Shapes:** `FieldListItemSchema { name: string; type?: string; label?: string; placeholder?: string; required?: boolean }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Rows from itemFields** — `itemFields` describes a row's columns, `itemDefault` fills a new one. The initial rows come from the form's `initialValues`. Add a line, edit it, remove one, then submit.

```html
<pdx-form :form="orderForm" @pdx-submit="submitOrder">
  <div class="form-stack">
    <pdx-field-list name="lines" label="Order lines" addLabel="+ Add line" :itemFields="lineFields" :itemDefault="lineDefault"></pdx-field-list>
    <pdx-form-actions submitLabel="Submit order"></pdx-form-actions>
  </div>
</pdx-form>
<pre class="pdx-txt-mono values-json" :hidden="!orderValues">{{ orderValues }}</pre>
```

```js
import { createForm } from '@pdxui/core';

const lineFields = [
  { name: 'product', type: 'text', label: 'Product', placeholder: 'Product' },
  { name: 'qty', type: 'number', label: 'Qty' },
  { name: 'gift', type: 'checkbox', label: 'Gift wrap' },
];

const lineDefault = { product: '', qty: 1, gift: false };

const orderForm = createForm({
  initialValues: { lines: [{ product: 'Notebook', qty: 2, gift: false }, { product: 'Pen', qty: 10, gift: true }] },
});

let orderValues = $signal('');

function submitOrder(e) { orderValues = JSON.stringify(e.detail.values, null, 2); }
```

**Minimum and maximum** — `minItems="1"` hides the remove button on the last row; `maxItems="3"` hides the add button once there are three.

```html
<pdx-form :form="contactsForm">
  <pdx-field-list name="contacts" label="Contacts (1 to 3)" addLabel="+ Add contact" minItems="1" maxItems="3" :itemFields="contactFields" :itemDefault="contactDefault"></pdx-field-list>
</pdx-form>
```

```js
import { createForm } from '@pdxui/core';

const contactFields = [
  { name: 'name', type: 'text', label: 'Name', placeholder: 'Name' },
  { name: 'email', type: 'email', label: 'Email', placeholder: 'name@example.com' },
];

const contactDefault = { name: '', email: '' };

const contactsForm = createForm({
  initialValues: { contacts: [{ name: 'Ada Lovelace', email: 'ada@example.com' }] },
});
```

**A row of your own — the row snippet** — `itemFields` builds plain controls. A row that needs a component of its own — here a `<pdx-select>` with options — goes in the `row` snippet, `row(item, index, remove)`: `item` holds that row's values. The snippet writes back through the form's field at `tasks.{index}.assignee`. The list still draws each row's remove button; a row that wants its own calls `remove()`, its third argument.

```html
<pdx-form :form="taskForm" @pdx-submit="submitTasks">
  <div class="form-stack">
    <pdx-field-list name="tasks" label="Tasks" addLabel="+ Add task" :itemFields="taskFields" :itemDefault="taskDefault">
      @snippet row(item, index) {
        <div class="task-row">
          <pdx-input :value="item.title" aria-label="Task" @value-change="e => setTask(index, 'title', e.currentTarget.value)"></pdx-input>
          <pdx-select :options="people" :value="item.assignee" placeholder="Assign to…" label="Assignee" @value-change="e => setTask(index, 'assignee', e.detail.value)"></pdx-select>
        </div>
      }
    </pdx-field-list>
    <pdx-form-actions submitLabel="Save tasks"></pdx-form-actions>
  </div>
</pdx-form>
<pre class="pdx-txt-mono values-json" :hidden="!taskValues">{{ taskValues }}</pre>
```

```js
import { createForm } from '@pdxui/core';

const people = [
  { value: 'ada', label: 'Ada Lovelace' },
  { value: 'grace', label: 'Grace Hopper' },
  { value: 'alan', label: 'Alan Turing' },
];

const taskFields = [
  { name: 'title', type: 'text', label: 'Task' },
  { name: 'assignee', type: 'text', label: 'Assignee' },
];

const taskDefault = { title: '', assignee: '' };

const taskForm = createForm({
  initialValues: { tasks: [{ title: 'Write the release notes', assignee: 'grace' }, { title: 'Review the API', assignee: '' }] },
});

let taskValues = $signal('');

function submitTasks(e) { taskValues = JSON.stringify(e.detail.values, null, 2); }

function setTask(index, key, value) {
  taskForm['tasks.' + index + '.' + key].onChange(value);
}
```

**Dialog display** — `display="dialog"` shows the rows as a read-only summary; a click on a row, on ✎, or on add opens its fields in a dialog. Escape or Done closes it.

```html
<pdx-form :form="addressForm">
  <pdx-field-list name="addresses" label="Addresses" display="dialog" addLabel="+ Add address" :itemFields="addressFields" :itemDefault="addressDefault"></pdx-field-list>
</pdx-form>
```

```js
import { createForm } from '@pdxui/core';

const addressFields = [
  { name: 'label', type: 'text', label: 'Label' },
  { name: 'city', type: 'text', label: 'City' },
  { name: 'zip', type: 'text', label: 'ZIP' },
];

const addressDefault = { label: '', city: '', zip: '' };

const addressForm = createForm({
  initialValues: { addresses: [{ label: 'Home', city: 'London', zip: 'NW1 6XE' }, { label: 'Office', city: 'Cambridge', zip: 'CB2 1TN' }] },
});
```

