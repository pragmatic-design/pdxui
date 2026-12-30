# Pivot grid

Which stores sold the most this quarter? Summarize a year of sample orders by store and quarter. Sort a heading, then choose a number to see its orders. The CSV includes all stores in their original order and the full-year totals.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
@if (orders.length) {
  <div class="tools">
    <pdx-segmented label="Measure" size="sm" :options="measures" :value="measure"
      @value-change="change($event.detail.value)"></pdx-segmented>
    <pdx-button variant="outline" size="sm" @click="download()">Export CSV</pdx-button>
  </div>
  <pdx-data-grid label="Quarterly orders" :columns="report.columns" :data="report.rows"
    :pinned-bottom="footer" virtual-scroll :max-height="320" :row-height="44">
    @snippet cell(row, column, value) {
      @if (row.id !== 'All stores' && column.field.startsWith('c') && value != null) {
        <button type="button" class="amount" :aria-label="row.id + ' ' + column.header + ' ' + value"
          @click="inspect(row.id, column.header)">{{ value }}</button>
      }
    }
  </pdx-data-grid>
  <p role="status" class="pdx-txt-small">{{ selection || 'Choose a quarter in a store row to inspect orders.' }}</p>
  @if (details.length) {
    <pdx-data-grid label="Matching orders" :columns="detailColumns" :data="details"></pdx-data-grid>
  }
} @else {
  <pdx-button @click="load()">Analyze 10,000 orders</pdx-button>
}
```

```js
import { pivotTable, saveBlob, toCsv } from '@pdxui/core';

type Order = { id: string; store: string; quarter: string; amount: number };
const measures = [{ value: 'sum', label: 'Sales (USD)' }, { value: 'count', label: 'Count' }];
const detailColumns = [
  { field: 'id', header: 'Order' },
  { field: 'amount', header: 'Sales (USD)', type: 'number' },
];
let orders = $signal<Order[]>([]);
let measure = $signal<'sum' | 'count'>('sum');
let details = $signal<readonly Order[]>([]);
let selection = $signal('');

function load() {
  orders = Array.from({ length: 10000 }, (_, i) => ({
    id: 'SO-' + String(i + 1).padStart(5, '0'),
    store: 'Store ' + String(1 + Math.floor(i / 20)).padStart(3, '0'),
    quarter: 'Q' + (i % 4 + 1),
    amount: 25 + i * 31 % 450,
  }));
}
const report = $derived(pivotTable(orders, {
  row: order => order.store, column: order => order.quarter,
  value: order => order.amount, aggregate: measure, header: 'Store',
}));
const footer = $derived([{ id: 'All stores', ...report.totals }]);
function change(value: 'sum' | 'count') {
  measure = value;
  details = [];
  selection = '';
}
function inspect(store: string, quarter?: string) {
  if (quarter == null) return;
  details = report.records(store, quarter);
  selection = store + ' · ' + quarter + ' · ' + details.length + ' orders';
}
function download() {
  const csv = toCsv([...report.rows, ...footer], report.columns);
  saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'stores-' + measure + '.csv');
}
```
