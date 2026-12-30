# Skeleton loading for a grid and two forms

One DataSource feeds all three views. Set `loading-mode="skeleton"` on each. The demo holds the response so you can inspect the layout. Show the data, edit a city and refresh to see how the form protects your draft.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="board">
  @defer (viewport) {
    <div class="tools">
      <output><span :class="orders.isLoading() ? 'pending' : ''"></span>{{ orders.isLoading() ? (revision ? 'Refreshing orders' : 'Loading orders') : orders.error() ? 'Request failed' : 'Orders loaded' }}</output>
      @if (orders.isLoading()) {
        <pdx-button size="sm" @click="respond()">Show data</pdx-button>
        <pdx-button size="sm" variant="outline" @click="fail()">Simulate error</pdx-button>
      } @else {
        <pdx-button size="sm" @click="orders.refresh()">{{ orders.error() ? 'Retry request' : 'Refresh data' }}</pdx-button>
        <pdx-button size="sm" variant="outline" @click="restart()">Restart demo</pdx-button>
      }
    </div>
    @for ([orders] as dataset; track dataset) {
      <h3>Data Grid</h3>
      <pdx-data-grid :source="dataset" :columns="columns" label="Dispatch orders"
        loading-mode="skeleton" mobile-layout="cards" :show-footer="false"></pdx-data-grid>
      <div class="editors">
        <div>
          <h3>Form</h3>
          <pdx-form :form="draft" :source="dataset" record-id="1" loading-mode="skeleton">
            <pdx-form-field label="Order 1 destination" :field="draft.city">
              <pdx-input ::value="draft.city"></pdx-input>
            </pdx-form-field>
          </pdx-form>
        </div>
        <div>
          <h3>Auto Form</h3>
          <pdx-auto-form :schema="destinationSchema" :source="dataset" record-id="2" loading-mode="skeleton"
            :show-actions="false"></pdx-auto-form>
        </div>
      </div>
    }
  } @placeholder {
    <div class="initial" aria-hidden="true"><span class="pdx-skeleton"></span><span class="pdx-skeleton"></span><span class="pdx-skeleton"></span></div>
  } @loading {
    <div class="initial" role="status">Preparing the views<span class="pdx-skeleton"></span><span class="pdx-skeleton"></span><span class="pdx-skeleton"></span></div>
  } @error (error, retry) {
    <p role="alert">Could not load the demo. <button type="button" class="pdx-outline" @click="retry">Retry</button></p>
  }
</div>
```

```js
import { createDataSource, createForm, onDestroy, type DataResponse } from '@pdxui/core';

type Order = { id: number; city: string; dock: string };
const columns = [
  { field: 'id', header: 'Order', width: 110, frozen: 'left' },
  { field: 'city', header: 'Destination' },
  { field: 'dock', header: 'Dock', width: 105 },
];
const destinationSchema = $derived({ fields: [{ name: 'city', label: 'Order 2 destination', type: 'text' }] });
const draft = createForm({ initialValues: { city: '' } });
let revision = $signal(0);
let reply: (result: DataResponse<Order>) => void;
let reject: (error: Error) => void;

// Only the demo transport waits for a button. An app supplies its usual read function.
function source() {
  return createDataSource<Order>({
    pageSize: 2,
    transport: { read: () => new Promise<DataResponse<Order>>((resolve, refuse) => {
      reply = resolve;
      reject = refuse;
    }) },
  });
}
let orders = $signal(source());
function restart() {
  const prior = orders;
  revision = 0;
  draft.reset({ city: '' });
  orders = source();
  prior.dispose();
}
function respond() {
  revision++;
  reply({ data: [
    { id: 1, city: revision % 2 ? 'Lyon' : 'Nice', dock: 'A4' },
    { id: 2, city: revision % 2 ? 'Milan' : 'Turin', dock: 'B8' },
  ], total: 2 });
}
function fail() { reject(new Error('Dispatch is offline')); }
onDestroy(() => { orders.dispose(); draft.dispose(); });
```
