### `<pdx-tabs>`

Switch between panels.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `full` | `full` | boolean | `false` | The strip takes the full width and its tabs share it equally, in every variant. Horizontal strips only. |
| `stretch` | `stretch` | boolean | `false` | Expand the horizontal strip while keeping the natural width of each tab. Full takes precedence. |
| `orientation` | `orientation` | string | `'horizontal'` | Orientation: horizontal (default) or vertical |
| `bordered` | `bordered` | boolean | `false` | Add border around entire tabs + panels |
| `mount` | `mount` | string | `'eager'` | When a panel's content is in the page: `eager` (the default) every panel's from the start; `lazy` a panel's from the first time its tab opens, then kept; `unmount` only the open tab's, taken out — its components destroyed — when another tab opens, and put back, mounted afresh, when it opens again. |
| `activation` | `activation` | string | `'automatic'` | Activation: automatic (activate on focus) or manual (Enter/Space to activate) |
| `label` | `label` | string | `''` | The tablist's accessible name ("Account settings"). |
| `loading` | `loading` | boolean | `false` | Show loading state |
| `addable` | `addable` | boolean | `false` | A "+" button after the tabs, which emits `pdx-add`: the application adds the tab, with its content. |
| `reorderable` | `reorderable` | boolean | `false` | The user can reorder the tabs: dragged along the strip, or moved with Ctrl+Shift and an arrow. Emits `pdx-reorder`. |
| `overflow` | `overflow` | string | `'scroll'` | A strip too narrow for its tabs: `scroll` (the default) scrolls it; `menu` puts the tabs that do not fit in a "More tabs" menu, and keeps the active one on the strip. Horizontal strips only. |
| `variant` | `variant` | 'line' \| 'card' \| 'pills' \| 'segmented' | `'line'` | line (the default), card (a bordered container), pills (rounded buttons) or segmented (the tabs joined in one frame, as a button group). |
| `value` | `value` | string | `''` | The current value. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `select(value)` | Activate a tab by its `data-tab` value, not by its position. |
| `next()` | Advances to the next item. |
| `prev()` | Goes to the previous item. |
| `active` _(read-only)_ | Read-only, via a ref: `el.active`. |

**Events:** `pdx-add` — The "+" button of `addable` was pressed. The application adds the tab and its panel. Does not bubble.; `pdx-close` → `detail: { value: string }` — A closable tab was closed, with its panel: its close mark clicked, Delete pressed on it, or from its context menu. The value is the closed tab's, one event per tab. Does not bubble.; `pdx-reorder` → `detail: { from: number; to: number; value: string }` — A tab was moved, dragged or with Ctrl+Shift and an arrow: `from` and `to` are its indices among the tabs before and after the move, `value` its `data-tab`. The tab is already in its new place. Does not bubble.; `value-change` → `detail: { value: string }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `tab` · `tablist` · `tabpanel`

**States:** `:state(loading)` — `loading` is set: the active panel is `aria-busy`.; `:state(bordered)` — `bordered` is set: a border around the strip and the panels.; `:state(overflow)` — The tabs do not fit in one row: the strip keeps one row and scrolls.; `:state(actions)` — The bar after the strip is there: the strip and the bar share a row.; `:state(collapsed)` — With `overflow="menu"`, some tabs are in the "More tabs" menu.; `:state(stretch)` — The strip fills its row with natural-sized tabs.; `:state(full)` — `full` is set: the strip takes the width and its tabs share it equally.

**Parts:** `[data-part="list"]` — The strip of tabs, the `role="tablist"` element the author wrote (`.pdx-tabs`).; `[data-part="tab"]` — A tab, an element with `data-tab`.; `[data-part="panel"]` — A panel, an element with `data-tab-panel`.; `[data-part="indicator"]` — The bar under the active tab, which slides to it (not with `variant="pills"` or `"segmented"`).; `[data-part="actions"]` — The bar right after the strip, outside the tablist, holding the add button and the "More tabs" menu.; `[data-part="add"]` — The "+" button of `addable`.; `[data-part="more"]` — The "More tabs" menu of `overflow="menu"`, a `pdx-dropdown-menu`.

**Tokens:** `--pdx-tab-radius` — Corner radius of line tabs, bordered or card frames, pills and segmented groups. Set 0px for square corners.. Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Choose a tab or use the arrow keys. The selected tab opens onto its panel.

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
    <p class="pdx-txt-small pdx-ink-muted">Signal-based reactivity, .pdx compiler, 13 themes, auto-imports and accessible controls.</p>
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

**Square tabs, content width** — Omit `full` and `stretch` to keep the group as wide as its labels. Set `--pdx-tab-radius` to zero for square corners.

