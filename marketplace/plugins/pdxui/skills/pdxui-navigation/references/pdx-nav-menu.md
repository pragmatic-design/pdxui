### `<pdx-nav-menu>`

A multi-level navigation menu.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `items` | — | T[] | `[]` | Menu items |
| `activeKey` | `activekey` | string | `''` | Currently active item key |
| `collapsed` | `collapsed` | boolean | `false` | Collapsed mode (show only icons, hide labels) |
| `indent` | `indent` | number | `36` | Indent per nesting level (px) |
| `iconSet` | `iconset` | string | `''` | Icon set name (for pdx-icon set attribute) |
| `label` | `label` | string | `''` | The navigation landmark's accessible name. Empty: «Navigation». Two menus on a page need two names, or a screen-reader user cannot tell the landmarks apart (#1023). |
| `filter` | `filter` | string | `''` | A search over the entries. Not empty: only the entries whose label matches (case and accents aside) and the groups above them, open, with the match marked; a group that matches keeps its entries. Empty again: the groups open before the search are open again. |
| `size` | `size` | 'md' \| 'sm' | `'md'` | `sm`: a compact menu — smaller type, icons, chevrons and row padding, for a dense sidebar. |
| `indicator` | `indicator` | 'fill' \| 'border' | `'fill'` | How the current entry is marked: `fill` tints it; `border` also draws a bar on its start edge. |
| `chevron` | `chevron` | 'start' \| 'end' | `'start'` | Where a group's chevron sits: before its icon, or at the end of its row. |
| `actions` | `actions` | 'inline' \| 'overlay' | `'inline'` | `overlay`: the `actions` slot is laid over the row's end and shown on hover and focus, taking no width at rest. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `toggleGroup(key)` | Expand or collapse one group by key. It selects nothing. |
| `expandAll()` | Expand every group that has children, at any depth. |
| `collapseAll()` | Collapse every group. |

**Events:** `pdx-select` → `detail: { key: string; item: T; href?: string }` — An entry was chosen; cancellable, so an app under the router navigates itself.; `pdx-toggle` → `detail: { key: string; expanded: boolean }` — A group was folded or unfolded: its `key` and whether it is open now. Does not bubble.

**Renders:** roles `group` · `navigation` · `status`

**Slot:** `item` — Renders one navigation entry, a group's included: a snippet `item(item, level, expanded, active)`.; `itemActions` — Controls BESIDE a leaf entry (a pin, an «open in a new tab»), in a `.pdx-nav-row` with its link, never inside it: a link may hold no interactive content. A snippet `itemActions(item, level, active)`, named apart from the `actions` prop.

**States:** `:state(ready)` — Its entries are drawn.; `:state(collapsed)` — `collapsed` is set: icons only, a group in a flyout.

**Parts:** `[data-part="nav"]` — The `role="navigation"` element that holds the entries (`.pdx-nav`).; `[data-part="item"]` — An entry, a link or a button; the current one is `aria-current="page"`, an open group's `aria-expanded="true"`.; `[data-part="group"]` — The entries of an open group, or of a heading that folds (`role="group"`).; `[data-part="heading"]` — A section heading, text or the button that folds its group.; `[data-part="separator"]` — The rule between two sections.; `[data-part="actions"]` — The `actions` slot's controls beside a leaf entry.; `[data-part="flyout"]` — A collapsed menu's group, opened beside its icon (on `<body>`).

**Tokens:** `--pdx-nav-menu-mark-bg`; `--pdx-nav-menu-mark-text`. Set one at `:root`, on a subtree, or on the element itself.

**Shapes:** `NavMenuItem { key: string; label: string; icon?: string; badge?: string; badgeVariant?: 'default' | 'primary' | 'danger' | 'success'; children?: NavMenuItem[]; type?: 'item' | 'header' | 'separator'; href?: string; disabled?: boolean; expanded?: boolean; collapsed?: boolean; data?: Record<string, string> }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic Navigation** — Simple flat list of navigation items.

```html
<div class="demo-sidebar">
  <pdx-nav-menu :items="basicItems" activekey="dashboard"></pdx-nav-menu>
</div>
```

```js
const basicItems = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'projects', label: 'Projects' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'calendar', label: 'Calendar' },
  { key: 'settings', label: 'Settings' },
];
```

**With Icons** — Uses Pragmatic icon set. Required for collapsed mode.

```html
<div class="demo-sidebar">
  <pdx-nav-menu :items="iconItems" activekey="inbox"></pdx-nav-menu>
</div>
```

```js
import { iconItems } from './state.pdx';
```

**With Badges** — Badges for counts, status, or notifications.

```html
<div class="demo-sidebar">
  <pdx-nav-menu :items="badgeItems" activekey="inbox"></pdx-nav-menu>
