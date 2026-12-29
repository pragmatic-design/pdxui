### `<pdx-data-source>`

One reactive source of rows for grids, lists, selects, charts and forms.

**Read by** (26): [`<pdx-auto-form>`](../../pdxui-forms/references/pdx-auto-form.md) · [`<pdx-autocomplete>`](../../pdxui-inputs/references/pdx-autocomplete.md) · [`<pdx-chart>`](../../pdxui-data/references/pdx-chart.md) · [`<pdx-chat>`](../../pdxui-data/references/pdx-chat.md) · [`<pdx-data-grid>`](../../pdxui-data/references/pdx-data-grid.md) · [`<pdx-filter-builder>`](../../pdxui-data/references/pdx-filter-builder.md) · [`<pdx-form>`](../../pdxui-forms/references/pdx-form.md) · [`<pdx-form-template>`](../../pdxui-forms/references/pdx-form-template.md) · [`<pdx-gantt>`](../../pdxui-data/references/pdx-gantt.md) · [`<pdx-infinite-scroll>`](../../pdxui-data/references/pdx-infinite-scroll.md) · [`<pdx-kanban>`](../../pdxui-data/references/pdx-kanban.md) · [`<pdx-knowledge-graph>`](../../pdxui-data/references/pdx-knowledge-graph.md) · [`<pdx-knowledge-graph-3d>`](../../pdxui-data/references/pdx-knowledge-graph-3d.md) · [`<pdx-list>`](../../pdxui-data/references/pdx-list.md) · [`<pdx-listbox>`](../../pdxui-inputs/references/pdx-listbox.md) · [`<pdx-map>`](../../pdxui-display/references/pdx-map.md) · [`<pdx-mention>`](../../pdxui-inputs/references/pdx-mention.md) · [`<pdx-org-chart>`](../../pdxui-data/references/pdx-org-chart.md) · [`<pdx-pagination>`](../../pdxui-navigation/references/pdx-pagination.md) · [`<pdx-pivot-grid>`](../../pdxui-data/references/pdx-pivot-grid.md) · [`<pdx-relation-picker>`](../../pdxui-overlay/references/pdx-relation-picker.md) · [`<pdx-rich-text>`](../../pdxui-inputs/references/pdx-rich-text.md) · [`<pdx-scheduler>`](../../pdxui-data/references/pdx-scheduler.md) · [`<pdx-select>`](../../pdxui-inputs/references/pdx-select.md) · [`<pdx-transfer>`](../../pdxui-inputs/references/pdx-transfer.md) · [`<pdx-workflow>`](../../pdxui-data/references/pdx-workflow.md)

**A filter is AND by default; OR is a `CompositeFilter`.** `setFilter` (and the `filter` prop) take an
array, and the entries of that array are ANDed. For "customer **or** container", put a
`CompositeFilter { logic: 'and' | 'or', filters }` in it; composites nest, and `pdx-filter-builder`
produces the same shape.

```js
// "customer or container" as a FILTER the reader built (it gets a chip)
rows.setFilter([{
    logic: 'or',
    filters: [
        { field: 'customer',  operator: 'contains', value: q },
        { field: 'container', operator: 'contains', value: q },
    ],
}]);
```

**A search box is `setSearch`, not a filter.** `rows.setSearch(q, ['customer', 'container'])` keeps
the rows where any of those fields contains `q`, case-insensitively, and a blank `q` clears it. It is
kept apart from `filter` — no chip, not in a saved view — and reaches the transport as the same OR of
`contains` appended to the filter, so every adapter already understands it. `pdx-data-grid search`
wires it to a field in the toolbar over the columns marked `searchable`.

Operators (`FilterDescriptor.operator`): `eq` `neq` `gt` `gte` `lt` `lte` · `contains` `startswith`
`endswith` · `isnull` `isnotnull` · `in` `notin` · `between` · the relative dates `today` `yesterday`
`thisweek` `thismonth` `thisyear` `last7days` `last30days`.

**The `DataSource` surface** (`createDataSource(…)`, from `@pdxui/core`; every read is a signal, so call it: `rows.total()`):