```html
<div style="--pdx-tab-radius:0">
  <pdx-tabs value="list" variant="segmented" label="Compact view">
    <div class="pdx-tabs" role="tablist">
      <button class="pdx-tab" data-tab="list">List</button>
      <button class="pdx-tab" data-tab="board">Board</button>
      <button class="pdx-tab" data-tab="calendar">Calendar</button>
    </div>
    <div data-tab-panel="list"><p class="pdx-txt-small pdx-ink-muted">Tasks sorted by due date.</p></div>
    <div data-tab-panel="board"><p class="pdx-txt-small pdx-ink-muted">Tasks grouped by status.</p></div>
    <div data-tab-panel="calendar"><p class="pdx-txt-small pdx-ink-muted">Tasks grouped by day.</p></div>
  </pdx-tabs>
</div>
```

**Square tabs, equal widths** — Full divides the available width equally. Set the corner radius to zero to meet a flat panel.

```html
<div style="--pdx-tab-radius:0">
  <pdx-tabs full value="list" variant="segmented" label="View">
    <div class="pdx-tabs" role="tablist">
      <button class="pdx-tab" data-tab="list">List</button>
      <button class="pdx-tab" data-tab="board">Board</button>
      <button class="pdx-tab" data-tab="calendar">Calendar</button>
    </div>
    <div data-tab-panel="list"><p class="pdx-txt-small pdx-ink-muted">Tasks sorted by due date.</p></div>
    <div data-tab-panel="board"><p class="pdx-txt-small pdx-ink-muted">The board view.</p></div>
    <div data-tab-panel="calendar"><p class="pdx-txt-small pdx-ink-muted">The calendar view.</p></div>
  </pdx-tabs>
</div>
```

**Square tabs, full strip** — `stretch` fills the row while leaving each tab just wide enough for its label.

```html
<div class="demo-container" style="--pdx-tab-radius:0">
  <pdx-tabs stretch value="list" label="Tasks">
    <div class="pdx-tabs" role="tablist">
      <button class="pdx-tab" data-tab="list">List</button>
      <button class="pdx-tab" data-tab="board">Board</button>
      <button class="pdx-tab" data-tab="calendar">Due</button>
    </div>
    <div data-tab-panel="list"><p class="pdx-txt-small pdx-ink-muted">Tasks sorted by due date.</p></div>
    <div data-tab-panel="board"><p class="pdx-txt-small pdx-ink-muted">The board view.</p></div>
    <div data-tab-panel="calendar"><p class="pdx-txt-small pdx-ink-muted">The calendar view.</p></div>
  </pdx-tabs>
</div>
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

**Pills Variant** — Rounded buttons in a track. No underline indicator. Good for filters and view modes.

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

**Segmented Variant** — The tabs joined in one frame, as a button group: shared borders, the radius on the outer corners only, the selected tab filled. For a sidebar, a narrow panel or a toolbar. `full` shares the width equally, in every variant; `--pdx-tab-radius` sets the corners (`0` for square tabs).

```html
<div class="demo-stack">
  <pdx-tabs value="week" variant="segmented" label="Range">
    <div class="pdx-tabs" role="tablist">
      <button class="pdx-tab" data-tab="day">Day</button>
      <button class="pdx-tab" data-tab="week">Week</button>
      <button class="pdx-tab" data-tab="month">Month</button>
    </div>
    <div data-tab-panel="day"><p class="pdx-txt-small pdx-ink-muted">Today's 6 appointments.</p></div>
    <div data-tab-panel="week"><p class="pdx-txt-small pdx-ink-muted">This week's 23 appointments.</p></div>
    <div data-tab-panel="month"><p class="pdx-txt-small pdx-ink-muted">This month's 91 appointments.</p></div>
  </pdx-tabs>

  <div class="narrow">
    <pdx-tabs value="team" variant="segmented" full label="Plan">
      <div class="pdx-tabs" role="tablist">
        <button class="pdx-tab" data-tab="free">Free</button>
        <button class="pdx-tab" data-tab="team">Team</button>
        <button class="pdx-tab" data-tab="enterprise">Enterprise</button>
      </div>
      <div data-tab-panel="free"><p class="pdx-txt-small pdx-ink-muted">Up to 3 projects.</p></div>
      <div data-tab-panel="team"><p class="pdx-txt-small pdx-ink-muted">Unlimited projects, 10 seats.</p></div>
      <div data-tab-panel="enterprise"><p class="pdx-txt-small pdx-ink-muted">SSO, audit log, unlimited seats.</p></div>
    </pdx-tabs>
  </div>

  <pdx-tabs value="security" variant="segmented" orientation="vertical" label="Settings">
    <div class="pdx-tabs" role="tablist">
      <button class="pdx-tab" data-tab="profile">Profile</button>
      <button class="pdx-tab" data-tab="security">Security</button>
      <button class="pdx-tab" data-tab="billing">Billing</button>
    </div>
    <div data-tab-panel="profile"><p class="pdx-txt-small pdx-ink-muted">Name, photo and language.</p></div>
    <div data-tab-panel="security"><p class="pdx-txt-small pdx-ink-muted">Password and two-step sign-in.</p></div>
    <div data-tab-panel="billing"><p class="pdx-txt-small pdx-ink-muted">Plan, invoices and payment method.</p></div>
  </pdx-tabs>

