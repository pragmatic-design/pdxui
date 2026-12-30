# Toolbar Filter Mode

With `show-toolbar`, filters appear as chips. Click "+" to add a filter, select field, set operator and value. Chips show active filters — click to edit, "x" to remove.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="toolbarFilterDS" :columns="filterColumns" :show-toolbar="true" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products, filterColumns } from './state.pdx';

const toolbarFilterDS = createDataSource({ data: products.slice(), pageSize: 10 });
```
