### `<pdx-input>`

Text field with sizes, states and addons.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `type` | `type` | 'text' \| 'email' \| 'password' \| 'number' \| 'tel' \| 'url' \| 'search' \| 'date' \| 'time' | `'text'` | Native input type (text, email, password, …). |
| `placeholder` | `placeholder` | string | `''` | Placeholder text shown while empty. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `readonly` | `readonly` | boolean | `false` | Makes the value read-only — visible but not editable. |
| `required` | `required` | boolean | `false` | Marks the field as required. |
| `error` | `error` | boolean | `false` | Marks the control as invalid. |
| `success` | `success` | boolean | `false` | Applies the success state styling. |
| `warning` | `warning` | boolean | `false` | Applies the warning state styling. |
| `clearable` | `clearable` | boolean | `false` | Shows a clear button to reset the value. |
| `loading` | `loading` | boolean | `false` | Shows a loading / busy state. |
| `name` | `name` | string | `''` | Form field name, submitted with the form. |
| `maxlength` | `maxlength` | number | `0` | Maximum number of characters allowed. |
| `showCount` | `showcount` | boolean | `false` | Shows a live character counter. |
| `autofocus` | `autofocus` | boolean | `false` | Focuses the input on mount. |
| `autocomplete` | `autocomplete` | string | `''` | Native autocomplete hint for the browser. |
| `inputmode` | `inputmode` | string | `''` | Virtual-keyboard hint (numeric, email, …). |
| `ariaLabel` | `arialabel` | string | `''` | Accessible name when there is no visible label. |
| `prefix` | `prefix` | string | `''` | Prefix text (e.g. "$", "https://"). For icons use slot. |
| `suffix` | `suffix` | string | `''` | Suffix text (e.g. "kg", ".com"). For icons use slot. |
| `size` | `size` | 'md' \| 'xs' \| 'sm' \| 'lg' \| 'xl' | `'md'` | xs, sm, md (the default), lg or xl — the same scale as pdx-button. |
| `value` | `value` | string | `''` | The current value. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `focus()` | Moves focus to it. |
| `blur()` | Removes focus from it. |
| `clear()` | Clears the value. |
| `selectText()` | Select the whole text, so the next keystroke replaces it. Does not focus first. |

**Events:** `pdx-blur` — The textbox lost focus.; `pdx-clear` — The clear button emptied the field, after its `value-change`.; `pdx-focus` — The textbox received focus.; `value-change` → `detail: { value: string }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `status`

**Slot:** `prefix` — Content inside the input's frame, before the text (an icon, a unit, a currency sign).; `suffix` — Content inside the input's frame, after the text.

**States:** `:state(invalid)` — `error` is set.; `:state(success)` — `success` is set.; `:state(warning)` — `warning` is set.; `:state(disabled)` — `disabled` is set.; `:state(readonly)` — `readonly` is set.; `:state(loading)` — `loading` is set.; `:state(over-limit)` — The text is longer than `maxlength`; the count shows it.

**Parts:** `[data-part="root"]` — The frame: border, background and the states' colours.; `[data-part="input"]` — The native `<input>`, the textbox a form submits.; `[data-part="prefix"]` — The `prefix` text, when set.; `[data-part="suffix"]` — The `suffix` text, when set.; `[data-part="clear"]` — The clear button, while `clearable` and neither `disabled` nor `readonly`.; `[data-part="spinner"]` — The loading spinner, a `role="status"`, while `loading`.; `[data-part="count"]` — The character count, with `show-count`.

**Tokens:** `--pdx-input-border-color`; `--pdx-input-border-color-focus`; `--pdx-input-border-color-invalid`; `--pdx-input-border-color-success`; `--pdx-input-border-color-warning`; `--pdx-input-border-width` (default `var(--pdx-border-width)`); `--pdx-input-min-height` (default `2.5rem`). Set one at `:root`, on a subtree, or on the element itself.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic Input** — Wrapper pattern: border on wrapper, input inside inherits font/color. Click anywhere in wrapper to focus.

```html
<div class="demo-stack">
  <div class="pdx-field">
    <pdx-label text="Username" required></pdx-label>
    <pdx-input placeholder="Enter username..."></pdx-input>
  </div>
  <div class="pdx-field">
    <pdx-label text="Email"></pdx-label>
    <pdx-input type="email" placeholder="you@example.com" inputmode="email"></pdx-input>
  </div>
</div>
```

**Prefix & Suffix** — Text prefix/suffix via props. Icon prefix/suffix via named slots. Both render inside the border.

```html
<div class="demo-stack">
  <pdx-input prefix="$" placeholder="0.00" inputmode="decimal"></pdx-input>
  <pdx-input suffix="kg" placeholder="Weight" inputmode="decimal"></pdx-input>
  <pdx-input prefix="https://" suffix=".com" placeholder="domain"></pdx-input>
