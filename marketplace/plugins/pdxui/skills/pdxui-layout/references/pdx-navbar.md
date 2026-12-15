### `<pdx-navbar>`

A top navigation bar.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `brand` | `brand` | string | `''` | Brand text |
| `brandIcon` | `brandicon` | string | `''` | Brand icon name |
| `items` | — | unknown[] | `[]` | Navigation items |
| `sticky` | `sticky` | boolean | `false` | Sticky |
| `compact` | `compact` | boolean | `false` | Compact height |
| `label` | `label` | string | `''` | The navigation landmark's name. Empty: the navbar.mainNav component string, «Main navigation». Give each navbar on a page its own: a sub-nav, a footer nav. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `toggleMobile()` | Open or close the mobile menu, moving focus into it when it opens. |

**Events:** `pdx-select` → `detail: { key: string; item: NavbarItem }` — A link was chosen: its `key` and its item.

**Renders:** roles `banner` · `navigation`

**States:** `:state(sticky)` — `sticky` is set: it stays at the top as the page scrolls.; `:state(compact)` — `compact` is set: the shorter bar.; `:state(collapsed)` — Its bar does not fit its width: the links go behind the toggle.; `:state(menu-open)` — The drawer is open.

**Parts:** `[data-part="bar"]` — The row that holds the brand, the toggle, the nav and the actions.; `[data-part="brand"]` — The brand's icon and text.; `[data-part="toggle"]` — The button that opens the drawer while the navbar is collapsed.; `[data-part="nav"]` — The `<nav>` of the links in the bar.; `[data-part="item"]` — A link, in the bar or the drawer; the current one is `aria-current="page"`.; `[data-part="actions"]` — The navbar's children, moved to the end of the bar.; `[data-part="drawer"]` — The `<nav>` of the links shown under the bar while collapsed.

**Shapes:** `NavbarItem { key: string; label: string; href?: string; icon?: string; active?: boolean }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Enterprise Header** — Search, a notification bell with its unread count, and a user menu. The navbar collapses on its own width: narrow the window, or put it in a narrow column, and the links move behind the menu button. Escape closes that menu.

```html
<div class="demo-full">
  <pdx-navbar brand="Enterprise" brandicon="zap" :items="appNavItems" @pdx-select="onNav">
    <!-- Search: expanded text input -->
    <div class="pdx-input-wrap" style="max-width: 220px">
      <pdx-icon name="search" size="16" style="opacity: 0.5; margin-right: 4px"></pdx-icon>
      <input class="pdx-input" type="text" placeholder="Search..." aria-label="Search" style="border: none; background: none; padding: 4px 0" />
    </div>
    <!-- Notifications: the navbar's icon button, its badge over the bell -->
    <button class="pdx-navbar-icon-btn" type="button" aria-label="Notifications, 3 unread">
      <pdx-icon name="bell" size="18"></pdx-icon>
      <span class="pdx-navbar-badge" aria-hidden="true">3</span>
    </button>
    <!-- User menu -->
    <pdx-dropdown-menu :items="userMenuItems" variant="ghost" size="sm" icon="user" label="John Doe">
    </pdx-dropdown-menu>
  </pdx-navbar>
</div>
<div class="event-log pdx-txt-mono pdx-txt-small" id="navbar-log">{{ navbarLog }}</div>
```

```js
import { useNavbarEvents } from './state.pdx';

// The basic section's navbar writes this line too (state.pdx.ts).
const navbarEvents = useNavbarEvents();
const navbarLog = $derived(navbarEvents.navbarLog());
function onNav(e) { navbarEvents.onNav(e); }

const appNavItems = [
  { key: 'dashboard', label: 'Dashboard', active: true },
  { key: 'projects', label: 'Projects' },
  { key: 'reports', label: 'Reports' },
  { key: 'team', label: 'Team' },
];

const userMenuItems = [
  { key: 'profile', label: 'Profile', icon: 'user' },
  { key: 'settings', label: 'Settings', icon: 'settings' },
  { key: 'billing', label: 'Billing', icon: 'tag' },
  { key: 'sep1', label: '', type: 'separator' },
  { key: 'logout', label: 'Sign Out', icon: 'log-out', danger: true },
];
```

**Basic Navbar** — Brand + navigation links only. No actions area.

```html
<div class="demo-full">
  <pdx-navbar brand="Pragmatic" brandicon="package" label="Site" :items="navItems" @pdx-select="onNav"></pdx-navbar>
</div>
```

```js
import { useNavbarEvents } from './state.pdx';

// The enterprise section shows what this navbar selects (state.pdx.ts).
const navbarEvents = useNavbarEvents();
function onNav(e) { navbarEvents.onNav(e); }

