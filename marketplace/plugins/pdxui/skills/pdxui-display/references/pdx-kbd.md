### `<pdx-kbd>`

Render keyboard keys and shortcuts.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `keys` | `keys` | string | `''` | The key combination to render (e.g. 'Ctrl+K'). |
| `symbols` | `symbols` | boolean | `false` | Show modifier symbols (⌘⌥⌃⇧) instead of text. Default: false. |
| `size` | `size` | 'md' \| 'sm' \| 'lg' | `'md'` | sm, md (the default) or lg. |

**States:** `:state(symbols)` — `symbols` is set: modifiers drawn as symbols, with no separator between keys.

**Parts:** `[data-part="root"]` — The combination (`<kbd class="pdx-kbd-combo">`) around its keys.

**Tokens:** `--pdx-kbd-separator`. Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Single Keys**

```html
<div class="demo-row">
  <pdx-kbd keys="Enter"></pdx-kbd>
  <pdx-kbd keys="Esc"></pdx-kbd>
  <pdx-kbd keys="Tab"></pdx-kbd>
  <pdx-kbd keys="Space"></pdx-kbd>
  <pdx-kbd keys="Delete"></pdx-kbd>
</div>
```

**Key Combinations** — `+` separated modifier combinations.

```html
<div class="shortcut-list">
  <div class="shortcut-row"><pdx-kbd keys="Ctrl+C"></pdx-kbd><span class="pdx-txt-small pdx-ink-muted">Copy</span></div>
  <div class="shortcut-row"><pdx-kbd keys="Ctrl+V"></pdx-kbd><span class="pdx-txt-small pdx-ink-muted">Paste</span></div>
  <div class="shortcut-row"><pdx-kbd keys="Ctrl+Shift+P"></pdx-kbd><span class="pdx-txt-small pdx-ink-muted">Command Palette</span></div>
  <div class="shortcut-row"><pdx-kbd keys="Alt+F4"></pdx-kbd><span class="pdx-txt-small pdx-ink-muted">Close Window</span></div>
  <div class="shortcut-row">
    <span><pdx-kbd keys="Ctrl+K"></pdx-kbd> then <pdx-kbd keys="Ctrl+S"></pdx-kbd></span>
    <span class="pdx-txt-small pdx-ink-muted">Save All (sequential)</span>
  </div>
</div>
```

**Modifier Symbols** — `symbols` prop replaces modifier names with symbols: Cmd→⌘, Alt→⌥, Ctrl→⌃, Shift→⇧.

```html
<div class="shortcut-list">
  <div class="shortcut-row"><pdx-kbd keys="Cmd+C" symbols></pdx-kbd><span class="pdx-txt-small pdx-ink-muted">Copy (macOS)</span></div>
  <div class="shortcut-row"><pdx-kbd keys="Cmd+Shift+P" symbols></pdx-kbd><span class="pdx-txt-small pdx-ink-muted">Command Palette</span></div>
  <div class="shortcut-row"><pdx-kbd keys="Ctrl+Alt+Delete" symbols></pdx-kbd><span class="pdx-txt-small pdx-ink-muted">Task Manager</span></div>
  <div class="shortcut-row"><pdx-kbd keys="Cmd+Option+Esc" symbols></pdx-kbd><span class="pdx-txt-small pdx-ink-muted">Force Quit</span></div>
</div>
<p class="pdx-txt-small pdx-ink-muted" style="margin-top:var(--pdx-space-sm)">Comparison: text vs symbols</p>
<div class="demo-row">
  <pdx-kbd keys="Cmd+Shift+F"></pdx-kbd>
  <span class="pdx-txt-small pdx-ink-muted">→</span>
  <pdx-kbd keys="Cmd+Shift+F" symbols></pdx-kbd>
</div>
```

**CSS Only** — `.pdx-kbd` class on `<kbd>` elements.

```html
<div class="demo-row">
  <kbd class="pdx-kbd">Ctrl</kbd>
  <kbd class="pdx-kbd">Alt</kbd>
  <kbd class="pdx-kbd">Del</kbd>
</div>
<div class="demo-row">
  <span class="pdx-kbd-combo">
    <kbd class="pdx-kbd">⌘</kbd>
    <kbd class="pdx-kbd">⇧</kbd>
    <kbd class="pdx-kbd">F</kbd>
  </span>
</div>
```

**Inline with Text**

```html
<p class="pdx-txt-body">Press <pdx-kbd keys="Ctrl+S"></pdx-kbd> to save, or <pdx-kbd keys="Ctrl+Z"></pdx-kbd> to undo.</p>
<p class="pdx-txt-body">Use <pdx-kbd keys="Tab"></pdx-kbd> to navigate and <pdx-kbd keys="Enter"></pdx-kbd> to confirm.</p>
```

**Composition**

```html
<div class="comp-card" style="max-width:360px">
  <h3 class="pdx-txt-subheading">Shortcut Reference</h3>
  <div class="ref-list">
    <div class="ref-row"><span class="pdx-txt-small">New File</span><pdx-kbd keys="Ctrl+N"></pdx-kbd></div>
    <div class="ref-row"><span class="pdx-txt-small">Open File</span><pdx-kbd keys="Ctrl+O"></pdx-kbd></div>
    <div class="ref-row"><span class="pdx-txt-small">Save</span><pdx-kbd keys="Ctrl+S"></pdx-kbd></div>
    <div class="ref-row"><span class="pdx-txt-small">Find</span><pdx-kbd keys="Ctrl+F"></pdx-kbd></div>
    <div class="ref-row"><span class="pdx-txt-small">Replace</span><pdx-kbd keys="Ctrl+H"></pdx-kbd></div>
    <div class="ref-row"><span class="pdx-txt-small">Terminal</span><pdx-kbd keys="Ctrl+~"></pdx-kbd></div>
  </div>
</div>
```

