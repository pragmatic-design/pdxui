### `<pdx-filter-builder>`

Build complex filters visually.

**Takes a DataSource:** bind one to `:source`.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `fields` | — | unknown[] | `[]` | Field definitions (FieldDefinition[] or FilterField[]). |
| `source` | — | Record<string, unknown> \| null | `null` | DataSource to auto-bind filters. |
| `value` | — | (import('@pdxui/core').FilterDescriptor \| import('@pdxui/core').CompositeFilter)[] | `[]` | The current value. |
| `logic` | `logic` | 'and' \| 'or' | `'and'` |  |

**Events:** `logic-change` → `detail: { value: 'and' | 'or' }` — Fired when the component writes `logic`. Does not bubble.; `value-change` → `detail: { value: (import('@pdxui/core').FilterDescriptor | import('@pdxui/core').CompositeFilter)[] }` — Fired when the component writes `value`. Does not bubble.

**Parts:** `[data-part="root"]` — The bar that holds the chips and its buttons.; `[data-part="chip"]` — One filter: its label and its remove button.; `[data-part="label"]` — A chip's label, the button that opens its editor.; `[data-part="remove"]` — A chip's remove button.; `[data-part="add"]` — The "+ Add Filter" button.; `[data-part="clear"]` — The "Clear all" button, while there is a filter.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Each active filter is a chip; it starts with two, Electronics under €200. `logic` joins them: all of them (AND) or any (OR). Click a chip to edit it, + Add Filter to add one.

```js
const fields = [
  { field: 'name', label: 'Name', type: 'text' },
  { field: 'category', label: 'Category', type: 'enum',
    options: [{ label: 'Electronics', value: 'Electronics' }, ...] },
  { field: 'price', label: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', label: 'Stock', type: 'number' },
];

const initial = [
  { field: 'category', operator: 'eq', value: 'Electronics' },
  { field: 'price', operator: 'lt', value: 200 },
];
let logic = $signal<'and' | 'or'>('and');
```

```html
<pdx-segmented ::value="logic" :options="[{ value: 'and', label: 'Match all' }, { value: 'or', label: 'Match any' }]">
</pdx-segmented>
<pdx-filter-builder :fields="fields" :source="ds" :value="initial" ::logic="logic">
</pdx-filter-builder>
<pdx-data-grid :source="ds" :columns="columns" hover striped>
</pdx-data-grid>
```

**Same JSON — Grid + Filter** — One `FieldDefinition[]` drives both the grid columns and the filter builder fields. Changes in the filter automatically update the grid via shared DataSource.

```js
// ONE definition drives both components
const fields = [
  { field: 'name', label: 'Name', type: 'text' },
  { field: 'category', label: 'Category', type: 'enum', options: [...] },
  { field: 'price', label: 'Price', type: 'currency', currency: 'EUR' },
];
const columns = toColumnDefs(fields);
```

```html
<pdx-filter-builder :fields="fields" :source="ds" />
<pdx-data-grid :source="ds" :columns="columns" hover />
```

