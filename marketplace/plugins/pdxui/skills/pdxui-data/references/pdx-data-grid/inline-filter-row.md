# Inline Filter Row

`filterable` or `filter-mode="row"` adds a filter input below each header. Type to filter — operators available via the dropdown button.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="filterDS" :columns="filterColumns" :filterable="true" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products, filterColumns } from './state.pdx';

const filterDS = createDataSource({ data: products.slice(), pageSize: 10 });
```
