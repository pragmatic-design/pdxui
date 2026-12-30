# Set Filter (Excel-style)

`filterSet: true` builds the checklist from the distinct values in the data (no `filterOptions` to write), with search, select-all and `(Blanks)`. Open the Category column's filter (the funnel icon in its header).

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="setDS" :columns="setColumns" show-toolbar hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products } from './state.pdx';

// Set/Excel filter: the checklist of distinct values is derived FROM THE DATA (no options by hand).
const setColumns = [
  { field: 'name', header: 'Product' },
  { field: 'category', header: 'Category', filterSet: true },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', header: 'Stock', type: 'number' },
];

const setDS = createDataSource({ data: products.slice(), pageSize: 10 });
```
