### `<pdx-command>`

A ⌘K command palette.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `placeholder` | `placeholder` | string | `''` | The search input's placeholder. Empty: the command.placeholder component string, «Type a command...». |
| `items` | — | T[] | `[]` | The data items to render. |
| `emptyText` | `emptytext` | string | `''` | The message when nothing matches. Empty: the command.empty component string, «No results found.». |
| `hotkey` | `hotkey` | boolean | `true` | Global keyboard shortcut to open (default: Ctrl+K / Cmd+K) |
| `open` | `open` | boolean | `false` | Whether it is open. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `show()` | Open the palette, clearing the query and highlighting the first command that is not disabled. |
| `close()` | Closes it. |
| `toggle()` | Toggles it open/closed. |
| `isOpen` _(read-only)_ | Read-only, via a ref: `el.isOpen`. |

**Events:** `open-change` → `detail: { value: boolean }` — Fired when the component writes `open`. Does not bubble.; `pdx-select` → `detail: CommandItem` — The chosen item itself, after its own `action` (if any) has run.

**Renders:** roles `combobox` · `dialog` · `group` · `listbox` · `option` · `status`

**Slot:** `item` — Renders one command: a snippet `item(item, index, active)`.

**States:** `:state(open)` — Matched with `:state(open)`.

**Parts:** `[data-part="root"]` — The element reached as `[data-part="root"]`.; `[data-part="backdrop"]` — The element reached as `[data-part="backdrop"]`.; `[data-part="input"]` — The element reached as `[data-part="input"]`.; `[data-part="list"]` — The element reached as `[data-part="list"]`.; `[data-part="group"]` — The element reached as `[data-part="group"]`.; `[data-part="option"]` — The element reached as `[data-part="option"]`.; `[data-part="empty"]` — The element reached as `[data-part="empty"]`.; `[data-part="footer"]` — The element reached as `[data-part="footer"]`.

**Shapes:** `CommandItem { id: string; label: string; group?: string; icon?: string; shortcut?: string; action?: () => void; keywords?: string; disabled?: boolean }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Basic** — Press Ctrl+K (or ⌘+K), or click the button. Type to filter, ↑/↓ to move, Enter to run, Esc to close. Items with a `group` are listed under named groups; "Billing" is `disabled` — listed, skipped by the arrows, never run. A `shortcut` is shown and announced as a key shortcut.

```html
<div class="demo-container">
  <button class="pdx-primary" @click="open = true">
    <pdx-icon name="search" size="14"></pdx-icon> Open command palette
  </button>
  <span class="run-note pdx-txt-small pdx-ink-muted">Last run: <strong>{{ lastRun }}</strong></span>
  <pdx-command
    ::open="open"
    :items="commandItems"
    placeholder="Search commands…"
    @pdx-select="onSelect">
  </pdx-command>
</div>
```

```js
let open = $signal(false);
let lastRun = $signal('—');

const commandItems = [
  { id: 'dashboard', label: 'Go to Dashboard', group: 'Navigate', icon: 'home' },
  { id: 'analytics', label: 'Open Analytics', group: 'Navigate', icon: 'bar-chart' },
  { id: 'team', label: 'Manage Team', group: 'Navigate', icon: 'users' },
  { id: 'search', label: 'Search Projects', group: 'Navigate', icon: 'search', shortcut: 'Ctrl P' },
  { id: 'profile', label: 'View Profile', group: 'Account', icon: 'user' },
  { id: 'notifications', label: 'Notifications', group: 'Account', icon: 'bell', shortcut: 'Ctrl Shift N' },
  { id: 'settings', label: 'Settings', group: 'Account', icon: 'settings', shortcut: 'Ctrl ,' },
  { id: 'billing', label: 'Billing (admins only)', group: 'Account', icon: 'credit-card', disabled: true },
];

function onSelect(e) {
  lastRun = (e.detail && e.detail.label) || '—';
}
```

**Custom Item and Empty Text** — The `item` snippet, `item(item, index, active)`, draws each command; the option around it keeps its role, id and highlight. `empty-text` replaces "No results found." — type something no file matches. This one sets `:hotkey="false"`, so Ctrl+K stays with the palette above.

```html
<div class="demo-container">
  <button class="pdx-outline" @click="filesOpen = true">Find a file</button>
  <span class="run-note pdx-txt-small pdx-ink-muted">Opened: <strong>{{ lastFile }}</strong></span>
  <pdx-command
    ::open="filesOpen"
    :items="fileItems"
    :hotkey="false"
    placeholder="Find a file…"
    empty-text="No file with that name — check the spelling."
    @pdx-select="onFile">
    @snippet item(item, _index, active) {
      <span class="file-row"><strong>{{ item.label }}</strong><span class="pdx-txt-small pdx-ink-muted">{{ item.keywords }}</span></span>
    }
  </pdx-command>
</div>
```

```js
let filesOpen = $signal(false);
let lastFile = $signal('—');

const fileItems = [
  { id: 'readme', label: 'README.md', keywords: 'docs · 2 KB' },
  { id: 'app', label: 'app.pdx', keywords: 'src · 5 KB' },
  { id: 'theme', label: 'theme.css', keywords: 'styles · 9 KB' },
];

function onFile(e) {
  lastFile = (e.detail && e.detail.label) || '—';
}
```

