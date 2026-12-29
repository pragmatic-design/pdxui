### `<pdx-pivot-grid>`

Compare measures across two hierarchies and inspect the underlying records.

**Takes a DataSource:** bind one to `:source`.

Use `pdx-pivot-grid` for several measures or nested row and column groups.
Use `pdx-data-grid` for the individual records. Use `pivotTable` for a single
measure with one field per axis.

- Bind `:source` to an existing DataSource or `:data` to an array. A source
  wins when both are supplied. Filter and edit on the source.
- Bind `::layout` to a signal with `rows`, `columns` and `measures`. A field
  name sums numeric observations. Use `{ aggregate: 'count' }` to count rows.
  Add `configurable` for field movement and `exportable` for CSV.
- Add `filterable` and pass `:fields` for typed editors. With a DataSource,
  seed filters on the source. For local arrays, bind `::filter`. The report
  filters records before computing its margins.
- Add `search` for both axes or specify `:search-fields="['shop', 'region']"`.
  Bind `::search-term` on an array. With a DataSource use `source.setSearch`.
  Search narrows the filtered input before grouping. Clearing it preserves
  the filter chips. Use the same search fields in views sharing a source.
- Add `column-menu` for explicit sort directions and secondary sorting.
  Open from the dots, a right-click on a heading or Alt+Down.
  Combine with `filterable` to edit the heading's dimensions. **Keep only**
  applies the typed path in one filter change. Filter the original measure
  values in the toolbar. Clearing a heading preserves other dimensions.
- Use **Filter groups by** on a measure heading for a threshold on the
  aggregated result. Bind `::having` to descriptors keyed by the column's
  `sortKey`. Save them with the layout. Matching leaf groups contribute
  all their records to the report and its CSV. The DataSource query stays
  intact. For global results apply `pivotMatrix(records, layout, having)`
  before slicing on the server.
- Select headings to sort sibling groups. Shift adds criteria. Save
  `::sort` with `::layout`. Use the emitted sort keys, which identify a
  measure and column path independently of its position.
- For side-by-side comparisons, add `column-menu freezable hideable`.
  Save `::frozen-columns` and `::hidden-columns` as arrays of sort keys
  per layout. Hidden measures still contribute to totals. In narrow
  containers the leading measures can scroll to keep other data reachable.
- Add `resizable` for paired column dividers. Bind `::column-widths` to
  a pixel map keyed by `sortKey` (also available from `view.columnKey(i)`).
  Save it per layout. Double-click or Alt+Home resets a pair.
- Enable `cell-selection` for drag and Shift ranges. Ctrl+C copies the formatted
  rectangle. Surface `pdx-copy-error` when clipboard access fails.
- Enable `cell-menu` for Shift+F10 and context-click drill or copy.
  Use `@snippet detail(records, scope)` for a live intersection. Edit by
  stable ID through the original source. Leave sync and rollback to the
  application. A first read shows a skeleton and a refresh keeps the rows.
- `pdx-drill` carries original records for the selected intersection or subtotal.
  A `loaded` scope describes a subset. Never present it as a global total.
- Use `configurable` and numeric `fields` to add or reorder measures.
  Keep `::labels` aligned with `::layout`. Store `getState()` per report
  and user. Validate the saved configuration before `applyState(saved)`.
- For repeated immutable edits, bind `:aggregate` to one stable
  `createPivotUpdater<Order>()` per report. Keep independent snapshots
  on `pivotMatrix`.
- For aggregate windows bind `:remote` to an async (request, signal)
  function. Filter authorized records before grouping. Return
  `pivotView(pivotMatrix(rows, layout, having), options).slice(range)`.
  Forward the abort signal. Handle `pdx-request-detail` for the original
  records and call `refresh()` after edits. CSV requests all expanded rows.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `aggregate` | — | typeof import('@pdxui/core').pivotMatrix<T> \| null | `null` | Optional live aggregator created once with createPivotUpdater for immutable input. |
