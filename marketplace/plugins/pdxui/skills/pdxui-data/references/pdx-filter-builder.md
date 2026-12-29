### `<pdx-filter-builder>`

Build complex filters visually.

**Takes a DataSource:** bind one to `:source`.

**From filters to totals.** Keep one DataSource for Filter Builder and
Data Grid. Share the FieldDefinition list with toColumnDefs. Use
`const report = createQueryReport(invoices, 'balance')` from @pdxui/core,
then `report.by('client', 'average')`. Show the source's loading and error
states, then render `report.rows()` using value, count and result.
Pass the original row to `report.drill(row)`. Keep the builder's bound
chips unchanged. Show Back while `report.detail()` is set and call
`report.back()`. A remote transport must return groups and aggregates
for all matching rows before paging. See Data for a two-invoice report.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `fields` | — | unknown[] | `[]` | Field definitions (FieldDefinition[] or FilterField[]). |
| `source` | — | Record<string, unknown> \| null | `null` | DataSource to auto-bind filters. |
| `savedKey` | `savedkey` | string | `''` | Keep filters under a name: a «Saved filters» menu lists them, saves the current one, renames and deletes them, and choosing one sets `value` and `logic`. The key they are kept under. |
| `savedStore` | — | SavedFiltersStore \| null | `null` | Where saved filters are kept: an app's adapter (its server). None: localStorage, under `pdx-filters:<saved-key>`. |
| `value` | — | (import('@pdxui/core').FilterDescriptor \| import('@pdxui/core').CompositeFilter)[] | `[]` | The current value. |
| `logic` | `logic` | 'and' \| 'or' | `'and'` |  |

**Events:** `logic-change` → `detail: { value: 'and' | 'or' }` — Fired when the component writes `logic`. Does not bubble.; `pdx-filter-delete` → `detail: { name: string }` — A saved filter was deleted.; `pdx-filter-save` → `detail: { name: string }` — A filter was saved under a name — new, overwritten or renamed.; `pdx-load-error` → `detail: { error: unknown }` — A saved filter menu, editor or distinct value lookup failed to load.; `value-change` → `detail: { value: (import('@pdxui/core').FilterDescriptor | import('@pdxui/core').CompositeFilter)[] }` — Fired when the component writes `value`. Does not bubble.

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

**From field type to query** — Find unpaid invoices or look up a reference. Edit a chip to change the query. A reference keeps its leading zeros, a balance is numeric and Paid is a boolean. Group by client or status to compare totals and averages across all matches. Choose a group to inspect its invoices. Back to report restores the same measure and filters.

```html
<div class="demo-stack" :ref="panel">
  <div class="demo-row">
    <strong class="pdx-txt-small">Client options</strong>
    <pdx-segmented label="Client options" size="sm" ::value="mode" :options="sources" />
  </div>
  <p class="pdx-txt-small pdx-ink-muted">{{ hint }}</p>
  <div class="demo-row">
    <pdx-button variant="outline" size="sm" @click="unpaid()">Unpaid over €100</pdx-button>
    <pdx-button variant="outline" size="sm" @click="byCode()">Reference 00123</pdx-button>
    <pdx-button variant="ghost" size="sm" @click="rules = []">All invoices</pdx-button>
  </div>
  <pdx-filter-builder :fields="fields" ::value="rules" :source="invoices" saved-key="showcase-invoices" />
  <p class="pdx-txt-small" role="status">{{ count }} of {{ rows.length }} invoices</p>
  <div class="demo-row">
    <pdx-segmented label="Invoice report" size="sm" :value="dimension" :options="reports"
      @value-change="report.by($event.detail.value)" />
    @if (dimension) {
      <pdx-segmented label="Balance measure" size="sm" :value="report.aggregate()" :options="measures"
        @value-change="report.by(dimension, $event.detail.value)" />
    }
  </div>
  @if (dimension) {
    <div class="report">
      @for (report.rows() as row; track row.value) {
        <div class="report-row">
          <pdx-button variant="ghost" size="sm" @click="inspect(row)">{{ label(row) }}</pdx-button>
          <span class="pdx-txt-small pdx-ink-muted">{{ row.count }} {{ row.count === 1 ? 'invoice' : 'invoices' }}</span>
          <strong>{{ euros.format(row.result) }}</strong>
        </div>
      }
      @if (invoices.isLoading()) { <p role="status">Calculating totals…</p> }
      @else if (!count) { <p>No invoices match these filters.</p> }
    </div>
  } @else {
    @if (report.detail()) {
      <pdx-button class="return" variant="outline" size="sm" @click="back()">Back to report · {{ label(report.detail()) }}</pdx-button>
    }
    <pdx-data-grid label="Invoices" :source="invoices" :columns="columns" mobile-layout="cards"></pdx-data-grid>
  }
  <details open>
    <summary>Query sent to the data source</summary>
    <pre dir="ltr" class="pdx-txt-mono"><code>{{ query }}</code></pre>
  </details>
</div>
```

