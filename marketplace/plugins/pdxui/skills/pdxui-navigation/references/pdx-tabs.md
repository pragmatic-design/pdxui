### `<pdx-tabs>`

Switch between panels.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `orientation` | `orientation` | string | `'horizontal'` | Orientation: horizontal (default) or vertical |
| `bordered` | `bordered` | boolean | `false` | Add border around entire tabs + panels |
| `mount` | `mount` | string | `'eager'` | Mount strategy: eager (all mounted), lazy (mount on first activate), unmount (destroy on deactivate) |
| `activation` | `activation` | string | `'automatic'` | Activation: automatic (activate on focus) or manual (Enter/Space to activate) |
| `label` | `label` | string | `''` | The tablist's accessible name ("Account settings"). |
| `loading` | `loading` | boolean | `false` | Show loading state |
| `addable` | `addable` | boolean | `false` | A "+" button after the tabs, which emits `pdx-add`: the application adds the tab, with its content. |
| `reorderable` | `reorderable` | boolean | `false` | The user can reorder the tabs: dragged along the strip, or moved with Ctrl+Shift and an arrow. Emits `pdx-reorder`. |
| `overflow` | `overflow` | string | `'scroll'` | A strip too narrow for its tabs: `scroll` (the default) scrolls it; `menu` puts the tabs that do not fit in a "More tabs" menu, and keeps the active one on the strip. Horizontal strips only. |
| `variant` | `variant` | 'line' \| 'card' \| 'pills' | `'line'` | line (the default), card (a bordered container) or pills (rounded buttons). |
| `value` | `value` | string | `''` | The current value. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `select(value)` | Activate a tab by its `data-tab` value, not by its position. |
| `next()` | Advances to the next item. |
| `prev()` | Goes to the previous item. |
| `active` _(read-only)_ | Read-only, via a ref: `el.active`. |

**Events:** `pdx-add` — The "+" button of `addable` was pressed. The application adds the tab and its panel. Does not bubble.; `pdx-close` → `detail: { value: string }` — A tab's close button removed it and its panel; the value is the removed tab's. Does not bubble.; `pdx-reorder` → `detail: { from: number; to: number; value: string }` — A tab was moved, dragged or with Ctrl+Shift and an arrow: `from` and `to` are its indices among the tabs before and after the move, `value` its `data-tab`. The tab is already in its new place. Does not bubble.; `value-change` → `detail: { value: string }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `tab` · `tablist` · `tabpanel`

**States:** `:state(loading)` — `loading` is set: the active panel is `aria-busy`.; `:state(bordered)` — `bordered` is set: a border around the strip and the panels.; `:state(overflow)` — The tabs do not fit in one row: the strip keeps one row and scrolls.; `:state(actions)` — The bar after the strip is there: the strip and the bar share a row.; `:state(collapsed)` — With `overflow="menu"`, some tabs are in the "More tabs" menu.

**Parts:** `[data-part="list"]` — The strip of tabs, the `role="tablist"` element the author wrote (`.pdx-tabs`).; `[data-part="tab"]` — A tab, an element with `data-tab`.; `[data-part="panel"]` — A panel, an element with `data-tab-panel`.; `[data-part="indicator"]` — The bar under the active tab, which slides to it (not with `variant="pills"`).; `[data-part="actions"]` — The bar right after the strip, outside the tablist, holding the add button and the "More tabs" menu.; `[data-part="add"]` — The "+" button of `addable`.; `[data-part="more"]` — The "More tabs" menu of `overflow="menu"`, a `pdx-dropdown-menu`.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Click or use arrow keys to navigate. Animated indicator slides between tabs.

```html
<pdx-tabs value="overview" label="Product">
  <div class="pdx-tabs" role="tablist">
    <button class="pdx-tab" data-tab="overview">Overview</button>
    <button class="pdx-tab" data-tab="features">Features</button>
    <button class="pdx-tab" data-tab="pricing">Pricing</button>
    <button class="pdx-tab" data-tab="reviews">Reviews</button>
  </div>
  <div data-tab-panel="overview" style="padding:var(--pdx-space-lg)">
    <h3 class="pdx-txt-subheading">Overview</h3>
    <p class="pdx-txt-small pdx-ink-muted">Pragmatic Design is a full-stack framework ecosystem. This panel is eager-mounted (always in DOM).</p>
  </div>
  <div data-tab-panel="features" style="padding:var(--pdx-space-lg)">
    <h3 class="pdx-txt-subheading">Features</h3>
    <p class="pdx-txt-small pdx-ink-muted">Signal-based reactivity, .pdx compiler, 13 themes, auto-imports, 130 components.</p>
  </div>
  <div data-tab-panel="pricing" style="padding:var(--pdx-space-lg)">
    <h3 class="pdx-txt-subheading">Pricing</h3>
    <p class="pdx-txt-small pdx-ink-muted">Open source. Free forever. Enterprise support available.</p>
  </div>
  <div data-tab-panel="reviews" style="padding:var(--pdx-space-lg)">
    <h3 class="pdx-txt-subheading">Reviews</h3>
    <p class="pdx-txt-small pdx-ink-muted">"Best DX I've ever experienced." — A happy developer</p>
  </div>