| `remote` | — | ((query: import('@pdxui/core').PivotRequest<T>, signal: AbortSignal) => Promise<import('@pdxui/core').PivotSlice>) \| null | `null` | Aggregate endpoint. Takes precedence over local data. |
| `source` | — | import('@pdxui/core').DataSource<T> \| null | `null` | Live view, preferred over data. A partial page is labelled Loaded. |
| `data` | — | T[] | `[]` | Complete local records. |
| `label` | `label` | string | `''` | Visible label text. |
| `locale` | `locale` | string | `''` | BCP-47 locale used for formatting. |
| `maxHeight` | `maxheight` | number | `396` |  |
| `configurable` | `configurable` | boolean | `false` | Show controls for moving fields between the axes. |
| `search` | `search` | boolean | `false` | Quick search over the original records before grouping. |
| `searchFields` | — | string[] | `[]` | Search these fields. Defaults to all dimensions on both axes. |
| `filterable` | `filterable` | boolean | `false` | Allow filtering the original records before aggregation. |
| `columnMenu` | `columnmenu` | boolean | `false` | Offer sort commands and dimension filters in each heading. |
| `freezable` | `freezable` | boolean | `false` | Allow freezing and releasing columns in the column menu. |
| `hideable` | `hideable` | boolean | `false` | Allow hiding columns in the column menu and restoring them from the toolbar. |
| `resizable` | `resizable` | boolean | `false` | Resize adjacent measure columns together. |
| `fields` | — | import('@pdxui/core').FieldDefinition[] | `[]` | Field types, labels and remote options for Filter Builder. |
| `cellSelection` | `cellselection` | boolean | `false` | Extend a range with Shift and the cursor keys. |
| `cellMenu` | `cellmenu` | boolean | `false` | Offer drill and copy actions on populated cells with right-click or Shift+F10. |
| `copyable` | `copyable` | boolean | `true` |  |
| `exportable` | `exportable` | boolean | `false` | Offer CSV for all expanded groups of the current view. |
| `layout` | — | import('@pdxui/core').PivotLayout<T> | `{}` | Row and column fields, in hierarchy order, and the measures to display. |
| `labels` | — | string[] | `[]` | Captions in measure order. |
| `searchTerm` | `searchterm` | string | `''` | Local quick search. A bound source owns its search term. |
| `frozenColumns` | — | string[] | `[]` | Leading columns in display order, keyed by sortKey. |
| `hiddenColumns` | — | string[] | `[]` | Columns omitted from the report, selection and CSV, keyed by sortKey. |
| `columnWidths` | — | Record<string, number> | `{}` | Pixel overrides keyed by path and measure (sortKey). Empty restores automatic sizing. |
| `filter` | — | (import('@pdxui/core').FilterDescriptor \| import('@pdxui/core').CompositeFilter)[] | `[]` | Local filters. A bound source owns its filters. |
| `having` | — | (import('@pdxui/core').FilterDescriptor \| import('@pdxui/core').CompositeFilter)[] | `[]` | Conditions on leaf group measures, keyed by column sortKey. Local to this report. |
| `sort` | — | import('@pdxui/core').SortDescriptor[] | `[]` | Sort by sibling label or measure, in priority order. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `getState()` | Copy report preferences without including source records. |
| `applyState(state)` | Restore a previously saved report. |
| `refresh()` | Repeat the aggregate request or refresh the bound source. |

**Events:** `column-widths-change` → `detail: { value: Record<string, number> }` — Fired when the component writes `columnWidths`. Does not bubble.; `filter-change` → `detail: { value: (import('@pdxui/core').FilterDescriptor | import('@pdxui/core').CompositeFilter)[] }` — Fired when the component writes `filter`. Does not bubble.; `frozen-columns-change` → `detail: { value: string[] }` — Fired when the component writes `frozenColumns`. Does not bubble.; `having-change` → `detail: { value: (import('@pdxui/core').FilterDescriptor | import('@pdxui/core').CompositeFilter)[] }` — Fired when the component writes `having`. Does not bubble.; `hidden-columns-change` → `detail: { value: string[] }` — Fired when the component writes `hiddenColumns`. Does not bubble.; `labels-change` → `detail: { value: string[] }` — Fired when the component writes `labels`. Does not bubble.; `layout-change` → `detail: { value: import('@pdxui/core').PivotLayout<T> }` — Fired when the component writes `layout`. Does not bubble.; `pdx-column-resize` → `detail: { field: string; width: number; columnWidths: Record<string, number> }` — Fired on `pdx-column-resize`.; `pdx-copy` → `detail: { rows: number; columns: number }` — Fired on `pdx-copy`.; `pdx-copy-error` → `detail: { error: unknown }` — Fired on `pdx-copy-error`.; `pdx-drill` → `detail: { records: readonly T[]; rowId: string; columnId: string; measure: number; scope: 'complete' | 'loaded' }` — Original records contributing to a value, including margins.; `pdx-load-error` → `detail: { error: unknown }` — Fired on `pdx-load-error`.; `pdx-request-detail` → `detail: { rowId: string; columnId: string; measure: number; query: import('@pdxui/core').PivotRequest<T> }` — A server-backed cell was activated. Resolve the original records using the axis ids.; `search-term-change` → `detail: { value: string }` — Fired when the component writes `searchTerm`. Does not bubble.; `sort-change` → `detail: { value: import('@pdxui/core').SortDescriptor[] }` — Fired when the component writes `sort`. Does not bubble.