</div>
```

```js
const badgeItems = [
  { key: 'inbox', label: 'Inbox', icon: 'mail', badge: '12', badgeVariant: 'primary' },
  { key: 'sent', label: 'Sent', icon: 'send' },
  { key: 'drafts', label: 'Drafts', icon: 'file-text', badge: '3' },
  { key: 'spam', label: 'Spam', icon: 'alert-triangle', badge: '99+', badgeVariant: 'danger' },
  { key: 'trash', label: 'Trash', icon: 'trash' },
];
```

**Nested Collapsible Groups** — Click a group header to expand/collapse. Supports multiple nesting levels.

```html
<div class="demo-sidebar">
  <pdx-nav-menu :items="nestedItems" activekey="users"></pdx-nav-menu>
</div>
```

```js
import { nestedItems } from './state.pdx';
```

**Filter** — Bind a search box to `filter`: the menu keeps the entries whose label matches, case and accents aside, and the groups above them, open, with the match marked. Clear it and the groups open before are open again. A screen reader hears how many entries matched.

```html
<div class="demo-stack">
  <pdx-search-input aria-label="Filter the menu" placeholder="Filter the menu"
    :value="query" @value-change="e => query = e.detail.value"></pdx-search-input>
  <div class="demo-sidebar">
    <pdx-nav-menu :items="nestedItems" :filter="query" activekey="users"></pdx-nav-menu>
  </div>
</div>
```

```js
import { nestedItems } from './state.pdx';

let query = $signal('');
```

**Section Headers & Separators** — Organize items into visual sections.

```html
<div class="demo-sidebar">
  <pdx-nav-menu :items="sectionItems" activekey="profile"></pdx-nav-menu>
</div>
```

```js
const sectionItems = [
  { key: 'hdr1', label: 'Account', type: 'header' },
  { key: 'profile', label: 'Profile', icon: 'user' },
  { key: 'security', label: 'Security', icon: 'lock' },
  { key: 'billing', label: 'Billing', icon: 'tag' },
  { key: 'sep1', label: '', type: 'separator' },
  { key: 'hdr2', label: 'Preferences', type: 'header' },
  { key: 'theme', label: 'Theme', icon: 'sliders' },
  { key: 'language', label: 'Language', icon: 'globe' },
  { key: 'notifications', label: 'Notifications', icon: 'bell' },
];
```

**Collapsed Mode (Icon Only)** — Set `collapsed` for icon-only mode. Hover shows tooltip with label.

```html
<div class="demo-row">
  <div class="demo-sidebar demo-sidebar-narrow">
    <pdx-nav-menu :items="iconItems" activekey="inbox" collapsed></pdx-nav-menu>
  </div>
  <div class="demo-sidebar">
    <pdx-nav-menu :items="iconItems" activekey="inbox"></pdx-nav-menu>
  </div>
</div>
```

```js
import { iconItems } from './state.pdx';
```

**Compact, a Bar, the Chevron at the End** — `size="sm"` makes a dense sidebar's menu: smaller type, icons, chevrons and rows. `indicator="border"` marks the current entry with a bar on its start edge. `chevron="end"` moves a group's chevron to the end of its row, so its icon stays in the column.

```html
<div class="demo-row">
  <div class="demo-sidebar">
    <pdx-nav-menu :items="nestedItems" activekey="users"></pdx-nav-menu>
  </div>
  <div class="demo-sidebar">
    <pdx-nav-menu :items="nestedItems" activekey="users" size="sm" indicator="border" chevron="end"></pdx-nav-menu>
  </div>
</div>
```

```js
import { nestedItems } from './state.pdx';
```

**Actions Over the Row** — The `itemActions` snippet puts controls beside an entry's link. With `actions="overlay"` they are laid over the row's end and shown on hover and focus, taking no width from the label at rest.

```html
<div class="demo-sidebar">
  <pdx-nav-menu :items="iconItems" activekey="inbox" actions="overlay">
    @snippet itemActions(item) {
      <button type="button" class="demo-pin" :aria-label="'Pin ' + item.label">☆</button>
    }
  </pdx-nav-menu>
</div>
```

```js
import { iconItems } from './state.pdx';
```

**A Type per Level** — Custom properties on the menu, for levels 1 to 3 (the third stands for every deeper one). Here: categories bold, sub-groups muted, the third level smaller and further in.

```html
<div class="demo-sidebar">
  <pdx-nav-menu class="tree-look" :items="nestedItems" activekey="users" size="sm" indicator="border"></pdx-nav-menu>
</div>
<div class="options-table">
  <table>
    <thead><tr><th>Property</th><th>Applies to</th><th>Default</th></tr></thead>
    <tbody>
      <tr><td><code>--pdx-nav-level{1,2,3}-size</code></td><td>every entry of the level</td><td>the menu's text size</td></tr>
      <tr><td><code>--pdx-nav-level{1,2,3}-indent</code></td><td>every entry of the level: start padding</td><td><code>indent</code> × depth + 8px</td></tr>
      <tr><td><code>--pdx-nav-level{1,2,3}-group-weight</code></td><td>a group's entry</td><td>medium</td></tr>
      <tr><td><code>--pdx-nav-level{1,2,3}-group-color</code></td><td>a group's entry, at rest</td><td><code>--pdx-color-muted</code></td></tr>
      <tr><td><code>--pdx-nav-level{1,2,3}-group-space</code></td><td>a group's entry: space above</td><td>0</td></tr>
    </tbody>
  </table>
