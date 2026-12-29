### `<pdx-masonry>`

A staggered, Pinterest-style grid.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `columns` | `columns` | number \| 'auto' | `'3'` | Number of columns, or 'auto' to fit as many columns of `columnWidth` as the width allows. 0 and negatives mean 'auto' too. Anything else warns and is treated as 'auto'. |
| `columnWidth` | `columnwidth` | number | `250` | Minimum column width for auto mode (px) |
| `gap` | `gap` | string | `'1rem'` | Gap between items (CSS value) |

**Tokens:** `--pdx-masonry-gap`. Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**3 Columns**

```html
<pdx-masonry :columns="3" gap="1rem">
  <div class="masonry-card" style="height:120px">1</div>
  <div class="masonry-card" style="height:180px">2</div>
  <div class="masonry-card" style="height:100px">3</div>
  <div class="masonry-card" style="height:200px">4</div>
  <div class="masonry-card" style="height:140px">5</div>
  <div class="masonry-card" style="height:160px">6</div>
  <div class="masonry-card" style="height:110px">7</div>
  <div class="masonry-card" style="height:190px">8</div>
  <div class="masonry-card" style="height:130px">9</div>
</pdx-masonry>
```

**Production board**

```html
<p>Change the density to compare all work orders with a shortlist. Clear the filter to restore the same order.</p>
<div class="demo-row">
  <label>Columns <input type="range" min="1" max="4" ::value="columns" /></label>
  <pdx-button variant="outline" size="sm" @click="shortlist = !shortlist">{{ shortlist ? 'Show all' : 'Shortlist' }}</pdx-button>
  <output>{{ visible.length }} orders · Columns: {{ columns }}</output>
</div>
<pdx-masonry :columns="Number(columns)" gap="0.5rem">
  @for (visible as order; track order.id) {
    <div class="masonry-card" :style="'block-size:' + order.height + 'px'">{{ order.id }}</div>
  }
</pdx-masonry>
```

```js
let columns = $signal(4);
let shortlist = $signal(false);
const orders = [80, 130, 90, 150, 100, 170, 110, 140, 120, 160, 85, 145]
  .map((height, index) => ({ id: index + 1, height }));
const visible = $derived(shortlist ? orders.filter(order => order.id % 3 === 0) : orders);
```