</pdx-tabs>
```

**Bordered** — Add `bordered` prop to any variant for a container border around tabs + panels.

```html
<pdx-tabs value="tab1" bordered label="Bordered tabs">
  <div class="pdx-tabs" role="tablist">
    <button class="pdx-tab" data-tab="tab1">Dashboard</button>
    <button class="pdx-tab" data-tab="tab2">Analytics</button>
    <button class="pdx-tab" data-tab="tab3">Reports</button>
  </div>
  <div data-tab-panel="tab1">
    <p class="pdx-txt-small pdx-ink-muted">Dashboard content with bordered container.</p>
  </div>
  <div data-tab-panel="tab2">
    <p class="pdx-txt-small pdx-ink-muted">Analytics content.</p>
  </div>
  <div data-tab-panel="tab3">
    <p class="pdx-txt-small pdx-ink-muted">Reports content.</p>
  </div>
</pdx-tabs>
```

**Card Variant** — Bordered container with inset tab bar. For widgets and dashboard panels.

```html
<pdx-tabs value="revenue" variant="card" label="Report">
  <div class="pdx-tabs" role="tablist">
    <button class="pdx-tab" data-tab="revenue">Revenue</button>
    <button class="pdx-tab" data-tab="customers">Customers</button>
    <button class="pdx-tab" data-tab="orders">Orders</button>
  </div>
  <div data-tab-panel="revenue">
    <p style="font-size:2rem;font-weight:700;margin:0">$12,450</p>
    <p class="pdx-txt-small pdx-ink-muted" style="margin-top:4px">+12% from last month</p>
  </div>
  <div data-tab-panel="customers">
    <p style="font-size:2rem;font-weight:700;margin:0">1,234</p>
    <p class="pdx-txt-small pdx-ink-muted" style="margin-top:4px">+5% from last week</p>
  </div>
  <div data-tab-panel="orders">
    <p style="font-size:2rem;font-weight:700;margin:0">89</p>
    <p class="pdx-txt-small pdx-ink-muted" style="margin-top:4px">3 pending</p>
  </div>
</pdx-tabs>
```

**Pills Variant** — Segmented/pill style. No underline indicator. Good for filters and view modes.

```html
<pdx-tabs value="all" variant="pills" label="Filter">
  <div class="pdx-tabs" role="tablist">
    <button class="pdx-tab" data-tab="all">All</button>
    <button class="pdx-tab" data-tab="active">Active</button>
    <button class="pdx-tab" data-tab="completed">Completed</button>
    <button class="pdx-tab" data-tab="archived">Archived</button>
  </div>
  <div data-tab-panel="all" style="padding:var(--pdx-space-lg)">
    <p class="pdx-txt-small pdx-ink-muted">Showing all 42 items.</p>
  </div>
  <div data-tab-panel="active" style="padding:var(--pdx-space-lg)">
    <p class="pdx-txt-small pdx-ink-muted">Showing 28 active items.</p>
  </div>
  <div data-tab-panel="completed" style="padding:var(--pdx-space-lg)">
    <p class="pdx-txt-small pdx-ink-muted">Showing 11 completed items.</p>
  </div>
  <div data-tab-panel="archived" style="padding:var(--pdx-space-lg)">
    <p class="pdx-txt-small pdx-ink-muted">Showing 3 archived items.</p>
  </div>
