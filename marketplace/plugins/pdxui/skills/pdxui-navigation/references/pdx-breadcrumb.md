### `<pdx-breadcrumb>`

Show the path to here.

⚠️ **A crumb with only a `label` is inert.** It renders, it looks right, and clicking it does nothing —
no error, nothing in the console. Give each item one of the two:

```js
// either an href — the component sets it on the <a> and the browser navigates
const crumbs = [{ key: 'home', label: 'Vulcano', href: '/' }, { key: 'plan', label: 'Piano' }];

// or listen for the event, which carries the item
<pdx-breadcrumb :items="crumbs" @pdx-select="(e) => go(e.detail.item)"></pdx-breadcrumb>
```

The last crumb is the current page: it renders as a `<span>`, not a link, and needs neither.

**Which one to pick.** With an `href` the crumb is a real `<a>`: middle-click, open in a new tab and
copy-the-address all work, and the browser navigates without you. Without one it is a `<button>` —
focusable and announced correctly, but only your handler moves the app. Prefer `href` for anything
that is a real URL; use the event for a crumb that changes state without a route.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `items` | — | T[] | `[]` | The data items to render. |
| `separator` | `separator` | string | `''` | The separator between items. |
| `maxItems` | `maxitems` | number | `0` | Collapse to this many items with an ellipsis. |

**Events:** `pdx-select` → `detail: { key: string; item: T }` — A crumb was chosen: its `key` and the item.

**Renders:** roles `list`

**Slot:** `item` — Renders one crumb: a snippet `item(item, index, isLast)`.

**Parts:** `[data-part="nav"]` — The `<nav>` that names the trail (`.pdx-breadcrumb`).; `[data-part="list"]` — The `<ol>` of the crumbs.; `[data-part="item"]` — One crumb, an `<li>`; the last is `aria-current="page"` when a snippet draws it.; `[data-part="link"]` — A crumb that leads somewhere: a link with an `href`, a button without one.; `[data-part="current"]` — The page you are on, the last crumb, `aria-current="page"`.; `[data-part="separator"]` — The glyph between two crumbs, hidden from assistive technology.; `[data-part="ellipsis"]` — The button that stands for the crumbs `max-items` collapsed.

**Tokens:** `--pdx-breadcrumb-separator` (default `'/'`). Set one at `:root`, on a subtree, or on the element itself.

**Shapes:** `BreadcrumbItem { key: string; label: string; href?: string; icon?: string }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic**

```html
<div class="demo-row">
  <pdx-breadcrumb :items="basicItems"></pdx-breadcrumb>
</div>
```

```js
const basicItems = [
  { key: 'home', label: 'Home', href: '#' },
  { key: 'products', label: 'Products', href: '#' },
  { key: 'electronics', label: 'Electronics', href: '#' },
  { key: 'phones', label: 'Smartphones' },
];
```

**With Icons**

```html
<div class="demo-row">
  <pdx-breadcrumb :items="iconItems"></pdx-breadcrumb>
</div>
```

```js
const iconItems = [
  { key: 'home', label: 'Home', icon: 'home', href: '#' },
  { key: 'settings', label: 'Settings', icon: 'settings', href: '#' },
  { key: 'profile', label: 'Profile' },
];
```

**Custom Separator**

```html
<div class="demo-stack">
  <pdx-breadcrumb :items="basicItems" separator=">"></pdx-breadcrumb>
  <pdx-breadcrumb :items="basicItems" separator="›"></pdx-breadcrumb>
  <pdx-breadcrumb :items="basicItems" separator="→"></pdx-breadcrumb>
</div>
```

```js
const basicItems = [
  { key: 'home', label: 'Home', href: '#' },
  { key: 'products', label: 'Products', href: '#' },
  { key: 'electronics', label: 'Electronics', href: '#' },
  { key: 'phones', label: 'Smartphones' },
];
```

**Overflow Collapse** — Long paths collapse to ellipsis. Click … to expand.

```html
<div class="demo-row">
  <pdx-breadcrumb :items="longItems" :maxItems="3"></pdx-breadcrumb>
</div>
```

```js
const longItems = [
  { key: 'home', label: 'Home', href: '#' },
  { key: 'docs', label: 'Documentation', href: '#' },
  { key: 'api', label: 'API Reference', href: '#' },
  { key: 'components', label: 'Components', href: '#' },
  { key: 'navigation', label: 'Navigation', href: '#' },
  { key: 'breadcrumb', label: 'Breadcrumb' },
];
```

**Slot Template** — Use the `item` snippet, `item(item, index, isLast)`, to customize how each breadcrumb item is rendered. The snippet draws the crumb only: the separator between two crumbs is the trail's own, here `separator="→"`.

```html
<div class="demo-row">
  <pdx-breadcrumb :items="slotCrumbs" separator="→">
    @snippet item(item, _index, isLast) {
      <span :class="isLast ? 'crumb-custom current' : 'crumb-custom'">{{ item.label }}</span>
    }
  </pdx-breadcrumb>
</div>
```

```js
const slotCrumbs = [
  { key: 'home', label: 'Home', href: '#' },
  { key: 'docs', label: 'Docs', href: '#' },
  { key: 'api', label: 'API Reference' },
];
```

