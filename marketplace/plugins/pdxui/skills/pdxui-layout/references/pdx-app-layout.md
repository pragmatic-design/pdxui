### `<pdx-app-layout>`

App shell: header, left/right sidebars, footer, and everything else as the main area.

**Composition — the part you cannot guess from the props.** Children are placed by `data-region`, and
there are exactly **four** names:

```html
<pdx-app-layout>
  <header data-region="header">…</header>   <!-- gets .pdx-app-header, role=banner        -->
  <nav    data-region="navbar">…</nav>      <!-- the LEFT sidebar; .pdx-app-navbar          -->
  <aside  data-region="aside">…</aside>     <!-- the RIGHT sidebar; .pdx-app-aside          -->
  <footer data-region="footer">…</footer>   <!-- .pdx-app-footer, role=contentinfo          -->
  <div>your page</div>                      <!-- NO data-region → wrapped in <main class="pdx-app-main"> -->
</pdx-app-layout>
```

⚠️ **There is no `content` region, and no `sidebar`.** The main area is whatever carries no
`data-region` at all; the left sidebar is `navbar`. A child with a `data-region` the layout does not
know gets neither treatment — it is skipped by the four and skipped by the `main` wrap, so it drops
out of the grid: no class, no `grid-area`. In development a console warning names it and lists
the regions; a production build says nothing.

`:class` on a region is safe: the layout adds its class with `classList.add`, so both survive. Each
region is also the part of its name (`[data-part="navbar"]`), and the `<main>` is `[data-part="main"]`.

**Let the layout run its own menu button.** Put a named
`<button type="button" data-navbar-toggle>Menu</button>` inside the header and give the navbar
a unique `id`. The layout wires the first marked button to that ID, handles the click and updates
`aria-expanded` on desktop collapse, mobile dismissal and breakpoint changes. Adding a second
click handler would toggle twice. A local boolean can drift when the backdrop closes the drawer.

**Its states are on the host, not on the navbar.** Style the collapsed rail from
`pdx-app-layout:state(navbar-collapsed) .my-nav-item`, the open mobile drawer from `:state(drawer-open)`;
the old `.pdx-app-navbar-collapsed` class is not written any more.

**Who scrolls: `main.pdx-app-main`, never the window.** The shell is `overflow: hidden` and the main
region is `overflow-y: auto`, so `<html>` and `<body>` do not scroll at all — measured at 800px tall
with 4074px of content: `main` has a `clientHeight` of 748 and a `scrollHeight` of 4074, and the page
`scrollHeight === clientHeight`. Three consequences:

- `pdx-affix` and `pdx-scroll-spy` default to the window, where nothing ever happens here. Give them
  `target=".pdx-app-main"`.
- every `position: sticky` inside the page resolves against that container, not the viewport.
- a test or a script that does `window.scrollTo(...)` moves **nothing**. Set `main.pdx-app-main`
  `scrollTop` instead.

Measured by `responsive/tests/integration/ui-components/skill-claims.spec.ts` (case `who-scrolls`),
so the day the shell stops owning the scroll this note fails with it.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `headerHeight` | `headerheight` | string | `'52px'` | Header height (CSS value). Empty = no header. |
| `footerHeight` | `footerheight` | string | `''` | Footer height (CSS value). Empty = no footer. |
| `navbarWidth` | `navbarwidth` | string | `'260px'` | Navbar (left sidebar) width (CSS value) |
| `navbarCollapsedWidth` | `navbarcollapsedwidth` | string | `'60px'` | Navbar collapsed width for mini mode. A non-zero rail keeps icon-only nav visible when collapsed (set to '0px' explicitly for a fully-hidden navbar). |
| `navbarBreakpoint` | `navbarbreakpoint` | number | `768` | Breakpoint (px) below which navbar auto-collapses to overlay |
| `asideWidth` | `asidewidth` | string | `''` | Aside (right sidebar) width. Empty = no aside. |
| `navbarFullHeight` | `navbarfullheight` | boolean | `false` | Full-height navbar: the left sidebar spans header+main+footer (logo lives in the navbar), and the header only sits above main. Default false = header spans full width. |
| `withBorder` | `withborder` | boolean | `true` | Show border between regions |
| `transitionDuration` | `transitionduration` | number | `200` | Transition duration (ms) |
| `navbarCollapsed` | `navbarcollapsed` | boolean | `false` | Navbar collapsed state |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `toggleNavbar()` | Open or close the navbar: the mobile drawer under the breakpoint, the `navbar-collapsed` prop above it. |
| `openNavbar()` | Open the navbar, on either side of the breakpoint. |
| `closeNavbar()` | Close the navbar, on either side of the breakpoint. |

**Events:** `navbar-collapsed-change` → `detail: { value: boolean }` — Fired when the component writes `navbarCollapsed`. Does not bubble.

**Renders:** roles `banner` · `complementary` · `contentinfo` · `navigation`

**States:** `:state(bordered)` — `withBorder` is set: a line between the regions.; `:state(drawer)` — Below `navbarBreakpoint`: the navbar is an overlay drawer, off screen until opened.; `:state(drawer-open)` — The drawer is open, with its backdrop.; `:state(navbar-collapsed)` — Above the breakpoint, the navbar is collapsed to its rail.; `:state(navbar-gone)` — Collapsed to a `0px` rail: the navbar takes no width at all.

