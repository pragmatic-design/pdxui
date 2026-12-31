# Group Bar

Drag column headers to the group bar. Chips show active groupings with ✕ to remove.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="groupBarDS" :columns="groupBarColumns" :show-group-bar="true" :show-toolbar="true" hover></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products } from './state.pdx';

// ─── Group bar ──────────────────────────────
const groupBarColumns = [
  { field: 'name', header: 'Product' },
  { field: 'category', header: 'Category' },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', header: 'Stock', type: 'number' },
];

const groupBarDS = createDataSource({ data: products.slice(0, 40), pageSize: 0 });
```