const navItems = [
  { key: 'home', label: 'Home', icon: 'home', active: true },
  { key: 'products', label: 'Products' },
  { key: 'pricing', label: 'Pricing' },
  { key: 'docs', label: 'Documentation' },
  { key: 'contact', label: 'Contact' },
];
```

**Nav with Dropdown** — A nav item can trigger a dropdown for sub-pages.

```html
<div class="demo-full">
  <div class="pdx-navbar">
    <div class="pdx-navbar-bar">
      <div class="pdx-navbar-brand">
        <pdx-icon name="globe" size="22"></pdx-icon>
        <strong>SaaS App</strong>
      </div>
      <nav class="pdx-navbar-nav" role="navigation">
        <a class="pdx-navbar-link active" href="#">Home</a>
        <pdx-dropdown-menu label="Products" :items="productSubmenu" variant="ghost" size="sm"></pdx-dropdown-menu>
        <a class="pdx-navbar-link" href="#">Pricing</a>
        <pdx-dropdown-menu label="Resources" :items="resourceSubmenu" variant="ghost" size="sm"></pdx-dropdown-menu>
      </nav>
      <div class="pdx-navbar-spacer"></div>
      <div class="pdx-navbar-actions">
        <a class="pdx-navbar-link" href="#">Sign In</a>
        <button class="pdx-primary" size="sm">Get Started</button>
      </div>
    </div>
  </div>
</div>
```

```js
const productSubmenu = [
  { key: 'analytics', label: 'Analytics', icon: 'trending-up' },
  { key: 'automation', label: 'Automation', icon: 'zap' },
  { key: 'integrations', label: 'Integrations', icon: 'link' },
  { key: 'sep', label: '', type: 'separator' },
  { key: 'enterprise', label: 'Enterprise', icon: 'shield' },
];

const resourceSubmenu = [
  { key: 'docs', label: 'Documentation', icon: 'file-text' },
  { key: 'blog', label: 'Blog', icon: 'edit' },
  { key: 'community', label: 'Community', icon: 'users' },
  { key: 'changelog', label: 'Changelog', icon: 'list' },
];
```

**Compact (48px)** — Denser toolbar for internal tools.

```html
<div class="demo-full">
  <pdx-navbar brand="DevTools" brandicon="terminal" label="Developer tools" :items="simpleNav" compact>
    <button class="pdx-navbar-icon-btn" aria-label="Settings"><pdx-icon name="settings" size="16"></pdx-icon></button>
  </pdx-navbar>
</div>
```

```js
const simpleNav = [
  { key: 'console', label: 'Console', active: true },
  { key: 'sources', label: 'Sources' },
  { key: 'network', label: 'Network' },
  { key: 'perf', label: 'Performance' },
];
```

**Responsive Preview** — Drag the right edge to resize. Below ~500px: hamburger appears, nav links hide, drawer toggles on click.

```html
<div class="responsive-frame" id="resp-frame" :ref="respFrame">
  <div class="resp-navbar-wrap">
    <div class="pdx-navbar-bar">
      <div class="pdx-navbar-brand">
        <pdx-icon name="package" size="20"></pdx-icon>
        <strong>App</strong>
      </div>
      <button class="pdx-navbar-hamburger" id="resp-hamburger" type="button" aria-label="Menu" :ref="respHamburger" style="display: none" @click="toggleResp">
        <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round"><path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/></svg>
      </button>
      <nav class="pdx-navbar-nav" id="resp-nav" :ref="respNav" role="navigation">
        <a class="pdx-navbar-link active" href="#">Dashboard</a>
        <a class="pdx-navbar-link" href="#">Projects</a>
        <a class="pdx-navbar-link" href="#">Team</a>
        <a class="pdx-navbar-link" href="#">Settings</a>
      </nav>
      <div class="pdx-navbar-spacer"></div>
      <div class="pdx-navbar-actions">
        <button class="pdx-navbar-icon-btn" type="button" aria-label="Notifications"><pdx-icon name="bell" size="18"></pdx-icon></button>
        <span class="pdx-navbar-user"><span class="pdx-navbar-user-avatar">A</span></span>
      </div>
    </div>
    <div class="pdx-navbar-drawer" id="resp-drawer" :ref="respDrawer">
      <a class="pdx-navbar-link active" href="#">Dashboard</a>
      <a class="pdx-navbar-link" href="#">Projects</a>
      <a class="pdx-navbar-link" href="#">Team</a>
      <a class="pdx-navbar-link" href="#">Settings</a>
    </div>
  </div>
  <div class="resp-content">
    <p class="pdx-ink-muted pdx-txt-small">Main content area. Drag the right edge of this frame to see responsive behavior.</p>
    <p class="pdx-txt-mono pdx-txt-small" id="resp-width-display">{{ respWidth }}</p>
  </div>
</div>
```

```js
let respFrame = $signal(null);
let respHamburger = $signal(null);
let respNav = $signal(null);
let respDrawer = $signal(null);
let respWidth = $signal('Width: —');

function toggleResp() {
  if (respDrawer) respDrawer.classList.toggle('pdx-navbar-drawer-open');
}

// The frame's width decides hamburger or links. The effect runs again when the refs fill, so it
// attaches once the elements exist, and its cleanup disconnects the observer with the page.
$effect(() => {
  const frame = respFrame;
  const hamburger = respHamburger;
  const nav = respNav;
  if (!frame || !hamburger || !nav) return;
  const observer = new ResizeObserver((entries) => {
    const w = Math.round(entries[0].contentRect.width);
    respWidth = 'Width: ' + w + 'px';
    if (w < 500) {
      hamburger.style.display = 'flex';
      nav.style.display = 'none';
    } else {
      hamburger.style.display = 'none';
      nav.style.display = 'flex';
      if (respDrawer) respDrawer.classList.remove('pdx-navbar-drawer-open');
    }
  });
  observer.observe(frame);
  return () => observer.disconnect();
});
```

