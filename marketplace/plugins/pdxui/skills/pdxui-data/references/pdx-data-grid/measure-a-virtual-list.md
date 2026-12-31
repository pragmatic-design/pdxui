# Measure a virtual list

Choose a dataset. Compare the number of records in memory with the rows mounted in the grid, then jump to the end. The time covers local data generation and source creation, before rendering.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-row">
  <pdx-button size="sm" @click="load(10000)">Load 10,000</pdx-button>
  <pdx-button size="sm" variant="outline" @click="load(100000)">Load 100,000</pdx-button>
  <pdx-button size="sm" variant="outline" :disabled="!count" @click="jump()">Last row</pdx-button>
  <pdx-button size="sm" variant="ghost" :disabled="!count" @click="load(0)">Clear data</pdx-button>
</div>
<div class="metrics">
  <span>Records <strong>{{ count }}</strong></span>
  <span>Mounted <strong data-mounted>{{ mounted }}</strong></span>
  <span>Setup <strong>{{ elapsed }} ms</strong></span>
</div>
<div class="viewport" :ref="viewport">
  @if (source) {
    <pdx-data-grid :columns="columns" :source="source" virtual-scroll :max-height="320" :row-height="48" striped />
  } @else {
    <p>Load a dataset to inspect its rows.</p>
  }
</div>
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';

const columns = [
  { field: 'id', header: 'ID', type: 'number', width: 110 },
  { field: 'label', header: 'Shipment' },
];
let viewport = $signal<HTMLElement | null>(null);
let source = $signal(null);
let count = $signal(0);
let mounted = $signal(0);
let elapsed = $signal(0);

function load(size) {
  const prior = source;
  const start = performance.now();
  source = size ? createDataSource({
    data: Array.from({ length: size }, (_, i) => ({ id: i + 1, label: 'Parcel ' + (i + 1) })),
    pageSize: 0,
  }) : null;
  elapsed = size ? Math.round((performance.now() - start) * 10) / 10 : 0;
  count = size;
  if (!size) mounted = 0;
  prior?.dispose();
}
function jump() {
  const body = viewport?.querySelector('[data-part="body"]');
  if (body) body.scrollTop = body.scrollHeight;
}
$effect(() => {
  const box = viewport;
  if (!source) return;
  if (!box || typeof MutationObserver === 'undefined') return;
  const measure = () => { mounted = box.querySelectorAll('[data-part="row"]').length; };
  const observer = new MutationObserver(measure);
  observer.observe(box, { childList: true, subtree: true });
  measure();
  return () => observer.disconnect();
});
onDestroy(() => source?.dispose());
```
