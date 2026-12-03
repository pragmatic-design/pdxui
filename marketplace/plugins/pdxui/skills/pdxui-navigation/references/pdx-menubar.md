### `<pdx-menubar>`

A desktop-style menu bar.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `items` | — | unknown[] | `[]` | Top-level menu items |
| `trigger` | `trigger` | string | `'click'` | Open mode: 'click' (default) opens on a click, and then the pointer moves between menus while one is open, as a desktop menubar does; 'hover' opens on mouseenter alone. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `openMenu(key, focus?)` | Open one top-level menu by key, focusing its first item (its last with 'last'). A disabled or unknown key opens nothing. |
| `closeMenu(_resetHasOpened)` | Close the open menu and any submenu under it. The boolean it takes is not read. |

**Events:** `pdx-check` → `detail: { key: string; checked: boolean | undefined; radioGroup?: string; item: MenuItem }` — A checkbox or radio entry was toggled: its `key`, whether it is checked, its radio group.; `pdx-select` → `detail: { key: string; item: MenuItem }` — An entry was chosen: its `key` and its item.

**Renders:** roles `menu` · `menubar` · `menuitem` · `menuitemcheckbox` · `menuitemradio` · `presentation` · `separator`

**States:** `:state(open)` — One of its menus is open.

**Parts:** `[data-part="bar"]` — The `role="menubar"` row of triggers.; `[data-part="trigger"]` — A top-level entry; the one whose menu is open is `aria-expanded="true"`.; `[data-part="panel"]` — The open menu, `role="menu"` (on `<body>`).; `[data-part="item"]` — An entry of the open menu, or of a submenu.; `[data-part="separator"]` — The rule between two groups of entries.; `[data-part="label"]` — A group's label.

**Shapes:** `MenubarItem { key: string; label: string; children?: MenuItem[]; mega?: boolean; megaColumns?: MegaColumn[]; disabled?: boolean }` · `MegaColumn { title: string; items: MenuItem[] }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Click Mode (default)** — A click opens a menu; while one is open, moving onto another item switches to it. Crossing the bar with the pointer opens nothing. Default behavior.

```html
<div class="demo-box">
  <pdx-menubar :items="basicMenubar"></pdx-menubar>
</div>

<h2 class="pdx-txt-heading section-heading" style="margin-top: var(--pdx-space-2xl)">Hover Mode</h2>
<p class="pdx-txt-small pdx-ink-muted">Menus open on hover alone. Set <code>trigger="hover"</code>.</p>

<div class="demo-box">
  <pdx-menubar :items="basicMenubar" trigger="hover"></pdx-menubar>
</div>
```

```js
const basicMenubar = [
  {
    key: 'file', label: 'File',
    children: [
      { key: 'new', label: 'New File' },
      { key: 'open', label: 'Open...' },
      { key: 'save', label: 'Save' },
      { key: 'saveas', label: 'Save As...' },
      { key: 'sep1', label: '', type: 'separator' },
      { key: 'exit', label: 'Exit' },
    ]
  },
  {
    key: 'edit', label: 'Edit',
    children: [
      { key: 'undo', label: 'Undo' },
      { key: 'redo', label: 'Redo' },
      { key: 'sep1', label: '', type: 'separator' },
      { key: 'cut', label: 'Cut' },
      { key: 'copy', label: 'Copy' },
      { key: 'paste', label: 'Paste' },
    ]
  },
  {
    key: 'help', label: 'Help',
    children: [
      { key: 'docs', label: 'Documentation' },
      { key: 'about', label: 'About' },
    ]
  },
];
```

**Full-Featured: Icons, Shortcuts, Checkbox, Radio, Submenus** — Edit menu has icons + shortcuts. View menu has checkbox items. Format has radio groups. Insert has nested submenus.

```html
<div class="demo-box">
  <pdx-menubar :items="fullMenubar" @pdx-select="onSelect" @pdx-check="onCheck"></pdx-menubar>
  <div class="event-log pdx-txt-mono pdx-txt-small" id="menubar-event-log">{{ menubarLog }}</div>
