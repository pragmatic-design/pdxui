# Cards on a narrow screen

`mobile-layout="cards"` turns each row into a card when the grid itself is narrower than `cards-below` (600px by default): the first column is the card's title, every other field a line with its column's name. The header goes, and a Sort button in the toolbar takes its place. It is the same grid, so selection, keyboard and events are the table's. With `virtual-scroll`, cards render every row: a card's height is not fixed.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-pair">
  <div class="demo-container demo-narrow">
    <pdx-data-grid :data="rows" :columns="cardColumns" label="Catalogue on a phone" mobile-layout="cards" selection="multiple"></pdx-data-grid>
  </div>
  <div class="demo-container demo-wide">
    <pdx-data-grid :data="rows" :columns="cardColumns" label="Catalogue on a desktop" mobile-layout="cards" selection="multiple"></pdx-data-grid>
  </div>
</div>
```

```js
const rows = [
  { id: 1, name: 'Desk lamp', category: 'Home', price: 49, stock: 120, inStock: true },
  { id: 2, name: 'Trail shoes', category: 'Sports', price: 135, stock: 0, inStock: false },
  { id: 3, name: 'Noise-cancelling headphones', category: 'Electronics', price: 299, stock: 34, inStock: true },
  { id: 4, name: 'Field notebook', category: 'Books', price: 12, stock: 410, inStock: true },
];

// ─── Card columns ────────────────────────
const cardColumns = [
  { field: 'name', header: 'Name', sortable: true },
  { field: 'category', header: 'Category', width: 150 },
  { field: 'price', header: 'Price', type: 'currency', currency: 'EUR', width: 130, sortable: true },
  { field: 'stock', header: 'Stock', type: 'number', width: 120, sortable: true },
  { field: 'inStock', header: 'Available', type: 'boolean', width: 100 },
];
```
