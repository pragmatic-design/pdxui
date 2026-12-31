# Virtual Scroll

`virtual-scroll` renders only visible rows + overscan. Scales to 10K+ rows. Set `max-height` for the scroll container and `row-height` for fixed row size.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="virtualDS" :columns="virtualColumns" :virtual-scroll="true" :max-height="400" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { categories } from './state.pdx';

var bigData = [];
for (var j = 0; j < 1000; j++) {
  bigData.push({ id: j + 1, name: 'Product ' + (j + 1), category: categories[j % 5], price: Math.round(Math.random() * 500 + 10), stock: Math.floor(Math.random() * 200) });
}

// ─── Virtual scroll ────────────────────────
const virtualColumns = [
  { field: 'id', header: 'ID', type: 'number', width: 60 },
  { field: 'name', header: 'Name', width: 180 },
  { field: 'category', header: 'Category', width: 120 },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR', width: 120 },
  { field: 'stock', header: 'Stock', type: 'number', width: 100 },
];

const virtualDS = createDataSource({ data: bigData, pageSize: 0 });
```
