### `<pdx-rich-text>`

Format text, add links and insert images.

**Takes a DataSource:** bind one to `:source`.

**The value follows `output`.** `value` is the model: it goes in and comes out in the same format,
and every edit writes it and dispatches `value-change` with `{ value }`, so `::value` binds it both
ways.

| `output` | `value` accepts | `value` after an edit |
|---|---|---|
| `'json'` (default) | the document object, or its JSON string | the document object |
| `'html'` | an HTML string | the HTML string |
| `'markdown'` | a Markdown string | the Markdown string |
| `'text'` | a JSON document (plain text in is not parsed) | the plain text |
| `'all'` | the document object, or its JSON string | the document object; `getHTML()` gives the HTML |

The HTML — `getHTML()`, the `html` output, the source view and a copy — is one shape, and loading it
gives back the same document, every attribute kept. Blocks are joined with a newline. A task list is
`<ul class="task-list">` whose items start with `<input type="checkbox" disabled>` (`checked` when
done); an image is always `<figure data-pdx-align="left|center|right|full">` around
`<img src alt title width>`, with a `<figcaption>` when it has a caption; a merged cell has
`colspan`/`rowspan`; a code block is `<pre><code class="language-x">`; an indented paragraph or heading
carries `data-pdx-indent="1"`…`"8"`, and one with a line height `data-pdx-leading="tight|normal|loose"`; text in a size or font
of the theme is `<span data-pdx-size="small|large">` or `<span data-pdx-font="heading|mono">`; a list in a style other than discs or numbers carries `type`
(`<ul type="circle|square">`, `<ol type="a|A|i|I">`, `listStyle` in the JSON), and a numbered list `start`.
A video is its provider's link alone in a paragraph, `<p><a href="https://www.youtube.com/watch?v=<id>" data-pdx-embed="youtube:<id>">…</a></p>`
(or `vimeo:<id>`), never an iframe: a plain link wherever the value is shown outside the editor.
A paste keeps a list's style from Google Docs' `list-style-type` and from Word's markers. Loading also reads a GitHub
task list and the `<pre data-language>` of earlier versions.

Markdown (`output="markdown"`, `getMarkdown()`, `setMarkdown(md)`) is GFM: headings, quotes, code blocks
with their language, bullet, numbered (with `start`) and task lists, images with alt, rules, hard breaks,
tables with a header row; bold, italic, strikethrough, code, links and `==highlight==`. A block is
followed by one blank line. What Markdown cannot hold is dropped on the way out: underline, sub- and
superscript, text colour, a highlight colour other than the default, alignment, an image's width,
alignment and caption, cell spans, font, line height and indent; a video is written as its link and read
back as a link. A variable is written `{{key}}` and read
back as a variable (inside backticks it stays text); a mention is written `@label` and read back as
text. An image or link address goes through the same URL policy as HTML.

The word count is `getWordCount()`. A `value` set from outside after mount replaces the content
without rebuilding the editor.

The imperative API — `getHTML()`, `setHTML(html)`, `getMarkdown()`, `setMarkdown(md)`, `getJSON()`,
`setJSON(doc)`, `getText()`,
`clear()`, `focus()` — exists from the moment the element is connected, and calls made before the
editor is built are applied when it is. `pdx-ready` fires once the editor exists: calling the API
from its listener is safe.

`label` names the editing area for assistive technology; without it the placeholder is used, then
the translatable `rich-text.label` string.

**The toolbar.** `toolbar` takes a preset or a list of button names, groups separated by `|`
(`toolbar="bold italic | link | undo redo"`); `toolbar="false"` shows none. The presets:

| Preset | Buttons |
|---|---|
| `full` | `bold italic underline strike subscript superscript \| textColor highlightColor clearFormatting \| fontSize fontFamily \| heading align lineHeight list indent outdent quote codeblock \| link image video table hr insertSymbol \| undo redo \| find source \| fullscreen print shortcuts` |
| `standard` (default) | `bold italic underline \| textColor highlightColor clearFormatting \| heading list \| link image table \| undo redo \| source` |
| `compact` | `bold italic \| link \| undo redo` |
| `minimal` | `bold italic code` |

`heading` and `list` are menu buttons. `heading` is one choice among Paragraph and H1–H6 for the
block at the caret, the current one checked (`menuitemradio`); a block keeps its alignment and indent
through the change. `list` opens bullet, ordered and task and, in a list, that list's styles (a radio
choice) and, in a numbered one, Start at…, a number in a popover; `listStyle` is those styles on their
own, unavailable outside a list. Each item runs its own command, and a choice
returns the focus to the text. Other names:
`code`, `highlight`, `heading1`–`heading3`, `bulletList`, `orderedList`, `taskList`, one button
each. An unknown name is skipped. `toolbarMode="bubble"` replaces the top bar with a floating one over the
selection; `toolbar` then says what it offers (`toolbar="bold italic | link"`), and left at `standard`
or set to `false` it keeps its own set (`bold italic underline strike | link highlight code`).

The top toolbar is one row at any width: the groups it has no room for are hidden from the end, and a
More button (`…`) at the end of the row offers their items in a menu; a menu button in it (`heading`,
`list`, `align`…) opens its own menu from More, a panel (`table`, colours) opens under More. The menu
lists items, not their pressed state. `stickyToolbar` keeps the toolbar at the top of the window while
a long document scrolls under it; `--pdx-rt-sticky-offset` (the height of the app's fixed header,
`0px` by default) is where it stops.

`table` opens an 8×8 grid that sizes a new table (its first row a header); with the caret in a table
it opens a menu instead: insert a row above or below, a column before or after, delete the row, the
column or the table, merge the selected cells, split a merged cell, toggle the header row or the
header column (its cells are `th scope="row"`). A drag across cells, Shift+click or Shift+arrows select
a rectangle (`aria-selected` on its cells; Backspace empties them). Tab and Shift+Tab move between
cells, and Tab in the last one adds a row; a paragraph always follows a table, and ArrowDown from the
last row reaches it. A column's edge drags to a width, stored as percentages and written as
`<colgroup><col width="25%">`; with the caret in a table, the highlight panel also colours the cell
(`style="background-color"` in the HTML; its text turns black or white to read on it). `textColor` and `highlightColor` open a panel of the
theme's colours (text takes a role's `-ink`, a highlight its `-soft` tint), «Remove color», and a
`pdx-color-picker` for any other colour. A swatch stores the colour the token computes to, not the
token, so the HTML shows the same colour on a page without the theme; colours are written as
`<span style="color:…">` and `<mark style="background-color:…">` and read back from them.
`subscript` and `superscript` replace each other; `indent` and `outdent` move a list item one level, and
elsewhere a paragraph's or heading's indent, eight steps of `--pdx-space-xl` at most, on the start side
(the right in a right-to-left editor). Tab indents only in a list: outside one it still moves the focus.
`codeblock` turns the paragraphs or headings at the caret into a code block, one line each, their marks
dropped; in a code block it opens the menu of the code's language (Plain text, JavaScript, TypeScript,
Python, Java, C#, Go, Rust, HTML, CSS, SQL), and `execCommand('toggleCodeBlock')` turns it back into
paragraphs.
`clearFormatting` takes the marks off the selection and turns its headings and quotes into paragraphs.