</div>
```

**Clearable** — Clear button appears on hover/focus (desktop) or always (mobile/touch). Fires `pdx-clear` event. Type something to see the button.

```html
<div class="demo-stack">
  <pdx-input clearable placeholder="Type and hover to clear..."></pdx-input>
  <pdx-input clearable value="Pre-filled value"></pdx-input>
</div>
```

**Sizes** — 5 sizes matching button sizes for perfect alignment in input groups.

```html
<div class="demo-stack">
  <pdx-input size="xs" placeholder="Extra Small (xs)"></pdx-input>
  <pdx-input size="sm" placeholder="Small (sm)"></pdx-input>
  <pdx-input placeholder="Default (md)"></pdx-input>
  <pdx-input size="lg" placeholder="Large (lg)"></pdx-input>
  <pdx-input size="xl" placeholder="Extra Large (xl)"></pdx-input>
</div>

<h3 class="pdx-txt-subheading" style="margin-top:var(--pdx-space-lg)">Size + Button alignment</h3>
<div class="demo-row">
  <pdx-input size="xs" placeholder="Search..." style="flex:1"></pdx-input>
  <pdx-button variant="solid" size="xs">Go</pdx-button>
</div>
<div class="demo-row" style="margin-top:var(--pdx-space-sm)">
  <pdx-input size="sm" placeholder="Search..." style="flex:1"></pdx-input>
  <pdx-button variant="solid" size="sm">Go</pdx-button>
</div>
<div class="demo-row" style="margin-top:var(--pdx-space-sm)">
  <pdx-input placeholder="Search..." style="flex:1"></pdx-input>
  <pdx-button variant="solid">Go</pdx-button>
</div>
<div class="demo-row" style="margin-top:var(--pdx-space-sm)">
  <pdx-input size="lg" placeholder="Search..." style="flex:1"></pdx-input>
  <pdx-button variant="solid" size="lg">Go</pdx-button>
</div>
<div class="demo-row" style="margin-top:var(--pdx-space-sm)">
  <pdx-input size="xl" placeholder="Search..." style="flex:1"></pdx-input>
  <pdx-button variant="solid" size="xl">Go</pdx-button>
</div>
```

**Validation States** — Error, success, warning — colored border + focus ring. Disabled and readonly.

```html
<div class="demo-stack">
  <div class="pdx-field">
    <pdx-label text="Error state" required></pdx-label>
    <pdx-input error placeholder="Invalid input" value="bad@"></pdx-input>
    <span class="pdx-field-error">Please enter a valid email address</span>
  </div>
  <div class="pdx-field">
    <pdx-label text="Success state"></pdx-label>
    <pdx-input success value="john@example.com"></pdx-input>
    <span class="pdx-field-success">Email is available</span>
  </div>
  <div class="pdx-field">
    <pdx-label text="Warning state"></pdx-label>
    <pdx-input warning value="admin"></pdx-input>
    <span class="pdx-field-warning">This username is commonly used</span>
  </div>
  <div class="pdx-field">
    <pdx-label text="Disabled" disabled></pdx-label>
    <pdx-input disabled value="Can't edit this"></pdx-input>
  </div>
  <div class="pdx-field">
    <pdx-label text="Readonly"></pdx-label>
    <pdx-input readonly value="Read-only value — selectable but not editable"></pdx-input>
  </div>
</div>
```

**Loading State** — Spinner in suffix position while validating or fetching. Input remains interactive.

```html
<div class="demo-stack">
  <pdx-input loading placeholder="Checking availability..." value="john_doe"></pdx-input>
  <pdx-input loading clearable prefix="@" placeholder="username"></pdx-input>
</div>
```

**Character Count** — `showCount` with optional `maxlength`. Counter turns red when over limit.

```html
<div class="demo-stack">
  <pdx-input showCount maxlength="50" placeholder="Max 50 characters..."></pdx-input>
  <pdx-input showCount placeholder="No limit — just counting..."></pdx-input>
</div>
```

**Input Types & Mobile Keyboards** — `type` and `inputmode` control native keyboard on mobile. Use `inputmode` for fine control (e.g. `decimal` shows dot key on iOS).

```html
<div class="demo-fields">
  <div class="pdx-field">
    <pdx-label text="Email" size="sm"></pdx-label>
    <pdx-input type="email" inputmode="email" placeholder="name@example.com"></pdx-input>
  </div>
  <div class="pdx-field">
    <pdx-label text="Phone" size="sm"></pdx-label>
    <pdx-input type="tel" inputmode="tel" placeholder="+1 (555) 000-0000"></pdx-input>
  </div>
  <div class="pdx-field">
    <pdx-label text="URL" size="sm"></pdx-label>
    <pdx-input type="url" inputmode="url" placeholder="https://example.com"></pdx-input>
  </div>
  <div class="pdx-field">
    <pdx-label text="Number (decimal)" size="sm"></pdx-label>
    <pdx-input inputmode="decimal" placeholder="0.00"></pdx-input>
  </div>
