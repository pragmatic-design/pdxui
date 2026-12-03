### `<pdx-toolbar>`

A row of grouped actions.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `compact` | `compact` | boolean | `false` | Compact mode (less padding) |
| `bordered` | `bordered` | boolean | `false` | Show border |
| `vertical` | `vertical` | boolean | `false` | Vertical orientation: ↑/↓ move between the controls instead of ←/→ |
| `label` | `label` | string | `''` | The toolbar's accessible name ("Text formatting"). Empty: the toolbar.label component string. |

**Renders:** roles `toolbar`

**States:** `:state(compact)` — `compact` is set: less padding, a tighter gap.; `:state(bordered)` — `bordered` is set: a border and a background.; `:state(vertical)` — `vertical` is set: the controls in a column, ↑/↓ between them.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Text Editor Toolbar** — Google Docs-style toolbar with icon groups, separators, and spacer.

```html
<pdx-toolbar bordered label="Text formatting">
  <div class="pdx-toolbar-group">
    <button class="pdx-ghost pdx-btn-xs" title="Bold"><pdx-icon name="bold" size="15"></pdx-icon></button>
    <button class="pdx-ghost pdx-btn-xs" title="Italic"><pdx-icon name="italic" size="15"></pdx-icon></button>
    <button class="pdx-ghost pdx-btn-xs" title="Underline"><pdx-icon name="underline" size="15"></pdx-icon></button>
    <button class="pdx-ghost pdx-btn-xs" title="Strikethrough"><pdx-icon name="strikethrough" size="15"></pdx-icon></button>
  </div>
  <span class="pdx-toolbar-sep"></span>
  <div class="pdx-toolbar-group" data-radio>
    <button class="pdx-ghost pdx-btn-xs active" title="Align Left"><pdx-icon name="align-left" size="15"></pdx-icon></button>
    <button class="pdx-ghost pdx-btn-xs" title="Align Center"><pdx-icon name="align-center" size="15"></pdx-icon></button>
    <button class="pdx-ghost pdx-btn-xs" title="Align Right"><pdx-icon name="align-right" size="15"></pdx-icon></button>
  </div>
  <span class="pdx-toolbar-sep"></span>
  <button class="pdx-ghost pdx-btn-xs" title="Bulleted List"><pdx-icon name="list" size="15"></pdx-icon></button>
  <button class="pdx-ghost pdx-btn-xs" title="Numbered List"><pdx-icon name="list-ordered" size="15"></pdx-icon></button>
  <span class="pdx-toolbar-sep"></span>
  <button class="pdx-ghost pdx-btn-xs" title="Link"><pdx-icon name="link" size="15"></pdx-icon></button>
  <button class="pdx-ghost pdx-btn-xs" title="Image"><pdx-icon name="image" size="15"></pdx-icon></button>
  <button class="pdx-ghost pdx-btn-xs" title="Code"><pdx-icon name="code" size="15"></pdx-icon></button>
  <span class="pdx-toolbar-spacer"></span>
  <button class="pdx-ghost pdx-btn-xs" title="Undo"><pdx-icon name="undo" size="15"></pdx-icon></button>
  <button class="pdx-ghost pdx-btn-xs" title="Redo"><pdx-icon name="redo" size="15"></pdx-icon></button>
</pdx-toolbar>
```

**File Actions Toolbar** — Actions with labels + icon-only buttons + primary CTA.

```html
<pdx-toolbar bordered label="File actions">
    <button class="pdx-ghost pdx-btn-xs"><pdx-icon name="file-plus" size="14"></pdx-icon> New</button>
    <button class="pdx-ghost pdx-btn-xs"><pdx-icon name="folder-open" size="14"></pdx-icon> Open</button>
    <button class="pdx-ghost pdx-btn-xs"><pdx-icon name="save" size="14"></pdx-icon> Save</button>
    <span class="pdx-toolbar-sep"></span>
    <button class="pdx-ghost pdx-btn-xs" aria-label="Undo"><pdx-icon name="undo" size="14"></pdx-icon></button>
    <button class="pdx-ghost pdx-btn-xs" aria-label="Redo"><pdx-icon name="redo" size="14"></pdx-icon></button>
    <span class="pdx-toolbar-spacer"></span>
    <button class="pdx-primary pdx-btn-xs"><pdx-icon name="send" size="14"></pdx-icon> Publish</button>
  </pdx-toolbar>
```

**Compact Icon-Only** — Minimal toolbar for inline editors or table actions.

```html
<div class="demo-box">
  <pdx-toolbar compact bordered label="Row actions">
    <button class="pdx-ghost pdx-btn-xs" aria-label="Edit"><pdx-icon name="edit" size="13"></pdx-icon></button>
    <button class="pdx-ghost pdx-btn-xs" aria-label="Copy"><pdx-icon name="copy" size="13"></pdx-icon></button>
    <button class="pdx-ghost pdx-btn-xs" aria-label="Delete"><pdx-icon name="trash" size="13"></pdx-icon></button>
    <span class="pdx-toolbar-sep"></span>
    <button class="pdx-ghost pdx-btn-xs" aria-label="Search"><pdx-icon name="search" size="13"></pdx-icon></button>
    <button class="pdx-ghost pdx-btn-xs" aria-label="Filter"><pdx-icon name="filter" size="13"></pdx-icon></button>
    <span class="pdx-toolbar-sep"></span>
    <button class="pdx-ghost pdx-btn-xs" aria-label="Download"><pdx-icon name="download" size="13"></pdx-icon></button>
    <button class="pdx-ghost pdx-btn-xs" aria-label="Upload"><pdx-icon name="upload" size="13"></pdx-icon></button>
  </pdx-toolbar>
```

