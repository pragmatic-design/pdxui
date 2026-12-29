### `<pdx-bottom-nav>`

Mobile bottom navigation.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `items` | — | unknown[] | `[]` | The data items to render. |
| `activeKey` | `activekey` | string | `''` | Key of the active item. |

**Events:** `pdx-select` → `detail: { key: string; item: BottomNavItem }` — An item was chosen: its `key` and its item.

**Renders:** roles `navigation`

**States:** `:state(ready)` — Its bar is drawn, pinned to the bottom of the viewport.

**Parts:** `[data-part="bar"]` — The row of items.; `[data-part="item"]` — An item, a button; the current one is `aria-current="page"`.; `[data-part="icon"]` — An item's icon, and the badge over it.; `[data-part="badge"]` — An item's count.; `[data-part="label"]` — An item's text.

**Shapes:** `BottomNavItem { key: string; label: string; icon: string; badge?: string; badgeVariant?: 'default' | 'primary' | 'danger' }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Preview** — Click the tabs to switch. Active tab is highlighted.

```html
<div class="phone-frame">
  <div class="phone-content">
    <p class="pdx-ink-muted pdx-txt-small phone-label" id="nav-label">{{ navLabel }}</p>
  </div>
  <pdx-bottom-nav :items="navItems" :active-key="active" @pdx-select="onNavSelect"></pdx-bottom-nav>
</div>
```

```js
const navItems = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'search', label: 'Search', icon: 'search' },
  { key: 'add', label: 'Create', icon: 'plus-circle' },
  { key: 'messages', label: 'Messages', icon: 'message-circle' },
  { key: 'profile', label: 'Profile', icon: 'user' },
];

let active = $signal('home');
let navLabel = $signal('Home');

function onNavSelect(e) {
  active = e.detail.key;
  navLabel = e.detail.item.label;
}
```

**With Badges** — Open Messages or Alerts to clear just its unread count. The other badges stay visible.

```html
<div class="phone-frame">
  <div class="phone-content">
    <p class="pdx-ink-muted pdx-txt-small phone-label" id="badge-label">{{ badgeLabel }}</p>
  </div>
  <pdx-bottom-nav :items="badgeItems" :active-key="active" @pdx-select="onBadgeSelect"></pdx-bottom-nav>
</div>
```

```js
import type { BottomNavItem } from '@pdxui/ui/bottom-nav';

let badgeItems = $signal<BottomNavItem[]>([
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'search', label: 'Search', icon: 'search' },
  { key: 'messages', label: 'Messages', icon: 'message-circle', badge: '3', badgeVariant: 'danger' },
  { key: 'notifications', label: 'Alerts', icon: 'bell', badge: '12', badgeVariant: 'primary' },
  { key: 'profile', label: 'Profile', icon: 'user' },
]);

let active = $signal('messages');
let badgeLabel = $signal('Messages');

function onBadgeSelect(e) {
  active = e.detail.key;
  badgeItems = badgeItems.map(item => item.key === active ? { ...item, badge: '' } : item);
  badgeLabel = e.detail.item.label;
}
```

