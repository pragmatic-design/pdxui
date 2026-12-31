### `<pdx-button>`

Trigger an action with an optional icon or loading state.

**Activation.** Bind `@click="save"` to the native click event. In plain TypeScript,
choose `element.onclick = save` or `element.addEventListener('click', save)`. With a typed
`:ref`, call `button?.click()` to activate the inner button once, including
its action and any native form submit or reset. Use `button?.focus({ preventScroll: true })`
for keyboard focus. A disabled or loading button ignores activation. Use
`@pdx-action-error` to handle a rejected action. Binding a second handler
that starts the same write would run it twice.

**A button that runs a write: `:action`.** Give it a `mutation()` — or anything with `execute(arg?)`
and `pending()` — and what it passes:

```html
<pdx-button :action="save" :action-arg="dto">Save</pdx-button>
```

A click calls `save.execute(dto)`. While `save.pending()` is true the button is busy (`aria-busy`,
the spinner) and, under `concurrency` `'queue'` (the default) or `'drop'`, refuses clicks, so a
double click sends one write — the double-submit guard is the
button's, not something each form wires. `loading` and `disabled` set explicitly still win. A
rejected write stays on `save.error()` for the form to show, is announced as `pdx-action-error`
(`detail: { error }`), and the button is idle again. No `:loading="save.pending()"`, no `:disabled`,
no `@click` to write.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `loading` | `loading` | boolean | `false` | Shows a loading / busy state. |
| `type` | `type` | 'button' \| 'submit' \| 'reset' | `'button'` | Native button type: 'button', 'submit' or 'reset'. |
| `full` | `full` | boolean | `false` | Stretches to the full width of its container. |
| `label` | `label` | string | `''` | The button's text, rendered inside its `<button>` after any slotted content (an icon). Set this — not `textContent`, which replaces the rendered `<button>` with bare text once the button is connected. |
| `ariaLabel` | `arialabel` | string | `''` | The accessible name of an icon-only button, forwarded to the inner `<button>`: `aria-label` on the host has no role to name. |
| `ariaLabelledby` | `arialabelledby` | string | `''` | The id of an element whose text names the button, forwarded to the inner `<button>`. |
| `action` | — | Record<string, unknown> \| null | `null` | A write the button runs: anything with `execute(arg?)` and `pending()` — a `mutation()`. A click calls `execute(actionArg)`; while `pending()` the button shows loading, and refuses clicks unless the action's `concurrency` is `'coalesce'` or `'parallel'`, so a double click sends one write. |
| `actionArg` | — | Record<string, unknown> \| null | `null` | The value a click passes to `action.execute`. |
| `variant` | `variant` | 'primary' \| 'solid' \| 'secondary' \| 'outline' \| 'ghost' \| 'link' \| 'danger' \| 'success' \| 'warning' \| 'info' | `'primary'` | Visual variant. |
| `size` | `size` | 'md' \| 'xs' \| 'sm' \| 'lg' \| 'xl' | `'md'` | xs, sm, md (the default), lg or xl — the same scale as pdx-input and pdx-select. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `click()` | Activate the native button once, including its action and submit or reset behavior. Disabled and loading buttons ignore clicks. |
| `focus(options?)` | Move keyboard focus to the native button. |
| `blur()` | Release focus from the native button. |

**Events:** `pdx-action-error` → `detail: { error: unknown }` — When the `action`'s `execute` rejects. The error is the one the action keeps on its `error()`; the button is idle again.

**States:** `:state(loading)` — `loading` is set, or the `action` is pending: the button shows a spinner and is `aria-busy`.

**Parts:** `[data-part="root"]` — The native `<button>`.; `[data-part="label"]` — The text of `label`, after any slotted content.

**Tokens:** `--pdx-button-bg`; `--pdx-button-bg-hover`; `--pdx-button-color`; `--pdx-button-min-height` (default `2.5rem`); `--pdx-button-radius`; `--pdx-button-shadow-hover`; `--pdx-button-transform-hover`. Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Variants** — 9 semantic variants via `variant` prop. Click any button to see events in the console above.