</pdx-tabs>
```

**With Icons** — Locked — requires admin access.

```html
<pdx-tabs value="profile" label="Account">
  <div class="pdx-tabs" role="tablist">
    <button class="pdx-tab" data-tab="profile">
      <pdx-icon name="user" size="sm"></pdx-icon>
      <span>Profile</span>
    </button>
    <button class="pdx-tab" data-tab="settings">
      <pdx-icon name="settings" size="sm"></pdx-icon>
      <span>Settings</span>
    </button>
    <button class="pdx-tab" data-tab="notifications">
      <pdx-icon name="bell" size="sm"></pdx-icon>
      <span>Notifications</span>
    </button>
    <button class="pdx-tab" data-tab="security" disabled>
      <pdx-icon name="lock" size="sm"></pdx-icon>
      <span>Security</span>
    </button>
  </div>
  <div data-tab-panel="profile" style="padding:var(--pdx-space-lg)">
    <pdx-form-field label="Display Name" size="sm">
      <pdx-input value="Alessandro" placeholder="Your name"></pdx-input>
    </pdx-form-field>
  </div>
  <div data-tab-panel="settings" style="padding:var(--pdx-space-lg)">
    <pdx-switch label="Dark mode"></pdx-switch>
    <pdx-switch label="Compact density" checked></pdx-switch>
  </div>
  <div data-tab-panel="notifications" style="padding:var(--pdx-space-lg)">
    <pdx-switch label="Email notifications" checked></pdx-switch>
    <pdx-switch label="Push notifications"></pdx-switch>
  </div>
  <div data-tab-panel="security" style="padding:var(--pdx-space-lg)">
    <p class="pdx-txt-small pdx-ink-muted">Locked — requires admin access.</p>
  </div>
</pdx-tabs>
```

**Closable Tabs** — Close button appears on hover. Emits `pdx-close` with tab value.

```html
<pdx-tabs value="file1" label="Open files">
      <div class="pdx-tabs" role="tablist">
        <button class="pdx-tab" data-tab="file1">
          index.ts <span data-tab-close role="button" tabindex="-1" aria-label="Close">&times;</span>
        </button>
        <button class="pdx-tab" data-tab="file2">
          app.pdx <span data-tab-close role="button" tabindex="-1" aria-label="Close">&times;</span>
        </button>
        <button class="pdx-tab" data-tab="file3">
          styles.css <span data-tab-close role="button" tabindex="-1" aria-label="Close">&times;</span>
        </button>
      </div>
      <div data-tab-panel="file1" style="padding:var(--pdx-space-lg)">
        <pre class="pdx-txt-mono" style="font-size:var(--pdx-text-xs);background:var(--pdx-color-inset);padding:var(--pdx-space-md);border-radius:var(--pdx-radius-md)">export function main() {
```

```js
console.log('Hello Pragmatic!');
}</pre>
      </div>
      <div data-tab-panel="file2" style="padding:var(--pdx-space-lg)">
        <pre class="pdx-txt-mono" style="font-size:var(--pdx-text-xs);background:var(--pdx-color-inset);padding:var(--pdx-space-md);border-radius:var(--pdx-radius-md)">&lt;template&gt;
  &lt;h1&gt;Hello World&lt;/h1&gt;
&lt;/template&gt;</pre>
      </div>
      <div data-tab-panel="file3" style="padding:var(--pdx-space-lg)">
        <pre class="pdx-txt-mono" style="font-size:var(--pdx-text-xs);background:var(--pdx-color-inset);padding:var(--pdx-space-md);border-radius:var(--pdx-radius-md)">body { margin: 0; font-family: system-ui; }</pre>
      </div>
    </pdx-tabs>
```

**Add, reorder and a menu for the rest** — Several records open at once. `addable` shows a "+" that emits `pdx-add`, and the page adds the tab. `reorderable` lets a tab be dragged along the strip, or moved with Ctrl+Shift+←/→, emitting `pdx-reorder`. `overflow="menu"` puts the tabs that do not fit in a "More tabs" menu and keeps the active one on the strip.

```html
<div class="frame">
  <pdx-tabs ::value="active" label="Open invoices" addable reorderable overflow="menu"
            @pdx-add="addInvoice()" @pdx-reorder="e => move(e.detail.from, e.detail.to)"
            @pdx-close="e => close(e.detail.value)">
    <div class="pdx-tabs" role="tablist">
      @for (invoices as inv; track inv.id) {
        <button class="pdx-tab" :data-tab="inv.id">
          {{ inv.number }} <span data-tab-close role="button" tabindex="-1" :aria-label="'Close ' + inv.number">&times;</span>
        </button>
      }
    </div>
    @for (invoices as inv; track inv.id) {
      <div :data-tab-panel="inv.id">
        <p class="pdx-txt-body"><strong>{{ inv.number }}</strong> · {{ inv.customer }}</p>
        <p class="pdx-txt-small pdx-ink-muted">Total {{ inv.total }}</p>
      </div>
    }
  </pdx-tabs>
