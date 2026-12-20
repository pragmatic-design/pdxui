### `<pdx-transfer>`

Move items between two lists.

**Takes a DataSource:** bind one to `:source`.

**The rows are options, not checkboxes.** Each item is a `div.pdx-transfer-item[role=option]`
with `aria-selected`, inside a `role="listbox"` per side. In `checkbox` mode the tick is a
presentational `span.pdx-transfer-check` (`aria-hidden`), not an `<input>`: a control inside an
option breaks WAI-ARIA. Select by clicking the row, and read the state from `aria-selected` or
`.checked`. `input[type=checkbox]` finds nothing.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `items` | — | unknown[] | `[]` | All items — array of { value, label, disabled? } |
| `source` | — | Record<string, unknown> \| null | `null` | DataSource or raw array of objects |
| `labelField` | `labelfield` | string | `'label'` | Field to use as item label (default: 'label') |
| `valueField` | `valuefield` | string | `'value'` | Field to use as item value/id (default: 'value') |
| `assignedField` | `assignedfield` | string | `''` | Field that determines left vs right panel (boolean or matched value) |
| `assignedValue` | `assignedvalue` | string | `''` | Value to match against assignedField for target panel (if omitted, treats as boolean) |
| `mode` | `mode` | string | `'checkbox'` | Selection mode: 'checkbox' (default) \| 'simple' (click highlight) \| 'direct' (click to move) |
| `searchable` | `searchable` | boolean | `false` | Show search input in panels |
| `sourceTitle` | `sourcetitle` | string | `''` | Left panel title |
| `targetTitle` | `targettitle` | string | `''` | Right panel title |
| `disabled` | `disabled` | boolean | `false` | Disabled state |
| `showAllButtons` | `showallbuttons` | boolean | `false` | Show "move all" buttons |
| `draggable` | `draggable` | boolean | `false` | Enable drag and drop |
| `name` | `name` | string | `''` | Form field name |
| `size` | `size` | 'md' \| 'sm' \| 'lg' | `'md'` | sm, md (the default) or lg: the rows, the search fields and the move buttons. |
| `value` | — | string[] | `[]` | The values of the items in the target list. A form submits one entry per value under the name (#135). |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `clear()` | Clears the value. |
| `getChanges()` | In DataSource mode, the last move's diff to persist: `{ value, [assignedField] }` per item; else []. |
| `getDirection()` | The last move's direction, 'right' (to the target) or 'left'; null before any move. |

**Events:** `pdx-clear` — Fired when the value is cleared.; `value-change` → `detail: { value: string[] }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `group` · `listbox` · `option`

**States:** `:state(disabled)` — `disabled` is set.

**Parts:** `[data-part="root"]` — The frame, a `role="group"` holding the two panels and the move buttons.; `[data-part="panel"]` — A side, the source or the target: its header, its filter and its list.; `[data-part="search"]` — A side's filter, while `searchable`; it filters, it is not the value.; `[data-part="list"]` — A side's `role="listbox"`.; `[data-part="option"]` — An item of a list.; `[data-part="move"]` — A button that moves the chosen items, or all of them, to the other side.

**Tokens:** `--pdx-transfer-check-bg-selected`; `--pdx-transfer-option-bg-selected`. Set one at `:root`, on a subtree, or on the element itself.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.

**Shapes:** `TransferItem { value: string; label: string; disabled?: boolean; _raw?: unknown }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic Transfer** — Check items, click arrow buttons to move between panels.

```html
<div class="demo-row">
  <pdx-transfer
    :items="basicItems"
    :value="basicValue"
  ></pdx-transfer>
</div>
```

```js
import { basicItems } from './state.pdx';

const basicValue = ['fish', 'rabbit'];
```

**Searchable** — Filter items by typing in the search box.

```html
<div class="demo-row">
  <pdx-transfer
    searchable
    :items="manyItems"
    :value="['item-3', 'item-7', 'item-11']"
    sourcetitle="Available"
    targettitle="Selected"
  ></pdx-transfer>
</div>
```

```js
const manyItems = Array.from({ length: 20 }, (_, i) => ({
  value: `item-${i + 1}`,
  label: `Item ${i + 1}`,
}));
```

**Sizes** — `size` is sm, md (the default) or lg, as the form fields beside it: the search field is as tall as a `pdx-input` of the same size, and the rows and the move buttons follow.

```html
<div class="demo-stack">
  @for (sizes as s; track s) {
    <div class="demo-stack">
      <pdx-input :size="s" :placeholder="s + ' field'"></pdx-input>
      <pdx-transfer
        :size="s"
        searchable
        :items="items"
        :value="['b']"
        sourcetitle="Available"
        targettitle="Selected"
      ></pdx-transfer>
    </div>
  }
</div>
```

```js
const sizes = ['sm', 'md', 'lg'];
const items = [
  { value: 'a', label: 'Apple' },
  { value: 'b', label: 'Banana' },
  { value: 'c', label: 'Cherry' },
];
```

**Custom Titles & Move All** — Custom panel titles and "move all" buttons (`showallbuttons`).

```html
<div class="demo-row">
  <pdx-transfer
    :items="roleItems"
    :value="['write', 'delete']"
    sourcetitle="Available Permissions"
    targettitle="Granted"
    showallbuttons
  ></pdx-transfer>
</div>
```

```js
const roleItems = [
  { value: 'read', label: 'Read' },
  { value: 'write', label: 'Write' },
  { value: 'create', label: 'Create' },
  { value: 'delete', label: 'Delete' },
  { value: 'admin', label: 'Admin' },
  { value: 'export', label: 'Export' },
  { value: 'import', label: 'Import' },
];
```

**Disabled Items** — Some items cannot be moved (e.g., locked permissions).

```html
<div class="demo-row">
  <pdx-transfer
    :items="disabledItems"
    :value="['admin']"
    sourcetitle="Roles"
    targettitle="Assigned"
  ></pdx-transfer>
</div>
```

```js
const disabledItems = [
  { value: 'viewer', label: 'Viewer' },
  { value: 'editor', label: 'Editor' },
  { value: 'admin', label: 'Admin', disabled: true },
  { value: 'super', label: 'Super Admin', disabled: true },
  { value: 'moderator', label: 'Moderator' },
];
```

**Direct Mode** — Click an item to move it immediately. No checkboxes, no buttons.

```html
<div class="demo-row">
  <pdx-transfer
    mode="direct"
    :items="basicItems"
    sourcetitle="Available"
    targettitle="Selected"
  ></pdx-transfer>
</div>
```

```js
import { basicItems } from './state.pdx';
```

**Simple Selection** — Click to highlight, then use arrow buttons. No checkboxes.

```html
<div class="demo-row">
  <pdx-transfer
    mode="simple"
    :items="roleItems"
    sourcetitle="Available"
    targettitle="Assigned"
  ></pdx-transfer>
</div>
```

```js
const roleItems = [
  { value: 'read', label: 'Read' },
  { value: 'write', label: 'Write' },
  { value: 'create', label: 'Create' },
  { value: 'delete', label: 'Delete' },
  { value: 'admin', label: 'Admin' },
  { value: 'export', label: 'Export' },
  { value: 'import', label: 'Import' },
];
```

**Drag & Drop** — Drag items between panels. Combined with checkbox mode.

```html
<div class="demo-row">
  <pdx-transfer
    draggable
    :items="basicItems"
    :value="['fish']"
    sourcetitle="Source"
    targettitle="Target"
  ></pdx-transfer>
</div>
```

```js
import { basicItems } from './state.pdx';
```

**Disabled**

```html
<div class="demo-row">
  <pdx-transfer
    disabled
    :items="basicItems"
    :value="['cat', 'dog']"
  ></pdx-transfer>
</div>
```

```js
import { basicItems } from './state.pdx';
```

**DataSource Mode (assignedField)** — Single dataset with a boolean field (`assignedField`) that determines which panel an item belongs to. On move, emits `changes` diff for persistence.

```html
<div class="demo-row">
  <pdx-transfer
    :source="permissionData"
    labelfield="name"
    valuefield="id"
    assignedfield="granted"
    sourcetitle="Available Permissions"
    targettitle="Granted Permissions"
    searchable
  ></pdx-transfer>
</div>
```

```js
const permissionData = [
  { id: 'read', name: 'Read', granted: true },
  { id: 'write', name: 'Write', granted: true },
  { id: 'create', name: 'Create', granted: false },
  { id: 'delete', name: 'Delete', granted: false },
  { id: 'admin', name: 'Admin', granted: false },
  { id: 'export', name: 'Export', granted: true },
  { id: 'import', name: 'Import', granted: false },
  { id: 'audit', name: 'Audit Log', granted: false },
];
```

**DataSource + AssignedValue** — Match a specific value: items where `team === 'alpha'` are in the target panel.

```html
<div class="demo-row">
  <pdx-transfer
    :source="teamData"
    labelfield="name"
    valuefield="id"
    assignedfield="team"
    assignedvalue="alpha"
    sourcetitle="Unassigned"
    targettitle="Team Alpha"
  ></pdx-transfer>
</div>
```

```js
const teamData = [
  { id: 'alice', name: 'Alice', team: 'alpha' },
  { id: 'bob', name: 'Bob', team: '' },
  { id: 'charlie', name: 'Charlie', team: 'alpha' },
  { id: 'diana', name: 'Diana', team: '' },
  { id: 'eve', name: 'Eve', team: '' },
  { id: 'frank', name: 'Frank', team: 'alpha' },
];
```