</div>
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

**Closable Tabs** — A tab with a `data-tab-close` mark can be closed: click the &times;, press Delete on the focused tab, or open its menu with Shift+F10 or a right click (Close, Close other tabs, Close tabs after this one). Each closed tab emits `pdx-close` with its value.

```html
<pdx-tabs value="file1" label="Open files">
      <div class="pdx-tabs" role="tablist">
        <button class="pdx-tab" data-tab="file1">
          index.ts <span data-tab-close>&times;</span>
        </button>
        <button class="pdx-tab" data-tab="file2">
          app.pdx <span data-tab-close>&times;</span>
        </button>
        <button class="pdx-tab" data-tab="file3">
          styles.css <span data-tab-close>&times;</span>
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
          {{ inv.number }} <span data-tab-close>&times;</span>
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
```

```js
interface Invoice { id: string; number: string; customer: string; total: string }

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

**Vertical** — Use `orientation="vertical"` for a settings sidebar. Move with Up, Down, Home and End. Long labels wrap inside the rail.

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

<h3 class="pdx-txt-subheading" style="margin-top:var(--pdx-space-xl)">Workspace sidebar with square corners</h3>
<pdx-tabs value="account" orientation="vertical" bordered label="Workspace" style="--pdx-tab-radius:0px">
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

<h3 class="pdx-txt-subheading">Inspector at the inline end</h3>
<p class="pdx-txt-small pdx-ink-muted">Rotate only short labels. The panel and the keyboard order stay the same.</p>
<pdx-tabs orientation="vertical" bordered value="layers" label="Inspector">
  <div class="pdx-tabs tool-strip" role="tablist">
    <button class="pdx-tab tool-tab" data-tab="layers"><span>Layers</span></button>
    <button class="pdx-tab tool-tab" data-tab="history"><span>History</span></button>
  </div>
  <div data-tab-panel="layers">
    <h4 class="pdx-txt-subheading">Visible layers</h4>
    <pdx-checkbox checked label="Annotations"></pdx-checkbox>
    <pdx-checkbox label="Grid lines"></pdx-checkbox>
  </div>
  <div data-tab-panel="history">
    <h4 class="pdx-txt-subheading">Recent changes</h4>
    <ol><li>Added annotation</li><li>Aligned title</li></ol>
  </div>
</pdx-tabs>
```

**Language tabs beside the editor** — Switch languages with Up and Down. Each panel keeps its own title and description while you edit.

```html
<pdx-tabs orientation="vertical" bordered value="it" label="Product languages">
  <div class="pdx-tabs languages" role="tablist">
    @for (copy as item; track item.lang) {
      <button type="button" class="pdx-tab language" :data-tab="item.lang" :lang="item.lang">
        <span>{{ item.label }}</span>
      </button>
    }
  </div>
  @for (copy as item; track item.lang) {
    <div :data-tab-panel="item.lang" :lang="item.lang" class="translation">
      <div class="editor">
        <h3 class="pdx-txt-subheading">{{ item.heading }}</h3>
        <pdx-form-field :label="item.titleLabel">
          <pdx-input :value="item.title"></pdx-input>
        </pdx-form-field>
        <pdx-form-field :label="item.bodyLabel">
          <pdx-textarea :value="item.body" rows="6" show-count maxlength="400"></pdx-textarea>
        </pdx-form-field>
      </div>
    </div>
  }
</pdx-tabs>
```

```js
const copy = [
  { lang: 'it', label: 'Italiano', heading: 'Scheda prodotto', titleLabel: 'Nome', bodyLabel: 'Descrizione',
    title: 'Lampada da tavolo Alba', body: 'Una luce calda e diffusa per leggere la sera. Ruota la base in rovere per regolare l’intensità, dal primo chiarore a una luce piena.' },
  { lang: 'en', label: 'English', heading: 'Product details', titleLabel: 'Name', bodyLabel: 'Description',
    title: 'Alba table lamp', body: 'Warm, diffused light for evening reading. Turn the oak base to adjust the brightness from a soft glow to full light.' },
  { lang: 'fr', label: 'Français', heading: 'Fiche produit', titleLabel: 'Nom', bodyLabel: 'Description',
    title: 'Lampe de table Alba', body: 'Une lumière chaude et diffuse pour lire le soir. Tournez le socle en chêne pour régler l’intensité, de la lueur douce à la pleine lumière.' },
];
```

