# Pinned rows

`pinned-top` and `pinned-bottom` hold rows of the app's own above and below the body while it scrolls: here the warehouse the reader manages, and the totals the page computes. They share the columns and the `cell` snippet, are not sorted, filtered or selected, and the arrows walk from them into the body. Sort a column or scroll: they stay.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :data="stock" :columns="stockColumns" :pinned-top="mine" :pinned-bottom="totals"
    :max-height="280" label="Stock by warehouse" selection="multiple"></pdx-data-grid>
</div>
<p class="pdx-txt-small pdx-ink-muted">
  <code>pinned-editable</code> on an <code>editable</code> grid lets a pinned row be edited: here a
  template row for a new warehouse. Double-click a cell, or press <kbd>F2</kbd>; <kbd>Enter</kbd>
  writes the value to the row and the grid emits <code>pdx-pinned-edit</code>. The data source never
  sees it, so it is not a pending change and not a step to undo.
</p>
<div class="demo-container">
  <pdx-data-grid :data="stock" :columns="stockColumns" :pinned-top="draft" editable pinned-editable
    :max-height="240" label="Stock, with a row to fill in" @pdx-pinned-edit="onDraftEdit"></pdx-data-grid>
  <p class="pdx-txt-small pdx-ink-muted" data-test="pinned-edit-log">{{ lastEdit }}</p>
</div>
```

```js
// ─── Stock per warehouse, with the reader's own and the totals pinned ───
const stockColumns = [
  { field: 'warehouse', header: 'Warehouse', sortable: true },
  { field: 'city', header: 'City', sortable: true },
  { field: 'units', header: 'Units', type: 'number', sortable: true, width: 120 },
  { field: 'value', header: 'Value (€)', type: 'number', sortable: true, width: 140 },
];

const CITIES = ['Torino', 'Milano', 'Genova', 'Bologna', 'Verona', 'Padova'];
const stock = Array.from({ length: 24 }, (_, i) => ({
  id: i + 1,
  warehouse: `WH-${String(i + 1).padStart(2, '0')}`,
  city: CITIES[i % CITIES.length],
  units: 120 + ((i * 37) % 400),
  value: 2400 + ((i * 911) % 9000),
}));

const mine = [{ id: 'mine', warehouse: 'WH-07 (yours)', city: 'Genova', units: stock[6].units, value: stock[6].value }];
const totals = [{
  id: 'total',
  warehouse: 'Total',
  city: `${stock.length} warehouses`,
  units: stock.reduce((n, r) => n + r.units, 0),
  value: stock.reduce((n, r) => n + r.value, 0),
}];

// ─── A template row the reader fills in (`pinned-editable`) ───
const draft = [{ id: 'draft', warehouse: 'New warehouse', city: '', units: 0, value: 0 }];
let lastEdit = $signal('No pinned edit yet.');
function onDraftEdit(e: CustomEvent<{ field: string; value: unknown; oldValue: unknown }>) {
  const { field, value, oldValue } = e.detail;
  lastEdit = `pdx-pinned-edit: ${field} ${JSON.stringify(oldValue)} → ${JSON.stringify(value)}`;
}
```