</div>
```

```js
const fullMenubar = [
  {
    key: 'file', label: 'File',
    children: [
      { key: 'new', label: 'New File', icon: 'file', shortcut: 'Ctrl+N' },
      { key: 'open', label: 'Open...', icon: 'folder', shortcut: 'Ctrl+O' },
      { key: 'save', label: 'Save', icon: 'save', shortcut: 'Ctrl+S' },
      { key: 'sep1', label: '', type: 'separator' },
      { key: 'recent', label: 'Recent Files', type: 'submenu', children: [
        { key: 'r1', label: 'project.ts' },
        { key: 'r2', label: 'styles.css' },
        { key: 'r3', label: 'config.json' },
      ]},
      { key: 'sep2', label: '', type: 'separator' },
      { key: 'exit', label: 'Exit' },
    ]
  },
  {
    key: 'edit', label: 'Edit',
    children: [
      { key: 'undo', label: 'Undo', icon: 'undo', shortcut: 'Ctrl+Z' },
      { key: 'redo', label: 'Redo', icon: 'redo', shortcut: 'Ctrl+Y' },
      { key: 'sep1', label: '', type: 'separator' },
      { key: 'cut', label: 'Cut', icon: 'copy', shortcut: 'Ctrl+X' },
      { key: 'copy', label: 'Copy', icon: 'clipboard', shortcut: 'Ctrl+C' },
      { key: 'paste', label: 'Paste', icon: 'clipboard', shortcut: 'Ctrl+V' },
      { key: 'sep2', label: '', type: 'separator' },
      { key: 'find', label: 'Find & Replace', icon: 'search', shortcut: 'Ctrl+H' },
      { key: 'sep3', label: '', type: 'separator' },
      { key: 'selectall', label: 'Select All', shortcut: 'Ctrl+A' },
    ]
  },
  {
    key: 'view', label: 'View',
    children: [
      { key: 'lbl', label: 'Panels', type: 'label' },
      { key: 'sidebar', label: 'Sidebar', type: 'checkbox', checked: true },
      { key: 'minimap', label: 'Minimap', type: 'checkbox', checked: false },
      { key: 'statusbar', label: 'Status Bar', type: 'checkbox', checked: true },
      { key: 'terminal', label: 'Terminal', type: 'checkbox', checked: false },
      { key: 'sep1', label: '', type: 'separator' },
      { key: 'zoom-in', label: 'Zoom In', shortcut: 'Ctrl+=' },
      { key: 'zoom-out', label: 'Zoom Out', shortcut: 'Ctrl+-' },
      { key: 'zoom-reset', label: 'Reset Zoom', shortcut: 'Ctrl+0' },
    ]
  },
  {
    key: 'format', label: 'Format',
    children: [
      { key: 'lbl1', label: 'Style', type: 'label' },
      { key: 'bold', label: 'Bold', type: 'checkbox', checked: false, shortcut: 'Ctrl+B' },
      { key: 'italic', label: 'Italic', type: 'checkbox', checked: false, shortcut: 'Ctrl+I' },
      { key: 'underline', label: 'Underline', type: 'checkbox', checked: false, shortcut: 'Ctrl+U' },
      { key: 'sep1', label: '', type: 'separator' },
      { key: 'lbl2', label: 'Text Size', type: 'label' },
      { key: 'sm', label: 'Small', type: 'radio', radioGroup: 'size' },
      { key: 'md', label: 'Medium', type: 'radio', radioGroup: 'size', checked: true },
      { key: 'lg', label: 'Large', type: 'radio', radioGroup: 'size' },
    ]
  },
  {
    key: 'insert', label: 'Insert',
    children: [
      { key: 'image', label: 'Image' },
      { key: 'table', label: 'Table' },
      { key: 'link', label: 'Link', shortcut: 'Ctrl+K' },
      { key: 'sep1', label: '', type: 'separator' },
      { key: 'shapes', label: 'Shapes', type: 'submenu', children: [
        { key: 'rect', label: 'Rectangle' },
        { key: 'circle', label: 'Circle' },
        { key: 'triangle', label: 'Triangle' },
        { key: 'line', label: 'Line' },
        { key: 'arrow', label: 'Arrow' },
      ]},
      { key: 'charts', label: 'Charts', type: 'submenu', children: [
        { key: 'bar', label: 'Bar Chart' },
        { key: 'line-chart', label: 'Line Chart' },
        { key: 'pie', label: 'Pie Chart' },
        { key: 'scatter', label: 'Scatter Plot' },
      ]},
      { key: 'sep2', label: '', type: 'separator' },
      { key: 'delete', label: 'Delete Selection', danger: true },
    ]
  },
];

