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
