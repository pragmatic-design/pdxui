# Enum Filter (Multi-select)

Columns of `type: 'enum'` with `filterOptions` render a multi-select (operator `in`) with select-all. Pick several categories at once.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="enumDS" :columns="enumColumns" :filterable="true" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products, categories } from './state.pdx';

const enumColumns = [
  { field: 'name', header: 'Product' },
  { field: 'category', header: 'Category', type: 'enum', filterOptions: categories.map(function(c) { return { label: c, value: c }; }) },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', header: 'Stock', type: 'number' },
];

const enumDS = createDataSource({ data: products.slice(), pageSize: 10 });
```
