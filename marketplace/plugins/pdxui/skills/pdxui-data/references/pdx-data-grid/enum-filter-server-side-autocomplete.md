# Enum Filter (Server-side autocomplete)

With `filterSearchable` + `filterOptionsSource` the options load on demand from the server as the user types — for large or remote value sets (lookup columns).

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="serverDS" :columns="serverColumns" :filterable="true" hover striped></pdx-data-grid>
</div>
```

```js
import { createDataSource } from '@pdxui/core';
import { products } from './state.pdx';

// Server-side autocomplete: options loaded on demand (qui simulato con un delay).
const allTags = ['Electronics', 'Clothing', 'Books', 'Home', 'Sports', 'Garden', 'Toys', 'Beauty', 'Automotive', 'Grocery'];

function loadCategories(query) {
  return new Promise(function(resolve) {
    setTimeout(function() {
      const q = (query || '').toLowerCase();
      resolve(allTags.filter(function(c) { return c.toLowerCase().includes(q); }).map(function(c) { return { label: c, value: c }; }));
    }, 250);
  });
}

const serverColumns = [
  { field: 'name', header: 'Product' },
  { field: 'category', header: 'Category', type: 'enum', filterSearchable: true, filterOptionsSource: loadCategories },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
];

const serverDS = createDataSource({ data: products.slice(), pageSize: 10 });
```