```html
<div class="btn-row">
  <pdx-button variant="primary" @click="log">Primary</pdx-button>
  <pdx-button variant="secondary" @click="log">Secondary</pdx-button>
  <pdx-button variant="outline" @click="log">Outline</pdx-button>
  <pdx-button variant="ghost" @click="log">Ghost</pdx-button>
  <pdx-button variant="link" @click="log">Link</pdx-button>
  <pdx-button variant="danger" @click="log">Danger</pdx-button>
  <pdx-button variant="success" @click="log">Success</pdx-button>
  <pdx-button variant="warning" @click="log">Warning</pdx-button>
  <pdx-button variant="info" @click="log">Info</pdx-button>
</div>
```

```js
import { useButtonConsole } from './state.pdx';

const buttonConsole = useButtonConsole();

function log(e) {
    buttonConsole.log(e);
}
```

**With Icons** — Slot content: combine `<pdx-icon>` + text. Icon inherits button color.

```html
<div class="btn-row">
  <pdx-button variant="primary" @click="log"><pdx-icon name="plus" size="sm"></pdx-icon> New Project</pdx-button>
  <pdx-button variant="secondary" @click="log"><pdx-icon name="download" size="sm"></pdx-icon> Export</pdx-button>
  <pdx-button variant="outline" @click="log"><pdx-icon name="filter" size="sm"></pdx-icon> Filter</pdx-button>
  <pdx-button variant="danger" @click="log"><pdx-icon name="trash" size="sm"></pdx-icon> Delete</pdx-button>
</div>

<p class="pdx-txt-small pdx-ink-muted" style="margin-top:var(--pdx-space-md)">Icon-only buttons:</p>
<div class="btn-row">
  <pdx-button variant="ghost" aria-label="Settings" @click="log"><pdx-icon name="settings" size="sm"></pdx-icon></pdx-button>
  <pdx-button variant="ghost" aria-label="Notifications" @click="log"><pdx-icon name="bell" size="sm"></pdx-icon></pdx-button>
  <pdx-button variant="ghost" aria-label="Search" @click="log"><pdx-icon name="search" size="sm"></pdx-icon></pdx-button>
  <pdx-button variant="outline" aria-label="More actions" @click="log"><pdx-icon name="more-horizontal" size="sm"></pdx-icon></pdx-button>
</div>
```

```js
import { useButtonConsole } from './state.pdx';

const buttonConsole = useButtonConsole();

function log(e) {
    buttonConsole.log(e);
}
```

**Sizes** — 5 sizes via the `size` prop: xs, sm, md (the default), lg, xl. Each is the height of a text input of the same size.

```html
<div class="btn-row">
  <pdx-button variant="primary" size="xs" @click="log">Extra small</pdx-button>
  <pdx-button variant="primary" size="sm" @click="log">Small</pdx-button>
  <pdx-button variant="primary" @click="log">Default</pdx-button>
  <pdx-button variant="primary" size="lg" @click="log">Large</pdx-button>
  <pdx-button variant="primary" size="xl" @click="log">Extra large</pdx-button>
</div>

<div class="btn-row">
  <pdx-button variant="outline" size="xs" @click="log">Extra small</pdx-button>
  <pdx-button variant="outline" size="sm" @click="log">Small</pdx-button>
  <pdx-button variant="outline" @click="log">Default</pdx-button>
  <pdx-button variant="outline" size="lg" @click="log">Large</pdx-button>
  <pdx-button variant="outline" size="xl" @click="log">Extra large</pdx-button>
</div>
```

```js
import { useButtonConsole } from './state.pdx';

const buttonConsole = useButtonConsole();

function log(e) {
    buttonConsole.log(e);
}
```

**Loading State** — Connect a button to an action. During the simulated request only that button shows a spinner, announces that it is busy and prevents repeat submissions. For work managed elsewhere, bind `:loading` directly.

```html
<div class="btn-row">
  <pdx-button variant="primary" :action="save" @click="buttonConsole.log($event)">Save</pdx-button>
  <pdx-button variant="secondary" :action="load" @click="buttonConsole.log($event)">Load Data</pdx-button>
  <pdx-button variant="danger" :action="remove" @click="buttonConsole.log($event)">Delete</pdx-button>
</div>
<output>{{ result }}</output>
```

