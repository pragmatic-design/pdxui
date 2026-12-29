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

**Text formatting** — Combine styles and choose a paragraph alignment. Use the arrow keys to move between controls.

```html
<pdx-toolbar bordered label="Text formatting">
  <div class="pdx-toolbar-group">
    <button type="button" class="pdx-ghost pdx-btn-xs" title="Bold" aria-label="Bold" :aria-pressed="String(bold)" @click="bold = !bold"><pdx-icon name="bold" size="15"></pdx-icon></button>
    <button type="button" class="pdx-ghost pdx-btn-xs" title="Italic" aria-label="Italic" :aria-pressed="String(italic)" @click="italic = !italic"><pdx-icon name="italic" size="15"></pdx-icon></button>
    <button type="button" class="pdx-ghost pdx-btn-xs" title="Underline" aria-label="Underline" :aria-pressed="String(underline)" @click="underline = !underline"><pdx-icon name="underline" size="15"></pdx-icon></button>
  </div>
  <span class="pdx-toolbar-sep"></span>
  <div class="pdx-toolbar-group">
    <button type="button" class="pdx-ghost pdx-btn-xs" title="Align start" aria-label="Align start" :aria-pressed="String(alignment === 'start')" @click="alignment = 'start'"><pdx-icon name="align-left" size="15"></pdx-icon></button>
    <button type="button" class="pdx-ghost pdx-btn-xs" title="Align center" aria-label="Align center" :aria-pressed="String(alignment === 'center')" @click="alignment = 'center'"><pdx-icon name="align-center" size="15"></pdx-icon></button>
    <button type="button" class="pdx-ghost pdx-btn-xs" title="Align end" aria-label="Align end" :aria-pressed="String(alignment === 'end')" @click="alignment = 'end'"><pdx-icon name="align-right" size="15"></pdx-icon></button>
  </div>
</pdx-toolbar>
<output :style="preview">The next chapter starts here.</output>
```

```js
let bold = $signal(false);
let italic = $signal(false);
let underline = $signal(false);
let alignment = $signal('start');
const preview = $derived('font-weight:' + (bold ? '700' : '400') +
  ';font-style:' + (italic ? 'italic' : 'normal') +
  ';text-decoration:' + (underline ? 'underline' : 'none') + ';text-align:' + alignment);
```

**File Actions Toolbar** — Save a draft here, start a new one and undo the change. Open restores the last local save.

```html
<pdx-toolbar bordered label="File actions">
  <button type="button" @click="replaceDraft('')" :disabled="!title" class="pdx-ghost pdx-btn-xs"><pdx-icon name="file-plus" size="14"></pdx-icon> New</button>
  <button type="button" @click="replaceDraft(saved)" :disabled="!saved || saved === title" class="pdx-ghost pdx-btn-xs"><pdx-icon name="folder-open" size="14"></pdx-icon> Open</button>
  <button type="button" @click="save(false)" :disabled="!title.trim()" class="pdx-ghost pdx-btn-xs"><pdx-icon name="save" size="14"></pdx-icon> Save</button>
  <span class="pdx-toolbar-sep"></span>
  <button type="button" @click="changes.undo()" :disabled="!changes.canUndo()" class="pdx-ghost pdx-btn-xs" aria-label="Undo"><pdx-icon name="undo" size="14"></pdx-icon></button>
  <button type="button" @click="changes.redo()" :disabled="!changes.canRedo()" class="pdx-ghost pdx-btn-xs" aria-label="Redo"><pdx-icon name="redo" size="14"></pdx-icon></button>
  <span class="pdx-toolbar-spacer"></span>
  <button type="button" @click="save(true)" :disabled="!title.trim()" class="pdx-primary pdx-btn-xs"><pdx-icon name="send" size="14"></pdx-icon> Publish</button>
</pdx-toolbar>
<label>Document title <input type="text" ::value="title"></label>
<output>{{ status }}</output>
```

```js
import { createHistory } from '@pdxui/core';

const changes = createHistory({ limit: 20 });
let title = $signal('Project brief');
let saved = $signal('');
let status = $signal('Local draft');

function replaceDraft(next: string) {
  const prior = title;
  title = next;
  status = next ? 'Opened saved draft' : 'New draft';
  changes.push({
    label: status,
    undo: () => { title = prior; status = 'Draft restored'; },
    redo: () => { title = next; status = 'Draft reapplied'; },
  });
}

function save(publish: boolean) {
  saved = title.trim();
  status = (publish ? 'Published ' : 'Saved ') + saved;
}
```

**Compact icon controls** — Adjust the reading size. The limits disable only the action that would exceed them.

```html
<pdx-toolbar compact bordered label="Reading size">
  <button type="button" class="pdx-ghost pdx-btn-xs" aria-label="Smaller" :disabled="zoom <= 75" @click="zoom -= 25"><pdx-icon name="minus"></pdx-icon></button>
  <output>{{ zoom }}%</output>
  <button type="button" class="pdx-ghost pdx-btn-xs" aria-label="Larger" :disabled="zoom >= 200" @click="zoom += 25"><pdx-icon name="plus"></pdx-icon></button>
  <span class="pdx-toolbar-sep"></span>
  <button type="button" class="pdx-ghost pdx-btn-xs" aria-label="Reset size" :disabled="zoom === 100" @click="zoom = 100"><pdx-icon name="undo"></pdx-icon></button>
</pdx-toolbar>
<p :style="'font-size:' + zoom + '%'">A quiet place to read.</p>
```

```js
let zoom = $signal(100);
```