**Parts:** `[data-part="header"]` — The app's `data-region="header"` element (`.pdx-app-header`, `role="banner"`).; `[data-part="navbar"]` — The app's `data-region="navbar"` element (`.pdx-app-navbar`, `role="navigation"`).; `[data-part="aside"]` — The app's `data-region="aside"` element (`.pdx-app-aside`, `role="complementary"`).; `[data-part="main"]` — The `<main class="pdx-app-main">` it wraps everything without a region in; the element that scrolls.; `[data-part="footer"]` — The app's `data-region="footer"` element (`.pdx-app-footer`, `role="contentinfo"`).; `[data-part="overlay"]` — The backdrop behind the open drawer, below the breakpoint.

**Tokens:** `--pdx-app-layout-bg`. Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Full Layout** — Mark the header button with `data-navbar-toggle`. It opens the drawer on a phone and collapses the navigation to an icon rail on a wide screen. The layout keeps the button’s expanded state in sync, even when you close the drawer from the backdrop.

```html
<div class="demo-shell">
  <pdx-app-layout headerheight="44px" navbarwidth="160px" asidewidth="120px" footerheight="36px">
    <div data-region="header" class="shell-header">
      <button type="button" class="shell-hamburger" aria-label="Toggle navigation" data-navbar-toggle><pdx-icon name="menu" size="14"></pdx-icon></button>
      <pdx-icon name="package" size="16"></pdx-icon>
      <strong>My App</strong>
    </div>
    <div data-region="navbar" class="shell-nav" id="demo-nav-1">
      <button type="button" class="shell-nav-item" :aria-current="page === 'Dashboard' ? 'page' : null" @click="page = 'Dashboard'"><pdx-icon name="home" size="14"></pdx-icon> Dashboard</button>
      <button type="button" class="shell-nav-item" :aria-current="page === 'Users' ? 'page' : null" @click="page = 'Users'"><pdx-icon name="users" size="14"></pdx-icon> Users</button>
      <button type="button" class="shell-nav-item" :aria-current="page === 'Settings' ? 'page' : null" @click="page = 'Settings'"><pdx-icon name="settings" size="14"></pdx-icon> Settings</button>
    </div>
    <div class="shell-main">
      <h3>{{ page }}</h3>
      <p class="pdx-txt-small pdx-ink-muted">This is the primary content area. It takes up the remaining space.</p>
    </div>
    <div data-region="aside" class="shell-aside">
      <strong class="pdx-txt-small">Details</strong>
      <p class="pdx-txt-small pdx-ink-muted">Right panel info</p>
    </div>
    <div data-region="footer" class="shell-footer">
      <span class="pdx-txt-small pdx-ink-muted">Footer content</span>
    </div>
  </pdx-app-layout>
</div>
```

```js
let page = $signal('Dashboard');
```

**Header + Navbar Only** — Most common pattern. No aside, no footer.

```html
<div class="demo-shell">
  <pdx-app-layout headerheight="44px" navbarwidth="200px">
    <div data-region="header" class="shell-header">
      <pdx-icon name="package" size="16"></pdx-icon>
      <strong>Dashboard</strong>
      <span class="shell-spacer"></span>
      <pdx-icon name="bell" size="16"></pdx-icon>
      <pdx-icon name="user" size="16"></pdx-icon>
    </div>
    <div data-region="navbar" class="shell-nav">
      <button type="button" class="shell-nav-item" :aria-current="page2 === 'Overview' ? 'page' : null" @click="page2 = 'Overview'"><pdx-icon name="home" size="14"></pdx-icon> Overview</button>
      <button type="button" class="shell-nav-item" :aria-current="page2 === 'Analytics' ? 'page' : null" @click="page2 = 'Analytics'"><pdx-icon name="bar-chart" size="14"></pdx-icon> Analytics</button>
      <button type="button" class="shell-nav-item" :aria-current="page2 === 'Projects' ? 'page' : null" @click="page2 = 'Projects'"><pdx-icon name="folder" size="14"></pdx-icon> Projects</button>
      <button type="button" class="shell-nav-item" :aria-current="page2 === 'Team' ? 'page' : null" @click="page2 = 'Team'"><pdx-icon name="users" size="14"></pdx-icon> Team</button>
      <button type="button" class="shell-nav-item" :aria-current="page2 === 'Settings' ? 'page' : null" @click="page2 = 'Settings'"><pdx-icon name="settings" size="14"></pdx-icon> Settings</button>
    </div>
    <div class="shell-main">
      <h3>{{ page2 }}</h3>
      <p class="pdx-txt-small pdx-ink-muted">Welcome back. Here's your dashboard.</p>
    </div>
  </pdx-app-layout>
</div>
```

```js
let page2 = $signal('Overview');
```

**Without Border** — No borders between regions.

```html
<div class="demo-shell">
  <pdx-app-layout headerheight="44px" navbarwidth="180px" :withBorder="false">
    <div data-region="header" class="shell-header" style="background:var(--pdx-color-primary);color:var(--pdx-color-primary-text)">
      <strong>Branded App</strong>
    </div>
    <div data-region="navbar" class="shell-nav">
      <button type="button" class="shell-nav-item" :aria-current="page3 === 'Home' ? 'page' : null" @click="page3 = 'Home'">Home</button>
      <button type="button" class="shell-nav-item" :aria-current="page3 === 'About' ? 'page' : null" @click="page3 = 'About'">About</button>
    </div>
    <div class="shell-main">
      <p class="pdx-txt-small pdx-ink-muted">No borders between regions.</p>
    </div>
  </pdx-app-layout>
</div>
```

```js
let page3 = $signal('Home');
```

