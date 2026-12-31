# Enum Filter (filterOptions)

Columns with `filterOptions` show a predefined dropdown.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="enumFilterDS" :columns="enumFilterColumns" :filterable="true" hover></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products } from './state.pdx';

// ─── Enum filter ────────────────────────────
const enumFilterColumns = [
  { field: 'name', header: 'Product' },
  { field: 'category', header: 'Category', filterOptions: [
    { label: 'Electronics', value: 'Electronics' },
    { label: 'Clothing', value: 'Clothing' },
    { label: 'Books', value: 'Books' },
    { label: 'Home', value: 'Home' },
    { label: 'Sports', value: 'Sports' },
  ]},
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', header: 'Stock', type: 'number' },
  { field: 'inStock', header: 'Available', type: 'boolean' },
];

const enumFilterDS = createDataSource({ data: products.slice(0, 30), pageSize: 10 });
```
