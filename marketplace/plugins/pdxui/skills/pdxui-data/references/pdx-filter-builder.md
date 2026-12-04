### `<pdx-filter-builder>`

Build complex filters visually.

**Takes a DataSource:** bind one to `:source`.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `fields` | — | unknown[] | `[]` | Field definitions (FieldDefinition[] or FilterField[]). |
| `source` | — | Record<string, unknown> \| null | `null` | DataSource to auto-bind filters. |
| `savedKey` | `savedkey` | string | `''` | Keep filters under a name: a «Saved filters» menu lists them, saves the current one, renames and deletes them, and choosing one sets `value` and `logic`. The key they are kept under. |
| `savedStore` | — | SavedFiltersStore \| null | `null` | Where saved filters are kept: an app's adapter (its server). None: localStorage, under `pdx-filters:<saved-key>`. |
| `value` | — | (import('@pdxui/core').FilterDescriptor \| import('@pdxui/core').CompositeFilter)[] | `[]` | The current value. |
| `logic` | `logic` | 'and' \| 'or' | `'and'` |  |

**Events:** `logic-change` → `detail: { value: 'and' | 'or' }` — Fired when the component writes `logic`. Does not bubble.; `pdx-filter-delete` → `detail: { name: string }` — A saved filter was deleted.; `pdx-filter-save` → `detail: { name: string }` — A filter was saved under a name — new, overwritten or renamed.; `value-change` → `detail: { value: (import('@pdxui/core').FilterDescriptor | import('@pdxui/core').CompositeFilter)[] }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `alert`

**Parts:** `[data-part="root"]` — The bar that holds the chips and its buttons.; `[data-part="chip"]` — One filter: its label and its remove button.; `[data-part="label"]` — A chip's label, the button that opens its editor.; `[data-part="remove"]` — A chip's remove button.; `[data-part="add"]` — The "+ Add Filter" button.; `[data-part="clear"]` — The "Clear all" button, while there is a filter.; `[data-part="saved"]` — The "Saved filters" menu button, with `saved-key`.

**Shapes:** `SavedFilter { name: string; value: (FilterDescriptor | CompositeFilter)[]; logic: 'and' | 'or'; savedAt: string }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Each active filter is a chip; it starts with two, Electronics under €200. `logic` joins them: all of them (AND) or any (OR). Click a chip to edit it, + Add Filter to add one.

```html
<div class="demo-container">
  <pdx-segmented label="Join the filters" size="sm" ::value="logic" :options="joins"></pdx-segmented>
  <pdx-filter-builder :fields="fields" :source="ds" :value="initial" ::logic="logic"></pdx-filter-builder>
  <pdx-data-grid :source="ds" :columns="columns" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource, toColumnDefs, type FieldDefinition } from '@pdxui/core';
import { categories, products } from './state.pdx';

const fields: FieldDefinition[] = [
  { field: 'name', label: 'Name', type: 'text' },
  { field: 'category', label: 'Category', type: 'enum', options: categories.map(function(c) { return { label: c, value: c }; }) },
  { field: 'price', label: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', label: 'Stock', type: 'number' },
];

const columns = toColumnDefs(fields);
const ds = createDataSource({ data: products, pageSize: 10 });

// Two filters to start with, so the chips and their join are on the page before a click.
const initial = [
  { field: 'category', operator: 'eq', value: 'Electronics' },
  { field: 'price', operator: 'lt', value: 200 },
];
let logic = $signal<'and' | 'or'>('and');
const joins = [{ value: 'and', label: 'Match all' }, { value: 'or', label: 'Match any' }];
```

**Same JSON — Grid + Filter** — One `FieldDefinition[]` drives both the grid columns and the filter builder fields. Changes in the filter automatically update the grid via shared DataSource.

```html
<div class="demo-container">
  <pdx-filter-builder :fields="fields2" :source="ds2"></pdx-filter-builder>
  <pdx-data-grid :source="ds2" :columns="columns2" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource, toColumnDefs, type FieldDefinition } from '@pdxui/core';
import { categories, products } from './state.pdx';

// Second demo — same JSON pattern
const fields2: FieldDefinition[] = [
  { field: 'name', label: 'Name', type: 'text' },
  { field: 'category', label: 'Category', type: 'enum', options: categories.map(function(c) { return { label: c, value: c }; }) },
  { field: 'price', label: 'Price', type: 'currency', currency: 'EUR' },
];

const columns2 = toColumnDefs(fields2);
const ds2 = createDataSource({ data: products.slice(), pageSize: 10 });
```

**Saved Filters** — With `saved-key` the bar gets a Saved filters menu: Save as… keeps the filter on screen under a name (asking before it replaces one), and choosing a name puts its chips and its join back. Here they are kept in this browser, in `localStorage`; reload the page and they are still there. An app that keeps them on its server passes its own adapter as `saved-store`.

```js
// Kept on the server instead of in the browser: an adapter with list, save and remove.
const serverFilters: SavedFiltersStore = {
  list: (key) => fetch(`/api/filters/${key}`).then(r => r.json()),
  save: (key, filter) => fetch(`/api/filters/${key}`, { method: 'PUT', body: JSON.stringify(filter) }).then(() => {}),
  remove: (key, name) => fetch(`/api/filters/${key}/${encodeURIComponent(name)}`, { method: 'DELETE' }).then(() => {}),
};
```

```html
<pdx-filter-builder :fields="fields" saved-key="products" :saved-store="serverFilters"></pdx-filter-builder>
```

```html
<div class="demo-container">
      <pdx-filter-builder :fields="fields" :source="ds" saved-key="showcase-products" @pdx-filter-save="e => lastSaved = e.detail.name"></pdx-filter-builder>
      <p class="pdx-txt-small pdx-ink-muted">Last saved: {{ lastSaved || 'none yet' }}</p>
      <pdx-data-grid :source="ds" :columns="columns" hover striped></pdx-data-grid>
    </div>
    <details class="source-block">
      <summary>A server adapter</summary>
      <pre class="pdx-txt-mono"><code>// Kept on the server instead of in the browser: an adapter with list, save and remove.
```

```js
const serverFilters: SavedFiltersStore = {
  list: (key) =&gt; fetch(`/api/filters/${key}`).then(r =&gt; r.json()),
  save: (key, filter) =&gt; fetch(`/api/filters/${key}`, { method: 'PUT', body: JSON.stringify(filter) }).then(() =&gt; {}),
  remove: (key, name) =&gt; fetch(`/api/filters/${key}/${encodeURIComponent(name)}`, { method: 'DELETE' }).then(() =&gt; {}),
};

&lt;pdx-filter-builder :fields="fields" saved-key="products" :saved-store="serverFilters"&gt;&lt;/pdx-filter-builder&gt;</code></pre>
    </details>

import { createDataSource, toColumnDefs, type FieldDefinition } from '@pdxui/core';
import { categories, products } from './state.pdx';

const fields: FieldDefinition[] = [
  { field: 'name', label: 'Name', type: 'text' },
  { field: 'category', label: 'Category', type: 'enum', options: categories.map(function(c) { return { label: c, value: c }; }) },
  { field: 'price', label: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', label: 'Stock', type: 'number' },
];

const columns = toColumnDefs(fields);
const ds = createDataSource({ data: products, pageSize: 5 });
let lastSaved = $signal('');
```

