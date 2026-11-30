### `<pdx-rich-text>`

A WYSIWYG editor.

**Takes a DataSource:** bind one to `:source`.

**The value follows `output`.** `value` is the model: it goes in and comes out in the same format,
and every edit writes it and dispatches `value-change` with `{ value }`, so `::value` binds it both
ways.

| `output` | `value` accepts | `value` after an edit |
|---|---|---|
| `'json'` (default) | the document object, or its JSON string | the document object |
| `'html'` | an HTML string | the HTML string |
| `'text'` | a JSON document (plain text in is not parsed) | the plain text |
| `'all'` | the document object, or its JSON string | the document object; `getHTML()` gives the HTML |

The word count is `getWordCount()`. A `value` set from outside after mount replaces the content
without rebuilding the editor.

The imperative API — `getHTML()`, `setHTML(html)`, `getJSON()`, `setJSON(doc)`, `getText()`,
`clear()`, `focus()` — exists from the moment the element is connected, and calls made before the
editor is built are applied when it is. `pdx-ready` fires once the editor exists: calling the API
from its listener is safe.

`label` names the editing area for assistive technology; without it the placeholder is used, then
the translatable `rich-text.label` string.

**The toolbar.** `toolbar` takes a preset or a list of button names, groups separated by `|`
(`toolbar="bold italic | link | undo redo"`); `toolbar="false"` shows none. The presets:

| Preset | Buttons |
|---|---|
| `full` | `bold italic underline strike \| heading list quote codeblock \| link image hr \| undo redo \| source` |
| `standard` (default) | `bold italic underline \| heading list \| link image \| undo redo \| source` |
| `compact` | `bold italic \| link \| undo redo` |
| `minimal` | `bold italic code` |

`heading` and `list` are menu buttons. `heading` opens H1, H2 and H3; `list` opens bullet, ordered
and task. Each item runs its own command, and a choice returns the focus to the text. Other names:
`code`, `highlight`, `heading1`–`heading3`, `bulletList`, `orderedList`, `taskList`, one button
each. An unknown name is skipped. `toolbarMode="bubble"` replaces the top bar with a floating one over the
selection, with its own fixed set (`bold italic underline strike | link highlight code`).

The toolbar is one tab stop: Tab reaches its first button, ←/→ move between buttons (wrapping),
Home/End jump to the ends, Enter/Space run the button, Tab leaves into the text. On a menu button,
Enter, Space or ↓ open the menu on its first item, ↑/↓ move between items, and Escape closes it and
returns the focus to the button. Every button's name
is a `rich-text` component string named like the button (`rich-text.bold`, `rich-text.image`, …) —
translate those, not the DOM. The shortcut is appended outside the string: `bold: 'Grassetto'`
reads «Grassetto (Ctrl+B)».

**Use it when** the text carries formatting — headings, lists, links, images — edited in place, or rendered
read-only in the same styling. **Not when** it is plain multi-line text → `pdx-textarea`.

**Pitfalls**
- An HTML string as `value` with the default `output="json"` is not HTML to it: the editor starts EMPTY, and
  only a dev build warns. Set `output="html"`.
- With `source`, `field` and `record-id` all set, the editor edits that record's field: it loads it,
  follows changes to it, and writes each edit back with `source.update` (`record-id="1"` finds
  `{ id: 1 }`). With any of the three missing, `value` is the document.
- Only the setters wait for the editor. Before `pdx-ready`, `getJSON()` is `null`, `getHTML()` and `getText()`
  are `''`, and `execCommand()` does nothing.

