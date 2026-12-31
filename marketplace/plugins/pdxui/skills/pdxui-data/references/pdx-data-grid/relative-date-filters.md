# Relative Date Filters

`type: 'date'` columns offer relative presets, computed from today: `Today`, `Yesterday`, `This week/month/year`, `Last 7/30 days` (besides After/Before and Between). Open the Order Date filter.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="dateDS" :columns="dateColumns" show-toolbar hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products } from './state.pdx';

// Relative date filters: today / yesterday / this month / last 7 days …
const dateColumns = [
  { field: 'name', header: 'Product' },
  { field: 'date', header: 'Order Date', type: 'date' },
  { field: 'category', header: 'Category' },
];

const dateDS = createDataSource({ data: products.slice(), pageSize: 10 });
```