```js
import { onDestroy } from '@pdxui/core';
import { useButtonConsole } from './state.pdx';

const buttonConsole = useButtonConsole();
let result = $signal('');

// Stand in for a transport that accepts an AbortSignal.
async function request(message: string, signal: AbortSignal) {
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, 1200);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    }, { once: true });
  });
  result = message;
}
@action save(_: void, { signal }) with { concurrency: 'drop' } {
  await request('Saved', signal);
}
@action load(_: void, { signal }) with { concurrency: 'drop' } {
  await request('Loaded', signal);
}
@action remove(_: void, { signal }) with { concurrency: 'drop' } {
  await request('Deleted', signal);
}
onDestroy(() => {
  save.cancel();
  load.cancel();
  remove.cancel();
});
```

**Disabled** — Set `disabled` prop. Click events are blocked. Try clicking — no console output.

```html
<div class="btn-row">
  <pdx-button variant="primary" disabled @click="log">Primary</pdx-button>
  <pdx-button variant="secondary" disabled @click="log">Secondary</pdx-button>
  <pdx-button variant="outline" disabled @click="log">Outline</pdx-button>
  <pdx-button variant="ghost" disabled @click="log">Ghost</pdx-button>
</div>
```

```js
import { useButtonConsole } from './state.pdx';

const buttonConsole = useButtonConsole();

function log(e) {
    buttonConsole.log(e);
}
```

**Full Width** — Add `full` prop for block-level buttons.

```html
<div class="full-demo">
  <pdx-button variant="primary" full @click="log">Full Width Primary</pdx-button>
  <pdx-button variant="outline" full @click="log">Full Width Outline</pdx-button>
</div>
```

```js
import { useButtonConsole } from './state.pdx';

const buttonConsole = useButtonConsole();

function log(e) {
    buttonConsole.log(e);
}
```

**Composition** — Buttons in realistic dialog actions.

```html
<div class="comp-card">
  <h3 class="pdx-txt-subheading">Confirm Deployment</h3>
  <p class="pdx-txt-small pdx-ink-muted">Deploy v2.5.0 to production? This will affect all users.</p>
  <div class="comp-actions">
    <pdx-button variant="ghost" @click="log">Cancel</pdx-button>
    <pdx-button variant="primary" @click="log"><pdx-icon name="upload" size="sm"></pdx-icon> Deploy</pdx-button>
  </div>
</div>

<div class="comp-card">
  <h3 class="pdx-txt-subheading">Delete Repository</h3>
  <p class="pdx-txt-small pdx-ink-muted">This cannot be undone. All data will be permanently removed.</p>
  <div class="comp-actions">
    <pdx-button variant="outline" @click="log">Keep</pdx-button>
    <pdx-button variant="danger" @click="log"><pdx-icon name="trash" size="sm"></pdx-icon> Delete Forever</pdx-button>
  </div>
</div>

<div class="comp-card">
  <h3 class="pdx-txt-subheading">Unsaved Changes</h3>
  <p class="pdx-txt-small pdx-ink-muted">You have unsaved changes. What would you like to do?</p>
  <div class="comp-actions">
    <pdx-button variant="link" @click="log">Discard</pdx-button>
    <pdx-button variant="secondary" @click="log">Save Draft</pdx-button>
    <pdx-button variant="primary" @click="log">Publish</pdx-button>
  </div>
</div>
```

```js
import { useButtonConsole } from './state.pdx';

const buttonConsole = useButtonConsole();

function log(e) {
    buttonConsole.log(e);
}
```

**Programmatic Confirm** — Returns `true` (Confirm) or `false` (Cancel / Escape).

```html
<div class="demo-row">
  <pdx-button variant="outline" size="sm" @click="onConfirm">dialog.confirm()</pdx-button>
  <span class="pdx-txt-small pdx-ink-muted">Result: {{ confirmResult }}</span>
</div>
```