`align` is a menu of one choice among four — start, center, end, justify — for every paragraph and
heading the selection touches (inside lists, quotes and tables too); the current one is checked.
Ctrl/Cmd+Shift+L, E, R and J do the same. The values are logical: in a right-to-left editor (`dir="rtl"`
on it or above it) start is the right side, and the menu names each choice by its side («Align
right» first). An alignment is written as `style="text-align:center"` (`end`, `justify`; start writes
nothing) and read back; pasted `left`/`right` become start or end by the direction of the text they
come from. A heading keeps its alignment through a change of level, and Enter carries it to the next
paragraph. Markdown has no alignment: `toMarkdown` drops it.

`fontSize`, `fontFamily` and `lineHeight` (in `full`) are menus of the theme's values, never free CSS:
Small, Normal and Large draw `--pdx-text-sm`, the content's size and `--pdx-text-lg`; Default, Heading
and Monospace draw `--pdx-font-sans`, `--pdx-font-heading` and `--pdx-font-mono`; a paragraph's or
heading's Default, Tight, Normal and Loose line height draws `--pdx-rt-leading-content` (1.7) or
`--pdx-rt-leading-tight|normal|loose` (1.25, 1.5, 2), which an app sets from above. The rules that draw
them are not scoped to the editor, so saved HTML looks the same on any page with the stylesheet. A paste
maps its sizes against its own normal, the size most of its text is in: 1.2× or more is Large, 0.85× or
less Small; a monospace family (Consolas, Courier, Menlo, a name with Mono) is Monospace; any other
family and every line height are dropped.