**Renders:** roles `alert` · `columnheader` · `grid` · `gridcell` · `group` · `region` · `row` · `rowheader` · `status`

**Slot:** `detail` — Live records from the selected intersection and their scope.

**Parts:** `[data-part="toolbar"]` — Field layout and export actions.; `[data-part="viewport"]` — The scrollable table.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Sales by region** — Sort a heading or hold Shift to combine criteria. Choose a region to collapse it. Open Arrange fields to move fields and add a measure such as Average. Use Shift and the arrow keys to select a range, then copy it. Select a figure to trace the orders behind it, including subtotals.

```html
<div class="saved">
  <pdx-button variant="outline" size="sm" @click="saveView()">Save view</pdx-button>
  <pdx-button variant="outline" size="sm" :disabled="!saved" @click="restoreView()">Restore view</pdx-button>
  <span class="pdx-txt-small pdx-ink-muted">Keep a copy of this layout, filters and sorting until you leave the page.</span>
</div>
<pdx-pivot-grid :ref="pivot" :data="orders" ::layout="report" :labels="['Revenue', 'Orders']" label="Regional sales"
  configurable filterable cell-selection exportable @pdx-drill="inspect($event.detail.records)"></pdx-pivot-grid>
<p role="status" class="pdx-txt-small">{{ detail }}</p>
```

```js
import type { PivotLayout, PivotState } from '@pdxui/core';

const orders = [
  { id: 'SO-41', region: 'North', store: 'Lyon', quarter: 'Q1', sales: 1800 },
  { id: 'SO-42', region: 'North', store: 'Lille', quarter: 'Q2', sales: 900 },
  { id: 'SO-43', region: 'South', store: 'Nice', quarter: 'Q1', sales: 1250 },
  { id: 'SO-44', region: 'South', store: 'Nice', quarter: 'Q2', sales: 0 },
  { id: 'SO-45', region: 'North', store: 'Lyon', quarter: 'Q1', sales: 700 },
];
let report = $signal<PivotLayout<typeof orders[number]>>({
  rows: ['region', 'store'], columns: ['quarter'], measures: ['sales', { aggregate: 'count' }],
});
type View = PivotState<typeof orders[number]>;
let pivot = $signal<(HTMLElement & { getState(): View; applyState(value: View): void }) | null>(null);
let saved = $signal<View | null>(null);
function saveView() {
  if (pivot) saved = pivot.getState();
}
function restoreView() {
  if (saved && pivot) pivot.applyState(saved);
}
let detail = $signal('');
function inspect(items: typeof orders) {
  detail = items.map(order => order.id + ' · ' + order.store + ' · €' + order.sales).join('   /   ');
}
```

**One source, two views** — Open the June amount menu and choose Keep only June. Both views now show two invoices totalling 280. Use the team menu to filter by Studio and isolate the invoice for 60. Clear each column filter to restore the report. Now choose Filter groups by June · Amount and enter 100 for Greater than. Only Sales remains in the report. The detail grid still shows all four invoices. Export the report to see the filtered totals.