```js
import { dialog } from '@pdxui/ui/dialog';

let confirmResult = $signal('(none)');

async function onConfirm() {
    const result = await dialog.confirm({
        title: 'Save Changes?',
        message: 'You have unsaved changes. Do you want to save before leaving?',
        confirmLabel: 'Save',
        cancelLabel: 'Discard',
    });
    confirmResult = result ? 'true (confirmed)' : 'false (cancelled)';
}
```

**Programmatic Alert** — Single OK button. Resolves when dismissed.

```html
<div class="demo-row">
  <pdx-button variant="outline" size="sm" @click="onAlert">dialog.alert()</pdx-button>
</div>
```

```js
import { dialog } from '@pdxui/ui/dialog';

async function onAlert() {
    await dialog.alert({ title: 'Saved', message: 'Your changes have been saved successfully.' });
}
```

**Danger + Type-to-Confirm** — Red variant with type-to-confirm protection.

```html
<div class="demo-row">
  <pdx-button variant="danger" size="sm" @click="onDangerConfirm">Delete Account</pdx-button>
  <span class="pdx-txt-small pdx-ink-muted">Result: {{ dangerResult }}</span>
</div>
```

```js
import { dialog } from '@pdxui/ui/dialog';

let dangerResult = $signal('(none)');

async function onDangerConfirm() {
    const result = await dialog.confirm({
        title: 'Delete Account?',
        message: 'This action is permanent and cannot be undone.',
        variant: 'danger',
        confirmLabel: 'Delete',
        confirmText: 'delete my account',
    });
    dangerResult = result ? 'DELETED' : 'cancelled';
}
```

**Timer-Gated Confirm** — Confirm button disabled for 3 seconds.

```html
<div class="demo-row">
  <pdx-button variant="outline" size="sm" @click="onTimerConfirm">Timer Confirm</pdx-button>
</div>
```

```js
import { dialog } from '@pdxui/ui/dialog';

async function onTimerConfirm() {
    await dialog.confirm({
        title: 'Deploy to Production?',
        message: 'This will deploy the latest build to all production servers.',
        confirmLabel: 'Deploy',
        confirmDelay: 3,
    });
}
```

**Dialog + Toast Coexistence** — Shows confirm + fires toast simultaneously. Both use overlayStack.

```html
<div class="demo-row">
  <pdx-button variant="primary" size="sm" @click="onDialogPlusToast">Confirm + Toast</pdx-button>
</div>
<pdx-toast position="top-right"></pdx-toast>
```

```js
import { dialog } from '@pdxui/ui/dialog';
import { toast } from '@pdxui/ui/toast';

async function onDialogPlusToast() {
    toast.info('A confirm dialog is open...');
    const result = await dialog.confirm({
        title: 'Confirm Action',
        message: 'This demonstrates dialog + toast coexistence.',
    });
    if (result) toast.success('Confirmed!');
    else toast.warning('Cancelled.');
}
```

**Cascade Close (LIFO)** — Opens 3 dialogs stacked. Press Escape to close them one by one (LIFO order).

```html
<div class="demo-row">
  <pdx-button variant="outline" size="sm" @click="onCascade">Open 3 Stacked</pdx-button>
</div>
```

```js
import { dialog } from '@pdxui/ui/dialog';

async function onCascade() {
    dialog.alert({ title: 'Layer 1', message: 'First dialog. Press Escape to close.' });
    setTimeout(() => {
        dialog.alert({ title: 'Layer 2', message: 'Second dialog. Press Escape to close.' });
        setTimeout(() => {
            dialog.alert({ title: 'Layer 3 (Top)', message: 'Third dialog. Escape closes this first (LIFO).' });
        }, 100);
    }, 100);
}
```

**Declarative + Programmatic Mix** — A declarative `<pdx-dialog>` with a programmatic `dialog.confirm()` on top.