```js
import { createDataSource, createQueryReport, toColumnDefs, onDestroy, type QueryReportRow, type FieldDefinition, type FilterOptionsLoader, type FilterDescriptor, type CompositeFilter } from '@pdxui/core';

const sources = [
  { value: 'distinct', label: 'Distinct' },
  { value: 'local', label: 'Local list' },
  { value: 'remote', label: 'Directory' },
];
let mode = $signal('distinct');
const hint = $derived(mode === 'distinct'
  ? 'Add a Client filter. Northwind appears once for two invoices. Save the view to use it again in this browser.'
  : mode === 'local'
    ? 'Pick Oak Studio to see the empty state. The local list includes clients with no invoices.'
    : 'Search by name. This simulated directory returns two clients per page and keeps selections across searches.');
const clients = ['Northwind', 'Alpine', 'Contoso', 'Oak Studio'].map(name => ({ label: name, value: name }));
const directory: FilterOptionsLoader = async (term, request) => {
  const offset = request?.offset ?? 0;
  const matches = clients.filter(client => client.label.toLowerCase().includes(term.toLowerCase()));
  if (offset + 2 < matches.length) request?.more?.();
  return matches.slice(offset, offset + 2);
};
const schema: FieldDefinition[] = [
  { field: 'code', label: 'Reference', type: 'text', filterOperators: ['eq', 'contains'] },
  { field: 'balance', label: 'Balance', type: 'currency', currency: 'EUR' },
  { field: 'paid', label: 'Paid', type: 'boolean' },
  { field: 'issued', label: 'Issued', type: 'date' },
];
const client: FieldDefinition = { field: 'client', type: 'enum' };
const fields = $derived([...schema, {
  ...client, filterSet: mode === 'distinct',
  options: mode === 'local' ? clients : undefined,
  optionsSource: mode === 'remote' ? directory : undefined,
}]);
const columns = toColumnDefs([...schema, client]);
const rows = [
  { id: 1, code: '00123', client: 'Northwind', balance: 40, paid: false, issued: '2026-03-04' },
  { id: 2, code: '123', client: 'Alpine', balance: 185, paid: false, issued: '2026-03-06' },
  { id: 3, code: '00124', client: 'Contoso', balance: 0, paid: true, issued: '2026-03-07' },
  { id: 4, code: '00125', client: 'Northwind', balance: 320, paid: false, issued: '2026-03-09' },
];
const invoices = createDataSource({ data: rows });
const count = $derived(invoices.total());
let rules = $signal<(FilterDescriptor | CompositeFilter)[]>([]);
const reports = [
  { value: '', label: 'Rows' },
  { value: 'client', label: 'By client' },
  { value: 'paid', label: 'By status' },
];
const measures = [{ value: 'sum', label: 'Total' }, { value: 'average', label: 'Average' }];
const euros = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });
const report = createQueryReport(invoices, 'balance');
const dimension = $derived(report.field());
let panel = $signal<HTMLElement | null>(null);

function label(row: QueryReportRow | null) {
  if (!row) return '';
  return row.field === 'paid' ? (row.value ? 'Paid' : 'Unpaid') : String(row.value);
}

let frame = 0;
function focusAfterRender(target: () => HTMLElement | null | undefined) {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => target()?.focus());
}

function inspect(row: QueryReportRow) {
  if (report.drill(row)) focusAfterRender(() => panel?.querySelector<HTMLElement>('.return button'));
}

function back() {
  const value = report.detail()?.value;
  if (report.back()) focusAfterRender(() => {
    const index = report.rows().findIndex(row => row.value === value);
    return panel?.querySelectorAll<HTMLElement>('.report-row button')[index];
  });
}

const query = $derived(JSON.stringify(dimension
  ? { filter: invoices.filter(), group: invoices.group() }
  : invoices.filter(), null, 2));
function unpaid() {
  rules = [{ field: 'paid', operator: 'eq', value: false }, { field: 'balance', operator: 'gt', value: 100 }];
}
function byCode() {
  rules = [{ field: 'code', operator: 'eq', value: '00123' }];
}
onDestroy(() => { cancelAnimationFrame(frame); invoices.dispose(); });
```