let menubarLog = $signal('Click a menu item...');

function onSelect(e) {
  menubarLog = 'pdx-select: ' + e.detail.key;
}

function onCheck(e) {
  menubarLog = 'pdx-check: ' + e.detail.key + ' = ' + e.detail.checked;
}
```

**Mega Menu** — The "Products" menu opens a wide multi-column panel instead of a dropdown list. Ideal for site navigation headers.

```html
<div class="demo-box">
  <pdx-menubar :items="megaMenubar"></pdx-menubar>
</div>
```

```js
const megaMenubar = [
  {
    key: 'home', label: 'Home',
    children: [
      { key: 'dashboard', label: 'Dashboard' },
      { key: 'feed', label: 'Activity Feed' },
    ]
  },
  {
    key: 'products', label: 'Products', mega: true,
    megaColumns: [
      {
        title: 'Development',
        items: [
          { key: 'ide', label: 'Code Editor' },
          { key: 'debug', label: 'Debugger' },
          { key: 'git', label: 'Version Control' },
          { key: 'ci', label: 'CI/CD Pipeline' },
        ]
      },
      {
        title: 'Design',
        items: [
          { key: 'figma', label: 'UI Designer' },
          { key: 'proto', label: 'Prototyping' },
          { key: 'assets', label: 'Asset Library' },
          { key: 'tokens', label: 'Design Tokens' },
        ]
      },
      {
        title: 'Infrastructure',
        items: [
          { key: 'cloud', label: 'Cloud Hosting' },
          { key: 'db', label: 'Databases' },
          { key: 'monitor', label: 'Monitoring' },
          { key: 'logs', label: 'Log Analytics' },
        ]
      },
      {
        title: 'Enterprise',
        items: [
          { key: 'sso', label: 'Single Sign-On' },
          { key: 'audit', label: 'Audit Logs' },
          { key: 'compliance', label: 'Compliance' },
          { key: 'support', label: 'Priority Support' },
        ]
      },
    ]
  },
  {
    key: 'solutions', label: 'Solutions', mega: true,
    megaColumns: [
      {
        title: 'By Industry',
        items: [
          { key: 'fintech', label: 'Fintech' },
          { key: 'health', label: 'Healthcare' },
          { key: 'edu', label: 'Education' },
        ]
      },
      {
        title: 'By Team Size',
        items: [
          { key: 'startup', label: 'Startups' },
          { key: 'smb', label: 'Small Business' },
          { key: 'enterprise', label: 'Enterprise' },
        ]
      },
    ]
  },
  {
    key: 'pricing', label: 'Pricing',
    children: [
      { key: 'free', label: 'Free Tier' },
      { key: 'pro', label: 'Professional' },
      { key: 'enterprise', label: 'Enterprise' },
      { key: 'sep1', label: '', type: 'separator' },
      { key: 'compare', label: 'Compare Plans' },
    ]
  },
];
```

**Disabled Items** — Top-level menu items can be disabled.

```html
<div class="demo-box">
  <pdx-menubar :items="disabledMenubar"></pdx-menubar>
</div>
```

```js
const disabledMenubar = [
  {
    key: 'file', label: 'File',
    children: [
      { key: 'new', label: 'New' },
      { key: 'open', label: 'Open' },
    ]
  },
  { key: 'edit', label: 'Edit (disabled)', disabled: true, children: [] },
  {
    key: 'view', label: 'View',
    children: [
      { key: 'zoom', label: 'Zoom In' },
    ]
  },
];
```