</div>
```

**Input Group (CSS-only)** — External addons using `.pdx-input-group` + `.pdx-input-addon`. Works with both standalone and wrapper inputs.

```html
<div class="demo-stack">
  <div class="pdx-input-group">
    <span class="pdx-input-addon">@</span>
    <input class="pdx-input" placeholder="username" />
  </div>
  <div class="pdx-input-group">
    <input class="pdx-input" placeholder="amount" />
    <span class="pdx-input-addon">.00</span>
    <button class="pdx-primary" style="border-radius:0 var(--pdx-radius-md) var(--pdx-radius-md) 0">Pay</button>
  </div>
</div>
```

**Composition** — Inputs in a realistic form context.

```html
<div class="comp-card">
  <h3 class="pdx-txt-subheading">Contact Form</h3>
  <div class="comp-form">
    <div class="pdx-field">
      <pdx-label text="First Name" required size="sm"></pdx-label>
      <pdx-input size="sm" placeholder="Jane"></pdx-input>
    </div>
    <div class="pdx-field">
      <pdx-label text="Last Name" required size="sm"></pdx-label>
      <pdx-input size="sm" placeholder="Doe"></pdx-input>
    </div>
    <div class="pdx-field full-width">
      <pdx-label text="Email" required size="sm" description="We'll send a confirmation"></pdx-label>
      <pdx-input size="sm" type="email" inputmode="email" placeholder="jane@example.com" clearable></pdx-input>
    </div>
    <div class="pdx-field full-width">
      <pdx-label text="Website" optional size="sm"></pdx-label>
      <pdx-input size="sm" prefix="https://" placeholder="example.com" clearable></pdx-input>
    </div>
    <div class="pdx-field full-width">
      <pdx-label text="Message" required size="sm" hint="Minimum 20 characters"></pdx-label>
      <pdx-textarea size="sm" rows="4" placeholder="How can we help?" aria-label="Message"></pdx-textarea>
    </div>
  </div>
</div>
```

**Input + Button Composition** — Combining `<pdx-input>` with `<pdx-button>` at matching sizes.

```html
<div class="demo-stack">
  <div class="demo-row">
    <pdx-input size="sm" prefix="$" placeholder="Amount" clearable style="flex:1"></pdx-input>
    <pdx-button variant="solid" size="sm">Pay Now</pdx-button>
  </div>
  <div class="demo-row">
    <pdx-input placeholder="Search products..." clearable style="flex:1"></pdx-input>
    <pdx-button variant="outline" size="md">Search</pdx-button>
  </div>
  <div class="demo-row">
    <pdx-input size="lg" placeholder="Enter coupon code" suffix="%" style="flex:1"></pdx-input>
    <pdx-button variant="solid" size="lg">Apply</pdx-button>
  </div>
</div>
```

**Mobile Behavior** — Built-in mobile optimizations (active on touch devices):

```html
<ul class="mobile-list">
  <li><strong>Anti-zoom iOS</strong> — font-size ≥ 16px prevents Safari auto-zoom on focus</li>
  <li><strong>Touch targets</strong> — min-height 44px (WCAG / Apple HIG)</li>
  <li><strong>Clear button</strong> — always visible on touch (no hover needed)</li>
  <li><strong>inputmode</strong> — <code>decimal</code> (with dot), <code>numeric</code> (digits only), <code>email</code>, <code>tel</code>, <code>url</code></li>
  <li><strong>Larger hit areas</strong> — clear/action buttons 28px on touch vs 20px on desktop</li>
</ul>
<p class="pdx-txt-small pdx-ink-muted" style="margin-top:var(--pdx-space-sm)">
  These apply automatically via <code>@media (pointer: coarse)</code> — no props needed.
  Test on a real device or Chrome DevTools mobile emulation to see the differences.
</p>
```

**Specialized inputs** — Each of these ships today and has its own page — all of them are built on this `<pdx-input>` wrapper foundation:

```html
<div class="roadmap-list">
  <div class="roadmap-item">
    <strong>pdx-number-input</strong>
    <span>Figma-style: cursor-position-aware step (arrow on hundreds → step=100), Shift×10, scroll wheel, Intl.NumberFormat, min/max/precision</span>
  </div>
  <div class="roadmap-item">
    <strong>pdx-password-input</strong>
    <span>Toggle visibility, strength meter</span>
  </div>
  <div class="roadmap-item">
    <strong>pdx-search-input</strong>
    <span>Search icon prefix, auto-clearable, debounce, Ctrl+K shortcut</span>
  </div>
  <div class="roadmap-item">
    <strong>pdx-masked-input</strong>
    <span>Phone, credit card, custom masks</span>
  </div>
  <div class="roadmap-item">
    <strong>pdx-otp-input</strong>
    <span>N-cell code entry, paste handling, auto-advance</span>
  </div>
</div>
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