| | |
|---|---|
| read | `data` · `total` · `totalPages` · `isLoading` · `error` · `page` · `pageSize` · `sort` · `filter` · `search` · `group` · `groups` |
| local hierarchy | `localRows?.()` returns unfiltered inline rows with pending edits after a complete unpaged read. It returns `undefined` for partial or remote data and never starts a request. |
| shape | `setPage(n)` · `setPageSize(n)` · `setSort([{ field, dir }])` · `setFilter([…])` · `setSearch(term, fields)` · `setGroup([…])` · `refresh()` |
| infinite scroll | `loadMore()` · `hasMore` · `loadedCount` · `reset()` |
| every row, not just the page | `getAllIds()` — the ids matching the current filter (select-all) · `selectionVersion()` — capture this optional token before a custom asynchronous selection. Compare it again before publishing. A changed filter, search, parameter, selection or disposal invalidates the response. `selectAll()` does this for you · `getAllRows()` — the ROWS the filter and sort select, which is what an export writes · `distinctValues(field)` — a field's distinct values (an Excel-style filter) · `effectiveFilter()` — the filter a request carries, the search included, for a view that filters rows itself (a tree) |
| selection | opt-in: `createDataSource({ …, selection: { mode: 'multiple', persistKey? } })`, then `selectionEnabled` · `selected` · `selectedItems` · `selectedCount` · `select(id)` · `deselect(id)` · `toggleSelect(id)` · `selectAll()` · `deselectAll()` · `setSelected(ids)` · `isSelected(id)` |
| write | `add(item)` · `update(item)` · `patch(id, partial)` · `remove(item)` · `getById(id)` → `changes` · `hasChanges` · `sync()` · `revert(id)` — undo the tracked change for ONE row, which is what an optimistic write rolls back with · `cancelChanges()` — the whole change set, which on a grid with inline editing throws away every unsaved edit on screen |
| a push FROM the server | `applyServerChange({ type: 'created' \| 'updated' \| 'deleted', item })` — a socket message, bridged with `fromCallback`. It records nothing to sync, sends nothing back and **reloads nothing**, so the selection, the scroll offset and an open editor survive; `refresh()` on every push is the mistake it exists to prevent. Returns `applied`, `shadowed` (the row has an unsaved local edit: the user still sees theirs, and a rollback now lands on the server's value) or `ignored` (not this page's row). Do not use `update()` for this — that records it as the USER's edit |
| undo | opt-in: `createDataSource({ …, history: true })`, or a `createHistory()` shared with another editor; then `history` records every `add`/`update`/`patch`/`remove`, and `history.undo()` / `redo()` go back through the change tracking, so `changes` matches each step and a value taken back to the server's reads as unchanged. An edit already synced is taken back by a new edit the next `sync()` sends. `cancelChanges()` clears it. Without the option `history` is `null` |
| persistence | `clearCache()` · `clearSelection()` · `clearPersisted()` |
| forms | `bindForm(form, id?)` — form edits flow into the source |
| teardown | `dispose()` |

⚠️ **A `pdx-data-grid` fills the source's selection only if the source opted in.** Created with
`selection`, the source mirrors the rows ticked in the grid (`selectedCount()`, `selectedItems()`);
without it, `selected` stays empty, and the selection is the grid's: `pdx-selection-change`,
`el.getSelectedIds()`.

`remove` takes the **item**, not its id; `add` / `update` / `patch` / `remove` only record the change,
and `sync()` sends it to the transport.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `url` | `url` | string | `''` | REST endpoint URL. When set, creates a restTransport-backed DataSource. |
| `data` | — | unknown[] \| null | `null` | Static data array. When set, creates an arrayTransport-backed DataSource. |
| `transport` | — | Record<string, unknown> \| null | `null` | Custom transport object (IDataTransport). Takes priority over url/data. |
| `idField` | `idfield` | string | `'id'` | ID field for identifying items. Default: 'id'. |
| `pageSize` | `pagesize` | number | `0` | Page size. 0 = no pagination. Default: 0. |
| `autoLoad` | `autoload` | boolean | `true` | Auto-load on creation. Default: true. |
| `sort` | — | unknown[] \| null | `null` | Initial sort. Array of { field, dir } objects. |
| `filter` | — | unknown[] \| null | `null` | Initial filter. Array of filter descriptors. |
| `params` | — | Record<string, unknown> \| null | `null` | Additional params passed to transport.read(). |
| `token` | — | Record<string, unknown> \| null | `null` | A context token of your own, `context<DataSource<Order>>('orders')`, the source is provided under too: a component below injects that one by it, past a nearer `<pdx-data-source>`. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `source()` | The DataSource itself, as a computed: call it — `el.source()` — and it re-reads when the source is replaced. |

**Provides:** the token in `:token` · `DataSourceContext`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Programmatic DataSource** — Create a DataSource in script and bind via `:source` prop.

```html
<div class="demo-row">
  <pdx-select :source="userDS" labelField="name" valueField="id" searchable clearable placeholder="Select user..." />
</div>
```