</div>
<p class="pdx-txt-small pdx-ink-muted order">Order: {{ invoices.map(i => i.number).join(', ') }}</p>

interface Invoice { id: string; number: string; customer: string; total: string }
```

```js
const customers = ['Rossi S.r.l.', 'Bianchi & Figli', 'Verdi Logistica', 'Neri Design', 'Gallo Foods', 'Costa Marine'];
let next = 1007;
let invoices = $signal<Invoice[]>([1001, 1002, 1003, 1004, 1005, 1006].map((n, i) => ({
  id: `inv-${n}`, number: `INV-${n}`, customer: customers[i], total: `€ ${(n - 900) * 12},00`,
})));
let active = $signal('inv-1001');

function addInvoice() {
  const n = next++;
  invoices = [...invoices, { id: `inv-${n}`, number: `INV-${n}`, customer: 'New customer', total: '€ 0,00' }];
  active = `inv-${n}`;
}

function move(from: number, to: number) {
  const list = invoices.slice();
  const [moved] = list.splice(from, 1);
  list.splice(to, 0, moved);
  invoices = list;
}

function close(id: string) {
  invoices = invoices.filter(i => i.id !== id);
}
```

**Vertical** — Use `orientation="vertical"`. Arrow Up/Down for keyboard nav. Indicator slides vertically.

```html
<pdx-tabs value="general" orientation="vertical" label="Settings">
  <div class="pdx-tabs" role="tablist">
    <button class="pdx-tab" data-tab="general">General</button>
    <button class="pdx-tab" data-tab="appearance">Appearance</button>
    <button class="pdx-tab" data-tab="keybindings">Key Bindings</button>
    <button class="pdx-tab" data-tab="extensions">Extensions</button>
  </div>
  <div data-tab-panel="general">
    <h3 class="pdx-txt-subheading">General Settings</h3>
    <p class="pdx-txt-small pdx-ink-muted">Language, auto-save, telemetry, updates.</p>
  </div>
  <div data-tab-panel="appearance">
    <h3 class="pdx-txt-subheading">Appearance</h3>
    <p class="pdx-txt-small pdx-ink-muted">Theme, font size, icon pack, zoom level.</p>
  </div>
  <div data-tab-panel="keybindings">
    <h3 class="pdx-txt-subheading">Key Bindings</h3>
    <p class="pdx-txt-small pdx-ink-muted">Customize keyboard shortcuts.</p>
  </div>
  <div data-tab-panel="extensions">
    <h3 class="pdx-txt-subheading">Extensions</h3>
    <p class="pdx-txt-small pdx-ink-muted">Manage installed extensions.</p>
  </div>
</pdx-tabs>

<h3 class="pdx-txt-subheading" style="margin-top:var(--pdx-space-xl)">Vertical + Bordered</h3>
<pdx-tabs value="account" orientation="vertical" bordered label="Workspace">
  <div class="pdx-tabs" role="tablist">
    <button class="pdx-tab" data-tab="account">
      <pdx-icon name="user" size="sm"></pdx-icon> Account
    </button>
    <button class="pdx-tab" data-tab="billing">
      <pdx-icon name="tag" size="sm"></pdx-icon> Billing
    </button>
    <button class="pdx-tab" data-tab="team">
      <pdx-icon name="users" size="sm"></pdx-icon> Team
    </button>
  </div>
  <div data-tab-panel="account">
    <h3 class="pdx-txt-subheading">Account</h3>
    <pdx-form-field label="Email" size="sm">
      <pdx-input type="email" value="alex@pragmatic.dev"></pdx-input>
    </pdx-form-field>
  </div>
  <div data-tab-panel="billing">
    <h3 class="pdx-txt-subheading">Billing</h3>
    <p class="pdx-txt-small pdx-ink-muted">Current plan: Pro ($29/mo)</p>
  </div>
  <div data-tab-panel="team">
    <h3 class="pdx-txt-subheading">Team</h3>
    <p class="pdx-txt-small pdx-ink-muted">3 members. Invite more.</p>
  </div>
</pdx-tabs>
```

