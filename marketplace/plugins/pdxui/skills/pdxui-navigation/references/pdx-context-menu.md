### `<pdx-context-menu>`

A right-click menu.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `items` | — | T[] | `[]` | Menu items (static array or function returning items) |
| `disabled` | `disabled` | boolean | `false` | Disabled — prevents context menu from opening |
| `minWidth` | `minwidth` | number | `180` | Min width of the menu panel |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `show(clientX?, clientY?)` | Shows it. |
| `close()` | Closes it. |
| `toggle(clientX?, clientY?)` | Toggles it open/closed. |
| `isOpen` _(read-only)_ | Read-only, via a ref: `el.isOpen`. |

**Events:** `open-change` → `detail: { value: boolean }` — The menu opened (`true`) or closed (`false`): its open state, read-only (#288). The parent never writes it, so it is not a model, and `::open` on it is an error.; `pdx-select` → `detail: { key: string; item: MenuItem }` — An entry was chosen.

**Renders:** roles `menu` · `menuitem` · `menuitemcheckbox` · `menuitemradio` · `presentation` · `separator`

**Slot:** `item` — Renders one menu entry: a snippet `item(item)`.

**States:** `:state(open)` — Matched with `:state(open)`.

**Parts:** `[data-part="root"]` — The element reached as `[data-part="root"]`.; `[data-part="item"]` — The element reached as `[data-part="item"]`.; `[data-part="separator"]` — The element reached as `[data-part="separator"]`.; `[data-part="label"]` — The element reached as `[data-part="label"]`.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Right-Click Area** — Right-click (or long-press on touch) anywhere in the box below — or Tab to it and press Shift+F10 or the menu key.

```html
<pdx-context-menu :items="menuItems" @pdx-select="onSelect">
  <div class="ctx-target" tabindex="0" role="group" aria-label="Document area">
    <p class="pdx-ink-muted">Right-click here for context menu</p>
  </div>
</pdx-context-menu>
<div class="event-log pdx-txt-mono pdx-txt-small" id="ctx-log">{{ ctxLog }}</div>
```

```js
import { useContextMenuLog } from './state.pdx';

// Both menus on the page write to this line (state.pdx.ts).
const contextMenuLog = useContextMenuLog();
const ctxLog = $derived(contextMenuLog.ctxLog());
function onSelect(e) { contextMenuLog.onSelect(e); }

const menuItems = [
  { key: 'cut', label: 'Cut', icon: 'scissors', shortcut: 'Ctrl+X' },
  { key: 'copy', label: 'Copy', icon: 'copy', shortcut: 'Ctrl+C' },
  { key: 'paste', label: 'Paste', icon: 'clipboard', shortcut: 'Ctrl+V' },
  { key: 'sep1', type: 'separator' },
  { key: 'select-all', label: 'Select All', shortcut: 'Ctrl+A' },
  { key: 'sep2', type: 'separator' },
  { key: 'delete', label: 'Delete', icon: 'trash', shortcut: 'Del', danger: true },
];
```

**With Disabled Items**

```html
<pdx-context-menu :items="disabledItems" @pdx-select="onSelect">
  <div class="ctx-target ctx-target-sm" tabindex="0" role="group" aria-label="Area with disabled items">
    <p class="pdx-ink-muted">Right-click — some items disabled</p>
  </div>
</pdx-context-menu>
```

```js
import { useContextMenuLog } from './state.pdx';

const contextMenuLog = useContextMenuLog();
function onSelect(e) { contextMenuLog.onSelect(e); }

const disabledItems = [
  { key: 'undo', label: 'Undo', icon: 'undo', shortcut: 'Ctrl+Z', disabled: true },
  { key: 'redo', label: 'Redo', icon: 'redo', shortcut: 'Ctrl+Y', disabled: true },
  { key: 'sep', type: 'separator' },
  { key: 'save', label: 'Save', icon: 'save', shortcut: 'Ctrl+S' },
  { key: 'export', label: 'Export', icon: 'download' },
];
```

