# Toolbar + Paginated

Toolbar with pagination. Filters are always via chips when toolbar is active. Click "+ Add Filter" to choose a column, set operator and value. No filter icons in headers — all filtering through toolbar.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="toolbarFilterDS" :columns="toolbarFilterColumns" :show-toolbar="true" hover></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products } from './state.pdx';

// ─── Toolbar + filter mode ──────────────────
const toolbarFilterColumns = [
  { field: 'name', header: 'Product' },
  { field: 'category', header: 'Category' },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', header: 'Stock', type: 'number' },
];

const toolbarFilterDS = createDataSource({ data: products.slice(0, 30), pageSize: 10 });
```
