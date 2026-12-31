# Pagination Position

`pagination-position`: `'bottom'`, `'top'`, or `'both'`. Unset, the pager is at the bottom of a paged grid and absent from an unpaged one; set, it shows even then.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="pagPosDS" :columns="pagColumns" :pagination-position="'both'" hover></pdx-data-grid>
</div>
```

```js
import { createDataSource, fakeTransport } from '@pdxui/core';
import { products } from './state.pdx';

// ─── Pagination position ────────────────────
const pagColumns = [
  { field: 'name', header: 'Product' },
  { field: 'category', header: 'Category' },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', header: 'Stock', type: 'number' },
];

const pagPosDS = createDataSource({
  transport: fakeTransport({ data: products, idField: 'id', latency: 200 }),
  pageSize: 10,
});
```
