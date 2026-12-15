### `<pdx-menu>`

A list of actions.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `items` | — | T[] | `[]` | Menu items (data-driven) |
| `minWidth` | `minwidth` | number | `180` | Minimum width |
| `menuId` | `menuid` | string | `''` | The id of the element that is `role="menu"`, for a trigger's `aria-controls`. |
| `labelledBy` | `labelledby` | string | `''` | The id of the element that names the menu, set as the `role="menu"` element's `aria-labelledby`: the trigger that opens it (WAI-ARIA APG, menu button). A submenu is named by its own entry (#1920). |
| `menuClass` | `menuclass` | string | `''` | Classes added to the element that is `role="menu"`: the dropdown's panel is that element, and `.pdx-dropdown-menu-panel` is what apps and the certification select it by. |
| `renderItem` | — | ((...args: unknown[]) => unknown) \| null | `null` | Draws one entry, as the `item` slot does: `({ item, key, type }) => Node`. For a menu built from script — `pdx-dropdown-menu` hands its own `item` slot on through it. |
| `open` | `open` | boolean | `false` | Whether it is open. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `show()` | Shows it. |
| `close()` | Close the submenu and the menu. |
| `toggle()` | Toggles it open/closed. |
| `isOpen` _(read-only)_ | Read-only, via a ref: `el.isOpen`. |
| `closeSubmenu()` | Close only the open submenu, leaving the menu itself open. |

**Events:** `open-change` → `detail: { value: boolean }` — Fired when the component writes `open`. Does not bubble.; `pdx-check` → `detail: { key: string; checked: boolean; radioGroup?: string; item: MenuItem }` — Fired on `pdx-check`.; `pdx-select` → `detail: { key: string; item: MenuItem }` — Fired when an item is selected.

**Renders:** roles `menu` · `menuitem` · `menuitemcheckbox` · `menuitemradio` · `presentation` · `separator`

**Slot:** `item` — Renders one menu entry: a snippet `item(item)`.

**States:** `:state(open)` — Matched with `:state(open)`.

**Parts:** `[data-part="root"]` — The element reached as `[data-part="root"]`.; `[data-part="item"]` — The element reached as `[data-part="item"]`.; `[data-part="separator"]` — The element reached as `[data-part="separator"]`.; `[data-part="label"]` — The element reached as `[data-part="label"]`.

**Shapes:** `MenuItem { key: string; label: string; type?: 'item' | 'checkbox' | 'radio' | 'separator' | 'label' | 'submenu'; icon?: string; shortcut?: string; disabled?: boolean; danger?: boolean; checked?: boolean; radioGroup?: string; children?: MenuItem[]; className?: string; lang?: string }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Arrow keys move between items, Enter or Space activates, typing jumps to an item.

```html
<div class="demo-row">
  <div class="menu-demo">
    <button class="pdx-outline" size="sm" :aria-expanded="shown === 'basic' ? 'true' : 'false'" @click="show('basic')">File</button>
    <pdx-menu :open="shown === 'basic'" :items="fileItems" @pdx-select="onSelect" @open-change="if ($event.detail.value) return; hide($event)"></pdx-menu>
  </div>
  <span class="event-log pdx-txt-mono pdx-txt-small" id="menu-event-log">{{ menuLog }}</span>
</div>
```

```js
import { useMenuDemo } from './state.pdx';

// One menu open at a time across the sections, and the line every menu writes (state.pdx.ts).
const menuDemo = useMenuDemo();
const shown = $derived(menuDemo.shown());
const menuLog = $derived(menuDemo.menuLog());
function show(key) { menuDemo.show(key); }
function hide(e) { menuDemo.hide(e); }
function onSelect(e) { menuDemo.onSelect(e); }

const fileItems = [
  { key: 'new', label: 'New File' },
  { key: 'open', label: 'Open...' },
  { key: 'save', label: 'Save' },
  { key: 'saveas', label: 'Save As...' },
  { key: 'sep1', label: '', type: 'separator' },
  { key: 'exit', label: 'Exit' },
];
```

**Icons & Keyboard Shortcuts** — Items with leading icons and right-aligned shortcut hints.

```html
<div class="demo-row">
  <div class="menu-demo">
    <button class="pdx-outline" size="sm" :aria-expanded="shown === 'actions' ? 'true' : 'false'" @click="show('actions')">Actions</button>
    <pdx-menu :open="shown === 'actions'" :items="actionItems" @pdx-select="onSelect" @open-change="if ($event.detail.value) return; hide($event)"></pdx-menu>
  </div>
</div>
```

```js
import { useMenuDemo } from './state.pdx';

// One menu open at a time across the sections (state.pdx.ts).
const menuDemo = useMenuDemo();
const shown = $derived(menuDemo.shown());
function show(key) { menuDemo.show(key); }
function hide(e) { menuDemo.hide(e); }
function onSelect(e) { menuDemo.onSelect(e); }

