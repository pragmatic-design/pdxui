# Paginated (DataSource)

Server-simulated pagination with 100 rows, page size 10. Footer shows "1–10 of 100" format with numbered page navigation. The grid tells a screen reader it has 101 rows (the header included), and each row where it sits among them. Tick the header checkbox: it selects the page, and the grid says so, "10 selected on this page. Select all 100". That action selects every row the source holds under its filter, through the source's `getAllIds()`, and then offers to clear the selection.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :source="pagedDS" :columns="pagedColumns" label="Products" selection="multiple" striped hover></pdx-data-grid>
</div>
```

```js
import { createDataSource, fakeTransport } from '@pdxui/core';

const products = [];
const categories = ['Electronics', 'Clothing', 'Books', 'Home', 'Sports'];
for (let i = 1; i <= 100; i++) {
  products.push({
    id: i,
    name: 'Product ' + i,
    category: categories[(i - 1) % categories.length],
    price: Math.round(Math.random() * 500 + 10),
    stock: Math.floor(Math.random() * 200),
    inStock: Math.random() > 0.2,
  });
}

// ─── Paginated ───────────────────────────────
// Auto-sized by type — no explicit widths needed
const pagedColumns = [
  { field: 'name', header: 'Product' },
  { field: 'category', header: 'Category' },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR' },
  { field: 'stock', header: 'Stock', type: 'number' },
  { field: 'inStock', header: 'Available', type: 'boolean' },
];

const pagedDS = createDataSource({
  transport: fakeTransport({ data: products, idField: 'id', latency: 200 }),
  pageSize: 10,
});
```
