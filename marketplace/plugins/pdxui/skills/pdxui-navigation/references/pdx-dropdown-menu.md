### `<pdx-dropdown-menu>`

A button that opens an action menu.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `items` | — | T[] | `[]` | The data items to render. |
| `label` | `label` | string | `''` | Visible label text. |
| `variant` | `variant` | string | `'outline'` | Visual variant. |
| `size` | `size` | string | `'sm'` | Size of the control (e.g. sm, md, lg). |
| `icon` | `icon` | string | `''` | Icon to display. |
| `placement` | `placement` | string | `'bottom-start'` | Position relative to the anchor element. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `minWidth` | `minwidth` | number | `200` | Minimum width of the menu panel. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `show()` | Shows it. |
| `close()` | Closes it. |
| `toggle()` | Toggles it open/closed. |
| `isOpen` _(read-only)_ | Read-only, via a ref: `el.isOpen`. |

**Events:** `open-change` → `detail: { value: boolean }` — The menu opened (`true`) or closed (`false`): its open state, read-only (#288). The parent never writes it, so it is not a model, and `::open` on it is an error.; `pdx-check` → `detail: { key: string; checked: boolean; radioGroup?: string; item: MenuItem }` — A checkbox or radio entry changed: the menu's own event, re-dispatched on this element.; `pdx-select` → `detail: { key: string; item: MenuItem }` — An entry was chosen: the menu's own event, re-dispatched on this element.

**Renders:** roles `button`

**Slot:** `trigger` — The menu button, when it is not this component's own: an avatar, a chip. The element placed here gets `aria-haspopup`, `aria-expanded`, `aria-controls` while open, an `id` when it has none (the open menu is `aria-labelledby` it), the keys (click, ArrowDown/ArrowUp, and Enter/Space when it is not a native button) and the focus back on close. Unwired, it loses them. `label`, `icon`, `variant` and `size` are for the built-in button, and are ignored with it.; `item` — Renders one menu entry: a snippet `item(item)`.

**States:** `:state(open)` — Matched with `:state(open)`.

**Parts:** `[data-part="trigger"]` — The element reached as `[data-part="trigger"]`.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Items with icons and shortcuts; a divider separates the destructive action.

```html
<div class="demo-stack">
  <pdx-dropdown-menu label="Actions" :items="basicItems" @pdx-select="onSelect"></pdx-dropdown-menu>
  <span class="pdx-txt-small pdx-ink-muted">Last selected: <strong>{{ lastSelect }}</strong></span>
</div>
```

```js
import { basicItems } from './data.pdx';
import { useDropdownMenuLog } from './state.pdx';

// The custom-trigger section shows the same line (state.pdx.ts).
const dropdownMenuLog = useDropdownMenuLog();
const lastSelect = $derived(dropdownMenuLog.lastSelect());
function onSelect(e) { dropdownMenuLog.onSelect(e); }
```

**Variants & placement** — Inherits button `variant`/`size`; `placement` controls where it opens.

```html
<div class="demo-row">
  <pdx-dropdown-menu label="Primary" variant="primary" :items="basicItems"></pdx-dropdown-menu>
  <pdx-dropdown-menu label="Ghost" variant="ghost" :items="basicItems"></pdx-dropdown-menu>
  <pdx-dropdown-menu label="Icon" icon="menu" :items="basicItems"></pdx-dropdown-menu>
  <pdx-dropdown-menu label="Open up" placement="top-start" :items="basicItems"></pdx-dropdown-menu>
</div>
```

```js
import { basicItems } from './data.pdx';
```

**Checkbox & radio items** — `type: 'checkbox'` renders a checkbox item; `type: 'radio'` with a shared `radioGroup` makes a single-choice group. `checked` is the initial state. Toggling one emits `pdx-check` with the item and keeps the menu open.

```html
<div class="demo-stack">
  <pdx-dropdown-menu label="View options" :items="optionItems" @pdx-check="onCheck"></pdx-dropdown-menu>
  <span class="pdx-txt-small pdx-ink-muted">Last toggle: <strong>{{ lastCheck }}</strong></span>
</div>
```

```js
let lastCheck = $signal('—');

const optionItems = [
  { key: 'grid', label: 'Grid view', type: 'radio', radioGroup: 'view', checked: true },
  { key: 'list', label: 'List view', type: 'radio', radioGroup: 'view' },
  { key: 'd1', label: '', type: 'separator' },
  { key: 'compact', label: 'Compact rows', type: 'checkbox', checked: false },
  { key: 'lines', label: 'Show grid lines', type: 'checkbox', checked: true },
];

function onCheck(e) { lastCheck = e.detail ? (e.detail.key + ' → ' + e.detail.checked) : '—'; }
```

**Submenus & disabled** — `type: 'submenu'` with `children` opens a nested menu on hover or →; ← closes it and returns to its item. A `disabled` dropdown cannot be opened.

```html
<div class="demo-row">
  <pdx-dropdown-menu label="Insert" :items="insertItems"></pdx-dropdown-menu>
  <pdx-dropdown-menu label="Disabled" disabled :items="basicItems"></pdx-dropdown-menu>
</div>
```

```js
import { basicItems } from './data.pdx';

const insertItems = [
  { key: 'image', label: 'Image' },
  { key: 'table', label: 'Table' },
  { key: 'd1', label: '', type: 'separator' },
  { key: 'shapes', label: 'Shapes', type: 'submenu', children: [
    { key: 'rect', label: 'Rectangle' },
    { key: 'circle', label: 'Circle' },
    { key: 'triangle', label: 'Triangle' },
  ] },
];
```

**Custom trigger** — An element in `slot="trigger"` is the menu button: an avatar, a chip. The dropdown gives it `aria-haspopup`, `aria-expanded`, the keys and the focus back on close. An element that is not a `<button>` also gets `role="button"`, a tab stop, and Enter / Space.

```html
<div class="demo-row">
  <pdx-dropdown-menu :items="accountItems" placement="bottom-end" @pdx-select="onSelect" data-test="dd-avatar">
    <button slot="trigger" class="avatar-trigger" aria-label="Account: Ada Lovelace">
      <pdx-avatar name="Ada Lovelace" size="sm"></pdx-avatar>
    </button>
  </pdx-dropdown-menu>
  <span class="pdx-txt-small pdx-ink-muted">Last selected: <strong>{{ lastSelect }}</strong></span>
</div>
```

```js
import { useDropdownMenuLog } from './state.pdx';

// The basic section shows the same line (state.pdx.ts).
const dropdownMenuLog = useDropdownMenuLog();
const lastSelect = $derived(dropdownMenuLog.lastSelect());
function onSelect(e) { dropdownMenuLog.onSelect(e); }

const accountItems = [
  { key: 'profile', label: 'Profile', icon: 'user' },
  { key: 'settings', label: 'Settings', icon: 'settings' },
  { key: 'd1', label: '', type: 'separator' },
  { key: 'signout', label: 'Sign out', icon: 'log-out' },
];
```

**Keyboard**

```html
<div class="options-table">
  <div class="opt-header"><span>Key</span><span>Action</span></div>
  <div class="opt-row"><span><kbd>Enter</kbd> / <kbd>Space</kbd> / <kbd>↓</kbd></span><span>On the trigger: open, focus the first item</span></div>
  <div class="opt-row"><kbd>↑</kbd><span>On the trigger: open, focus the last item</span></div>
  <div class="opt-row"><span><kbd>↑</kbd> <kbd>↓</kbd> / <kbd>Home</kbd> <kbd>End</kbd></span><span>Move between items (separators are skipped; wraps)</span></div>
  <div class="opt-row"><span><kbd>→</kbd> / <kbd>←</kbd></span><span>Open a submenu on its first item / close it, back to its item</span></div>
  <div class="opt-row"><span><kbd>Enter</kbd> / <kbd>Space</kbd></span><span>Activate the item; a checkbox or radio item toggles and the menu stays open</span></div>
  <div class="opt-row"><kbd>Esc</kbd><span>Close, focus back on the trigger</span></div>
  <div class="opt-row"><kbd>Tab</kbd><span>Close and move on from the trigger</span></div>
</div>
```