**Composes with** — nothing sourced: the showcase does not use it.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `output` | `output` | string | `'json'` | Output format: 'html' or 'json'. |
| `extensions` | — | unknown[] \| null | `null` | Editor extensions to enable. |
| `preset` | `preset` | string | `'starter'` | A named toolbar/feature preset. |
| `toolbar` | `toolbar` | string | `'standard'` | A preset ('full', 'standard', 'compact', 'minimal'), button names with '\|' between groups, or 'false' for none. |
| `toolbarMode` | `toolbarmode` | string | `'top'` | Toolbar layout: 'top' (a bar above the text) or 'bubble' (floating over the selection). |
| `placeholder` | `placeholder` | string | `''` | Placeholder text shown while empty. |
| `readonly` | `readonly` | boolean | `false` | Makes the value read-only — visible but not editable. |
| `autofocus` | `autofocus` | boolean | `false` | Focuses the editor on mount. |
| `height` | `height` | string | `'auto'` | Fixed editor height. |
| `minHeight` | `minheight` | string | `'120px'` | Minimum editor height. |
| `maxHeight` | `maxheight` | string | `'none'` | Maximum editor height before scrolling. |
| `source` | — | Record<string, unknown> \| null | `null` | A DataSource whose record `record-id` names: the editor edits that record's `field`, follows it when the source changes it, and writes each edit back through the source. With all three given, the record is the document and `value` only reflects it. |
| `field` | `field` | string | `''` | The field of the `source` record that holds the document. |
| `recordId` | `recordid` | string | `''` | The id of the `source` record to edit, as pdx-form's `record-id`: `"1"` finds `{ id: 1 }`. |
| `label` | `label` | string | `''` | Accessible name of the editing area. Empty → the `rich-text.label` component string. |
| `value` | — | unknown | `null` | The current value. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `editor` _(read-only)_ | Read-only, via a ref: `el.editor`. |
| `getJSON()` | The document as JSON, or null while the editor is still being built. |
| `getHTML()` | The document as HTML — what a copy to the clipboard carries — or '' before the editor is built. |
| `getText()` | The document as plain text, or '' before the editor is built. |
| `getWordCount()` | How many words the document holds; 0 before the editor is built. |
| `isEmpty` _(read-only)_ | Read-only, via a ref: `el.isEmpty`. |
| `execCommand(name)` | Run one editor command by name, the same ones the toolbar runs. Does nothing before the editor is built. |
| `focus()` | Moves focus to it. |
| `blur()` | Removes focus from it. |
| `setJSON(json)` | Replace the document with this JSON, waiting for the editor when it is not built yet. |
| `setHTML(markup)` | Replace the document with this HTML, waiting for the editor when it is not built yet. |
| `clear()` | Clears the value. |

**Events:** `pdx-blur` — The editing area lost focus.; `pdx-focus` — The editing area received focus.; `pdx-ready` → `detail: { editor: EditorView }` — The editor is built; the imperative API has been there since setup.; `value-change` → `detail: { value: unknown }` — Fired when the component writes `value`. Does not bubble.

**States:** `:state(readonly)` — `readonly` is set; the text is not editable and the textbox is aria-readonly.

**Parts:** `[data-part="toolbar"]` — The formatting toolbar, with `toolbar-mode="top"`.; `[data-part="field"]` — The frame around the text: its height and scrolling.; `[data-part="input"]` — The editing area, a contenteditable `role="textbox"`.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Standard Editor** — Full toolbar with formatting, headings, lists, links. Try Markdown shortcuts: `# ` for headings, `**bold**`, `*italic*`, `` `code` ``, `- ` for lists. _(from the live demo)_

```html
<div class="demo-area">
  <pdx-rich-text
    toolbar="full"
    placeholder="Start writing..."
    min-height="300px"
    :value="doc"
    aria-label="Release notes"
    @value-change="onDocChange"
  ></pdx-rich-text>
</div>
```

**Bubble Toolbar** — No fixed toolbar: select text and a floating one appears above it. Select a word in the paragraph, or let the button select first draft for you.

```html
<pdx-rich-text toolbar-mode="bubble" :toolbar="false" :value="doc"></pdx-rich-text>
```

**Compact (Comments)** — Minimal toolbar for comment fields, chat input, etc. _(from the live demo)_

```html
<div class="demo-area">
  <pdx-rich-text
    toolbar="compact"
    :preset="'minimal'"
    placeholder="Write a comment..."
    min-height="80px"
    max-height="200px"
  ></pdx-rich-text>
</div>
```

**Code and tables** — A code block names its language and is highlighted as you type (JS, TS, Python, Java, C#, Go, Rust, HTML, CSS, SQL). A table is a grid of cells, each holding any block; type in a cell, Tab moves to the next.

```js
{ type: 'codeBlock', attrs: { language: 'ts' }, content: [{ type: 'text', text: '…' }] }
{ type: 'table', content: [
  { type: 'tableRow', content: [{ type: 'tableCell', attrs: { header: true }, content: [paragraph] }, …] },
  …
] }
```

**Read Only** — Content renderer — same styling, no editing. _(from the live demo)_

```html
<div class="demo-area">
  <pdx-rich-text
    :value="sampleDoc"
    :readonly="true"
    :toolbar="false"
    min-height="auto"
  ></pdx-rich-text>
</div>
```