```html
<div class="demo-row">
  <pdx-button variant="outline" size="sm" @click="openDeclarative">Open Dialog</pdx-button>
</div>
<pdx-dialog ::open="declOpen" title="Declarative Dialog" size="md">
  <p style="margin:0 0 var(--pdx-space-md)">This dialog is bound with <code>::open</code>: Escape and the backdrop close it and write <code>declOpen</code> back.</p>
  <p style="margin:0">Click below to open a programmatic confirm on top of this dialog.</p>
  <span slot="footer">
    <pdx-button variant="danger" size="sm" @click="onNestedConfirm">Delete (Programmatic)</pdx-button>
    <pdx-button variant="ghost" size="sm" @click="closeDeclarative">Close</pdx-button>
  </span>
</pdx-dialog>
<pdx-toast position="top-right"></pdx-toast>
```

```js
import { dialog } from '@pdxui/ui/dialog';
import { toast } from '@pdxui/ui/toast';

let declOpen = $signal(false);

function openDeclarative() { declOpen = true; }
function closeDeclarative() { declOpen = false; }

async function onNestedConfirm() {
    const result = await dialog.confirm({
        title: 'Delete Item?',
        message: 'This programmatic confirm sits on top of the declarative dialog.',
        variant: 'danger',
        confirmLabel: 'Delete',
    });
    if (result) {
        toast.success('Item deleted!');
        declOpen = false;
    }
}
```

**Skeleton loading for a grid and two forms** — One DataSource feeds all three views. Set `loading-mode="skeleton"` on each. The demo holds the response so you can inspect the layout. Show the data, edit a city and refresh to see how the form protects your draft.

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

**Skeletons from a schema** — Start a request, hide a column and finish the request. The heading has one fixed shape. Each row follows the visible fields, even before data arrives. A cached result skips the placeholders entirely.

```html
<div class="tools">
  <pdx-button size="sm" @click="toggle()">{{ busy ? 'Finish request' : 'Start request' }}</pdx-button>
  <pdx-button size="sm" variant="outline" @click="weight = !weight">{{ weight ? 'Hide weight' : 'Show weight' }}</pdx-button>
  <pdx-button size="sm" variant="outline" :disabled="busy" @click="cached()">Cached response</pdx-button>
</div>
<div class="preview" role="region" aria-label="Shipment preview" data-pdx-busy="own"
  :aria-busy="busy ? 'true' : 'false'">
  @await (ready) { minMs: 150 } {
    <strong>Batch {{ batch }}</strong>
    <table aria-label="Shipments">
      <thead><tr>@for (columns as col; track col.field) { <th scope="col">{{ col.header }}</th> }</tr></thead>
      <tbody>
        @for (shipments as row; track row.id) {
          <tr>@for (columns as col; track col.field) {
            <td :class="col.type === 'number' ? 'number' : ''">{{ col.field ? row[col.field] : '' }}</td>
          }</tr>
        }
      </tbody>
    </table>
  } @loading {
    <strong aria-hidden="true"><span class="pdx-skeleton heading"></span></strong>
    <table aria-hidden="true">
      <thead><tr>@for (columns as col; track col.field) { <th>{{ col.header }}</th> }</tr></thead>
      <tbody>
        @for (slots as slot; track slot) {
          <tr>@for (columns as col; track col.field) {
            <td :class="col.type === 'number' ? 'number' : ''"><span class="pdx-skeleton"></span></td>
          }</tr>
        }
      </tbody>
    </table>
  }
</div>
```

```js
import { toColumnDefs, type FieldDefinition } from '@pdxui/core';

const fields: FieldDefinition[] = [
  { field: 'id', label: 'Order' },
  { field: 'city', label: 'City' },
  { field: 'kg', label: 'kg', type: 'number' },
];
const shipments: Array<Record<string, string | number>> = [
  { id: 'AX-23', city: 'Lyon', kg: 5 },
  { id: 'BX-48', city: 'Lisbon', kg: 2 },
  { id: 'CZ-91', city: 'Milan', kg: 9 },
];
const slots = [1, 2, 3];
let weight = $signal(true);
let busy = $signal(false);
let batch = $signal(1);
const columns = $derived(toColumnDefs(fields.filter(f => weight || f.field !== 'kg')));
const ready = $derived(!busy);

function toggle() {
  if (busy) batch++;
  busy = !busy;
}
async function cached() {
  busy = true;
  await Promise.resolve();
  toggle();
}
```
