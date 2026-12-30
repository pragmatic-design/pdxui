# Grouping (Declarative)

Pre-configured grouping via `group-by` prop with aggregates.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="groupDS" :columns="groupColumns" :group-by="groupByCategory" hover></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products } from './state.pdx';

// ─── Grouping declarative ───────────────────
const groupColumns = [
  { field: 'name', header: 'Product' },
  { field: 'category', header: 'Category' },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', header: 'Stock', type: 'number' },
];

const groupDS = createDataSource({
  data: products.slice(0, 20),
  pageSize: 0,
  group: [{ field: 'category', aggregates: [{ field: 'price', aggregate: 'sum' }, { field: 'stock', aggregate: 'average' }] }],
});

const groupByCategory = [
  { field: 'category', aggregates: [
    { field: 'price', aggregate: 'sum' },
    { field: 'stock', aggregate: 'average' },
  ]},
];
```
