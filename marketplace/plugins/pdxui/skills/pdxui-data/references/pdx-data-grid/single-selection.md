# Single Selection

Radio-style: only one row can be selected at a time.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="singleDS" :columns="columns" selection="single" hover></pdx-data-grid>
</div>
```

```js
import { data, columns } from './state.pdx';
import { createDataSource } from '@pdxui/core';

const singleDS = createDataSource({ data: data.slice(), pageSize: 0 });
```