</div>
```

```js
import { nestedItems } from './state.pdx';
```

**Full Sidebar Example** — Realistic sidebar with all features combined.

```html
<div class="demo-sidebar demo-sidebar-full">
  <div class="sidebar-header">
    <pdx-icon name="package" size="24"></pdx-icon>
    <span class="sidebar-title pdx-txt-body">Pragmatic App</span>
  </div>
  <pdx-nav-menu :items="fullSidebar" activekey="analytics" @pdx-select="onSelect"></pdx-nav-menu>
  <div class="sidebar-footer pdx-txt-small pdx-ink-muted">v1.0.0</div>
</div>
<div class="event-log pdx-txt-mono pdx-txt-small" id="nav-event-log">{{ navLog }}</div>
```

```js
const fullSidebar = [
  { key: 'hdr-main', label: 'Main', type: 'header' },
  { key: 'dashboard', label: 'Dashboard', icon: 'home' },
  { key: 'analytics', label: 'Analytics', icon: 'trending-up', badge: 'New', badgeVariant: 'success' },
  { key: 'sep1', label: '', type: 'separator' },
  { key: 'hdr-manage', label: 'Manage', type: 'header' },
  { key: 'projects', label: 'Projects', icon: 'folder', expanded: true, children: [
    { key: 'active', label: 'Active', badge: '5' },
    { key: 'archived', label: 'Archived' },
    { key: 'templates', label: 'Templates' },
  ]},
  { key: 'team', label: 'Team', icon: 'users', children: [
    { key: 'members', label: 'Members', badge: '24' },
    { key: 'groups', label: 'Groups' },
    { key: 'invites', label: 'Invitations', badge: '3', badgeVariant: 'primary' },
  ]},
  { key: 'sep2', label: '', type: 'separator' },
  { key: 'hdr-system', label: 'System', type: 'header' },
  { key: 'settings', label: 'Settings', icon: 'settings' },
  { key: 'help', label: 'Help & Support', icon: 'help-circle' },
];

let navLog = $signal('Click an item...');

function onSelect(e) {
  navLog = 'pdx-select: ' + e.detail.key;
}
```

**With the Router** — An entry with `href` is a plain link, and followed by the browser it loads the whole page. `pdx-select` is cancelable: prevent it and navigate with the router, and the menu stops the link. A Ctrl, Cmd or Shift click is left to the browser, so opening in a new tab still works.

```html
<pdx-nav-menu label="Order view" :items="views" :active-key="view" @pdx-select="openView"></pdx-nav-menu>
<output>{{ view === 'shipped' ? 'Shipped orders' : 'Pending orders' }}</output>
```

```js
import { currentQuery, setQueryParam } from '@pdxui/router/query';

const view = $derived(currentQuery().orders === 'shipped' ? 'shipped' : 'pending');
const views = [
  { key: 'pending', label: 'Pending', href: '?orders=pending' },
  { key: 'shipped', label: 'Shipped', href: '?orders=shipped' },
];
function openView(event: CustomEvent<{ key: string }>) {
  event.preventDefault();
  setQueryParam('orders', event.detail.key, 'push');
}
```

**NavMenuItem Interface**

```html
<div class="options-table">
  <table>
    <thead><tr><th>Field</th><th>Type</th><th>Description</th></tr></thead>
    <tbody>
      <tr><td><code>key</code></td><td>string</td><td>Unique identifier</td></tr>
      <tr><td><code>label</code></td><td>string</td><td>Display text</td></tr>
      <tr><td><code>icon</code></td><td>string</td><td>Icon name (from Pragmatic set) or raw HTML starting with &lt;</td></tr>
      <tr><td><code>badge</code></td><td>string</td><td>Badge text (count, status)</td></tr>
      <tr><td><code>badgeVariant</code></td><td>'default' | 'primary' | 'danger' | 'success'</td><td>Badge color</td></tr>
      <tr><td><code>children</code></td><td>NavMenuItem[]</td><td>Nested items (creates collapsible group)</td></tr>
      <tr><td><code>type</code></td><td>'item' | 'header' | 'separator'</td><td>Item type</td></tr>
      <tr><td><code>href</code></td><td>string</td><td>Link URL</td></tr>
      <tr><td><code>disabled</code></td><td>boolean</td><td>Disabled state</td></tr>
      <tr><td><code>expanded</code></td><td>boolean</td><td>Initially expanded (groups)</td></tr>
      <tr><td><code>collapsed</code></td><td>boolean</td><td>A <code>header</code> with children folds its group; this starts it folded</td></tr>
      <tr><td><code>data</code></td><td>Record&lt;string, string&gt;</td><td><code>data-*</code> attributes on the entry, e.g. <code>{ test: 'to-inbox' }</code>; only a valid data name is written</td></tr>
    </tbody>
  </table>
</div>
```