**Same JSON — Grid + Filter** — One `FieldDefinition[]` drives both the grid columns and the filter builder fields. Changes in the filter automatically update the grid via shared DataSource.

```html
<div class="demo-container">
  <pdx-filter-builder :fields="fields2" :source="ds2"></pdx-filter-builder>
  <pdx-data-grid :source="ds2" :columns="columns2" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource, onDestroy, toColumnDefs, type FieldDefinition } from '@pdxui/core';
import { categories, products } from './state.pdx';

// Second demo — same JSON pattern
const fields2: FieldDefinition[] = [
  { field: 'name', label: 'Name', type: 'text' },
  { field: 'category', label: 'Category', type: 'enum', options: categories.map(function(c) { return { label: c, value: c }; }) },
  { field: 'price', label: 'Price', type: 'currency', currency: 'EUR' },
];

const columns2 = toColumnDefs(fields2);
const ds2 = createDataSource({ data: products.slice(), pageSize: 10 });

onDestroy(() => ds2.dispose());
```

**One query across two panels**

```html
<p>Filter products by category. Open advanced rules to include price and stock.
  Turning them off keeps the draft. The grid and category panel share the same local field definition.</p>
<div class="demo-container">
  <div class="criteria">
    <div>
      <strong>Catalogue</strong>
      <pdx-filter-builder :fields="catalogue" ::value="chosen"></pdx-filter-builder>
    </div>
    <div>
      <button type="button" :aria-expanded="String(advanced)" @click="advanced = !advanced">Advanced rules</button>
      @if (advanced) {
        <pdx-filter-builder :fields="numeric" ::value="limits" logic="or"></pdx-filter-builder>
      }
    </div>
  </div>
  <output>{{ preview }}</output>
  <pdx-data-grid label="Matching products" :source="filtered" :columns="columns2" mobile-layout="cards"></pdx-data-grid>
</div>
```

```js
import { createDataSource, onDestroy, type FilterDescriptor, type CompositeFilter, toColumnDefs, type FieldDefinition } from '@pdxui/core';
import { categories, products } from './state.pdx';

const fields2: FieldDefinition[] = [
  { field: 'name', label: 'Name', type: 'text' },
  { field: 'category', label: 'Category', type: 'enum', options: categories.map(function(c) { return { label: c, value: c }; }) },
  { field: 'price', label: 'Price', type: 'currency', currency: 'EUR' },
];

const columns2 = toColumnDefs(fields2);

const catalogue = [fields2[1]];
const numeric: FieldDefinition[] = [fields2[2], { field: 'stock', label: 'Stock', type: 'number' }];
const filtered = createDataSource({ data: products.slice(), pageSize: 5 });
let advanced = $signal(false);
let chosen = $signal<(FilterDescriptor | CompositeFilter)[]>([]);
let limits = $signal<(FilterDescriptor | CompositeFilter)[]>([
  { field: 'price', operator: 'lt', value: 100 },
  { field: 'stock', operator: 'gt', value: 160 },
]);
const rules = $derived(advanced && limits.length
  ? [...chosen, { logic: 'or' as const, filters: limits }] : chosen);
const preview = $derived(JSON.stringify(rules));
$effect(() => filtered.setFilter(rules));
onDestroy(() => filtered.dispose());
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