```html
<p class="pdx-txt-small pdx-ink-muted">
  Select a figure to inspect its invoices, or press Shift+F10 to copy the value.
  Edit an amount and press Enter, duplicate an invoice or remove it. Reset amounts undoes all local changes.
</p>
<div class="actions">
  <pdx-button variant="outline" size="sm" :disabled="!invoice" @click="adjust()">Add 30 to invoice 1</pdx-button>
  <pdx-button variant="outline" size="sm" @click="scope()">{{ invoices.pageSize() ? 'Show all invoices' : 'Show two invoices' }}</pdx-button>
  <pdx-button variant="ghost" size="sm" @click="invoices.cancelChanges()">Reset amounts</pdx-button>
</div>
<pdx-pivot-grid :source="invoices" :layout="layout" search filterable column-menu cell-menu exportable :fields="fields" :labels="['Amount', 'Average']" label="Invoice report">
  @snippet detail(records, coverage) {
    @if (coverage === 'loaded') {
      <p role="status">Loaded invoices only. Show all invoices to edit.</p>
    }
    @for (records as row; track row.id) {
      <div class="invoice-row">
        <span>Invoice {{ row.id }} · {{ row.team }} · {{ row.month }}</span>
        @if (coverage === 'complete') {
          <pdx-inline-edit type="number" :label="'Amount for invoice ' + row.id" :value="row.amount"
            @value-change="changeAmount(row.id, $event.detail.value)"></pdx-inline-edit>
          <div class="invoice-actions">
            <pdx-button variant="outline" size="sm" :aria-label="'Duplicate invoice ' + row.id"
              @click="duplicate(row)">Duplicate</pdx-button>
            <pdx-button variant="ghost" size="sm" :aria-label="'Remove invoice ' + row.id"
              @click="invoices.remove(row)">Remove</pdx-button>
          </div>
        } @else { <strong>{{ row.amount }}</strong> }
      </div>
    }
  }
</pdx-pivot-grid>
<pdx-data-grid :source="invoices" :columns="columns" label="Invoice detail"></pdx-data-grid>
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';

const invoices = createDataSource([
  { id: 1, team: 'Studio', month: 'May', amount: 90 },
  { id: 2, team: 'Studio', month: 'May', amount: 110 },
  { id: 3, team: 'Sales', month: 'June', amount: 220 },
  { id: 4, team: 'Studio', month: 'June', amount: 60 },
]);
onDestroy(() => invoices.dispose());
let nextId = 5;
function changeAmount(id: number, amount: unknown) {
  if (typeof amount === 'number' && Number.isFinite(amount)) invoices.patch(id, { amount });
}
function duplicate(row: { id: number; team: string; month: string; amount: number }) {
  invoices.add({ ...row, id: nextId++ });
}
const layout = { rows: ['team'], columns: ['month'], measures: ['amount', { field: 'amount', aggregate: 'avg' }] } as const;
const fields = [
  { field: 'team', label: 'Team', type: 'text', filterSet: true },
  { field: 'month', label: 'Month', type: 'text', filterSet: true },
  { field: 'amount', label: 'Amount', type: 'number' },
];
const columns = [{ field: 'id', header: 'Invoice' }, { field: 'team', header: 'Team' },
  { field: 'month', header: 'Month' }, { field: 'amount', header: 'Amount', type: 'number' }];
const invoice = $derived(invoices.data().find(row => row.id === 1));
function adjust() {
  if (invoice) invoices.update({ ...invoice, amount: invoice.amount + 30 });
}
function scope() {
  invoices.setPageSize(invoices.pageSize() ? 0 : 2);
}
```

**Ten years of deliveries** — Explore 5,000 warehouses across 120 months. Scroll in either direction. Open a month’s menu to freeze it beside the warehouse names or hide it. Drag a divider or focus a month and press Alt + Left or Right. Double-click the divider to reset both widths. Collapse a year and expand it to see the saved widths.

```html
@if (deliveries.length) {
  <pdx-switch label="Simulate an aggregate endpoint" ::checked="windowed"></pdx-switch>
  @if (windowed) {
    <p role="status" class="pdx-txt-small">{{ receipt }}</p>
  } @else {
    <pdx-button size="sm" variant="outline" @click="addUnit()">Add a unit to Depot 1</pdx-button>
  }
  <pdx-pivot-grid :remote="windowed ? readWindow : null" :aggregate="update"
    @pdx-request-detail="showDetail($event.detail.rowId, $event.detail.columnId)" resizable column-menu freezable hideable :data="deliveries" :layout="layout" label="Warehouse deliveries" :labels="['Units']"></pdx-pivot-grid>
} @else {
  <pdx-button @click="load()">Analyze 20,000 deliveries</pdx-button>
}
```

```js
import { createPivotUpdater, pivotMatrix, pivotView, type PivotRequest, type PivotMatrix } from '@pdxui/core';

type Delivery = { warehouse: string; year: number; month: string; units: number };
let deliveries = $signal<Delivery[]>([]);
const layout = { rows: ['warehouse'], columns: ['year', 'month'], measures: ['units'] } as const;
const update = createPivotUpdater<Delivery>();
let windowed = $signal(false);
let receipt = $signal('');
let summary: PivotMatrix<Delivery> | undefined;
function addUnit() {
  deliveries = deliveries.map((item, i) => i ? item : { ...item, units: item.units + 1 });
  summary = undefined;
}
async function readWindow(query: PivotRequest<Delivery>, signal: AbortSignal) {
  // The endpoint is simulated in this tab. The grid only receives the window.
  signal.throwIfAborted();
  summary ??= pivotMatrix(deliveries, query.layout);
  const slice = pivotView(summary, query.options).slice(query.range);
  receipt = 'Received ' + slice.rows.length + ' of ' + slice.rowCount + ' warehouses with global totals.';
  return slice;
}
function showDetail(rowId: string, columnId: string) {
  receipt = (summary?.records(rowId, columnId).length ?? 0) + ' matching deliveries in the source.';
}
function load() {
  deliveries = Array.from({ length: 20000 }, (_, i) => ({
    warehouse: 'Depot ' + (1 + i % 5000), year: 2017 + Math.floor(i % 120 / 12),
    month: String(i % 12 + 1).padStart(2, '0'), units: 10 + i % 31,
  }));
}
```

