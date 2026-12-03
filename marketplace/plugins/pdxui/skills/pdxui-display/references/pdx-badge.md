### `<pdx-badge>`

A small count or status dot on anything.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `value` | `value` | string | `''` | The current value. |
| `max` | `max` | number | `99` | Maximum allowed value. |
| `dot` | `dot` | boolean | `false` | Renders a small dot instead of a count. |
| `pulse` | `pulse` | boolean | `false` | Adds a pulsing animation. |
| `hideZero` | `hidezero` | boolean | `true` | Hides the badge when the value is 0. |
| `label` | `label` | string | `''` | What the badge means, read instead of its colour or its bare number: "Online", "3 unread messages". A dot without it is read as its variant ("success indicator"). |
| `variant` | `variant` | 'primary' \| 'secondary' \| 'success' \| 'danger' \| 'warning' \| 'info' \| 'muted' \| 'outline' \| 'outline-primary' \| 'outline-success' \| 'outline-danger' \| 'outline-warning' | `'primary'` | primary (the default), secondary, success, danger, warning, info, muted (a dot's), outline, or outline with a colour. |
| `size` | `size` | 'md' \| 'sm' \| 'lg' | `'md'` | sm, md (the default) or lg. |
| `shape` | `shape` | 'pill' \| 'square' | `'pill'` | pill (the default, full radius) or square (a rounded rectangle). |

**Renders:** roles `status`

**Parts:** `[data-part="root"]` — The badge or the dot (`role="status"`), hidden while it has nothing to show.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Variants** — Six variants. `primary` is filled: the brand colour with its label colour. `secondary` is neutral. The four semantic variants are a soft tint of their colour with its ink text, readable on the page in every theme; the `outline-*` beside each draws the same colour as a border. Each row is one colour.

```html
<div class="variant-grid">
  <span class="pdx-txt-caption pdx-ink-muted">primary</span>
  <div class="pair"><pdx-badge variant="primary" value="New"></pdx-badge><pdx-badge variant="outline-primary" value="New"></pdx-badge></div>
  <span class="pdx-txt-caption pdx-ink-muted">secondary</span>
  <div class="pair"><pdx-badge variant="secondary" value="Draft"></pdx-badge><pdx-badge variant="outline" value="Draft"></pdx-badge></div>
  <span class="pdx-txt-caption pdx-ink-muted">success</span>
  <div class="pair"><pdx-badge variant="success" value="Active"></pdx-badge><pdx-badge variant="outline-success" value="Active"></pdx-badge></div>
  <span class="pdx-txt-caption pdx-ink-muted">danger</span>
  <div class="pair"><pdx-badge variant="danger" value="Error"></pdx-badge><pdx-badge variant="outline-danger" value="Error"></pdx-badge></div>
  <span class="pdx-txt-caption pdx-ink-muted">warning</span>
  <div class="pair"><pdx-badge variant="warning" value="Pending"></pdx-badge><pdx-badge variant="outline-warning" value="Pending"></pdx-badge></div>
  <span class="pdx-txt-caption pdx-ink-muted">info</span>
  <div class="pair"><pdx-badge variant="info" value="Info"></pdx-badge></div>
</div>
```

**Outline Variants** — Bordered, transparent background. Use `variant="outline-primary"` etc.

```html
<div class="demo-row">
  <pdx-badge variant="outline" value="Default"></pdx-badge>
  <pdx-badge variant="outline-primary" value="Primary"></pdx-badge>
  <pdx-badge variant="outline-success" value="Active"></pdx-badge>
  <pdx-badge variant="outline-danger" value="Critical"></pdx-badge>
  <pdx-badge variant="outline-warning" value="Warning"></pdx-badge>
</div>
```

**Count Badge** — Numeric `value` with `max` overflow (default 99+). `hideZero` hides at 0.

```html
<div class="demo-row">
  <pdx-badge variant="primary" value="3"></pdx-badge>
  <pdx-badge variant="primary" value="42"></pdx-badge>
  <pdx-badge variant="danger" value="150"></pdx-badge>
  <pdx-badge variant="danger" value="150" max="999"></pdx-badge>
  <pdx-badge variant="primary" value="0"></pdx-badge>
</div>
<p class="pdx-txt-small pdx-ink-muted" style="margin-top:var(--pdx-space-xs)">
  3 | 42 | 150 (shows 99+) | 150 with max=999 | 0 (hidden by hideZero)
</p>
```

**Sizes** — 3 sizes: sm, default, lg.

```html
<div class="demo-row">
  <pdx-badge variant="primary" value="sm" size="sm"></pdx-badge>
  <pdx-badge variant="primary" value="default"></pdx-badge>
  <pdx-badge variant="primary" value="lg" size="lg"></pdx-badge>
</div>
<div class="demo-row">
  <pdx-badge variant="danger" value="3" size="sm"></pdx-badge>
  <pdx-badge variant="danger" value="42"></pdx-badge>
  <pdx-badge variant="danger" value="99+" size="lg"></pdx-badge>
</div>
```

**Dot Indicator** — `dot` prop renders a small status dot. `pulse` adds animation.

```html
<div class="demo-row">
  <span class="status-item"><pdx-badge label="Online" dot variant="success"></pdx-badge> Online</span>
  <span class="status-item"><pdx-badge label="Offline" dot variant="danger"></pdx-badge> Offline</span>
  <span class="status-item"><pdx-badge label="Away" dot variant="warning"></pdx-badge> Away</span>
  <span class="status-item"><pdx-badge label="Unknown" dot variant="muted"></pdx-badge> Unknown</span>
  <span class="status-item"><pdx-badge label="Active" dot variant="primary"></pdx-badge> Active</span>
</div>

<p class="pdx-txt-small pdx-ink-muted" style="margin-top:var(--pdx-space-md)">With pulse animation:</p>
<div class="demo-row">
  <span class="status-item"><pdx-badge label="Live" dot variant="success" pulse></pdx-badge> Live</span>
  <span class="status-item"><pdx-badge label="Recording" dot variant="danger" pulse></pdx-badge> Recording</span>
  <span class="status-item"><pdx-badge label="Syncing" dot variant="primary" pulse></pdx-badge> Syncing</span>
</div>
```

**Overlay (Anchor)** — Wrap with `.pdx-badge-anchor` to position badge on corner of another element.

```html
<div class="demo-row">
  <span class="pdx-badge-anchor">
    <pdx-button variant="ghost" aria-label="Notifications"><pdx-icon name="bell" size="md"></pdx-icon></pdx-button>
    <pdx-badge label="5 unread notifications" variant="danger" value="5"></pdx-badge>
  </span>

  <span class="pdx-badge-anchor">
    <pdx-button variant="ghost" aria-label="Messages"><pdx-icon name="mail" size="md"></pdx-icon></pdx-button>
    <pdx-badge label="12 unread messages" variant="primary" value="12"></pdx-badge>
  </span>

  <span class="pdx-badge-anchor">
    <pdx-button variant="ghost" aria-label="Comments"><pdx-icon name="message-circle" size="md"></pdx-icon></pdx-button>
    <pdx-badge label="New comments" dot variant="success"></pdx-badge>
  </span>

  <span class="pdx-badge-anchor">
    <div class="avatar-placeholder">AB</div>
    <pdx-badge label="Online" dot variant="success" pulse></pdx-badge>
  </span>
</div>
```

**Interactive Demo** — Click to increment/decrement. Badge uses `aria-live="polite"` — screen readers announce count changes.

```html
<div class="demo-row">
  <span class="pdx-badge-anchor">
    <pdx-button variant="ghost" aria-label="Notifications"><pdx-icon name="bell" size="md"></pdx-icon></pdx-button>
    <pdx-badge variant="danger" :value="notifStr()"></pdx-badge>
  </span>
  <pdx-button variant="outline" size="sm" @click="addNotif">+ Add</pdx-button>
  <pdx-button variant="outline" size="sm" @click="removeNotif">- Remove</pdx-button>
  <pdx-button variant="ghost" size="sm" @click="clearNotif">Clear</pdx-button>
  <span class="pdx-txt-small pdx-ink-muted">Count: {{ notifCount }}</span>
</div>
```

```js
// Interactive demo
let notifCount = $signal(3);

function notifStr() { return '' + notifCount; }

function addNotif() {
    notifCount = notifCount + 1;
}

function removeNotif() {
    if (notifCount > 0) notifCount = notifCount - 1;
}

function clearNotif() {
    notifCount = 0;
}
```

**CSS Only** — Same styles with plain HTML classes — no JS needed.

```html
<div class="demo-row">
  <span class="pdx-badge pdx-badge-primary">New</span>
  <span class="pdx-badge pdx-badge-success">Active</span>
  <span class="pdx-badge pdx-badge-danger">3</span>
  <span class="pdx-badge pdx-badge-outline-primary">Outline</span>
  <span class="pdx-badge pdx-badge-sm pdx-badge-warning">Small</span>
  <span class="pdx-badge pdx-badge-lg pdx-badge-info">Large</span>
</div>
<div class="demo-row">
  <span class="pdx-dot pdx-dot-success"></span>
  <span class="pdx-dot pdx-dot-danger pdx-dot-pulse"></span>
  <span class="pdx-dot pdx-dot-primary"></span>
</div>
```

**Composition** — Badges in realistic UI contexts.

```html
<div class="comp-card">
  <h3 class="pdx-txt-subheading">Navigation Sidebar</h3>
  <div class="nav-demo">
    <div class="nav-demo-item">
      <pdx-icon name="home" size="sm"></pdx-icon>
      <span>Dashboard</span>
    </div>
    <div class="nav-demo-item">
      <pdx-icon name="mail" size="sm"></pdx-icon>
      <span>Inbox</span>
      <pdx-badge variant="primary" value="24"></pdx-badge>
    </div>
    <div class="nav-demo-item">
      <pdx-icon name="bell" size="sm"></pdx-icon>
      <span>Notifications</span>
      <pdx-badge variant="danger" value="3"></pdx-badge>
    </div>
    <div class="nav-demo-item">
      <pdx-icon name="settings" size="sm"></pdx-icon>
      <span>Settings</span>
    </div>
  </div>
</div>

<div class="comp-card">
  <h3 class="pdx-txt-subheading">User List with Status</h3>
  <div class="user-list">
    <div class="user-row">
      <span class="pdx-badge-anchor">
        <div class="avatar-placeholder sm">JD</div>
        <pdx-badge label="Online" dot variant="success"></pdx-badge>
      </span>
      <span>Jane Doe</span>
      <pdx-badge variant="success" value="Admin" size="sm"></pdx-badge>
    </div>
    <div class="user-row">
      <span class="pdx-badge-anchor">
        <div class="avatar-placeholder sm">AS</div>
        <pdx-badge label="Away" dot variant="warning"></pdx-badge>
      </span>
      <span>Alex Smith</span>
      <pdx-badge variant="outline-primary" value="Editor" size="sm"></pdx-badge>
    </div>
    <div class="user-row">
      <span class="pdx-badge-anchor">
        <div class="avatar-placeholder sm">MK</div>
        <pdx-badge label="Busy" dot variant="danger"></pdx-badge>
      </span>
      <span>Mary Kim</span>
      <pdx-badge variant="warning" value="Pending" size="sm"></pdx-badge>
    </div>
  </div>
</div>
```

