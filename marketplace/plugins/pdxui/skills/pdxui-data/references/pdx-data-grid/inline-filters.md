# Inline Filters

`filterable` or `filter-mode="row"` — filter row under header. Type-aware: text search, number min, boolean Yes/No, date picker.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="filterDS" :columns="filterColumns" :filterable="true" hover></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products } from './state.pdx';

// ─── Inline filters ─────────────────────────
const filterColumns = [
  { field: 'name', header: 'Name' },
  { field: 'category', header: 'Category' },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', header: 'Stock', type: 'number' },
  { field: 'inStock', header: 'Available', type: 'boolean' },
];

const filterDS = createDataSource({ data: products.slice(0, 30), pageSize: 10 });
```
