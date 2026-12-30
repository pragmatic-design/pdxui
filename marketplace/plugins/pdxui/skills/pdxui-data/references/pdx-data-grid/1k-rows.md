# 1K Rows



[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="virtualDS" :columns="columns" :virtual-scroll="true" :max-height="500" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';

const columns = [
  { field: 'id', header: 'ID', type: 'number' },
  { field: 'name', header: 'Name' },
  { field: 'email', header: 'Email' },
  { field: 'score', header: 'Score', type: 'number' },
  { field: 'active', header: 'Active', type: 'boolean' },
];

const virtualDS = createDataSource({
  data: Array.from({ length: 1000 }, (_, i) => ({
    id: i + 1,
    name: 'User ' + (i + 1),
    email: 'user' + (i + 1) + '@example.com',
    score: i * 37 % 1000,
    active: i % 3 !== 0,
  })),
  pageSize: 0,
});
onDestroy(() => virtualDS.dispose());
```