const actionItems = [
  { key: 'undo', label: 'Undo', icon: 'undo', shortcut: 'Ctrl+Z' },
  { key: 'redo', label: 'Redo', icon: 'redo', shortcut: 'Ctrl+Y' },
  { key: 'sep1', label: '', type: 'separator' },
  { key: 'find', label: 'Find', icon: 'search', shortcut: 'Ctrl+F' },
  { key: 'replace', label: 'Replace', icon: 'refresh', shortcut: 'Ctrl+H' },
];
```

**Checkbox & Radio Items** — Checkbox items toggle independently. Radio items are mutually exclusive within a group.

```html
<div class="demo-row">
  <div class="menu-demo">
    <button class="pdx-outline" size="sm" :aria-expanded="shown === 'format' ? 'true' : 'false'" @click="show('format')">Format</button>
    <pdx-menu :open="shown === 'format'" :items="formatItems" @open-change="if ($event.detail.value) return; hide($event)"></pdx-menu>
  </div>
  <div class="menu-demo">
    <button class="pdx-outline" size="sm" :aria-expanded="shown === 'size' ? 'true' : 'false'" @click="show('size')">Text size</button>
    <pdx-menu :open="shown === 'size'" :items="sizeItems" @open-change="if ($event.detail.value) return; hide($event)"></pdx-menu>
  </div>
</div>
```

```js
import { useMenuDemo } from './state.pdx';

// One menu open at a time across the sections (state.pdx.ts).
const menuDemo = useMenuDemo();
const shown = $derived(menuDemo.shown());
function show(key) { menuDemo.show(key); }
function hide(e) { menuDemo.hide(e); }

const formatItems = [
  { key: 'bold', label: 'Bold', type: 'checkbox', checked: true },
  { key: 'italic', label: 'Italic', type: 'checkbox', checked: false },
  { key: 'underline', label: 'Underline', type: 'checkbox', checked: false },
  { key: 'strike', label: 'Strikethrough', type: 'checkbox', checked: false },
];

const sizeItems = [
  { key: 'lbl', label: 'Text Size', type: 'label' },
  { key: 'sm', label: 'Small', type: 'radio', radioGroup: 'size', checked: false },
  { key: 'md', label: 'Medium', type: 'radio', radioGroup: 'size', checked: true },
  { key: 'lg', label: 'Large', type: 'radio', radioGroup: 'size', checked: false },
];
```

**Submenus** — Hover or press Arrow Right to open a nested menu. Arrow Left or Escape goes back to its item.

```html
<div class="demo-row">
  <div class="menu-demo">
    <button class="pdx-outline" size="sm" :aria-expanded="shown === 'insert' ? 'true' : 'false'" @click="show('insert')">Insert</button>
    <pdx-menu :open="shown === 'insert'" :items="insertItems" @pdx-select="onSelect" @open-change="if ($event.detail.value) return; hide($event)"></pdx-menu>
  </div>
</div>
```

```js
import { useMenuDemo } from './state.pdx';

// One menu open at a time across the sections (state.pdx.ts).
const menuDemo = useMenuDemo();
const shown = $derived(menuDemo.shown());
function show(key) { menuDemo.show(key); }
function hide(e) { menuDemo.hide(e); }
function onSelect(e) { menuDemo.onSelect(e); }

const insertItems = [
  { key: 'image', label: 'Image' },
  { key: 'table', label: 'Table' },
  { key: 'sep1', label: '', type: 'separator' },
  { key: 'shapes', label: 'Shapes', type: 'submenu', children: [
    { key: 'rect', label: 'Rectangle' },
    { key: 'circle', label: 'Circle' },
    { key: 'triangle', label: 'Triangle' },
  ]},
  { key: 'charts', label: 'Charts', type: 'submenu', children: [
    { key: 'bar', label: 'Bar Chart' },
    { key: 'line', label: 'Line Chart' },
  ]},
];
```

**Danger & Disabled Items** — Destructive actions in red. Disabled items are skipped by the arrow keys.

```html
<div class="demo-row">
  <div class="menu-demo">
    <button class="pdx-outline" size="sm" :aria-expanded="shown === 'more' ? 'true' : 'false'" @click="show('more')">More</button>
    <pdx-menu :open="shown === 'more'" :items="dangerItems" @pdx-select="onSelect" @open-change="if ($event.detail.value) return; hide($event)"></pdx-menu>
  </div>
</div>
```

```js
import { useMenuDemo } from './state.pdx';

// One menu open at a time across the sections (state.pdx.ts).
const menuDemo = useMenuDemo();
const shown = $derived(menuDemo.shown());
function show(key) { menuDemo.show(key); }
function hide(e) { menuDemo.hide(e); }
function onSelect(e) { menuDemo.onSelect(e); }

const dangerItems = [
  { key: 'duplicate', label: 'Duplicate' },
  { key: 'archive', label: 'Archive' },
  { key: 'unavail', label: 'Not available', disabled: true },
  { key: 'sep1', label: '', type: 'separator' },
  { key: 'delete', label: 'Delete', danger: true },
];
```

**Keyboard**

```html
<div class="options-table">
  <table>
    <thead><tr><th>Key</th><th>Action</th></tr></thead>
    <tbody>
      <tr><td><kbd>Arrow Down / Up</kbd></td><td>Next / previous item</td></tr>
      <tr><td><kbd>Arrow Right</kbd></td><td>Open a submenu, on its first item</td></tr>
      <tr><td><kbd>Arrow Left</kbd></td><td>Close the submenu, back to its item</td></tr>
      <tr><td><kbd>Enter / Space</kbd></td><td>Activate item</td></tr>
      <tr><td><kbd>Escape</kbd></td><td>Close the submenu; on the menu, close it (<code>open-change</code>)</td></tr>
      <tr><td><kbd>Home / End</kbd></td><td>First / last item</td></tr>
      <tr><td><kbd>Type character</kbd></td><td>Typeahead search</td></tr>
    </tbody>
  </table>
</div>
```