```js
import { users } from './state.pdx';
import { createDataSource } from '@pdxui/core';

const userDS = createDataSource({ data: users, idField: 'id' });
```

**`<pdx-data-source>` — Declarative** — Non-rendering component. Pass `:data`, `url`, or `:transport`. Use `:ref` to get the DataSource. It is also provided to the elements inside it, as `DataSourceContext` and, with `:token`, under a context token of your own.

```html
<div class="demo-row">
  <pdx-data-source :data="users" id-field="id" :ref="dsRef" />
  <pdx-select :source="dsRef" labelField="name" valueField="id" searchable clearable placeholder="From &lt;pdx-data-source&gt;..." />
</div>
```

```js
import { users } from './state.pdx';

let dsRef = $signal(null);
```

**Wrapping Children — Provider Pattern** — The core pattern: `<pdx-data-source>` wraps its consumers. The select inside reads data from the parent DataSource automatically. Multiple components can share the same source.

```html
<div class="demo-col">
  <pdx-data-source :data="products" id-field="id">
    <div class="field">
      <label class="pdx-txt-small pdx-weight-medium">Pick a product</label>
      <pdx-select labelField="name" valueField="id" searchable clearable placeholder="Select product..." />
    </div>
    <div class="field">
      <label class="pdx-txt-small pdx-weight-medium">Pick another (same source)</label>
      <pdx-select labelField="name" valueField="id" placeholder="Same data..." />
    </div>
  </pdx-data-source>
</div>
```

```js
// Products for wrapping demo
const products = [
  { id: 1, name: 'Widget Pro', price: 29.99 },
  { id: 2, name: 'Gadget Plus', price: 49.99 },
  { id: 3, name: 'Thingamajig', price: 19.99 },
  { id: 4, name: 'Doohickey XL', price: 79.99 },
  { id: 5, name: 'Whatchamacallit', price: 9.99 },
];
```

**Remote Simulation — delayTransport** — Wraps `arrayTransport` with `delayTransport` for 1s latency. Loading spinner shows on first open (`autoLoad: false`).

```html
<div class="demo-row">
  <pdx-select :source="remoteDS" labelField="name" valueField="id" searchable clearable placeholder="Click to load (1s)..." />
</div>
```

```js
import { users } from './state.pdx';
import { createDataSource, arrayTransport, delayTransport } from '@pdxui/core';

const remoteDS = createDataSource({
  transport: delayTransport({
    transport: arrayTransport({ data: users, idField: 'id' }),
    readDelay: 1000,
  }),
  idField: 'id',
  autoLoad: false,
});
```

**Cascading DataSources** — Second select filters reactively based on the first. Uses `$derived` to recompute options. Changing country resets the city selection.

```html
<div class="demo-col">
  <div class="field">
    <label class="pdx-txt-small pdx-weight-medium">Country</label>
    <pdx-select :options="countryList" clearable placeholder="Select country..." @value-change="onCountryPick" />
  </div>
  <div class="field">
    <label class="pdx-txt-small pdx-weight-medium">City</label>
    <pdx-select :options="filteredCityList" labelField="name" valueField="id" :value="pickedCity" :disabled="!pickedCountry" searchable clearable placeholder="Select city..." @value-change="onCityPick" />
  </div>
  <p class="pdx-txt-small pdx-ink-muted">
    Selected: {{ pickedCountry || '—' }} / {{ pickedCityLabel || '—' }}
  </p>
</div>
```

```js
// Cascade
const cities = [
  { id: 1, name: 'New York', country: 'USA' },
  { id: 2, name: 'Los Angeles', country: 'USA' },
  { id: 3, name: 'Chicago', country: 'USA' },
  { id: 4, name: 'London', country: 'UK' },
  { id: 5, name: 'Manchester', country: 'UK' },
  { id: 6, name: 'Edinburgh', country: 'UK' },
  { id: 7, name: 'Rome', country: 'Italy' },
  { id: 8, name: 'Milan', country: 'Italy' },
  { id: 9, name: 'Florence', country: 'Italy' },
];

const countryList = ['USA', 'UK', 'Italy'];
let pickedCountry = $signal('');
let pickedCity = $signal(null);
const filteredCityList = $derived(cities.filter(c => !pickedCountry || c.country === pickedCountry));

const pickedCityLabel = $derived(() => {
  if (!pickedCity) return '';
  const c = cities.find(x => x.id === pickedCity);
  return c ? c.name : '';
});

function onCountryPick(e) { pickedCountry = e.detail.value ?? e.detail; pickedCity = null; }
function onCityPick(e) { pickedCity = e.detail.value ?? e.detail; }
```