`link` and Ctrl/Cmd+K open a popover under the selection: the address, the text (the selection's),
«Open in a new tab», Apply. Inside a link it opens filled in, with «Remove link». An address a link
may not have (`javascript:`, `data:`, …) is refused in the popover; at a caret the text is inserted,
or the address itself when the text is empty. A new-tab link is written as `target="_blank"` with
`rel="noopener noreferrer"` and read back. `image` opens a popover for the address, the alt text and
a width in pixels; the alt is required unless «Decorative» is checked, which writes `alt=""`. Enter
applies, Escape cancels and returns the focus to the text at the same selection. No `window.prompt`:
every label is a `rich-text` string.

`video` (in the `full` preset) embeds a YouTube or Vimeo video from its link — `youtube.com/watch?v=`,
`youtu.be/`, `/shorts/`, `/embed/`, `vimeo.com/<id>`, `player.vimeo.com/video/<id>` — in a popover that
names the provider as the link is typed and refuses any other host. The node holds only the provider and
the video's id; the editor draws a 16:9 `<iframe>` of `youtube-nocookie.com` or `player.vimeo.com` with
`sandbox="allow-scripts allow-same-origin"`, `loading="lazy"` and a title naming the
provider, removed from the button over it. An iframe in a value or a paste is removed and never becomes a
video, and a `data-pdx-embed` whose id is not the provider's is a plain link. A page with a Content
Security Policy allows the two players in `frame-src`: `https://www.youtube-nocookie.com https://player.vimeo.com`.

Images and files: give the editor a `provider` (a `FileProvider`, as pdx-file-manager takes, set as a
property) and the image popover adds **Upload** (a file field and a drop zone) and **Browse**
(pdx-file-manager as a single picker of images) beside the address; a pasted image file is uploaded to
`/images` and loads from the URL the provider gives, or from its content as data up to 1 MB. While it
uploads, the `upload` part under the text shows its progress and a Cancel button; it goes in where it
was pasted, even if the text above changed meanwhile, and a failed upload is said in a toast. Without a
provider a pasted image goes in as a `data:` URL up to 1 MB, and a larger one is refused. A pasted image
has no alt: the image's own toolbar has «Alt text» to give one, or mark it decorative.

```html
<pdx-rich-text :provider="files"></pdx-rich-text>
<!-- script: const files = createMemoryFileProvider(); (or your server's FileProvider) -->
```

A drop is a paste at the drop point: text, HTML or files dragged in from elsewhere go in where they are
dropped, through the same cleanup, `pdx-paste` first (cancel it and nothing changes), an image file
uploaded as a pasted one is. A line shows where it will land while it is dragged over the text. Text
selected in the editor and dragged inside it moves, in one undo step; dragged to another editor or
application it is a copy.

`find` (and Ctrl/Cmd+F) opens a find and replace bar at the top of the text. `insertSymbol` opens a
popover of special characters and emoji, searchable by name, that inserts the one picked at the caret.

`source` (or `execCommand('toggleSource')`) swaps the text for a textarea holding the document's HTML,
one block per line, which can be edited (read-only in `readonly`). While it is open every other
toolbar item is unavailable and `value` does not change as you type: leaving it — `source` again, or
the editor losing focus — reads the HTML back through the same cleanup and whitelist as a paste and
replaces the document in one undo step, so a script, an event handler or an iframe typed there does
not survive.

`fullscreen` lays the editor over the whole window — the page behind it stops scrolling — and says
whether it is on with `aria-pressed`. Escape leaves it, unless a popover, menu or the mention list is
open: that closes first. It is drawn with CSS (`:state(fullscreen)`), not the Fullscreen API, so the
editor's popovers and menus still show. `print` prints the document alone, at its full length and in
the theme's type: while the page prints, the host is `:state(printing)` and everything else on the page,
the toolbar included, is hidden; there are no page breaks and no export. Both run from code too:
`el.execCommand('toggleFullscreen')`, `el.execCommand('print')`.

**Mentions and mail-merge variables.** With `mentionSource` — an array of `{ id, label }`, filtered by
what is typed, or `(query) => Promise<{ id, label }[]>` that searches — typing `@` at the start of a
word (`mentionTrigger` changes the character) opens a list of people under the caret; ↓/↑ move, Enter
or Tab insert, Escape closes, and the focus stays in the text (`aria-activedescendant`). It is
`pdx-mention`'s list. A pick inserts a chip and fires `pdx-mention-add` with `{ id, label }`; the HTML
is `<span data-mention="id">@label</span>`. `variables` — `{ key, label, group? }[]` — feeds the
`variable` toolbar menu (`group › label`; `aria-disabled` while the list is empty) and the same list
after `{{`; a variable is a chip written `<span data-variable="key">{{key}}</span>`. Filling a variable
with a value is the template engine's work, not the editor's. Both chips are atoms: the caret passes
over them and Backspace deletes one whole. Both are read back from HTML and from a paste; Markdown and
`output="text"` write them as `@label` and `{{key}}`; Markdown reads a variable back, a mention as text.

A button whose command cannot run where the caret is — `outdent` on a paragraph with no indent, `undo`
with nothing to undo — is `aria-disabled` and stays on the arrow keys' path; a press on it does nothing. Only the
buttons that toggle a mark carry `aria-pressed`; the `align`, `heading` and code-language menus'
items are `menuitemradio`, the current one `aria-checked`.

The toolbar is one tab stop: Tab reaches its first button, ←/→ move between buttons (wrapping),
Home/End jump to the ends (End reaches More when it is shown), Enter/Space run the button, Tab leaves
into the text. In the More menu the arrows skip an item that cannot run now (Redo with nothing to redo). On a menu button,
Enter, Space or ↓ open the menu on its first item, ↑/↓ move between items, and Escape closes it and
returns the focus to the button. `table`, `textColor` and `highlightColor` open their panel the same
way; in the size grid the arrows move, Enter inserts, and Escape closes it back to the button.
Every button's name
is a `rich-text` component string named like the button (`rich-text.bold`, `rich-text.image`, …) —
translate those, not the DOM. The shortcut is appended outside the string, read from the editor's
keymap (so an extension that rebinds bold renames the button too): `bold: 'Grassetto'` reads
«Grassetto (Ctrl+B)», and on a Mac «Grassetto (⌘B)».

Alt+0 in the text, the `shortcuts` toolbar item (in `full`) or `execCommand('showShortcuts')` opens a
modal dialog of the editor's shortcuts, built from its extensions' keymaps when it opens, grouped as
text, blocks, lists and editing; Escape closes it with the caret back where it was. Ctrl reads ⌘ on a
Mac, where Ctrl+Y redo is ⌘Y and Ctrl+Shift+Z is ⌘⇧Z.

**Use it when** the text carries formatting — headings, lists, links, images — edited in place, or rendered
read-only in the same styling. **Not when** it is plain multi-line text → `pdx-textarea`.

**Pitfalls**
- An HTML string as `value` with the default `output="json"` is not HTML to it: the editor starts EMPTY, and
  only a dev build warns. Set `output="html"`.
- With `source`, `field` and `record-id` all set, the editor edits that record's field: it loads it,
  follows changes to it, and writes each edit back with `source.update` (`record-id="1"` finds
  `{ id: 1 }`). With any of the three missing, `value` is the document.
- Only the setters wait for the editor. Before `pdx-ready`, `getJSON()` is `null`, `getHTML()`, `getMarkdown()` and
  `getText()` are `''`, and `execCommand()` does nothing.

**Composes with** — nothing sourced: the showcase does not use it.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `output` | `output` | string | `'json'` | What value carries and reads: 'json' (the document), 'html', 'markdown' (what Markdown cannot hold is dropped) or 'text'. |
| `extensions` | — | unknown[] \| null | `null` | Editor extensions to enable. |
| `preset` | `preset` | string | `'starter'` | A named toolbar/feature preset. |
| `toolbar` | `toolbar` | string | `'standard'` | A preset ('full', 'standard', 'compact', 'minimal'), button names with '\|' between groups, or 'false' for none. With toolbarMode 'bubble' it is what the bubble shows; left at 'standard' or set to 'false', the bubble keeps its own set: bold, italic, underline, strike, link, highlight, code. |
| `toolbarMode` | `toolbarmode` | string | `'top'` | Toolbar layout: 'top' (a bar above the text) or 'bubble' (floating over the selection). |
| `stickyToolbar` | `stickytoolbar` | boolean | `false` | The top toolbar stays at the top of the window while the document scrolls under it, below `--pdx-rt-sticky-offset` (#1869). |
| `placeholder` | `placeholder` | string | `''` | Placeholder text shown while empty. |
| `pasteMode` | `pastemode` | 'formatted' \| 'plain' | `'formatted'` | How a paste reads the clipboard (#1849): `formatted` keeps clean formatting, `plain` takes the text only. Ctrl/Cmd+Shift+V pastes the next paste as plain text either way, and the `pasteText` toolbar item switches the mode until it is pressed again. Inside a code block a paste is always text. |
| `maxlength` | `maxlength` | number | `0` | The most characters the text may hold (#1865), counted as `getCharacterCount()` counts them; 0 is no limit. Typing stops at it and a paste is cut to fit; a value set from outside is never cut, and past the limit the form validity is `tooLong`. |
| `provider` | — | FileProvider \| null | `null` | Where images are kept (#1712), the `FileProvider` pdx-file-manager takes; a property, not an attribute. With it the image button offers Upload and Browse beside the address, and a pasted or dropped image file is uploaded to `/images` and loads from there. Without it a pasted image goes in as a `data:` URL up to 1 MB, and a larger one is refused; `pdx-paste` sees the files first and may cancel. |
| `showCount` | `showcount` | boolean | `false` | A count under the editing area, `N/max` with a `maxlength` and `N` without (#1865). |
| `readonly` | `readonly` | boolean | `false` | Makes the value read-only — visible but not editable. |
| `autofocus` | `autofocus` | boolean | `false` | Focuses the editor on mount. |
| `height` | `height` | string | `'auto'` | Fixed editor height. |
| `minHeight` | `minheight` | string | `'120px'` | Minimum editor height. |
| `maxHeight` | `maxheight` | string | `'none'` | Maximum editor height before scrolling. |
| `source` | — | Record<string, unknown> \| null | `null` | A DataSource whose record `record-id` names: the editor edits that record's `field`, follows it when the source changes it, and writes each edit back through the source. With all three given, the record is the document and `value` only reflects it. |
| `field` | `field` | string | `''` | The field of the `source` record that holds the document. |
| `recordId` | `recordid` | string | `''` | The id of the `source` record to edit, as pdx-form's `record-id`: `"1"` finds `{ id: 1 }`. |
| `label` | `label` | string | `''` | Accessible name of the editing area. Empty → the `rich-text.label` component string. |
| `mentionSource` | — | unknown | `null` | The people a typed `mention-trigger` suggests (#1699): an array of `{ id, label }`, filtered by what is typed after the trigger, or a function `(query) => Promise<{ id, label }[]>` that searches. A pick inserts a mention, written `<span data-mention="id">@label</span>`. Without it, typing `@` is text. |
| `mentionTrigger` | `mentiontrigger` | string | `'@'` | The character that opens the mention suggestions. |
| `variables` | — | unknown[] | `[]` | The mail-merge variables (#1699): `{ key, label, group? }[]`, offered by the `variable` toolbar menu and by typing `{{`. A variable is written `<span data-variable="key">{{key}}</span>`; filling it with a value is the template engine's work. |
| `value` | — | unknown | `null` | The current value. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `editor` _(read-only)_ | Read-only, via a ref: `el.editor`. |
| `getJSON()` | The document as JSON, or null while the editor is still being built. |
| `getHTML()` | The document as HTML — what a copy to the clipboard carries — or '' before the editor is built. |
| `getMarkdown()` | The document as Markdown (#1870), or '' before the editor is built. Markdown cannot hold underline, sub- and superscript, colours, alignment, an image's size and caption, cell spans, font, line height or indent: they are dropped. A mention is its `@label`, a variable its `{{key}}`. |
| `getText()` | The document as plain text — a mention as `@label`, a variable as `{{key}}` — or '' before the editor is built. |
| `getWordCount()` | How many words the document holds; 0 before the editor is built. |
| `getCharacterCount()` | How many characters the document holds, as a person counts them (#1865): grapheme clusters of its text, a mention as its `@label`, a variable as its `{{key}}`, an image and the breaks between blocks as nothing. 0 before the editor is built. |
| `isEmpty` _(read-only)_ | Read-only, via a ref: `el.isEmpty`. |
| `execCommand(name)` | Run one editor command by name, the same ones the toolbar runs. Does nothing before the editor is built. |
| `focus()` | Moves focus to it. |
| `blur()` | Removes focus from it. |
| `setJSON(json)` | Replace the document with this JSON, waiting for the editor when it is not built yet. |
| `setHTML(markup)` | Replace the document with this HTML, waiting for the editor when it is not built yet. |
| `setMarkdown(markdown)` | Replace the document with this Markdown, waiting for the editor when it is not built yet, and for the Markdown parser the first time it is needed (a chunk; with output="markdown" it is already there). |
| `clear()` | Clears the value. |

**Events:** `pdx-blur` — The editing area lost focus.; `pdx-focus` — The editing area received focus.; `pdx-mention-add` → `detail: { id: string; label: string }` — A mention was inserted.; `pdx-paste` → `detail: { html: string; text: string; files: File[]; plain: boolean }` — A paste is about to go in (#1850), with what the clipboard holds: `html` ('' when there is none), `text`, the `files`, and `plain` when it pastes as text. `preventDefault()` refuses it; a listener may rewrite the detail, and what it leaves is pasted, through the same cleanup as the clipboard.; `pdx-ready` → `detail: { editor: EditorView }` — The editor is built; the imperative API has been there since setup.; `value-change` → `detail: { value: unknown }` — Fired when the component writes `value`. Does not bubble.

**Renders:** roles `status`

**States:** `:state(readonly)` — `readonly` is set; the text is not editable and the textbox is aria-readonly.; `:state(fullscreen)` — The editor fills the window, over the page, which does not scroll; Escape leaves it.; `:state(printing)` — The page is printing this editor's document, alone and at its full length.; `:state(over-limit)` — The text is longer than `maxlength`, which only a value set from outside can make it; the form validity is `tooLong` and the count shows it.

**Parts:** `[data-part="toolbar"]` — The formatting toolbar, with `toolbar-mode="top"`.; `[data-part="field"]` — The frame around the text: its height and scrolling.; `[data-part="input"]` — The editing area, a contenteditable `role="textbox"`.; `[data-part="source"]` — The HTML source view, a textarea in the editing area's place while `source` is on.; `[data-part="count"]` — The character count under the editing area, `N/max` or `N`, with `show-count`.; `[data-part="upload"]` — The line under the editing area while a pasted or dropped image uploads, `role="status"`: a row per file with its progress and a Cancel button; hidden when nothing uploads.

**Tokens:** `--pdx-rt-sticky-offset` — How far below the top of the window a `sticky-toolbar` stops: the height of the app's fixed header. `0px` by default.; `--pdx-rt-leading-content` — The line height of the editor's text. `1.7` by default.; `--pdx-rt-leading-tight` — The line height of a paragraph or heading set to Tight (#1863). `1.25` by default.; `--pdx-rt-leading-normal` — The line height of a paragraph or heading set to Normal. `1.5` by default.; `--pdx-rt-leading-loose` — The line height of a paragraph or heading set to Loose. `2` by default.. Set one at `:root`, on a subtree, or on the element itself.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Standard Editor** — Full toolbar with formatting, text and highlight colours from the theme, subscript and superscript, paragraph and headings 1 to 6 from one menu, indent and outdent for list items and for paragraphs, the list menu's styles (discs, circles, squares; numbers, letters, roman numerals) and its start number, code blocks with a language menu, links, tables and clear formatting. Try Markdown shortcuts: `# ` to `###### ` for headings, `**bold**`, `*italic*`, `~~strike~~`, `` `code` ``, `> ` for a quote, `- ` and `1. ` for lists, `[ ] ` for a task, `` ```js `` for a code block, `---` for a rule; an address followed by a space becomes a link, and Backspace right after a shortcut undoes it. Ctrl+K on a selection, or the link button, opens a link popover; inside the existing link it opens filled in, to edit or remove it. The image button asks for an address and an alt text, or marks the image decorative. A paste keeps clean formatting; Ctrl+Shift+V pastes as plain text, and the clipboard button next to redo (`pasteText`, in no preset) makes every paste plain text until it is pressed again.

```html
<div class="demo-area">
  <pdx-rich-text
    toolbar="bold italic underline strike subscript superscript | textColor highlightColor clearFormatting | heading align list indent outdent quote codeblock | link image table hr insertSymbol | undo redo pasteText | find source | fullscreen print shortcuts"
    placeholder="Start writing..."
    min-height="300px"
    :value="doc"
    aria-label="Release notes"
    @value-change="onDocChange"
  ></pdx-rich-text>
</div>
```

```js
// A short document to start from, so the toolbar has something to act on.
const doc = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Release notes' }] },
    { type: 'paragraph', content: [
      { type: 'text', text: 'This release makes the editor ' },
      { type: 'text', text: 'faster', marks: [{ type: 'bold' }] },
      { type: 'text', text: ' on long documents and adds ' },
      { type: 'text', text: 'task lists', marks: [{ type: 'italic' }] },
      { type: 'text', text: '. ' },
      { type: 'text', text: 'Breaking:', marks: [{ type: 'textColor', attrs: { color: 'oklch(0.5 0.18 25)' } }] },
      { type: 'text', text: ' the old export format is ' },
      { type: 'text', text: 'deprecated', marks: [{ type: 'highlight' }] },
      { type: 'text', text: '. Formulas keep their subscripts: CO' },
      { type: 'text', text: '2', marks: [{ type: 'subscript' }] },
      { type: 'text', text: '. The details are in the ' },
      { type: 'text', text: 'migration guide', marks: [{ type: 'link', attrs: { href: 'https://example.com/migration', target: '_blank' } }] },
      { type: 'text', text: '.' },
    ]},
    { type: 'paragraph', attrs: { indent: 1 }, content: [
      { type: 'text', text: 'An indented note: the indent buttons move it in and out.' },
    ]},
    { type: 'bulletList', content: [
      { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Paste from Word keeps headings and lists' }] }] },
      { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Links open in a new tab with Ctrl+click' }] }] },
    ]},
    { type: 'orderedList', attrs: { start: 1, listStyle: 'lower-alpha' }, content: [
      { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'A lettered list: the list menu changes its style' }] }] },
      { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'and Start at… the letter it begins from' }] }] },
    ]},
  ],
};

function onDocChange(e) {
  // the content in e.detail.value; the word count is e.currentTarget.getWordCount()
}
```

**Bubble Toolbar** — No fixed toolbar: select text and a floating one appears above it. Select a word in the paragraph, or let the button select first draft for you.

```html
<div class="demo-area">
  <pdx-button size="sm" variant="outline" @click="selectDraft">Select "first draft"</pdx-button>
  <pdx-rich-text
    :ref="editor"
    :toolbar-mode="'bubble'"
    :toolbar="false"
    :value="doc"
    aria-label="Bubble toolbar demo"
    min-height="160px"
  ></pdx-rich-text>
</div>
```

```js
let editor = $signal(null);

const doc = {
  type: 'doc',
  content: [
    { type: 'paragraph', content: [
      { type: 'text', text: 'Write the first draft without stopping, then come back and make the words that matter stand out.' },
    ]},
  ],
};

/** Select "first draft" in the text, as a reader would with the mouse: the bubble follows the selection. */
function selectDraft() {
  const area = editor?.querySelector('[role="textbox"]');
  if (!area) return;
  const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const at = node.textContent.indexOf('first draft');
    if (at < 0) continue;
    area.focus();
    const range = document.createRange();
    range.setStart(node, at);
    range.setEnd(node, at + 'first draft'.length);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    return;
  }
}
```

**A toolbar that fits** — The toolbar is one row at any width: the groups it has no room for go into the More menu at its end, from the last one back, and come out again when the room does. Here the full toolbar in a narrow column; every item is reached from More, with the mouse or the arrow keys. _(from the live demo)_

```html
<div class="demo-area narrow">
  <pdx-rich-text
    toolbar="full"
    :value="shortDoc"
    label="Narrow editor"
    min-height="120px"
  ></pdx-rich-text>
</div>
```

**Sticky toolbar** — With `sticky-toolbar` the toolbar stays at the top of the window while a long document scrolls under it; `--pdx-rt-sticky-offset` stops it below the app's own header. Scroll the page through this document. _(from the live demo)_

```html
<div class="demo-area">
  <pdx-rich-text
    sticky-toolbar
    toolbar="bold italic underline | heading list | link | undo redo"
    :value="longDoc"
    label="Long document"
  ></pdx-rich-text>
</div>
```

**Size, font and line height** — Text is Small, Normal or Large and in the default, heading or monospace font; a paragraph is Tight, Normal or Loose. Each value is one of the theme's tokens, never a free CSS size, so a document follows the theme it is shown in. Change the theme to see it. _(from the live demo)_

```html
<div class="demo-area">
  <pdx-rich-text
    toolbar="fontSize fontFamily lineHeight | bold italic | undo redo"
    :value="fontsDoc"
    label="Formatted note"
    min-height="120px"
  ></pdx-rich-text>
</div>
```

**Editing the HTML** — The `source` button shows the document's HTML, one block per line, and lets you edit it. Press it again, or click outside, and the HTML becomes the document in one undo step, through the same cleanup as a paste: a script or an `onclick` typed there does not survive. _(from the live demo)_

```html
<div class="demo-area">
  <pdx-rich-text
    toolbar="bold italic | heading | undo redo | source"
    :value="shortDoc"
    label="Editable source"
    min-height="120px"
  ></pdx-rich-text>
</div>
```

**A bubble of your own** — With `toolbar-mode="bubble"`, `toolbar` says what the bubble offers. This one has bold, italic and link only; select a word to see it.

```html
<section>
  <h2 class="pdx-txt-heading" id="rt-toolbar-overflow">A toolbar that fits</h2>
  <p class="pdx-txt-small pdx-ink-muted">
    The toolbar is one row at any width: the groups it has no room for go into the More menu at its
    end, from the last one back, and come out again when the room does. Here the full toolbar in a
    narrow column; every item is reached from More, with the mouse or the arrow keys.
  </p>

  <div class="demo-area narrow">
    <pdx-rich-text
      toolbar="full"
      :value="shortDoc"
      label="Narrow editor"
      min-height="120px"
    ></pdx-rich-text>
  </div>
</section>

<section>
  <h2 class="pdx-txt-heading" id="rt-sticky-toolbar">Sticky toolbar</h2>
  <p class="pdx-txt-small pdx-ink-muted">
    With <code>sticky-toolbar</code> the toolbar stays at the top of the window while a long
    document scrolls under it; <code>--pdx-rt-sticky-offset</code> stops it below the app's own
    header. Scroll the page through this document.
  </p>

  <div class="demo-area">
    <pdx-rich-text
      sticky-toolbar
      toolbar="bold italic underline | heading list | link | undo redo"
      :value="longDoc"
      label="Long document"
    ></pdx-rich-text>
  </div>
</section>

<section>
  <h2 class="pdx-txt-heading" id="rt-fonts">Size, font and line height</h2>
  <p class="pdx-txt-small pdx-ink-muted">
    Text is Small, Normal or Large and in the default, heading or monospace font; a paragraph is
    Tight, Normal or Loose. Each value is one of the theme's tokens, never a free CSS size, so a
    document follows the theme it is shown in. Change the theme to see it.
  </p>

  <div class="demo-area">
    <pdx-rich-text
      toolbar="fontSize fontFamily lineHeight | bold italic | undo redo"
      :value="fontsDoc"
      label="Formatted note"
      min-height="120px"
    ></pdx-rich-text>
  </div>
</section>

<section>
  <h2 class="pdx-txt-heading" id="rt-source">Editing the HTML</h2>
  <p class="pdx-txt-small pdx-ink-muted">
    The <code>source</code> button shows the document's HTML, one block per line, and lets you edit it.
    Press it again, or click outside, and the HTML becomes the document in one undo step, through the
    same cleanup as a paste: a script or an <code>onclick</code> typed there does not survive.
  </p>

  <div class="demo-area">
    <pdx-rich-text
      toolbar="bold italic | heading | undo redo | source"
      :value="shortDoc"
      label="Editable source"
      min-height="120px"
    ></pdx-rich-text>
  </div>
</section>

<section>
  <h2 class="pdx-txt-heading" id="rt-bubble-config">A bubble of your own</h2>
  <p class="pdx-txt-small pdx-ink-muted">
    With <code>toolbar-mode="bubble"</code>, <code>toolbar</code> says what the bubble offers. This one
    has bold, italic and link only; select a word to see it.
  </p>

  <div class="demo-area">
    <pdx-rich-text
      toolbar-mode="bubble"
      toolbar="bold italic | link"
      :value="shortDoc"
      label="Comment"
      min-height="100px"
    ></pdx-rich-text>
  </div>
</section>
```

```js
const line = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const shortDoc = {
  type: 'doc',
  content: [line('Select a word, or open More at the end of the toolbar for what did not fit.')],
};
const marked = (text, type, attrs) => ({ type: 'text', text, marks: [{ type, attrs }] });
const fontsDoc = {
  type: 'doc',
  content: [
    { type: 'paragraph', attrs: { lineHeight: 'loose' }, content: [
      { type: 'text', text: 'A loose paragraph with ' }, marked('large', 'fontSize', { size: 'large' }),
      { type: 'text', text: ' and ' }, marked('small', 'fontSize', { size: 'small' }),
      { type: 'text', text: ' text, a ' }, marked('heading font', 'fontFamily', { family: 'heading' }),
      { type: 'text', text: ' and ' }, marked('monospace', 'fontFamily', { family: 'mono' }), { type: 'text', text: '.' },
    ] },
    { type: 'paragraph', attrs: { lineHeight: 'tight' }, content: [{ type: 'text', text: 'A tight paragraph: put the caret here and open Line height.' }] },
  ],
};
const topics = ['Scope', 'Timeline', 'Budget', 'Risks', 'Team', 'Next steps'];
const longDoc = {
  type: 'doc',
  content: topics.flatMap((topic) => [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: topic }] },
    line(`${topic}: the part of the plan that the review looks at first, written out at length so the page has something to scroll through.`),
    line('Each section keeps the toolbar in reach: it stays at the top of the window while the text moves under it.'),
    line('Format a line here, then scroll on: the buttons are still where they were.'),
  ]),
};
```

**Compact (Comments)** — Minimal toolbar for comment fields, chat input, etc.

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
<h3 class="pdx-txt-heading">Review selected text</h3>
<p>Select words, then press Ctrl or Cmd + Shift + E, or use the Highlight button. Undo restores the previous formatting.</p>
<pdx-rich-text label="Review draft" toolbar="review | undo redo" :extensions="tools"
  output="html" value="<p>Check this date before publishing.</p>"></pdx-rich-text>
```

```js
import { MinimalKit, marksAtSelection, shortcut, toggleMark } from '@pdxui/ui/rich-text/extensions';
import type { CommandFn, Extension } from '@pdxui/ui/rich-text/extensions';

const highlight = toggleMark('highlight');
const review: CommandFn = (state, dispatch) =>
  state.selection.anchor !== state.selection.head && highlight(state, dispatch);
const notes: Extension = {
  name: 'reviewNotes',
  commands: () => ({ review }),
  keymap: () => ({ 'Mod-Shift-e': shortcut('highlight', 'editing', review) }),
  buttons: {
    review: {
      icon: 'highlighter', label: 'highlight',
      isActive: state => marksAtSelection(state.doc, state.selection).some(mark => mark.type === 'highlight'),
    },
  },
};
const tools = [MinimalKit, notes];
```

**Code and tables** — A code block names its language and is highlighted as you type (JS, TS, Python, Java, C#, Go, Rust, HTML, CSS, SQL). A table is a grid of cells, each holding any block; type in a cell, Tab moves to the next and adds a row at the end. Drag across cells, or Shift+click, to select a rectangle and merge it; split a merged cell back. Drag a column's edge to resize it. The table button inserts one from an 8×8 size grid; with the caret in a table it adds and deletes rows and columns, merges and splits, toggles the header row and column, or deletes the table, and the highlight color colours the cell.

```html
<div class="demo-area">
  <pdx-rich-text :value="doc" aria-label="Code and tables" min-height="auto"></pdx-rich-text>
</div>
```

```js
const para = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const cell = (text, header = false) => ({ type: 'tableCell', attrs: { header }, content: [para(text)] });
const row = (cells, header = false) => ({ type: 'tableRow', content: cells.map((c) => cell(c, header)) });

const doc = {
  type: 'doc',
  content: [
    { type: 'codeBlock', attrs: { language: 'ts' }, content: [{ type: 'text', text:
      "export function total(lines: { qty: number; price: number }[]): number {\n  return lines.reduce((sum, l) => sum + l.qty * l.price, 0);\n}" }] },
    { type: 'table', content: [
      row(['Plan', 'Seats', 'Price'], true),
      row(['Starter', '5', '€ 9']),
      row(['Team', '25', '€ 39']),
    ]},
  ],
};
```

**Mentions and variables**

```html
<div class="demo-area">
  <pdx-rich-text
    :mention-source="people"
    :variables="variables"
    toolbar="bold italic link | variable"
    :value="doc"
    aria-label="Reply template"
    min-height="160px"
    @pdx-mention-add="e => lastMention = e.detail.label"
    @value-change="e => html = e.detail.value"
    output="html"
  ></pdx-rich-text>
  <p class="pdx-txt-small pdx-ink-muted">Last mentioned: <strong>{{ lastMention || '—' }}</strong></p>
  <pre class="html-out"><code>{{ html }}</code></pre>
</div>
```

```js
let lastMention = $signal('');
let html = $signal('');

const people = [
  { id: 'u1', label: 'Mara Rossi' },
  { id: 'u2', label: 'Marco Bianchi' },
  { id: 'u3', label: 'Luca Verdi' },
  { id: 'u4', label: 'Giulia Neri' },
];

const variables = [
  { key: 'customer.name', label: 'Name', group: 'Customer' },
  { key: 'customer.email', label: 'Email', group: 'Customer' },
  { key: 'order.number', label: 'Number', group: 'Order' },
  { key: 'order.total', label: 'Total', group: 'Order' },
];

const doc = '<p>Dear <span data-variable="customer.name">{{customer.name}}</span>, your order '
  + '<span data-variable="order.number">{{order.number}}</span> has shipped. '
  + '<span data-mention="u3">@Luca Verdi</span> will follow up.</p>';
```

**Paste and drop** — A paste keeps clean formatting and lands at the caret; Ctrl+Shift+V pastes as plain text. A drop is a paste where it is dropped: drag text from another page and a line shows where it lands; drag a selection inside the editor and it moves. Before anything goes in, the editor fires a cancelable `pdx-paste` with what the clipboard or the drop holds: this one takes the links out of what is pasted, and refuses a paste of files. What a listener writes goes through the same cleanup as the clipboard.

```html
<div class="demo-area">
  <pdx-rich-text
    toolbar="bold italic link | undo redo pasteText"
    aria-label="Paste here"
    min-height="140px"
    @pdx-paste="onPaste"
  ></pdx-rich-text>
  <p class="pdx-txt-small pdx-ink-muted">Last paste: <strong>{{ lastPaste || '—' }}</strong></p>
</div>
```

```js
let lastPaste = $signal('');

function onPaste(e) {
  const { html, text, files, plain } = e.detail;
  if (files.length > 0) {
    e.preventDefault();
    lastPaste = `refused: ${files.length} file(s)`;
    return;
  }
  // Keep the link text, drop the link.
  e.detail.html = html.replace(/<a\b[^>]*>|<\/a>/gi, '');
  lastPaste = `${plain ? 'plain' : 'formatted'}, ${text.length} characters`;
}
```

**Images through a file provider** — With a `provider`, the image button offers Upload and Browse beside the address, and a pasted image file is uploaded to `/images`; while it uploads, the line under the text shows its progress and a Cancel button, and it goes in where it was pasted. A pasted image has no alt text: select it and use Alt text in its toolbar. Here the store is the in-memory provider; what it holds is listed under the editor.

```html
<div class="demo-area">
  <pdx-rich-text
    toolbar="bold italic | image | undo redo"
    aria-label="Write with images"
    min-height="160px"
    :provider="store"
    @value-change="list()"
  ></pdx-rich-text>
  <button type="button" @click="prepare = true">Prepare an image</button>
  @defer (when (prepare)) {
    <p>Rotate or filter a photo, then choose Image and Browse in the toolbar to insert it from the images folder.</p>
    <pdx-file-upload accept="image/*" :edit="['rotate', 'filter']" max-size="1048576"
      auto :uploader="saveImage" @pdx-success="list()" label="Add to images"></pdx-file-upload>
  }
  <ul class="files pdx-txt-small">
    @for (files as file; track file) { <li><code>{{ file }}</code></li> }
  </ul>
</div>
```

```js
import type { FileProvider } from '@pdxui/ui/file-provider';
import { createMemoryFileProvider } from '@pdxui/ui/file-provider/memory';

const store: FileProvider = createMemoryFileProvider();
// The folder the editor uploads to, made up front so the list below has something to read before the
// first upload (the editor would make it then).
const folder = store.createFolder('/images');
let prepare = $signal(false);

async function saveImage(file: File, options: { signal: AbortSignal }) {
  await folder;
  return store.upload('/images', file, { signal: options.signal });
}

let files = $signal<string[]>([]);

async function list(): Promise<void> {
  await folder;
  const listed = await store.list('/images');
  files = listed.entries.map((e) => `/images/${e.name} · ${Math.round((e.size ?? 0) / 1024)} KB`);
}
```

**Character count and limit** — `maxlength` stops typing at the limit and cuts a paste to what fits, formatting kept up to the cut; `show-count` draws the count under the text, and announces it once the limit is reached. Characters are counted as a reader counts them: a mention is its name, an image is nothing. A longer value set from outside is never cut: the second editor is `:state(over-limit)` and, in a form, `tooLong`.

```html
<div class="demo-area">
  <pdx-rich-text
    toolbar="bold italic | undo redo"
    aria-label="Summary, at most 140 characters"
    min-height="100px"
    maxlength="140"
    show-count
  ></pdx-rich-text>
  <pdx-rich-text
    toolbar="bold italic | undo redo"
    aria-label="Title, at most 20 characters"
    output="html"
    value="<p>A title that runs past its limit</p>"
    min-height="60px"
    maxlength="20"
    show-count
  ></pdx-rich-text>
</div>
```

**Markdown output**

```html
<div class="demo-area">
  <pdx-rich-text
    toolbar="heading | bold italic strike code | bulletList orderedList taskList | link | undo redo"
    output="markdown"
    :value="start"
    aria-label="Release notes"
    min-height="160px"
    @value-change="e => markdown = e.detail.value"
  ></pdx-rich-text>
  <pre class="md-out"><code>{{ markdown || start }}</code></pre>
</div>
```

```js
const start = '## Release notes\n\nThe editor now writes **Markdown**, ~~not only~~ besides HTML.\n\n'
  + '- [x] Markdown as a value\n- [ ] Markdown everywhere\n';
let markdown = $signal('');
```

**Video** — The `video` button, in the `full` preset, embeds a YouTube or Vimeo video from its link: the provider is recognised as the link is typed, and any other host is refused. The player is a sandboxed iframe built from the provider and the video's id; the value never holds one. It carries the provider's link, marked `data-pdx-embed`, which is a plain link anywhere the value is shown outside the editor, and an iframe in a value or a paste is removed and never becomes a video.

```html
<div class="demo-area">
  <pdx-rich-text
    toolbar="bold italic | link image video | undo redo"
    output="html"
    :value="start"
    aria-label="Lesson notes"
    min-height="160px"
    @value-change="e => saved = e.detail.value"
  ></pdx-rich-text>
  <pre class="html-out"><code>{{ saved || start }}</code></pre>
</div>
```

```js
const link = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ';
const start = '<p>Watch the short film, then answer the questions below.</p>\n'
  + `<p><a href="${link}" data-pdx-embed="youtube:aqz-KE-bpKQ">${link}</a></p>\n`
  + '<p>What does the opening scene tell us?</p>';
let saved = $signal('');
```

**Find and replace** — Ctrl+F (Cmd+F) in the text opens the search at the top of the editor; Ctrl+H (Cmd+Option+F on a Mac) opens it with a replacement. Enter and Shift+Enter move between the matches, Escape closes it and puts the caret back. A word split between formats is one match; Replace all is one undo step.

```html
<div class="demo-area">
  <pdx-rich-text
    :value="sampleDoc"
    toolbar="bold italic | find | undo redo"
    max-height="220px"
    label="Release notes"
  ></pdx-rich-text>
</div>
```

```js
const line = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const sampleDoc = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Release notes' }] },
    { type: 'paragraph', content: [
      { type: 'text', text: 'The ' },
      { type: 'text', text: 'edi', marks: [{ type: 'bold' }] },
      { type: 'text', text: 'tor now finds text across formats.' },
    ]},
    line('The editor keeps the marks of the text it replaces.'),
    line('Search the editor for "editor", then replace it with "composer".'),
    line('Match case and whole word narrow the search.'),
    line('A long document scrolls under the search bar, which stays on top.'),
    line('The current match is scrolled into view below the bar.'),
    line('Every editor on a page has a search of its own.'),
  ],
};
```

**Special characters and emoji** — The Ω button opens a panel of characters a keyboard lacks: currency, math, arrows, typographic punctuation, accented Latin letters and Greek, each named in the app's language, and every Unicode emoji on a tab of its own, loaded when it is opened. The search finds a character by its name ("arrow", "euro", "smile"); the arrows move across the grid and Enter inserts at the caret, in the formatting there. The last characters used come first.

```html
<div class="demo-area">
  <pdx-rich-text
    :value="sampleDoc"
    toolbar="bold italic | insertSymbol | undo redo"
    label="Price list"
  ></pdx-rich-text>
</div>
```

```js
const line = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const sampleDoc = {
  type: 'doc',
  content: [
    line('Annual plan: 120 € per seat, 10% off above 50 seats.'),
    line('Delivery in 3–5 working days → see the terms §4.'),
  ],
};
```

**Fullscreen and print** — The fullscreen button lays the editor over the whole window for long writing, the page behind it still; Escape, or the button again, puts it back. The print button prints the document alone, at its full length and in the theme's type: not the toolbar, not the page around it, and not cut at the editor's height, here 180px.

```html
<div class="demo-area">
  <pdx-rich-text
    :value="sampleDoc"
    toolbar="bold italic | heading list | undo redo | fullscreen print"
    max-height="180px"
    label="Meeting notes"
  ></pdx-rich-text>
</div>
```

```js
const line = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const sampleDoc = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Quarterly review' }] },
    line('Revenue grew in every region, the north most of all, on the new contracts signed in the spring.'),
    line('Support tickets fell by a fifth after the onboarding guide was rewritten.'),
    line('Hiring: two engineers and a designer join next month; the open roles stay open until filled.'),
    line('Next steps: close the year with the migration done, and plan the spring release in January.'),
    line('Risks: the supplier change in March, and the holidays falling on the release week.'),
  ],
};
```

**Keyboard shortcuts dialog** — Alt+0 in the text, or the keyboard button at the end of the toolbar, opens the editor's shortcuts, grouped as text, blocks, lists and editing. The list is read from the editor's extensions when it opens, so an editor built with fewer extensions lists fewer keys, and the toolbar's tooltips read their shortcut from the same place. On a Mac the keys read ⌘ and ⌥. Escape closes it and puts the caret back where it was.

```html
<div class="demo-area">
  <pdx-rich-text
    value="<p>Put the caret here and press Alt+0.</p>"
    output="html"
    toolbar="bold italic underline | heading list | link | undo redo | shortcuts"
    label="Notes"
  ></pdx-rich-text>
</div>
```

**Read Only** — Content renderer — same styling, no editing.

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

```js
const sampleDoc = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Welcome to pdx-rich-text' }] },
    { type: 'paragraph', content: [
      { type: 'text', text: 'This is a ' },
      { type: 'text', text: 'zero-dependency', marks: [{ type: 'bold' }] },
      { type: 'text', text: ' rich text editor with ' },
      { type: 'text', text: 'design-token', marks: [{ type: 'italic' }] },
      { type: 'text', text: ' native theming.' },
    ]},
    { type: 'bulletList', content: [
      { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Markdown shortcuts' }] }] },
      { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: '10-language syntax highlighting' }] }] },
      { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'CSS Grid tables (no contentEditable quirks)' }] }] },
    ]},
    { type: 'paragraph', content: [
      { type: 'text', text: 'Try the ' },
      { type: 'text', text: 'editor above', marks: [{ type: 'highlight' }] },
      { type: 'text', text: ' to see it in action.' },
    ]},
  ],
};
```

**Features** — Each one is shown above: follow the card to its section.

```html
<div class="feature-grid">
  <a class="feature-card" href="#rt-standard-editor">
    <strong>Markdown Shortcuts</strong>
    <span class="pdx-txt-small pdx-ink-muted">#, **, *, ~~, `, >, -, 1., [ ], ```, ---, links</span>
  </a>
  <a class="feature-card" href="#rt-bubble-toolbar">
    <strong>Bubble Toolbar</strong>
    <span class="pdx-txt-small pdx-ink-muted">Formatting that follows the selection</span>
  </a>
  <a class="feature-card" href="#rt-code-and-tables">
    <strong>10 Languages</strong>
    <span class="pdx-txt-small pdx-ink-muted">JS, TS, Python, Java, C#, Go, Rust, HTML, CSS, SQL</span>
  </a>
  <a class="feature-card" href="#rt-code-and-tables">
    <strong>CSS Grid Tables</strong>
    <span class="pdx-txt-small pdx-ink-muted">Any block in a cell, no &lt;table&gt; quirks</span>
  </a>
  <a class="feature-card" href="#rt-mentions">
    <strong>Mentions and Variables</strong>
    <span class="pdx-txt-small pdx-ink-muted">@ people and mail-merge placeholders, as chips</span>
  </a>
  <a class="feature-card" href="#rt-read-only">
    <strong>Read Only</strong>
    <span class="pdx-txt-small pdx-ink-muted">The same document, rendered without editing</span>
  </a>
</div>
```
