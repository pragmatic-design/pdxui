### `<pdx-sidebar>`

Collapsible side navigation.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `mini` | `mini` | boolean | `false` | Mini mode: show only icons when collapsed |
| `width` | `width` | number | `260` | Width when expanded (px) |
| `collapsedWidth` | `collapsedwidth` | number | `60` | Width when collapsed/mini (px) |
| `drawerBelow` | `drawerbelow` | 'sm' \| 'md' \| 'lg' \| '' | `''` | Below this breakpoint (sm 640, md 768, lg 1024 px) the sidebar is a drawer over the page; '' never. |
| `position` | `position` | 'left' \| 'right' | `'left'` | The edge it sits on: left (the default) or right. |
| `open` | `open` | boolean | `true` | Sidebar open/expanded state |

**Events:** `open-change` → `detail: { value: boolean }` — Fired when the component writes `open`. Does not bubble.

**Renders:** roles `complementary` · `dialog`

**States:** `:state(collapsed)` — `open` is off: no width, or the icon rail when `mini`; off the page as a drawer.; `:state(mini)` — Collapsed as an icon rail, `collapsedWidth` wide.; `:state(drawer)` — The viewport is narrower than `drawerBelow`: the sidebar is a drawer over the page.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Interactive Toggle** — Click the hamburger to toggle between expanded and mini (icon-only) modes.

```html
<div class="demo-layout">
  <pdx-sidebar :open="open" :width="240" :collapsedWidth="56" mini id="toggle-sidebar">
    <div :class="open ? 'sidebar-header' : 'sidebar-header collapsed'">
      <pdx-icon name="package" size="20"></pdx-icon>
      <strong class="sidebar-title">App</strong>
      <!-- Named, and saying whether the sidebar is open: an icon alone names nothing (#1534). -->
      <button type="button" class="toggle-btn" aria-label="Toggle sidebar" :aria-expanded="open ? 'true' : 'false'"
        aria-controls="toggle-sidebar" @click="open = !open">
        <pdx-icon name="menu" size="16"></pdx-icon>
      </button>
    </div>
    <pdx-nav-menu :items="sidebarItems" activekey="dashboard"></pdx-nav-menu>
  </pdx-sidebar>
  <div class="demo-content">
    <p class="pdx-ink-muted">Main content area. Toggle the sidebar with the hamburger button.</p>
  </div>
</div>
```

```js
const sidebarItems = [
  { key: 'dashboard', label: 'Dashboard', icon: 'home' },
  { key: 'analytics', label: 'Analytics', icon: 'trending-up' },
  { key: 'projects', label: 'Projects', icon: 'folder' },
  { key: 'team', label: 'Team', icon: 'users' },
  { key: 'sep1', label: '', type: 'separator' },
  { key: 'settings', label: 'Settings', icon: 'settings' },
];

/** Expanded, or mini (icons only): the sidebar, the header's layout and the button follow it. */
let open = $signal(true);
```

**Mini Mode (Collapsed)** — Icons only when collapsed. Set `mini` + unset `open`.

```html
<div class="demo-layout">
  <pdx-sidebar mini :width="240" :collapsedWidth="56">
    <pdx-nav-menu :items="sidebarItems" activekey="dashboard"></pdx-nav-menu>
  </pdx-sidebar>
  <div class="demo-content">Content next to mini sidebar</div>
</div>
```

```js
const sidebarItems = [
  { key: 'dashboard', label: 'Dashboard', icon: 'home' },
  { key: 'analytics', label: 'Analytics', icon: 'trending-up' },
  { key: 'projects', label: 'Projects', icon: 'folder' },
  { key: 'team', label: 'Team', icon: 'users' },
  { key: 'sep1', label: '', type: 'separator' },
  { key: 'settings', label: 'Settings', icon: 'settings' },
];
```

**Right Position**

```html
<div class="demo-layout">
  <div class="demo-content">Content with right sidebar</div>
  <pdx-sidebar open position="right" :width="200">
    <pdx-nav-menu :items="shortItems" activekey="overview"></pdx-nav-menu>
  </pdx-sidebar>
</div>
```

```js
const shortItems = [
  { key: 'overview', label: 'Overview', icon: 'eye' },
  { key: 'details', label: 'Details', icon: 'file-text' },
  { key: 'comments', label: 'Comments', icon: 'message-circle' },
];
```

