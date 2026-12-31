# Frozen Columns

Compare monthly invoices across clients. Scroll sideways to keep the client and payment status in view. Drag a column edge to resize it independently. For a frozen column, drag the edge facing the centre. Double-click to reset.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="billing" :ref="frame">
  <div class="controls">
    <div class="control">
      <span>Columns</span>
      <pdx-segmented label="Columns" size="sm" ::value="count" :options="counts" />
    </div>
    <div class="control">
      <span>Frozen left</span>
      <pdx-segmented label="Frozen left" size="sm" ::value="left" :options="edges" :disabled="limit === 0" />
    </div>
    <div class="control">
      <span>Frozen right</span>
      <pdx-segmented label="Frozen right" size="sm" ::value="right" :options="edges" :disabled="limit === 0" />
    </div>
    <div class="control">
      <span>Direction</span>
      <pdx-segmented label="Direction" size="sm" ::value="direction" :options="directions" />
    </div>
  </div>
  <p class="pdx-txt-small pdx-ink-muted" role="status">
    {{ months.length }} months · {{ frozenLeft }} frozen left · {{ frozenRight }} frozen right
    @if (limit === 0) { <span> · Pinning pauses on narrow screens to leave room for the values.</span> }
    @else if (limit === 1) { <span> · At this width only one column per side can stay fixed.</span> }
  </p>
  <div :dir="direction === 'RTL' ? 'rtl' : 'ltr'">
    <pdx-data-grid label="Monthly billing" resize-mode="flex" :data="rows" :columns="columns" striped hover :show-footer="false" />
  </div>
</div>
```

```js
import { useContainerSize, onDestroy, type ColumnDef } from '@pdxui/core';

const counts = ['10', '30', '50', '100'];
const edges = ['0', '1', '2'];
const directions = ['LTR', 'RTL'];
let count = $signal('10');
let left = $signal('1');
let right = $signal('1');
let direction = $signal('LTR');

let frame = $signal<HTMLElement | null>(null);
const size = useContainerSize(() => frame, { compact: 440, wide: 640 });
onDestroy(size.dispose);
const limit = $derived(size.isCompact() ? 0 : size.isWide() ? 2 : 1);
const frozenLeft = $derived(Math.min(Number(left), limit));
const frozenRight = $derived(Math.min(Number(right), limit));

const clients = ['Aster', 'Cobalt', 'Mosaic', 'Juniper', 'Orbit', 'Linden'];
const calendar = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const months = $derived(Array.from({ length: Number(count) - 4 }, (_, i) => ({
  field: 'month' + i,
  header: calendar[i % 12] + ' ' + (2020 + Math.floor(i / 12)),
})));

const rows = $derived(clients.map((client, index) => {
  const values = months.map((month, i) => 120 + ((index + 3) * (i + 7) * 47) % 850);
  return {
    id: index + 1, client, plan: index % 2 ? 'Studio' : 'Team',
    ...Object.fromEntries(months.map((month, i) => [month.field, values[i]])),
    total: values.reduce((sum, value) => sum + value, 0), paid: index % 3 !== 1,
  };
}));

function billingColumns(): ColumnDef[] {
  const money = { type: 'currency', currency: 'EUR' } as const;
  const fields: ColumnDef[] = [
    { field: 'client', header: 'Client', width: 'content' },
    { field: 'plan', header: 'Plan', width: 'content' },
    ...months.map(month => ({ ...month, ...money })),
    { field: 'total', header: 'Total', ...money },
    { field: 'paid', header: 'Paid', type: 'boolean' },
  ];
  return fields.map((column, i) => {
    const position = direction === 'RTL' ? fields.length - 1 - i : i;
    if (position < frozenLeft) return { ...column, frozen: 'left' };
    if (position >= fields.length - frozenRight) return { ...column, frozen: 'right' };
    return column;
  });
}
const columns = $derived(billingColumns());
```
