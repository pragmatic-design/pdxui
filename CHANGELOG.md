# Changelog

Changes that an app built on PDX UI can notice. Newest first.

This project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html) and
[Conventional Commits](https://www.conventionalcommits.org/). Pre-release versions (`-alpha.N`, `-beta.N`)
may introduce breaking changes between versions; stable releases (`1.0.0` and later) follow strict
semver.

## Unreleased

### Component and service updates

- `pdx-scroll-spy` supports `strategy="start"` for article outlines. A heading
  stays active as the reader moves through a long section.
- `pdx-code-viewer` displays read-only source with file selection, search, line
  highlights, copy and optional full screen. Code Editor and rich text code
  blocks now support PDX including embedded scripts and styles. Code Viewer
  and Code Editor also accept standalone HTML and CSS. Import `pdxTokens` from
  `@pdxui/ui/code-editor/pdx-color` to colour a Diff Viewer.

#### Data, planning and forms

- Data Grid fits columns to the available space, supports content and weighted
  sizing, and lets users reset widths or resize with Alt+Shift+Left/Right.
  Frozen columns, tree rows and keyboard selection work with virtual windows.
  Filters reserve space in the header and share typed conditions, distinct
  values and remote searches with Filter Builder.
- Row dialogs stay open while polling the same record. Untouched fields
  follow incoming values, and Save merges only edited fields. A change of
  source, row identity or editable schema emits `pdx-row-edit-cancel`.
- Pivot Grid supports local and remote aggregation, row and column hierarchies,
  drill-through, measure filters, sorting, frozen columns, range selection,
  clipboard and CSV. Use `createQueryReport` to build reports from queries.
- Gantt adds working calendars, dependencies, editing, baselines, drag previews
  and undo. Calendar headings, previews and inspectors follow the app locale.
  Org Chart windows large hierarchies. Scheduler supports resource planning.
  Kanban adds column commands, drag reordering and shared sources.
- Data Grid, Form and Auto Form can display skeletons while loading. Forms
  support summaries, grouped validation, cancellation and focusing an invalid
  field. `source.sync({ throwOnWriteError: true })` distinguishes a rejected
  write from a successful write followed by a failed refresh.
- Select and Autocomplete follow replacement sources. Time Picker offers an
  optional analog dial. Back and Backspace return to hours without discarding
  minutes. Localized inputs, OTP, tabs, inline editors and floating labels
  support additional layouts. Textareas resize with their container.
- Charts add histogram, funnel and heatmap views with keyboard interaction
  and point events. Use `compareMetric` for KPI comparisons.

#### Editing, files and media

- Code Editor loads syntax support on demand. JSON Editor offers a source
  view. Diff Viewer windows large comparisons. Block Editor supports text,
  code and image blocks, slash commands, reordering and undo.
- File Manager, File Upload and File Preview share preview and transfer
  workflows. File Manager can open as a modal picker. Image Editor adds
  layers, annotations, text and filters. Rich Text supports custom commands.
- Video Player loads media on request and offers optional trimming, timed
  cues and selection tools. `youtubePlayer(id, start)` mounts an iframe.
  To download the YouTube SDK into the host page after consent, explicitly
  pass `{ loadSdk: true }` as the third argument.
- PDF documents use independent workers. Call `destroy()` to release one.
  Printable reports accept language, writing direction and page layout.
  A report without a language uses `und` and system colours for print.

#### Diagrams, communication and public sites

- Diagram and Whiteboard share drawing, connection and camera tools.
  Import supported Mermaid diagrams, attach content and edit connectors.
  Workflow and Workflow Editor support execution views and rehearsal.
  Knowledge Graph and Knowledge Graph 3D explore citations and linked records.
- Chat accepts local messages, a DataSource or a live session. It keeps
  initial history quiet and announces incoming replies. Speech Button
  exposes speech input. Command approval requires a synchronous
  `true` result. Finish asynchronous checks before granting approval.
- Share supports native and social actions. Public links omit the query and
  fragment unless you allow specific query keys with `publicQuery`.
  Navigation Menu supports wider site navigation. Map supports directories,
  markers and optional tile layers. Barcode, QR Code, Code Scanner, Color
  Gradient and CAPTCHA have dedicated entries.
- The gallery adds live controls, examples, source, typed methods and events,
  plus service recipes. Component pages can still show API details when an
  example fails to load, and examples when API details are unavailable.

#### Framework and tooling

- New helpers cover motion sequences, parallax, tours, spotlights, audio
  cues, formatting, container size, clipboard, transfers and grouped history.
  Motion respects reduced-motion preferences. Shared listeners and scoped
  providers release their subscriptions when a component disconnects.
- `createOutbox` coordinates offline writes. Offline queue snapshots are
  detached from the active queue. Auth refreshes share an in-flight exchange.
  `useQuery` supports request caching. Router query updates support push
  history, and a generated page can read its query before the first load.
- Escape cancels a sortable drag before closing a containing dialog. Nested
  controls can claim a swipe without blocking later gestures. Grid touches
  stay with the grid. Horizontal reordering follows reading direction.
- The compiler validates known primitive button arguments with
  `PDX_ACTION_ARG_TYPE`. The editor and `pdx check --types` also check object
  arguments, aliases and typed imports. Local DOM writes can supply an
  argument imperatively. Use `:ref` if another component sets it.
- Builds defer optional tools and deduplicate initial styles. DevTools
  adds inspection of state and layout. The component and service catalogues
  include examples and typed reference material for agents.

- The compiler can omit unused controls for local text/select schemas and
  explicit text inline editors. For imperative changes of schema or editor type,
  import the normal UI entry explicitly. Precompiled components using the new
  registrations need the matching UI package.
- On supported Vite 6 client builds, concurrent imports wait for shared CSS.
  A failed stylesheet can be requested again on retry.

- Removing a form row moves validation and save paths with the remaining fields.
  Undo and redo retain the original value for PATCH saves across page changes.
- A pointer drag can take over from a keyboard lift. Lazy trees keep completed
  branches on immutable updates with stable IDs, loader and field mapping.
  CSS exit animations release their nodes within the one-second fallback.
- Clearing loaded locales also invalidates existing loaders and late replies.
  Persisted offline queues check storage on startup and reconnect instead of
  taking a Web Lock before every online write.
- Data grids prepare reachable panels at idle where the connection permits.
  A text filter loads just the operator and text controls. Opening a filter
  waits for its controls, including when the page skips prefetching.

- A DataSource passes an optional AbortSignal as the second argument to transport's
  `read` method. REST and Pragmatic reads stop on replacement or disposal. Custom
  transports can forward the signal to fetch. A refresh directly after a setter
  now sends one request and waits for that result.

- Routed pages receive their parameters before connecting. For nested routes,
  the deepest matched page announces the destination after it mounts. Focus
  stays with the root page while a child loads.

- `pdx-image` can recover from a failed load when the source changes. A new
  authenticated source supersedes the previous request, and presentation
  changes no longer start a lazy download before the image nears the viewport.
- Server rendering omits empty CSS declarations in style bindings and objects,
  matching the client when a component has no inline height.

- A direct `@for` of `<tr>` under `<table>` now gets a `<tbody>` on both server
  and client. This keeps edits and the first click intact during hydration.
  Update CSS selectors such as `table > tr` to `table > tbody > tr`.

- Chart redraws coalesce within a frame. The plot, figure label and accessible
  table follow the same source, falling back to inline data when it is cleared.
- Offline replay accepts a session `signal` and an optional `maxAgeMs`. Use a
  separate `dbName` per account when persisting queued writes.
- A slider releases its listeners when removed and ignores a cancelled drag or
  a second pointer. Home and End reach the limits of large signed ranges.
- Reordering a keyed list keeps mounted components inside each row, including
  their local state, focus and selection. Removing a row still runs its cleanups.
- A link follows a new destination after prefetching its previous one. Changing
  `prefetch="never"` on a mounted link now stops or resumes future prefetches.
- A button sets its native size and full-width attributes at render time, so
  they are available before the first animation frame.

- DataSource undo and redo keep the latest server value as the baseline for
  unsaved edits after a live update. A subsequent PATCH uses that value.
- Client-side sorting treats missing fields, nulls, invalid dates and NaN as
  ties at the end in both directions. The next sort field breaks those ties.

- Production client builds targeting `baseline-2026` now use native module
  preload. Explicit Vite preload settings and `baseline-2024` keep their
  previous behaviour.
- The form template no longer registers `pdx-field-group` or `pdx-field-list`
  as a side effect. Schema groups and lists still render as before. If you
  create either standalone element from JavaScript, import
  `@pdxui/ui/field-group` or `@pdxui/ui/field-list` directly. Custom mappings
  and standalone uses of `search-input`, `masked-input`, `checkbox-group`,
  `toggle` and `otp-input` also need their own `@pdxui/ui/<name>` imports.
- ICU plural messages now use the platform's `Intl.PluralRules`. Regional
  variants and fractional counts can select a different form. Exact matches
  such as `=0` still win.

- Unused loader prefetches now expire even on an idle page. A question mark
  inside a fragment no longer sends the fragment to a speculative loader.
- A synchronous deferred loader failure now reaches the error branch. Stale
  retry handlers cannot restart a block that has already recovered.

- Server renders accept a request's locale and dictionaries as a second argument.
  Route translation loaders cache successful bundles by locale and resolved URL.

- The compiler clones single native element rows directly when their bindings
  allow it. Update core and compiler together for the generated `__rowBlock` helper.
- Sortable lists follow scrolling during a drag and restore inline transforms,
  transitions and opacity when the gesture ends.
- Virtual selects support jumping to the last option with the scrollbar or End.
  Home and arrow-key wrapping keep the highlighted option in the rendered window.
- Keyed lists release the effects of a failed row during setup. Clearing or
  unmounting a list continues through the remaining rows if one cleanup throws.
- Field reset cancels outstanding checks and queued saves for that field. Autosaves
  carry drafts, including invalid values. Form disposal releases validation subscriptions.
- Persistent offline queues coordinate replay between tabs with Web Locks. Use server
  idempotency keys to handle interruption after a request reaches the server.
- Sortable lists reject stale moves and detached drop targets. Cancellation leaves the
  source in place. Popovers follow moving anchors and can match their width.
- The grid keeps a cell draft across patches to unrelated rows. Development builds
  explain the inline editing restriction on virtual rows.
- Locale loaders accept independent catalogues for the same language. Concurrent
  requests to one loader coalesce. Date filters use local calendar boundaries.
- The language server renames a model’s derived change event with its bindings.
  DevTools marks deltas involving sampled outlines with `sampled: true`.
- The first flag loads the region import map on demand. This removes the map from the
  eager UI entry and adds a request before the first flag SVG.

- A `pdx-select` with local options now exposes the selected record as soon as the array
  is replaced. Local options no longer load the DataSource implementation.
- In-memory pages and sorted results need fewer copies. Column minima and maxima work
  even when the number of values exceeds the JavaScript engine's argument limit.
- Dragging between sortable lists leaves untouched cards' transforms in place.
- Production `@for` loops keep signal names such as `price` and `price$unit` distinct.
  Server rendering reuses literal opening tags across rows while evaluating dynamic values per render.

- **Migration for `pdx-auto-form`**. With a source, `pdx-submit` now waits for synchronization.
  Listen for `pdx-submit-error` to surface missing records and failed saves. Repeated clicks during
  a save are ignored. Changing records during validation no longer redirects an edit.
- Concurrent `DataSource.sync()` calls wait for queued writes to finish. A second caller
  can now use the returned promise to decide when to inspect `error()`.
- Use `preloadRoutes: 'matched'` to select the initial page's hints from the URL.
  The default remains `['/']`.
- Cancelling an edit invalidates pending drawer validation. Generated controls follow model resets
  and conditional visibility, list input retains focus and the wizard validates the current step.
- Grid filters, column controls and export now load on demand. A failed request emits a bubbling
  `pdx-load-error` event from the control. Escape cancels an opening while the module loads.
- Theme startup works when storage is disabled. A cancelled list render discards unmounted rows.


- A form control disabled through its property is excluded from submission. Re-enabling a
  fieldset preserves a control's own disabled state. Groups follow newly inserted children.
- A removed source or provider releases its context. A missing or invalid copy target raises
  `pdx-error` and leaves the clipboard unchanged. A button reports synchronous action failures
  through `pdx-action-error` too.
- Removing an opening modal releases its scroll lock. A local grid with explicit plain text
  columns keeps the focused cell and selection when a row changes at the same key and position.
- Filter builder loads its own controls directly. The image editor loads its annotation panel
  when annotation is enabled on an editable image.
- Browser builds can omit property accessors and attribute synchronization when no component
  declares props, models, typed slots or variants. The compiler and core packages must be updated together.
- Production builds drop unused development diagnostics from components. The default browser
  build groups icons with identical static imports. A custom manual chunk policy takes precedence.
- After a component is destroyed, DevTools releases its numeric lookup. Reconnecting the
  same element restores the original ID. A group reset in the same frame as a click also
  restores the checked state of its children.
- Static builds install the server DOM before loading shared component chunks. A relation
  picker keeps existing content when it builds its grid. When hydration falls back to a
  fresh render, only the replacement setup receives the mount callback.
- On a hydrated page, an `@if`, `@switch`, `@for` or snippet render now reacts to a change
  before the content it holds. A binding inside `@if (item.list)` no longer reads
  `item.list[0]` after `list` became null, which logged an effect error on generated pages
  only.
- The wizard keeps its footer spacing when loaded without the form stylesheet.
- Route hints coexist with existing module preloads. The editor and CLI check parts drawn by
  imported internal views and modules.

### Migration

- Form sections now honour `validate="onLeave"` when hidden. With `validate="blocking"`,
  await `section.canLeave()` before advancing. The parent still controls `active`.
- Data Grid keeps the ancestors of search results visible and editable for
  unpaged local trees. Update core and UI together. Use `source.localRows?.()`
  for exports that include pending edits outside the current filter.
- DataSource now cancels a previous read and reports loading as soon as the query
  changes, including during a debounce. A view that showed the old rows until the
  debounce ended now sees `loading()` earlier.
- The grid reports a failed clipboard read or write with `pdx-copy-error` instead of
  announcing success, and a failed read of a pending selection with `pdx-load-error`,
  which can be retried.
- The compiler now loads the component stylesheet for plain HTML using the
  accordion, banner, chip, dialog, drawer, keyboard key, menu, pagination,
  stepper, popover, progress, segmented, tab, toast and toolbar classes, and for
  `.pdx-field-warning` and the parts of `.pdx-empty-state`. A bare name shown
  as text, such as `<code>pdx-progress</code>`, no longer imports the sheet.
- Moving a context consumer to another parent invalidates a missed lookup
  immediately. Request the context again to read the new provider.
- Only functions in the outer script scope are exposed to the template. A function
  declared inside a callback is local to it.
- Filter Builder: after Apply in a filter's value popover, focus goes to that chip's label
  (which reopens its editor), not to its remove button. Press Tab to reach the remove button.
- `PDX_DUP_SHORTCUT` warns when a keyboard filter appears twice on one element,
  including reordered modifiers.
- The context menu leaves right-click, Shift+F10 and long press on editable
  targets to the browser. Handled events are respected. Return an empty list to decline a target.
- Scroll spy highlights the first visible section in document order below
  the configured offset. A section entering the lower half of the viewport now counts.
- `--pdx-tab-radius` also controls line tabs and the bordered and card frames.
  Set it on individual pill or segmented strips to keep the other variants unchanged.
- Async form validators receive an `AbortSignal` as their second argument.
  Wrap existing functions that expect other options, for example `value => checkEmail(value, options)`.
- Calling `click()` on a mounted Button, Checkbox, Radio, Switch or Toggle now activates its native control. Button actions and form submit/reset run through the same path as a user click. Remove duplicate manual calls if you were compensating for the host-only event. These refs forward `focus(options)` and `blur()` to the control.
- File Upload and File Manager now start up to three file uploads per control.
  Set `concurrency` to a positive integer to choose another limit. File Upload
  emits `pdx-upload` when a queued file starts. Core adds `createChunkTransfer`
  and `readByteRange` for transports that support resuming at confirmed offsets.
- Custom element bindings keep component property names such as `readonly`,
  `maxlength` and `for`. Native form elements still use their DOM aliases.
  If a custom element exposes `readOnly`, write `:read-only` or `:readOnly`
  explicitly. On `pdx-tag-input`, use `:max-length` for the `maxLength` prop.
  Rebuild with the matching compiler and core for client and server rendering.
- Reusing a toast ID replaces its message in place, including in the waiting queue.
  Use distinct IDs for independent actions. Keyboard focus pauses dismissal.
  A late promise cannot overwrite a newer notification with the same ID.
- A button bound to an action now disables itself while the action's `enabled()`
  guard is false. Show the reason beside the control if you previously relied on
  a click raising `pdx-action-error`. Direct calls still check the guard.
- Data Grid fits columns by default. Set `resize-mode="flex"` for the previous
  width distribution and outermost resize handle.

Four template diagnostics now stop compilation. Check these bindings before upgrading.

- `PDX_ACTION_ARG_TYPE` rejects a button whose `:action-arg` is a string, number or boolean of
  another type than the first parameter of its `@action`, and a button that binds no `:action-arg`
  to an action that requires one. Bind a value of the parameter's type, or correct the parameter.
  A button whose argument is set from script takes a `:ref`.
- `PDX_HANDLER_TARGET` rejects a handler that writes a plain script binding. Declare mutable
  state with `let n = $signal(0)` or call a script function from the handler.
- `PDX_TWO_WAY_MEMBER` rejects `::value="user.name"` on a signal object. Use
  `::value="{ get: () => user.name, set: rename }"` with a script function that replaces
  the object, such as `function rename(name: string) { user = { ...user, name }; }`.
- `PDX_EVENT_MODIFIER` rejects unknown modifiers and `.passive.prevent`. Correct the spelling
  (for example, `@keydown.enter`) and remove `.passive` if the handler must cancel the default.

Two new warnings flag bindings that previously looked effective. For `PDX_HANDLER_SIGNAL`,
call the stored callback with `@click="save()"`. For `PDX_DYNAMIC_ATTRIBUTE`, move static
attributes to a wrapper or put listeners and two-way bindings on a concrete component.

- For an agent-enabled `@action`, the compiler checks whether a template control can run
  the action. It does not follow a callback through a local variable. If
  `const options = { onOk: () => save.execute(draft) }; confirm(options)` triggers
  `PDX_AGENT_ACTION_UNBOUND`, pass the options inline in the handler with
  `confirm({ onOk: () => save.execute(draft) })`.
- A template `@let` now belongs to its own branch or keyed row. A later binding can shadow
  it. Earlier reads keep their original binding, including after a reorder.
- Forms block submission on a failed numeric conversion or edits during asynchronous
  validation. Resetting to another record discards pending input and previous save results.
- With a storage key, a failed token write throws and keeps the previous session. A failed
  clear signs out in memory and throws, so the saved session may return on reload. Supply
  `onStorageError(error, operation)` to handle persistence errors and continue in memory.
  Environments without a storage API use memory only.
- Query changes refresh route loaders while preserving history state and the fragment.
  Child prefetches can reuse a fresh parent whose matching data is already on screen.
  A failing offline replay callback is reported to the global error handler once per
  failed callback and leaves subsequent requests free to proceed.
- On generated pages, document listeners receive each early edit, key and focus event once.
  An interaction while a component is downloading activates its deferred host or block
  when the module arrives. Rebuild generated pages with the matching compiler and core.

### Features

- `<pdx-rich-text>` embeds YouTube and Vimeo videos (#1872). The `video` toolbar button, in the `full`
  preset, takes a video's link and refuses any other host; the editor draws the provider's player in a
  sandboxed, lazy 16:9 iframe built from the provider and the video's id. The value never holds an
  iframe: a video is its provider's link alone in a paragraph, marked `data-pdx-embed="youtube:<id>"`,
  a plain link wherever the value is shown outside the editor, and Markdown writes it as that link. An
  iframe in a value or a paste is still removed. A page with a Content Security Policy needs
  `frame-src https://www.youtube-nocookie.com https://player.vimeo.com`.
- `<pdx-rich-text>` reads and writes Markdown (#1870): `output="markdown"` makes `value` a GFM string,
  and `getMarkdown()` / `setMarkdown(md)` work on any output, waiting for the editor like `setHTML`.
  Headings, quotes, code blocks with their language, bullet, numbered and task lists, images, rules, hard
  breaks and tables come back as they went out, with bold, italic, strikethrough, code, links and
  `==highlight==`; a variable is read back from `{{key}}`, a mention as its `@label` text. What Markdown
  cannot hold is dropped: underline, sub- and superscript, colours, alignment, an image's size and
  caption, merged cells, font, line height and indent. The serializer leaves one blank line between
  blocks (it left two), a hard break and plain text with `=` or `*` in it read back as written, and a
  link whose address the URL policy refuses is read as its text. Reading Markdown is a chunk loaded the
  first time it is needed: an editor with `output="markdown"` is built once it is here, and
  `setMarkdown()` on another output applies once it is.
- `<pdx-rich-text>`'s HTML source view can be edited (#1867). The `source` button, or
  `execCommand('toggleSource')`, puts a textarea (`.pdx-rt-source`, `data-part="source"`) in the editing
  area's place, filled with the document's HTML one block per line and named by the new
  `rich-text.sourceEditor` string; it is read-only in `readonly`. While it is open every other toolbar
  item is `aria-disabled`, `source` is `aria-pressed`, and `value` does not change as you type. Leaving
  it — `source` again, or the editor losing focus, so a form submitted from outside sees the edit —
  reads the HTML back through the same cleanup and whitelist as a paste and replaces the document in one
  undo step: a script, an event handler or an iframe typed there does not survive. It was a read-only
  `<pre>` with inline styles; its look is now `rich-text.css`'s, from the theme's tokens. Its code is a
  chunk loaded the first time it opens.
- `<pdx-rich-text>` text has a size and a font, and a paragraph or heading a line height, from the
  theme's tokens (#1863), never a free CSS value. Small and Large draw `--pdx-text-sm` and
  `--pdx-text-lg`; Heading and Monospace `--pdx-font-heading` and `--pdx-font-mono`; Tight, Normal
  and Loose the editor's `--pdx-rt-leading-tight|normal|loose` (1.25, 1.5, 2), which an app sets from
  above. They are written as `<span data-pdx-size>`, `<span data-pdx-font>` and `<p data-pdx-leading>`
  and read back; a value outside the lists is dropped. The rules that draw them are not scoped to the
  editor, so saved HTML looks the same on any page with the stylesheet. The `full` toolbar has three
  new menus, `fontSize`, `fontFamily` and `lineHeight`. A paste maps its sizes against its own normal
  size (1.2× or more is Large, 0.85× or less Small; a heading's and a subscript's do not count), a
  monospace family to Monospace, and drops any other family and every line height. The content's line
  height reads `--pdx-rt-leading-content` (1.7, as before). New strings: `rich-text.fontSize`,
  `fontSizeSmall`, `fontSizeNormal`, `fontSizeLarge`, `fontFamily`, `fontFamilyDefault`,
  `fontFamilyHeading`, `fontFamilyMono`, `lineHeight`, `lineHeightDefault`, `lineHeightTight`,
  `lineHeightNormal`, `lineHeightLoose`. New icons: `text-size`, `line-height`.
- `<pdx-rich-text>` tables are edited as tables (#1862). A drag across cells, Shift+click or
  Shift+arrows select a rectangle, drawn over the cells and announced with `aria-selected`; Backspace
  empties it. The table menu merges the selection into one cell (`colspan`/`rowspan`, the content
  joined in reading order) and splits a merged cell back, and toggles a header column, whose cells are
  row headers (`<th scope="row">`). A column's edge drags to a width, kept on the table as
  `colWidths` in percentages and written as `<colgroup><col width="…%">`, read back on paste and load.
  With the caret in a table, the highlight panel colours the cell (`style="background-color"`, its text
  black or white to read on it). Tab and Shift+Tab move between cells and Tab in the last adds a row;
  a paragraph always follows a table, so ArrowDown from the last row leaves it. Each table edit is an
  undo step of its own. The editable table is now `role="grid"`, its cells `gridcell`, `columnheader`
  or `rowheader`: `aria-selected` is not allowed on `cell`. New strings: `rich-text.mergeCells`,
  `splitCell`, `toggleHeaderColumn`, `cellBackground`, `nextCell`, `previousCell`, `clearCells`,
  `cellAboveBelow`, `selectCells`.
- `<pdx-rich-text>` lists have a style and a start (#1856). A bullet list draws discs, circles
  or squares, a numbered list numbers, letters or roman numerals, written as the HTML `type`
  attribute (`<ul type="circle">`, `<ol type="a">`) and read back; the model keeps it as `listStyle`,
  only when it is not the default. The `list` menu ends, in a list, with that list's styles and, in a
  numbered one, Start at…, which asks for the number in a popover; the new `listStyle` item offers
  the styles on their own. A paste keeps the style: Google Docs' `list-style-type` on each item, and
  Word's markers (`a.`, `I.`, `o`, `§`), which also give a lettered list its start. The data grid's
  menu takes a `checked` item as a `menuitemradio` beside plain items. New strings:
  `rich-text.listStyle`, `listDisc`, `listCircle`, `listSquare`, `listStartAt`, `listStartNumber`,
  `listStartInvalid`.
- `<pdx-rich-text>` formats blocks completely (#1855). The `heading` menu is one choice among
  Paragraph and H1–H6, the current one checked; it offered H1–H3 and had no way back to a paragraph.
  `codeblock` makes a code block (it was a placeholder that did nothing), turns it back into
  paragraphs one line each, and in a code block opens a menu of its language. `indent` and `outdent`
  move a paragraph or heading in and out, up to eight steps, outside a list too, where they were
  disabled; the indent is written as `data-pdx-indent` and read back. A block keeps its alignment and
  indent through a change of level. New strings: `rich-text.paragraph`, `plainText`, `codeLanguage`.
- `<pdx-rich-text>` takes a drop where it is dropped (#1853). Text, HTML or files dragged in from
  another application or another part of the page go in at the drop point through the paste's
  pipeline: `pdx-paste` fires first and may cancel it, the content is cleaned as a paste is, and an
  image file is uploaded through the `provider`. Before, a drop did nothing. A line shows where it
  will land while it is dragged over the text, and text selected in the editor and dragged inside
  it moves, in one undo step.
- `<pdx-rich-text>` keeps images through a file provider (#1712). With `:provider`, the
  `FileProvider` pdx-file-manager takes, the image popover offers Upload (a file field and a drop
  zone) and Browse (pdx-file-manager as a single picker of images) beside the address, and a pasted
  image file is uploaded to `/images` and loads from the URL the provider gives. While it uploads,
  the new `upload` part shows its progress and a Cancel button; it goes in where it was pasted, even
  after text typed above it, and a failed upload is said in a toast. Without a provider a pasted
  image still goes in as a `data:` URL, now up to 1 MB: a larger one is refused instead of bloating
  the document. A pasted image no longer takes its file name as its alt text, which a screen reader
  would read out; the image's toolbar has «Alt text» to give one, or mark it decorative.
- `<pdx-form>` takes its save, `:save="values => http.post(…)"` (#1888). The save runs through the
  form's own submit: when it rejects with a body that names fields, as a 422's `{ errors: { email:
  ['Taken'] } }`, each message lands on its field, and `pdx-submit-error` fires; when it resolves,
  `pdx-submit` fires with `saved: true`. A `source` saves the same way, so its server's field errors
  reach the fields too. Before, a save run from `pdx-submit` could not put them there.
- `@pdxui/pragmatic` reads the backend's `[Sse]` streams (#1883). `pragmaticStream` is an async
  iterable of the items, read with `fetch` through the client, so the token and the tenant go with
  it. It skips the heartbeat, joins a frame split across chunks, throws a `PragmaticStreamError` on
  the backend's `event: error`, and ends quietly when its signal aborts. `streamSignal` holds the
  latest item as a signal, closed when the component that created it is destroyed.
- The HTTP client's `responseType: 'stream'` (#1883) answers a response's body unread, as a
  `ReadableStream`, for a response that does not end when it starts. The timeout covers the wait for
  the response, not the stream; a refused request is still an `HttpError` with the parsed body.
- `@pdxui/pragmatic` adapts three families of routes the backend generates on its own (#1882).
  `pragmaticAttachments` gives the `attachments-panel` block a record's `[HasAttachments]` routes.
  `pragmaticAutocomplete` reads an `[Autocomplete]` property for `pdx-autocomplete`, a select's options
  and `pdx-mention`, sending `search` and `limit`. `pragmaticTranslations` is `createI18nLoader`'s
  fetcher for `MapPragmaticTranslations()`. The block gains `mapList`, for a server whose list is not
  a plain array, such as the backend's paged one.
- `setScheme('system')` (#1957): the scheme follows `prefers-color-scheme`, live, so the page turns
  dark when the OS does with the page open, and the stored scheme is forgotten, so the next visit
  starts from the OS again. Choosing `'light'` or `'dark'`, or `toggleDarkMode()`, stops it. The
  `app-frame` block's "System" choice uses it instead of its own media query.
- `createDataSource({ tags })` (#1957): a source reads its current page again when one of its cache
  tags is invalidated, as a `@fetch` resource with that tag refetches. A
  `mutation({ invalidate: ['orders'] })` that saves an order brings a grid's rows up to date without
  a `refresh()` written after it. On a frozen keep-alive page the read waits for the resume, once.
- `guardUnsavedWork(unsaved)` in `@pdxui/core` (#1957): the question `warnUnsaved` asks before the
  page is left, for unsaved work that is not a form, such as an editor or a draft in a store. Called
  in a component's setup, it asks in the app while `unsaved()` is true, and the browser asks on close
  and reload. It was internal to the form, and a page had to rebuild the guard by hand.
- `lightChildren(host)` in `@pdxui/core` (#1957): the children the author put in a component, as its
  setup sees them, captured and out of the document before the projection places them. A component
  can move a child's content away there, and the components in it do not mount until it is put back;
  `pdx-tabs`' `mount="lazy"` is built on it.
- `pdx-data-grid`'s select-all says what it selected (#1917). With `selection="multiple"` over a
  source that holds more rows than its page, the header checkbox selects the page and a new
  `select-scope` part, a `role="status"` above the rows, says "10 selected on this page. Select all
  100"; that action selects every row the source holds under its filter, through the source's
  `getAllIds()` (the ids `DataSource.selectAll()` uses), and the message becomes "All 100 selected.
  Clear selection". `pdx-bulk-actions` reports what an action did: a `BulkAction` may carry a
  `run(ids)`, called with the new `ids` prop, that returns or resolves to `{ id, ok, reason? }[]`;
  the bar then shows how many succeeded, the failed items with their reason and Retry failed, which
  runs the action on the failed ids only (new parts `result`, a status or an alert when an item
  failed, and `retry`). A handler that returns nothing keeps the bar as it was. Eight new strings in
  every locale pack.
- `@pdxui/pragmatic` has `pragmaticTransport` (#1881): a DataSource transport for a Pragmatic
  backend's paged `[Query]` endpoints, with writes to the app's `[Endpoint]` routes. Paging, sorts as
  `<field>Sort=Ascending|Descending`, an `eq` filter as the field, other operators as the parameters
  `filters` names or as members of the `[ComplexFilter]` JSON; an edited row is a PATCH of its changed
  fields. A filter with nowhere to go throws instead of being sent and ignored.
- `pdx-rich-text` lists its keyboard shortcuts (#1871). Alt+0 in the text, the `shortcuts` toolbar
  item (new, in the `full` preset) or `execCommand('showShortcuts')` opens a modal dialog of the
  editor's shortcuts, read from its extensions' keymaps when it opens and grouped as text, blocks,
  lists and editing; Escape closes it with the caret where it was. The toolbar's tooltips read their
  shortcut from the same keymaps, so Strikethrough, Highlight, Blockquote and the others now name
  theirs, and on a Mac they read ⌘ and ⌥. Behaviour that changes with it: on a Mac `Mod` is Cmd only
  (Ctrl+B no longer bolds there; it did on both); Ctrl+Shift+8 and Ctrl+Shift+7 make the bullet and
  numbered lists again, which never matched on a keyboard where those keys type `*` and `&`. Fifteen new `rich-text` strings in the 22 locale packs.
- `pdx-rich-text`'s toolbar fits its width, can stay in view, and configures the bubble (#1869). The
  top toolbar is one row: the groups it has no room for are hidden from the end and a More button
  offers their items in a menu (a menu button opens its own menu from there, a panel opens under
  More; disabled items are skipped by the arrows), and they come back when the room does. The new
  `sticky-toolbar` keeps the toolbar at the top of the window while the document scrolls, below
  `--pdx-rt-sticky-offset`; the host's `overflow` is now `clip`, so it is not a scroll container. With
  `toolbar-mode="bubble"`, `toolbar` says what the bubble shows; left at `standard` or set to `false`
  it keeps its own set, as before. One new string, `rich-text.more`.
- `pdx-rich-text` goes fullscreen and prints its document (#1868): two toolbar items in the `full`
  preset, also run by `execCommand`. `fullscreen` (`toggleFullscreen`, a toggle with `aria-pressed`)
  lays the editor over the window with CSS, not the Fullscreen API, whose top layer would hide the
  editor's popovers and menus; the page behind stops scrolling, the text takes the height under the
  toolbar past `max-height`, and Escape leaves it once no popover, menu or mention list of the editor
  is open. `print` prints the document alone, at its full length, in the theme's type: the host is
  `:state(printing)` until `afterprint`, and `@media print` rules hide the rest of the page and the
  toolbar. No page breaks and no export. Two new states, `:state(fullscreen)` and
  `:state(printing)`, and two new strings, `rich-text.fullscreen` and `rich-text.print`.
- `pdx-rich-text` inserts special characters and emoji (#1866): the toolbar item `insertSymbol`, in the
  `full` preset, opens a panel with a search and two tabs. Symbols holds currency, math, arrows,
  typographic punctuation, accented Latin letters and Greek, each named in the 22 language packs;
  Emoji holds the fully-qualified emoji of Unicode 18.0 without skin-tone or hair variants, with their
  English names, loaded in a chunk of its own when the tab first opens. The search matches a
  character by its name ("smile" finds 😄); the arrows move across the grid, Enter inserts at the
  caret in the formatting there, and the last 16 characters used come first. The image popover's
  tabs and this panel's are the same `popoverTabs`.
- `pdx-rich-text` finds and replaces (#1864): Ctrl+F (Cmd+F) with the focus in the text opens a search
  bar at the top of the editing area, Ctrl+H (Cmd+Option+F on macOS) opens it with a replacement, and
  the toolbar item `find`, in the `full` preset, opens it too. A word split between a bold and a plain
  run is one match; match case and whole word narrow the search; the matches are drawn as CSS
  highlights, the current one underlined and scrolled into view; Replace keeps the marks of the text it
  replaces and Replace all is one undo step. A read-only editor searches without replacing. The search
  is in `StarterKit` and `DocumentKit` as the `FindReplace` extension, and the panel is loaded the first
  time it opens.
- `pdx-file-upload` edits an image before it is added, with `edit` (#1861): each image picked opens in
  a `pdx-image-editor`, in a dialog; Apply adds the edit under the picked name, Cancel or Escape the
  image as it was. The attribute offers every tool, an array of tools as a property only those
  (`['crop', 'rotate']` for an avatar), and `max-size` is checked on the edited file, so a photo cropped
  under it is taken. The editor and the dialog load the first time an image is edited; without `edit`
  nothing changes.
- `pdx-image-editor` (#1713): crop (free, to a ratio, or with a round guide), straighten, turn, flip
  and resize an image, and export it as a file, on a canvas with no dependency. The source is never
  changed: the edit is the `edits` model, a serializable `ImageEdits` you store beside the file and set
  again to reopen it. Each step is one undo entry and one `edits-change`; Ctrl+wheel and a pinch zoom,
  and under 600 px of its own width the toolbar goes below the image. `emptyEdits` and `isImageEdits`
  are exported with it.
- `@pdxui/pragmatic`, a new package for apps on the Pragmatic .NET backend (#1711). It wires the
  backend's conventions into core:
  - `pragmaticHttp()` maps its problem details to an `HttpError`, with the 422 validation messages in
    words;
  - it sends `Accept-Language`, `X-Timezone`, `X-Tenant-Id`, a per-write `Idempotency-Key` (the same
    on a retry) and the bearer token;
  - `pragmaticAuth()` reads its JWT claims and keeps `setPermissions` on the signed-in user;
  - `pragmaticPermissions()` follows its wildcard rule (`booking.*` grants
    `booking.reservations.read`).

  `@pdxui/framework` does not include it.
- An `app-frame` block for `pdx add`, in the Navigation category: `pdx-app-shell` with grouped,
  searchable entries, favourites and recents, and a bar whose preferences are each switched on and
  given a form by a prop: the interface and the data language (select, menu, flags or popover), the
  scheme (toggle, segmented, menu), the density, the theme, and a user menu. In a narrow bar they fold
  behind one button; on a phone the rail is a drawer. A block's `block.json` can list `examples`, and
  the gallery draws one frame for each.
- The result blocks draw their own page: `result-403`, `result-404`, `result-500`, `result-maintenance`
  and `result-success` each have an illustration in the theme's colours, still under reduced motion,
  a title and two actions. `login-sso` shows each provider's logo (Simple Icons, CC0).
- The `locale-picker`, `theme-picker` and `user-menu` blocks, and their "Preferences" category, are
  gone before a release carried them: `app-frame`'s bar holds the same preferences.
- `@lazy pdx-icon;`: a script declaration naming tags the component loads itself (#1778). The template
  renders them as any element, on the server too, and the compiler leaves them out of the imports it
  adds; the script loads each in an effect, so only in a browser. A name that is not a tag is
  `PDX_LAZY_NOT_A_TAG`, a tag the template does not render `PDX_LAZY_UNUSED`. `<pdx-segmented>` uses it
  for its options' icons: a segmented whose options name an icon now renders on the server (`pdx build
  --ssg` stopped on it, `<pdx-segmented> reads document`), and one of labels still never loads
  `pdx-icon`.
- `<pdx-sidebar drawer-below="sm|md|lg">`: below that breakpoint (640, 768, 1024 px) the sidebar is
  a drawer (#1773). Closed, it is off the page and the content takes the whole width; opened, it is
  over the content with a backdrop, modal (`role="dialog"`, `aria-modal`), the focus in it and given
  back to the opener, and Escape or a click on the backdrop closes it. `open` is now a model: the
  sidebar's own writes (closing itself, and crossing the breakpoint, which closes it below and gives
  back its state above) announce `open-change` `{ value }`, which `::open` follows. An app that only
  writes `open` keeps working; without `drawer-below` nothing changes. The five sidebar blocks bind
  `::open`, use `drawer-below="md"`, show a menu button below it and close the drawer on a choice.
- `<pdx-tabs variant="segmented">`: the tabs joined in one frame, as a button group, with the
  `tablist` pattern kept (#1779). The tabs share their borders with no gap, only the group's outer
  corners are rounded (in `orientation="vertical"`, the first tab's top and the last tab's bottom),
  and the selected tab is filled with the primary and its label; there is no sliding indicator. The
  shape is the variant's in every theme: a theme's own rules for the selected tab, its gaps and its
  borders leave it alone. A `full` prop (the host's `full` state) makes a horizontal strip take the
  width and share it equally among its tabs, in every variant. A `--pdx-tab-radius` token sets the
  corners of `pills` (the group's and each tab's) and of `segmented`, `0` for square tabs, from a
  theme or any container; unset, `pills` renders as before, in the four themes that draw their own
  pills too.
- `<pdx-listbox virtual>` draws only the options in view, for a long list (#1721). Each option
  carries `aria-setsize` and `aria-posinset`; the focus stays on the list, so a key that reaches an
  option out of view scrolls it in before `aria-activedescendant` names it, and the active option
  stays drawn while the list has focus. Not with `group-field`, which keeps every option drawn and
  warns in dev. In core, a `@virtual` list whose container is itself the tab stop (a listbox with a
  `tabindex`, the activedescendant pattern) gives its rows no roving `tabindex`, on the client and
  in server rendering alike.
- PDF documents over a pluggable engine (#1714). `@pdxui/ui/pdf-engine` is the contract the viewer
  owns (`PdfEngine`, `PdfDocument`: page count, page size in points, a page drawn into a canvas, its
  text as runs with their position; search when the engine has its own, else the viewer's over the
  runs). `@pdxui/pdf`, a new package, holds the engines that implement it: the first is pdf.js,
  `@pdxui/pdf/pdfjs`, and every engine passes the package's conformance suite. `pdfjs-dist` is an
  optional peer dependency (tested with 6.5.438, Apache 2.0): nothing of it is downloaded until the
  first document opens, and it parses in a module worker. `pdx()` tells the dev server not to
  pre-bundle `@pdxui/pdf` and to pre-bundle pdf.js and its worker at start, so opening the first
  document does not reload the page. `<pdx-pdf-viewer>` shows a document with the engine given as a
  property: the pages in one column, only those near the viewport drawn, each named «Page n of N» with
  its text as a layer drawn from the runs (selected, copied and read); a toolbar and keys go to a page,
  zoom (fit width, fit page, 25–400%) and turn the pages, and `page`, `zoom` and `rotation` are models.
  A side panel, the model `panel`, shows the pages' thumbnails or the document's outline (`outline()`,
  an optional capability of the contract, which the pdf.js engine has); Ctrl+F finds text in every
  page and marks each match over the drawn text; `print()` prints every page as the document has it,
  and `download()` saves it under `filename`. Signature fields: with `mode="design"` an author places
  signature, initials, date and text fields on the pages and moves and resizes them (pointer and keys),
  the model `fields` holding each rect in PDF points; with `mode="sign"` a signer is taken through
  them, the required ones first, a signature drawn in `pdx-signature-pad`, and `pdx-sign` carries one
  value per field. Writing the values into the PDF and a cryptographic signature are the server's.

- `pdx-file-manager` previews the entry selected with `show-preview` (#1710): an image as a picture,
  the provider's `thumbnail` when it has one, else its content; a PDF with a way to open it in a new
  tab; every entry's type, size and date. The pane goes under the files where the file manager is
  narrow, and beside them where it is wide.

- `pdx-file-manager` cuts, copies and pastes, has a context menu, and sorts by its column heads (part
  of #1710). Ctrl+X and Ctrl+C hold the selection, Ctrl+V puts it in the folder shown: what was cut
  moves there with the provider's `move` and is faded until it does, what was copied is copied with
  its `copy`, which the component offers only when the provider has it. A right click, Shift+F10 or
  the menu key opens a menu of what can be done on the selection (open, cut, copy, rename, delete) or,
  off the entries, in the folder (new folder, upload, paste); what may not be done is disabled. The
  heads of the details are buttons that sort by name, size or date, folders first, and say the order.
- `pdx-file-manager` has a folder tree and moves by drag (part of #1710). The tree beside the files
  shows the provider's folders, asking for a branch when it opens; it opens down to the folder shown,
  however that was reached, and opens what is clicked in it. Entries dragged onto a folder, of the
  list or of the tree, are moved there with the provider's `move`: the selection when a selected
  entry is dragged, the folder marked while the drag is over it. A folder never takes itself, what it
  holds, or anything when it refuses writing. `show-tree="false"` leaves the tree out.
- `pdx-tree` is a view a page can drive (part of #1710). `selected` is a model: `::selected` marks
  the node the page shows, and a click writes it, announced by `selected-change`; `pdx-select` still
  fires. `expand(id)` opens a branch, loading it first, and resolves once its rows are drawn;
  `collapse(id)` closes one. `reload(id?)` asks a loaded branch again, or every one: an open branch
  is drawn again in place, a closed one asks the next time it opens, and a failure keeps the
  children it had.
- `pdx-file-manager`, a folder's files over a file provider (part of #1710). A breadcrumb, a toolbar
  (new folder, upload, rename, delete, the view, search in the folder) and the entries as details or
  icons, in a listbox. Click, Ctrl and Shift select; a double click or Enter opens a folder or a file,
  Backspace goes up, F2 renames in place, Delete asks and deletes. Upload opens the file picker, and
  files dropped anywhere on the list go into the folder shown, with their progress; an empty folder
  says so and invites a drop. An entry's `permissions` turn its
  actions off, and a refusal is shown in words by its `code`. `path`, `selected` and `view` are
  models; `filter` takes an `accept` list; with `pick` it is a picker that emits `pdx-pick`. The
  context menu, copy and paste, the preview pane and sortable columns follow.
- `pdx-file-upload` uploads through a function of the app's, `uploader` (part of #1710): called with
  each file and `{ relativePath, onProgress, signal }`, in place of the POST to `action`. Its rows
  follow it as they follow the built-in request — progress, the check, the failure, which is the
  message of the `Error` it rejects with — and removing the file aborts its signal. A file provider, a
  client with its own auth or any backend that is not one multipart URL now keeps the component's list.
- A file provider (part of #1710), what the components that show files will read them through.
  `FileProvider` from `@pdxui/ui/file-provider` lists, stats, creates folders, renames, moves,
  copies, removes, uploads with progress and an abort signal, downloads and gives thumbnails; an
  entry carries `permissions`, and every refusal is a `FileProviderError` with a `code`
  (`not-found`, `conflict`, `forbidden`, `invalid`), with nothing changed. `createMemoryFileProvider`
  (`@pdxui/ui/file-provider/memory`) holds a tree in memory for tests and demos;
  `createHttpFileProvider` (`@pdxui/ui/file-provider/http`) speaks a small REST contract, written on
  the Providers page, so a server that implements it needs no adapter.
- `pdx-dialog` without a modal, moved and resized (#1709). `modal="false"` opens a window beside the
  page: no backdrop, no focus trap, no scroll lock, the page behind usable; Escape closes it when
  focus is inside, and open windows order by last use. `draggable` moves it by its header and
  `resizable` sizes it by its edges and corners, both held in the viewport, with the arrows (and
  Alt+arrows) when its panel has focus; `position` opens it at a point, and `state-key` keeps where
  it was in localStorage. Under 768 px a non-modal dialog sits full width at the bottom and does not
  move. The moving and resizing come from `createTransformable`, in a module loaded by the first
  dialog that asks for them, which gained `persistentSelection`, `movable: false` and
  `a11y.describe: false` for an item that is one window with a role of its own.
- `createTransformable(surface, options)` in `@pdxui/core` (#1708): select, move, resize and rotate
  items placed freely on a surface — tiles, a crop box, fields on a page — with the pointer and the
  keyboard. Click, Shift-click and a lasso select; eight handles resize one item, a rotation handle
  turns it; the arrows move the focused item 1 px (Shift: 10 px or one grid step) and Alt+arrows
  resize it, Delete asks to remove, Escape clears. `bounds`, `minSize`, `maxSize` and `keepAspect`
  hold a change; `snap` aligns to a grid and to the other items' edges, with guides drawn while it
  holds. With a `history` (`createHistory`) each gesture is one undo step. The caller renders: the
  primitive reports rects (`onChange` per frame, `onCommit` at the end) and writes no style on an
  item. Its frame, handles, guides and lasso are painted by `@pdxui/design/components/transformable.css`.
- `pdx-data-grid` pins rows to the top and bottom (#1707). `pinned-top` and `pinned-bottom` take rows
  of the app's own, of the data's shape — the reader's own row, totals the page computes — and hold
  them above and below the body while it scrolls, under the sticky header and over the summary row.
  They use the body's columns, widths, frozen columns and `cell` snippet; no sort, filter, paging,
  selection or edit reaches them. Each set is a row group with a name, counted in `aria-rowcount`,
  and the arrows walk from them into the body. A new array draws them again without rebuilding the
  body; in a virtual grid the body gives up their height, so the grid keeps the one it was given.
- `pdx-data-grid` edits a pinned row with `pinned-editable` (#1809), on an `editable` grid: a double
  click in cell or batch mode, Enter or F2 open the column's editor (or the `editCell` snippet) on a
  pinned cell, Enter commits, Escape cancels. The row is the app's: the value is written to the row
  object and announced by `pdx-pinned-edit` with `{ place, index, row, field, value, oldValue }`; it
  does not enter the source's change set, batch mode or the undo history. Off by default.
- Undo and redo for edits (#1706). `createHistory({ limit })` from `@pdxui/core` is an undo stack:
  `push({ undo, redo, label? })`, `undo()`, `redo()`, `transact(fn)` (several pushes, one step),
  `clear()`, and `canUndo` / `canRedo` as signals. `createDataSource({ history: true })`, or a
  `History` to share, records every `add`, `update`, `patch` and `remove` there; an undo goes back
  through the change tracking, so `changes()` matches each step and a value taken back to the
  server's is no change at all, and `cancelChanges()` clears it. An editable `pdx-data-grid` takes
  Ctrl+Z and Ctrl+Y (Ctrl+Shift+Z) from a focused cell, exposes `undo()` / `redo()`, and with
  `show-toolbar` draws Undo and Redo buttons; it uses the source's history when there is one, and
  `commitBatch()` / `revertBatch()` clear it. Batch mode's Revert is now "Annuler les modifications"
  in French and "変更を破棄" in Japanese, which had given it the same name as Redo and Undo.
- `pdx-list` selects and virtualises (#1705). `selection="single"` or `"multiple"` makes the list a
  listbox of options with `aria-selected`: a click or Space selects, Shift+click or Shift+Space takes
  the range from the last option chosen, Ctrl+A takes them all, and the arrows move a roving focus;
  Enter still emits `pdx-click` in a `clickable` list. `selected` holds the ids (`id-field`), bound
  with `::selected` and announced by `selected-change`; `multiple` draws a check box in each option
  (part `check`). `virtual` renders only the rows in view, with the same rows, `item` snippet and
  `source` (paged in as the end comes into view); the list scrolls inside `--pdx-list-max-height`
  (24rem), `item-height` is the first guess at a row's height, and each row keeps `aria-setsize`
  and `aria-posinset` over the whole set. The selection code and the virtual runtime are chunks
  loaded only by a list that sets `selection` or `virtual`.
- `pdx-file-upload` takes pasted files and whole folders (#1704). With the focus in the component, a
  paste with files in it (a screenshot, say) goes through the same checks as a drop; an image the
  clipboard names nothing, or only `image.png`, is named `pasted-<yyyyMMdd>-<HHmmss>.<ext>`.
  `pasteable="false"` turns it off. `directory` makes the picker open a folder and reads a dropped
  folder with everything in it; each file keeps its path in the folder, shown in the list, carried as
  `relativePath` by every event (`relativePaths` on `pdx-select`) and sent as the file's name by an
  upload. A folder over `max-files` is refused whole, with one `pdx-error` carrying all its files;
  `max-size` and `accept` still refuse files one by one. The `dropzone` snippet gets a third
  argument, `directory`.
- `pdx-tabs` for an app with several records open at once. `addable` puts a "+" after the tabs that
  emits `pdx-add`; the application adds the tab and its panel, and a tab added after mount is wired
  like the others. `reorderable` lets a tab be dragged along the strip, or moved with Ctrl+Shift and
  the strip's arrow (Cmd on a Mac, mirrored right to left); the tab moves, its new position is
  announced, and `pdx-reorder` reports `{ from, to, value }`. `overflow="menu"` puts the tabs a
  horizontal strip cannot show in a "More tabs" menu (a `pdx-dropdown-menu`) and always keeps the
  active one on the strip; `overflow="scroll"` stays the default. The "+" and the menu sit in a bar
  after the strip, outside the tablist, so the tablist still owns only tabs. New parts `actions`,
  `add`, `more`, new states `actions` and `collapsed`, and three strings, `tabs.add`, `tabs.more` and
  `tabs.moved`, in every shipped language. The drag code loads only for a reorderable strip. (#1702)

- `pdx-navigation-menu` and `pdx-navigation-menu-item`: a site's horizontal navigation whose items are
  links or open panels of links, the mega menu of a portal or a large app. A panel is the item's
  `@snippet panel()`; an item without one is a link, `aria-current="page"` on the page in front of you.
  A click opens a panel, and so does the pointer resting on an item (`open-delay`, 150 ms); leaving
  closes what hover opened (`close-delay`, 300 ms), and a pointer heading for the open panel across
  another item does not switch to it. The panels share one viewport under the bar that takes each
  panel's size and place, with an indicator under the open item; under reduced motion neither
  animates. The keyboard follows the WAI-ARIA disclosure navigation pattern: Tab through the items,
  Enter, Space or Down into a panel, Escape back to its item, Left and Right along the bar. `value` is
  the open item's key, a model announced with `value-change`. Under the md breakpoint the items stack
  into a disclosure list. (#1701)

- `pdx-notification-center`: an inbox behind a bell, over a provider, never a URL. The bell counts the
  unread (`aria-label` "Notifications, N unread", `max` caps the badge); its panel, a popover on a
  wide screen and a drawer under md, lists the notifications by day in a `role="feed"`, All or Unread,
  marks one read when it is opened and follows its `href`, marks all read, and loads the next page at
  the end of the list. A notification that arrives through the provider's `subscribe` counts in the
  badge, goes to the top, is announced, and with `toast` also shows a toast. `NotificationProvider`
  (`list`, `markRead`, `markAllRead`, optional `remove` and `subscribe`) and the in-memory
  `createMemoryNotificationProvider` come from `@pdxui/ui/notification-center`; a new docs page,
  "Providers", describes the pattern. Events `pdx-notification-click` and `pdx-notification-arrive`.
  (#1700)

- `pdx-rich-text` mentions people and inserts mail-merge variables, as chips the caret passes over and
  Backspace deletes whole. `mentionSource` (an array of `{ id, label }`, or `(query) => Promise`) makes
  `@` open `pdx-mention`'s suggestion list under the caret (`mentionTrigger` changes the character); a
  pick fires `pdx-mention-add` and is written `<span data-mention="id">@label</span>`. `variables`
  (`{ key, label, group? }[]`) feeds the new `variable` toolbar menu and the list `{{` opens; a variable
  is written `<span data-variable="key">{{key}}</span>`. Both are read back from HTML and from a paste,
  and written as `@label` and `{{key}}` to Markdown and plain text. The shared sanitizer's new
  `mentions` option keeps the two attributes on a span. Two new strings, `rich-text.insertVariable`
  and `rich-text.variables`. `pdx-mention` now builds its list from the same shared module; it
  behaves as before. (#1699)
- `pdx-rich-text` aligns paragraphs and headings: start, center, end, justify. The `align` toolbar
  item (in the `full` preset) is a menu of the four, the current one checked; Ctrl/Cmd+Shift+L, E, R
  and J do the same, on every paragraph and heading the selection touches. The values are logical, so
  start is the right side in a right-to-left editor, and the menu names each choice by its side. An
  alignment is written as `style="text-align:…"` and read back from the HTML and from a paste, where
  `left` and `right` become start or end by the text's direction; the shared sanitizer's new
  `alignment` option keeps it. Markdown has no alignment and drops it. A new `align-justify` icon and
  one new string, `rich-text.align`. (#1698)
- `pdx-rich-text` asks for a link and an image in popovers at the selection, no longer with
  `window.prompt`. `link` and Ctrl/Cmd+K open the link popover — address, text, "Open in a new tab",
  Apply — filled in for editing inside an existing link, with Remove; an unsafe address is refused
  there. A new-tab link is written as `target="_blank"` with `rel="noopener noreferrer"` and read back
  from the HTML and from a paste. `image` opens a popover for the address, the alt text (required
  unless "Decorative", which writes `alt=""`) and a width in pixels; an `alt=""` in the value is
  kept, where it used to be dropped. Enter applies, Escape cancels
  and returns the focus to the text at its selection. The popovers are loaded the first time one
  opens. The `setLink` and `insertImage` commands are removed, and the strings `linkUrl`, `imageUrl`
  and `imageAlt` lost their trailing colon: a translation that overrides them should drop it too.
  (#1697)
- `pdx-rich-text`'s toolbar inserts and edits tables, colours text, and more. `table` opens an 8×8
  size grid, or with the caret in a table a menu to insert and delete rows and columns, toggle the
  header row and delete the table; `textColor` and `highlightColor` open a panel of the theme's
  colours with a custom colour from `pdx-color-picker`; `subscript`, `superscript`, `indent`,
  `outdent` and `clearFormatting` are buttons. `full` has all of them, `standard` the table, the
  colours and clear formatting. The grid, the menu and the colour panels are loaded the first time
  one opens. A button whose command cannot run is `aria-disabled` and stays
  focusable; only the mark buttons carry `aria-pressed`. A colour is part of the value: written as a
  style in the HTML and read back from it, with nothing else of a `style` kept and only a value that is
  a colour. Pasted text keeps its colours too, except the black and transparent every run carries.
  (#1696)
- An `attachments-panel` block for `pdx add`, in a "Records" category: a drop zone, each upload with
  its progress and Cancel, then the files the server holds with Download (saved under the name the
  server sends) and Delete, asked first with `pdx-popconfirm`. Props `listUrl`, `uploadUrl` (a URL, or
  a function of the file), `field`, `downloadUrl(file)`, `deleteUrl(file)`; events `pdx-uploaded`,
  `pdx-deleted`, `pdx-downloaded`. The showcase's ticket page uses it in place of its own panel.
  (#1695)
- Four result blocks for `pdx add`, beside `result-404`, in the Results category: `result-403` (a
  guard refused the address, which it names), `result-500` (a load failed: **Try again** announces
  `pdx-retry` and calls `retryNavigation()`, with the failure's id for support), `result-maintenance`
  (when the app will be back, a status page link) and `result-success` (the next step as its action,
  a second one as a link). `result-404` names the address it was given. An app makes one the router's
  page for a status code from a `_error-<code>.pdx` it imports, which the router hands `code` and
  `path`; the router guide says how. (#1693)
- Six sign-in and sign-up blocks for `pdx add`, in a "Sign in & up" category: `login-centered` (a
  card with email, password, remember me and the forgotten-password link), `login-split` (the same
  form beside a brand panel, the panel hidden on a phone), `login-sso` (the app's identity providers
  above the form, announced with `pdx-sso`), `login-otp` (the six-digit code, and resend after a
  countdown), `signup` (name, email, a new password with its strength and confirmation, the terms)
  and `password-reset` (the email for the link, then the new password twice). Each validates with
  `@form` and announces typed values; the app calls its endpoint and answers through `error` and
  `busy`. (#1692)
- `pdx-password-input` takes `autocomplete`, `current-password` by default: `new-password` on a
  sign-up or reset field lets the browser offer a generated password instead of filling in the saved
  one. (#1692)
- Four top-bar blocks for `pdx add`, in the Navigation category: `topbar-simple` (the brand, the
  main links, the user's menu at the end), `topbar-search` (a field that opens `pdx-command`, on a
  click or Ctrl+K, with the shortcut shown), `topbar-sections` (the app's sections as tabs under the
  brand, the current one marked) and `topbar-mobile` (a compact bar with the menu button,
  `pdx-menu`, and the sections in `pdx-bottom-nav`). A block's `block.json` can ask for a
  phone-sized preview, `"preview": "phone"`, which the gallery and the certification draw. (#1691)
- Five sidebar blocks for `pdx add`, in a Navigation category: `sidebar-simple` (one level of
  links), `sidebar-groups` (headings and groups that fold), `sidebar-search` (a box bound to
  `pdx-nav-menu`'s `filter`), `sidebar-workspace` (a workspace switcher on top, `pdx-switch`) and
  `sidebar-user` (the signed-in user at the bottom, with Profile and Sign out, `pdx-sign-out`). Each
  marks the entry of the current page from `locationPath()` and navigates through the router when
  one runs. The gallery's Navigation page sends favourites, recent items and the icon rail to
  `pdx-app-shell`. (#1690)
- `pdx-nav-menu` takes a `filter`: a search over its entries. It keeps the entries whose label
  matches, case and accents aside, and the groups above them, open, with the match in a `<mark>`; a
  group that matches keeps its entries. Nothing found shows «No results», a live region says how
  many matched, and clearing the filter opens again the groups that were open before. Two strings,
  `nav-menu.noResults` and `nav-menu.resultsAvailable`, in every shipped language. The showcase's
  sidebar search now binds to it instead of flattening the menu by hand. (#1689)

- The library's strings in Japanese, Korean, Simplified and Traditional Chinese, Hindi, Indonesian,
  Vietnamese and Thai, machine drafts. Chinese is chosen by script from an explicit table: `zh-CN` and
  `zh-SG` read `zh-Hans`, `zh-TW`, `zh-HK` and `zh-MO` read `zh-Hant`, a bare `zh` reads Simplified.
  `pdx i18n validate` resolves a locale the same way. (#1688)

- The library's strings in Arabic and Hebrew, machine drafts, with every placeholder between Unicode
  isolates so a number or a Latin name keeps its direction in right-to-left text. Arabic counts in
  its six plural categories. The grid, date picker, pagination, select, dialog and toast each have a
  right-to-left scenario in Arabic, certified on every theme. (#1687)

- The library's strings in Russian, Ukrainian and Turkish, machine drafts like the European languages
  before them. The plural test counts 21 as well, which Russian and Ukrainian put with 1. With the
  locale `tr`, `pdx-highlight` and `pdx-autocomplete` find "istanbul" in "İstanbul": they compare by
  the locale's collation, and a test now holds that against a matcher that lowercases. (#1686)

- The library's strings in eight more languages, each loaded only when the app switches to it: German,
  French, Spanish, Portuguese (`pt`, Brazilian, and `pt-PT`, which overrides only what European
  Portuguese words differently), Dutch, Polish, Swedish and Czech. They are machine drafts (`draft:
  true`) until a native speaker reviews them. A new test renders every plural of every language for 1,
  2, 5 and 22 and fails on a count that lacks its language's category: Polish's `few` and `many`,
  Czech's `few`. (#1685)

- The shipped Italian covers the router's strings (the 404 page, the loading placeholder) and the
  "Unsaved changes" question a form asks before leaving, and the completeness test holds them like the
  components'. `pdx i18n validate` knows the shipped languages: a dictionary in a language the library
  does not ship gets a warning that its components render English there. (#1684)

- An app with an `@i18n` block gets the library's languages with no line written: the compiler adds
  `installUiLocales()` from `@pdxui/ui/locales` to the module where it generates `initI18n`, at module
  level, so switching the app to Italian turns the components' strings Italian too. Each language
  stays a chunk of its own. (Part of #1684)

- The library ships its strings in Italian: `@pdxui/ui/locales/it`, every one of the 633 strings the
  components register. `installUiLocales()` from `@pdxui/ui/locales` follows the app's locale and loads
  the matching language on demand (`it-IT` reads `it`); English loads nothing, and an app's
  `setLocaleStrings` still wins. A test holds every shipped language to the English: every key, the same
  placeholders, valid ICU. (Part of #1684)

- The component strings have a layer for the library's own translation, between an app's overrides
  and the English defaults: `setLibraryLocale(strings | null)` installs it, and it is what the
  library's shipped languages will use. `setLocaleStrings` still wins over it, and
  `clearComponentStrings()` leaves it in place. `componentStringDefaults()` returns a copy of every
  registered default. (Part of #1684)

- Blocks have a gallery: pdxui.com/blocks, a page per category with each block rendered live, its
  `pdx add` line and its source, and the same pages in the showcase. A block is certified in three
  themes (neutral, material, pragmatic): axe, every interactive element reachable by Tab, and a visual
  baseline. The skill lists the blocks in `references/blocks.md`, so an agent copies a block instead of
  re-composing the screen. (#1683)

- `pdx add <block>`: copies a block — a ready composition of components, here the first one,
  `result-404`, the page for an address with no route — into the app as source, under `src/blocks/`
  (`--dir`). It writes nothing over an existing file without `--force`, and nothing at all when the
  app's `@pdxui/*` packages are missing or older than the block needs. `pdx add` alone, or `--list`,
  prints the catalogue by category. The registry ships inside `@pdxui/cli`, so the blocks are those of
  the CLI's version. A block's text is `blocks.<block>.*` in the app's dictionary, English when the app
  has none. (#1682)

- `pdx-recurrence-editor`: how often something repeats, edited through fields and kept as an RFC 5545
  RRULE — a recurring job, an invoice, a reminder. How often (never, every day, week, month, year), every
  how many, the weekdays of a weekly rule, the day of a monthly one (a day of the month, or the nth
  weekday, new), and the end (never, after N times, on a date); a line under the fields says the rule in
  words, in the locale. `value` is a model a form submits; `start` gives the weekday and the day a rule
  leaves to it; a rule the fields cannot say is kept as it was. These are `pdx-scheduler`'s repetition
  fields, which its editor now renders; the RRULE parser is shared between the two. (#1681)

- `pdx-highlight`: a text with the matches of a query marked — a search result, a grid cell, a menu
  entry. `text`, `query` (a term or several), `match-all`, `ignore-case`, `locale`. Matching is case-
  and accent-insensitive by the locale's collation (`Intl.Collator`), so «cafe» marks «Café»;
  overlapping terms merge. The mark is the rich-text editor's highlighter. The matcher is a shared
  module, and `pdx-autocomplete` now filters and marks its suggestions with it: «cafe» finds «Café»,
  which `toLowerCase` left out, and every occurrence in a label is marked, not only the first. (#1680)

- `pdx-meter`: a level within a known range — disk space, a quota, a score — announced as
  `role="meter"`, where `pdx-progress` says a task is in progress. `value`, `min`, `max`; with `low`,
  `high` and `optimum` the fill takes the success, warning or danger fill by the region the value is
  in, as the HTML `<meter>` does, and without them the default fill. `label`, `value-text` (the value
  in words, else the number formatted in the locale), `show-value`, `size`. `segments` draws several
  parts of one whole with a legend. The fill's geometry is `pdx-progress`'s. (#1679)

- `pdx-copy-button`: a button that copies a value and says so — an API key, an id, a code sample.
  `value`, or `from` (a selector whose element's text is copied); `label`, `copied-label` and
  `error-label` from the string registry; `feedback-ms`; `variant` and `size` as `pdx-button`, which it
  renders; `icon-only`. The icon turns to a check for the copied state and to an alert for a failed
  one, a live region announces both, and it emits `pdx-copy` `{ value }` or `pdx-error` `{ error }`. The
  site's code blocks use it. (#1678)

- `pdx-popconfirm`: a confirmation anchored to its trigger, for a destructive action in a list: the
  question opens beside the button and the row stays in view. `title`, `description`,
  `confirm-label`, `cancel-label`, `tone="danger"`, `placement`, `disabled`; `pdx-confirm` and
  `pdx-cancel`; an `action` returning a promise keeps it open, its confirm button busy, until it
  settles. A `role="alertdialog"` named by its title and described by its line; focus goes to Cancel,
  Tab stays inside, Escape cancels and gives the focus back to the trigger. Built on `pdx-popover`,
  which gains `dialog-role`, `labelled-by`, `described-by` and an `anchor` property; `focusTrap` gains
  `hideOutside: false` for a panel that is not modal. (#1677)

- `pdx-chart`: `type="treemap"`, part-to-whole over a hierarchy. Rows nest by `children` (or
  `children-field`); a leaf's value is its `value` (or `value-field`), a parent's the sum of its
  children. Laid out squarified, one level at a time with `depth` levels drawn nested (default 2),
  top-level nodes in the palette and their descendants in lighter steps. A click or Enter on a parent
  zooms into it, a breadcrumb above the plot goes back, and `pdx-drill` says the path. The data table
  lists the level shown with values and shares; the tooltip names what a small rectangle cannot. (#1676)

- `pdx-chart`: `type="bullet"`, a measure against its target over qualitative ranges. Each row is one
  bullet: `x-field` its label, `y-field` its measure (a bar), `target-field` its target (a line across
  the bar) and `ranges-field` its thresholds (bands in steps of the muted colour). Horizontal by
  default, `orientation="vertical"` for columns; bullets share one scale unless `independent-scales`.
  The tooltip names the band the measure is in; the data table lists measure, target and band, and
  the arrow keys read each bullet as "Revenue: 60 of target 80, in band 50–75". (#1675)

- `pdx-chart`: `type="sankey"`, flows between stages. Each row is a link (`source`, `target`,
  `value`, or the fields `source-field`, `target-field` and `value-field` name); the nodes are derived
  from the links, stand in columns by their longest path from a source and are as tall as their
  throughput. Hovering a node or a link draws its flows stronger and shows `source → target: value`;
  a click selects a node. The hidden data table lists the links, and the arrow keys walk the nodes by
  column, reading each one's in and out totals. Links that make a cycle are rejected with a dev
  warning. (#1674)

- `pdx-listbox`: an inline, form-associated list to pick one option or, with `multiple`, several.
  Options from `items` or a `source`, read with `label-field`, `value-field` and `disabled-field`;
  `group-field` groups them under headings, `filterable` adds a filter field, `checkmarks` draws a
  check box per option, and an `item(option, selected)` snippet draws one. The WAI-ARIA listbox
  keys: arrows, Home/End and type-ahead, Space to toggle, Shift+Arrow and Ctrl+A with `multiple`.
  A form submits one entry per chosen value. (#1673)

- `pdx-data-grid cell-selection`: a rectangle of cells, selected by a drag, Shift+click,
  Shift+Arrow, Shift+Home/End or Ctrl+A, marked `aria-selected` and outlined
  (`--pdx-grid-range-bg`, `--pdx-grid-range-border`). Ctrl+C copies it as tab-separated cells without
  a header. `pdx-range-change`, `getRange()` and `clearRange()` report and clear it; a plain arrow
  collapses it. (#1672)

- Ctrl+C (Cmd+C) on `pdx-data-grid` copies the selected rows with their header, or else the focused
  cell, formatted as the cells show them: tab-separated text for a spreadsheet and an HTML table for
  a mail, in one clipboard write. A live text selection is left to the browser; `copyable="false"`
  turns it off; `pdx-copy` reports the rows and columns. `useClipboard().copy(text, html)` takes the
  HTML flavour. The copy and the CSV/XLSX export share their column list, which no longer includes a
  command (row actions) column. (#1671)

- `pdx-data-grid` draws hierarchical rows: `tree-children` names the field that holds a row's
  children, or `tree-parent` the field that names its parent. The rows are a `treegrid` with their
  level and place; the toggle in the tree column (`tree-column`, the first by default) opens a row,
  and Right and Left open, close and climb. A sort orders siblings; a filter, the quick search
  included, keeps a match's ancestors, open. `tree-has-children` with `loadChildren(row)` loads
  children on first open; `tree-expanded` and `state-key` keep what is open; `expandRow`,
  `collapseRow`, `expandAll`, `collapseAll` and `getExpandedIds` do it from a script. The footer
  counts every record of the tree. Core exports `flattenTree`, the pure function behind it, and a
  data source's `effectiveFilter()`, the filter its requests carry. (#1670)

- `pdx-color-picker shape="input"` follows the theme's input style, as the `pdx-input` beside it does:
  in a filled theme (Material) only the bottom line and the top corners rounded, in an underlined one
  (Editorial, Cyberpunk) only the bottom line. The colour stays the field's fill; empty, the field takes
  the input's own empty surface. (#1661)
- The `@i18n` rune takes the named formats: `numberFormats` and `dateFormats` in the block reach
  `initI18n` as written, so `$n(x, 'money')` formats with them and no `defineFormats` call is needed
  beside the rune. A key the block does not take is a compile warning, `PDX_I18N_UNKNOWN_OPTION`,
  naming it; before, any key it did not know was dropped without a word. (#1655)
- On a generated page, an event on a component that is not live yet is replayed, not lost. Once the
  hydration is installed, a `click`, `submit`, `input`, `change`, `keydown` or `focusin` on a host
  still waiting for its definition is held or queued, and dispatched again on its element when the
  host is live: «Open Dialog» clicked while the page's chunks load opens the dialog once they have. A
  click on a link is left to the browser. (#1626)
- `pdx-file-upload`'s drop area takes its content from a page: a `dropzone(dragging, disabled)` snippet
  draws what the area shows in place of its icon, label and hint, and draws again while a file is over
  it. The area stays the component's — a button that Enter or Space opens, the drop handling, the
  `dropzone` part — and is named by what the snippet shows. Its fill and border at rest are tokens,
  `--pdx-file-upload-bg` and `--pdx-file-upload-border-color`, beside the `-dragover` pair, so a page
  restyles the area from its own scoped style. (#1623)
- `pdx-image`'s lightbox is a gallery, with zoom and a toolbar. Images with `lightbox` and the same
  `lightbox-group` page through one viewer in document order: previous and next at the sides, ← →
  Home End, a swipe, and a «2 / 5» counter. The image zooms up to 4× with the wheel, a pinch, a
  double-click or double-tap, `+` `-` `0` and the toolbar, and a zoomed image pans with a drag. The
  toolbar also downloads what is shown — an `authSrc` image too, from its `blob:` URL — and opens it in
  a new tab. The dialog is named after the image it shows, and the new labels are `image` strings
  (`previous`, `next`, `counter`, `zoomIn`, `zoomOut`, `download`, `newTab`). The viewer is a module of
  its own, loaded by a page that has a lightbox image.
- `pdx-data-grid` has a card layout for a narrow screen. With `mobile-layout="cards"`, a grid narrower
  than `cards-below` (600px of its own width, not the viewport's) draws each row as a card: the first
  column is its title, every other field a line labelled with its column's header, a command column at
  its foot, the selection checkbox in its corner. The header row goes, and a **Sort** menu in the
  toolbar lists each sortable column ascending and descending. It is the same DOM restyled, so
  selection, keyboard and events are the table's. Every body and totals cell now carries `data-label`,
  its column's header. With `virtual-scroll`, cards render every row; the grid is virtual again once
  it is wider than `cards-below`. The grid exposes `:state(cards)`.
- `pdx-pagination` takes a `layout`: the parts it draws, in order — `total` (or `range`), `first`,
  `prev`, `pages`, `next`, `last`, `position`, `size` — and one `|` that splits a start group from an end
  group pushed to the far end: `layout="total size | prev pages next"`. A part the layout does not name is
  not drawn, and an unknown name is a dev warning. Unset, `show-edges`, `show-page-size`, `show-total` and
  `simple` decide as before, and the DOM is the same. The groups are the parts `start` and `end`.
  `pdx-data-grid` passes its `pagination-layout` to its pager.
- `pdx-spinner` draws seven shapes, and the theme chooses the default one. Besides `spinner` (a ring),
  `dots` and `bar` there are `pulse`, `bars`, `orbit` and `arc` (Material's), all drawn by CSS over one
  DOM: the status, the indicator and three pieces. The theme's `--pdx-spinner-shape` decides the shape of
  every spinner with no `variant`, the library's own included (data grid, list, block-ui): Material and
  the two Pragmatic themes draw `arc`, Metro `bars`, Playful `dots`, Editorial `bar`, Cyberpunk `orbit`,
  Glass and Neumorphic `pulse`, the others the ring. It is a behaviour token like
  `--pdx-disclosure-shape`, and `createTheme` emits it from the design language. `variant` on a spinner
  keeps its own shape; its default is now unset, the theme's. The bar is the spinner's own, no longer a
  `pdx-progress` track.
- Named number and date formats. `initI18n` takes `numberFormats` and `dateFormats` (named sets of
  `Intl` options), and `defineFormats()` registers them without choosing a locale. `$n(x, 'money')` and
  `$d(d, 'long')` take a name where they took options; `pdx-number-input` and `pdx-date-picker` take
  `format="money"`, and a grid column's string `format` is a format's name (a date format on a `date`
  column, a number format on any other — it was a pattern nothing read, and showed the raw value). On
  the number input, `currency` and `precision` win over the format's. An unknown name is a dev warning,
  `PDX_UNKNOWN_FORMAT`, and formats with the defaults. A new docs page, «Formatting numbers and dates».
- `pdx-chart` reports a click on a mark and can select marks. A click on a bar, a slice, a funnel stage,
  a line's point, a heatmap cell, a candle or a radar vertex dispatches `pdx-point-click` with
  `{ series, index, value, datum }` — the record's index in `data` and the record itself — and so does
  Enter on the point the keyboard is on. `selectable="single"` or `"multiple"` makes a click (or Space)
  select bars, slices, stages and line points: the `selection` model, `{ series, index }[]`, with
  `selection-change`; a selected mark is deselected by a click, the others are drawn at 40 %, and in
  `multiple` the selected ones are outlined in the focus colour. On a chart with several series the
  arrow keys now walk one series' points with ←/→ and change series with ↑/↓, and a point is announced
  with that series' value (it was the whole row); the data table says which points are selected.
- `pdx-filter-builder` keeps filters under a name. With `saved-key`, a «Saved filters» menu in its bar
  lists them, saves the filter on screen («Save as…», asking before it replaces a name in use), renames
  and deletes them; choosing one sets `value` and `logic`, and the one on screen is marked. They are
  kept in `localStorage` under `pdx-filters:<saved-key>`, or by an app's own adapter, `saved-store`
  (`{ list, save, remove }`, the `SavedFiltersStore` type exported from `@pdxui/ui/filter-builder`).
  `pdx-filter-save` and `pdx-filter-delete` carry `{ name }`.
- `pdx-color-picker` takes a `shape`: `square` (the swatch, the default), `circle`, or `input` — a field
  as tall as a `pdx-input` of the same `size` and as wide as its container, filled with the colour and
  showing the value in the picker's `format`, in black or white, whichever reaches 4.5:1 on it; emptied,
  it shows the field's placeholder look. With `input` the trigger's accessible name holds the value it
  shows («Brand colour, #1e40af»). The popup is unchanged.

### Fixes

- A button answers on its whole resting area while it is hovered or pressed. A theme's hover lift
  moved the button from under a pointer resting on its lower edge, so it flickered, and the pressed
  scale shrank it, so a press on the edge was released outside and gave no click. The lift is off
  under reduced motion.
- `onLongpress` no longer ignores the next press after a press that was released outside the
  element, cancelled, or interrupted by the window losing focus.
- `pdx-chat` bound to a `source` announces the first reply of a conversation whose history
  loaded empty; the history a source returns on its first completed load stays silent.
- `pdx-gantt` names each bar, the row subtitle and the day header tooltip with localised dates
  instead of ISO `YYYY-MM-DD` strings.
- `pdx-time-picker` reads a `value`, `min` or `max` with fractional seconds (`14:30:00.000`); the
  fraction is dropped. A malformed value leaves the picker empty instead of showing midnight.
- The Cupertino theme's hovered primary is darker than its resting fill
  (`--pdx-color-primary-hover` from lightness 0.53 to 0.48): the two were one step apart, and a
  hovered primary button looked unchanged.
- An agent-enabled `@action` can run from a callback passed in an array or an options
  object, including `confirm({ buttons: [{ run: () => save.execute('a') }] })`.
  The compiler also recognises inline methods such as `onOk() { save.execute('a') }`
  and checks references inside them. A local parameter that shadows the action still
  does not count as a binding.
- Production builds leave the list reconciler out of a shell that uses only `@if`.
  A page with `@move` loads its list animation code on demand. SVG menu icons no longer
  bring the rich text editor's HTML formatting rules into the download.

- `<pdx-rich-text output="html">` no longer counts its initial value as an edit (#2017): undo right
  after the page loaded emptied the editor, and the undo button was available before anything was
  typed. A JSON value never did. A `value` or `setHTML()` set later is still a step that undo reverts.
- A component token set on the element, on a section or at `:root` reaches `pdx-kanban`,
  `pdx-signature-pad`, `pdx-app-shell` and `pdx-kbd` (#2010). Their stylesheets declared the token on
  an inner element, which hid every value set from above: `--pdx-kanban-column-width`, the three
  `--pdx-signature-*`, the shell's widths, bar height and pad, and the separator of a `symbols` kbd.
  `pdx-app-shell`'s rail now takes its width from `--pdx-app-shell-rail-width` and
  `-collapsed-width` (it was fixed at 300 and 80px, and the token moved only the catalogue), and its
  thresholds `--pdx-app-shell-wide` and `-compact` are documented tokens. Where an attribute chooses a
  token's value (`size` on `pdx-avatar`), the token set on the element beats it, and it beats a value
  set above.
- In development, content that failed to render and that no `@try` took shows a box in its place,
  with the component, its file and the message (#1996). A component whose render threw was left
  empty, and an `@if`, `@else if` or `@switch` branch that threw on a later change was emptied, with
  only the console saying why. The error is still reported and still reaches `onGlobalError`; a
  production build draws nothing there and carries none of it.
- The `pragmatic` themes' card edge and `pdx-app-layout`'s ground have tokens (#1996). The edge
  follows `--pdx-card-accent-width` and `--pdx-card-accent-color`, which also drive
  `.pdx-card-accent`, so `--pdx-card-accent-width: 0` takes it away. The ground is
  `--pdx-app-layout-bg`. Unset, each paints what it did.
- «(optional)» on `pdx-label` and `pdx-form-field` is a library string, `field.optional`, which the
  language packs translate (#1996). It was the CSS `content` of the optional state, which no locale
  reaches. It is now text in the label, the part `optional`, and looks as it did. A native
  `<label class="pdx-field-optional">` reads `--pdx-field-optional-text`. A selector on the label's
  `::after` for the optional state finds nothing now: style `[data-part="optional"]`.
- The built-in validators' messages follow the library's language (#1996). «This field is required»
  stayed in English with `installUiLocales()` and a shipped language active: the language packs now
  carry the strings of `validation`, and an app changes one with `setComponentStrings('validation', …)`.
  A resolver set with `setValidationLocale()` still wins, and in English the messages are unchanged.
- `pdx-scheduler` emits `period-change` once at mount, with the view and the range it shows (#1996). It
  fired only when the period moved, so an app that loads its events by period had nothing to load the
  first one from. A listener added right after the element is appended hears it too.
- `pdx-scheduler`'s tokens (`--pdx-scheduler-slot-height` and the rest) apply when set on the element,
  on a subtree or at `:root`, as documented (#1996). The stylesheet declared them on the scheduler's
  inner root, which hid every value set above it.
- A narrow `pdx-scheduler` keeps its period inside the bar. The period is on one line, and on a narrow
  scheduler it has a row to itself: a date longer than that row (a week across two years, a long
  weekday, another language) went past the edge. It takes a second line there now.
- A narrow `pdx-scheduler`'s bar is two rows whatever its buttons measure: the buttons and the view
  menu, then the period with Export at its end. The rows were what fitted, and with wider letters
  (another font, another language) Export went to a third row.
- A click on a `pdx-data-grid` column's filter button opens the filter when the grid draws its header
  again before the filter panel has loaded. The panel loads on the first click, and a header drawn
  again meanwhile (rows arriving, a sort) replaced the button: the click was dropped and nothing
  opened. The filter opens on the button in its place.
- A `top` or `bottom` `pdx-drawer` starts swipe-to-close only from its header, and every drawer closes
  only on a swipe toward its own edge (#1996). A touch anywhere in the panel, a field under the
  on-screen keyboard included, dragged it, and a swipe away from the edge closed it too.
- `pdx-checkbox-group` takes its value as an array as well as comma-separated, and answers in the
  shape it was given (#1996). An array threw `val.split is not a function`, though the group's form
  value was an array already.
- `pdx-segmented` reaches an option whose value is `''` with the arrow keys, and its form submits `''`
  for it (#1996). An «All» option written as `value: ''` was skipped by the keys and submitted
  nothing. With no such option, an empty value still submits nothing, as a radio group with no choice.
- `pdx-sparkline`'s bars stand on zero (#1996). They were scaled from the series' minimum, so the
  lowest bar had no height and `10,20,30` read as `0,1,2`; a negative value now hangs below the zero
  line. The new `baseline` prop says where the scale starts: `zero`, `min`, or `auto` (the default),
  zero for bars and the minimum for a line or an area, which draw as before. `baseline="min"` gives
  bars their old scale back.
- Content written inside a component that has no slot is `PDX_CONTENT_NOT_RENDERED`, in `pdx check`,
  the build and the editor (#1996). `<pdx-badge>3</pdx-badge>` showed a bare, unstyled "3" next to an
  empty badge, which reads `value`; the hint names the props to give it through. It covers the 48
  library components written in `.pdx` with no slot.
- A literal icon name the pragmatic set does not publish is `PDX_UNKNOWN_ICON`, in `pdx check`, the
  build and the editor (#1996). `<pdx-icon name="refresh-cw">`, or `<pdx-fab icon="pencill">`, imported
  nothing and drew an empty icon, with a console warning in development only. The hint names up to
  three icons near it, `refresh-cw` → `refresh, rotate-cw`.
- `PDX_UNRESOLVED_COMPONENT` names the component a tag meant when only its prefix was left out,
  `<mail-boxes>` → `<app-mail-boxes>`, and the fix renames it (#1996). Only a misspelling within two
  edits was named, and a left-out prefix is further than that.
- A string or number literal bound to a prop the component declares `boolean` is
  `PDX_BOOLEAN_PROP_LITERAL` (#1996). `:loading="'false'"` is a non-empty string, so the button showed
  its spinner, and nothing said why.
- `pdx check` reports a `$` name the template reads and the script does not declare (#1996). Every
  name starting with `$` was skipped, but only `$event`, `$t`, `$n`, `$d` and `$r` mean anything in a
  template: `@for (items as item; track $index)` passed the check and threw `e.$index is not a
  function` at runtime. It is `PDX_UNDECLARED_REF` now, `track` included, and the hint gives the row
  index PDX names itself, `@for (items as item, i; track i)`. The forms guide used `$index` in its
  field-array example; it uses the row's index now.
- `:class` and `:style` read the shorthand `{ gone }` as `{ gone: gone }`, and `:class` bound to an
  object that is not a literal writes a class per truthy key (#1996). The shorthand wrote no binding
  at all, though the template guide showed `:style="{ color }"`, and `:class="look(row)"` returning
  an object wrote the classes `[object` and `Object]`. The client, the server and hydration write it
  the same way, through core's `classText`; the render-parity table holds five rows for it.
- `pdx check <folder>` checks that folder, as `pdx check` run inside it would (#1996). The argument
  was ignored and the working directory checked instead. A folder that does not exist, a file or a
  second argument is an error, exit code 1.
- `label` on a form control that has no such prop, `<pdx-input label="Email">`, points to
  `pdx-form-field`, whose label a field shows (#1996). The hint was the nearest prop by spelling,
  "Did you mean name?". `pdx-segmented`'s `label` is described as what it is, the radiogroup's
  accessible name, which nothing draws; it read "Visible label text.".
- A `$signal` whose initial value spreads a local declared later in the script, `$signal({ ...D })`
  or `$signal([...L])`, mounts (#1995). The compiler read the last dot of `...` as a property access,
  so the spread name did not count as read, the signal was declared before the local, and the mount
  threw `Cannot access 'D' before initialization`.
- An app built from the npm packages has its router outlet and its routes (#1994). The router's
  build split its modules into hashed chunks: the outlet's `customElements.define` was in one that
  `sideEffects` did not list, so a production build dropped it, and the compiler installed the
  route table only through `src/active.ts`, a file the published package has no counterpart of. The
  router now ships one file per module, and the table is installed in the module that holds it,
  `route-table`, found in `src/` and in `dist/`. The monorepo resolves the sources, so neither showed
  there; the consumer job now builds an app with two routes from the packed packages.
- A `computed` with `equals` keeps its value when `equals` says nothing changed. It told no reader,
  but kept the new, equal copy, so a reader that ran for another reason read a different object:
  `pdx-data-grid` redrew its whole body during a reload when another component's strings arrived
  (a lazily loaded `pdx-spinner`, on a cold page), and a row menu open on it lost its button.
- The dev server pre-bundles `@pdxui/core/devtools` when it starts (#1957). The plugin injects the
  devtools into the served HTML, where the dependency scan does not look, so in an app with
  `@pdxui/core` installed the first page load discovered it, the server optimised it and reloaded
  the page, and the first load's components were defined a second time.
- The dev server follows a `.pdx` that is deleted or moved to another route (#1957). A deleted
  file kept its tag, so a new file with that tag failed `PDX_TAG_COLLISION` against a file that no
  longer existed; and a page whose `@page` path changed kept answering at the old path until a
  restart. The tag is released on deletion, and a save that changes a page's routes rescans the
  route table and reloads the page; a save that keeps them stays a hot update.
- The start-up splash leaves a page opened in a background tab (#1957). Its fade started in an
  animation frame, which a hidden document never runs, and its removal waited for `transitionend`:
  the splash stayed opaque over a ready app and took every click. In a hidden document it is removed
  at once, and a fade that never reports its end is removed on a timeout past its duration.
- `pdx i18n validate`, `extract` and `types` read the `$t()` keys of `.js`, `.jsx` and `.mjs`
  sources too (#1957). They scanned `.pdx`, `.ts` and `.tsx` only, so a key used in JavaScript was
  reported as an orphan and left out of the template.
- The DevTools Signals tab keeps its signals past a garbage collection (#1957). The inspector's
  registry held each signal's record through a `WeakRef` and nothing else held the record, so the
  first collection emptied `__pdx_debug.signals()` while the signals were alive. The record now
  lives as long as its signal, and a dropped signal still leaves the list.
- A number in a translated message is written in the locale's format, as `$n` writes it (#1957):
  `#` in a plural branch and a numeric `{name}` in `$t()` and `formatMessage`, so the component
  strings read "1,234 selected" and not "1234 selected". A string argument is written as given:
  pass `String(id)` for a number that must keep its digits, such as an order number.
- A data grid whose reload failed hides the rows of the load before it (#1957). The source keeps
  its last good rows, and the grid drew them under the error alert, as if they were the answer to
  the query that failed. The body and the summary row hide while the load has failed, and show again
  when a load answers.
- `pdx-page-header`'s title is set in the theme's heading family, `--pdx-font-heading`, with its
  heading weight, `--pdx-weight-heading` (#1957). It inherited the body's family, so in a theme
  whose headings differ from its text (editorial's Playfair Display, cyberpunk's Rajdhani) the page
  title was the only heading that did not look like one.
- A form can set a field whose value is an object (#1957), such as the localized text of a
  `pdx-localized-input`. `setValues`, `reset` and a save split `{ label: { it, en } }` into
  `label.it` and `label.en`, names no field has, and the field stayed empty. A value given to a field
  of the form is now kept whole. At the start, an object under a name the config gives rules or a
  save mode (`validators`, `asyncValidators`, `warnings`, `fieldConfig`) is that field's value; an
  object under any other name is still a group of nested fields.
- A data grid draws its body once per settled load (#1957). Each signal of a load scheduled a frame of
  its own that emptied the body and drew it again: a reload cleared the rows while it was still
  loading, a sort drew them three times, and a row menu opened meanwhile lost its button. The runs
  before a frame now share it, drawing what the last one read, and the body is drawn again only when
  what it shows changes — its rows, groups, columns, strings or locale, not the loading flag or the
  sort caret in the header. A view put back draws it for its columns, then for its rows.
- A data grid's group row follows a sideways scroll (#1957): it spans every column of a table wider
  than the grid, where it stopped at the grid's width, and its label stays at the start of what is
  shown. In a `fill-height` grid the row spans the columns but the label scrolls with them: the body
  is the scroll container there, and it does not scroll sideways.
- A data grid bound to a source that keeps a selection draws the source's selection (#1957). The
  grid only wrote to it, so `source.deselectAll()` left every row ticked and `setSelected(ids)` ticked
  none. The source owns the selection now: the grid writes what the user ticks with `setSelected`,
  and a change made through the source ticks and unticks the rows and is announced as
  `pdx-selection-change`. A source without `options.selection` is still never read nor written.
- A data grid's inline filter row honours `filterMultiple: false` (#1957): the column's select takes
  one value and sends `eq`, where it took a list and sent `in` whatever the column said. Without
  the option it is the multiple select it was.
- A data grid's filter chip says each value as its column does (#1957): an `in` filter reads
  «Status In "Open, Waiting"», not the stored codes joined with a comma. A value goes through the
  column's `format`, else its `filterOptions` label, else yes/no or the locale's date.
- A block among a component's children draws in the slot its elements name (#1957). An `@if
  (editing) { <button slot="actions"> }` inside a `<pdx-page-header>` that was closed at mount drew
  its button later in the default slot, or nowhere when there was none: the block's markers have no
  `slot=`, and its branch went next to them. The compiler hands such a block to core's `slotted()`,
  which projects it as one unit and moves it to its slot when it draws; an app that writes none does
  not carry it.
- `:style` bound to an object that is not a literal sets its properties (#1957). A call, a ternary
  or a member, `:style="place(box)"`, was written as `String(value)`, which left `style=""` on the
  client and `[object Object]` in a generated page. It is written as the literal form is: a property
  per key, the element's other declarations kept, a property the previous object set and the new one
  does not name removed.
- A static attribute a library component does not read is `PDX_UNKNOWN_PROP` (#1957), as a bound
  name was: `<pdx-button icon="plus">` checked clean and drew no icon. Read means a prop's lowercase
  or kebab-case name, an attribute the component's manifest lists, `name` and `form` on a
  form-associated element, or one its stylesheet selects (`pdx-row[gap]`), now listed by the
  generator of the tags that need no import. Found in the showcase: two confirmation dialogs set
  `tone="danger"`, which `pdx-alert-dialog` does not have, and drew a primary confirm; they set
  `variant="danger"`.
- A script declaration or a part that replaces a member of the setup context the compiled code
  calls later is `PDX_NAME_RESERVED` (#1957): `el` always, `emit` with an `@event`, `state` with an
  `@state` the script writes. What the setup returns is copied onto its context: `let el =
  $signal(null)` made a listener in an `@for` throw at `delegate(ctx.el, …)`. So is a
  declaration named after a word the template keeps for itself, `let of` read in `{{ of }}` being a
  ReferenceError. `track`, `frame`, `expose` and `states`, called only during the setup, stay free:
  the slider's and meter's `@part track` and the app shell's `@part frame` are unchanged, and so is
  the file manager's `@part delete`, which the template never reads.
- A route's guards are asked again when the permissions change (#1957). Guards ran only inside a
  navigation, so a page whose permission was revoked with `setPermissions()` stayed on screen, and a
  403 stayed after the permission was granted, until the next navigation. The outlet now compares
  the answers the shown route's guards gave with the live ones, and resolves the same address again
  when one differs; a navigation under way, such as the one to a sign-in when a session ends, is
  left to finish and asks the guards itself.
- A page that navigates away as it mounts, `navigate('/home')` from its `onMount`, leaves only the page
  it went to in the outlet (#1957). The outlet recorded a page as active only after connecting it,
  so the second navigation took away the page before it, and the start page stayed beside the target.
- A reader of `currentParams()` runs again only when a param changes (#1957). Every navigation
  published a new map, so `/orders/7` → `/orders/7/projects`, or a change of the query alone, re-ran
  it with the same params; they are now compared by content, as the query already was.
- A layout's page goes in the layout's own default slot (#1957). The outlet took the first `<slot>`
  below the layout, so a layout that drew a component with a slot of its own before its default
  one, such as a rail, put the page there.
- Reloading the page reloads it (#1957). Under the Navigation API the router intercepted a reload as
  a navigation to the page already shown, so the document was not loaded again.
- `pdx-nav-menu` redraws its rows when its `item` or `itemActions` snippet is set after the element
  has connected (#1964). A menu built from script that set its items, appended the element and then
  set the snippet kept its default rows, without the controls.
- In a nested `.pdx-nav`, only the current page has the current-page fill (#1933). The entry whose
  nested list holds the current page shows it by colour and weight, with no fill, also when it is
  marked `.active` itself; before, a parent and its child marked active had the same fill and both
  read as the current page. Mark the page with `aria-current="page"`; the parent needs no mark.
- Every icon-only control takes a pointer in at least 24×24 px, as WCAG 2.5.8 asks, and 44×44 under a
  coarse pointer (#1919). A chip's ×, the banner's ×, a filter chip's ×, the data grid's column
  filter, toolbar chips and tree toggle, a closable tab's ×, the date picker's calendar button, the
  breadcrumb's ellipsis, the carousel's dots, the tree's toggle, the app shell's rail toggle, a
  number field's sign and stacked steppers, and the controls an app puts beside a nav menu entry
  were 8 to 22 px. Each keeps its drawing and takes the tap in an invisible square centred on it.
  Visible changes: the carousel's dots stand 16 px apart (were 6); a filtered column's funnel sits
  3 px further from the column's edge, clear of the resize handle; under a coarse pointer a number
  field's stacked steppers stand side by side, and a nav menu row with controls is a target tall.
  A new certification check, `target-size-runner.spec.ts`, measures the area that takes the pointer
  for every icon-only control of every accessibility scenario, in every theme. The WCAG spacing
  exception is not taken: a 16 px control 8 px from its neighbour passes it and still takes a thumb
  badly.
- A closable tab in `pdx-tabs` no longer holds a control inside it (#1931): axe reported its close mark,
  written `role="button" tabindex="-1"`, as `nested-interactive`, and the tab's name read "app.pdx
  Close". The component now makes every `[data-tab-close]` a mark for the pointer only, with
  `aria-hidden` and no role, tab stop or name, so `<span data-tab-close>&times;</span>` is all an
  author writes. The keyboard closes a tab as the APG tabs pattern has it: Delete on the focused tab,
  or its context menu (Shift+F10, the menu key or a right click) with Close, Close other tabs and
  Close tabs after this one. The focus goes to the next tab, or the previous one. A closable tab
  declares `aria-keyshortcuts` and `aria-haspopup="menu"`, and each closed tab emits `pdx-close`.
- `pdx-data-grid` never cuts a number, a currency or a date (#1929): its column grows past the
  `width` it declares to its widest formatted value. "€105,000.…" read on a 120px Salary column,
  because a cell's measured need counted up to the declared width and no further (#1493). A text
  column keeps its width and its ellipsis.
- The menus of `pdx-menubar` (each top-level panel and its submenus) and of `pdx-split-button` are
  named by what opens them, with `aria-labelledby` (#1955), as `pdx-dropdown-menu`'s and `pdx-menu`'s
  already were: a screen reader opening one heard "menu" and nothing else. The component gives each
  of its triggers an id. `pdx-fieldset`'s error is no longer `role="alert"`: inside a form, a refused
  submit is announced once, by `pdx-form`; the error stays the fieldset's description.
- `@pdxui/router`'s `custom-elements.json` ties `pdx-link`'s `params` field to its attribute
  (#1942), as `to` and `exact` already were. A tool that merged the two listed `params` twice: the
  site's API table did, and warned of a duplicate key in dev, and so did the agent skill.
- A coloured outline button (`.pdx-outline-primary`, `-danger`, `-success`, `-warning`) keeps its
  label readable on hover in dark (#1927). The hover tint was a fixed ramp step, near white in both
  schemes, under a label made for the dark page: about 2:1 in twelve themes. It is now the status's
  `-soft`, which follows the scheme; the label keeps 4.5:1 on it in all 13 themes, light and dark.
- A native chip with a status class, `<span class="pdx-chip pdx-success">`, is filled (#1948): the
  status colour and its `-text` label, as the badge and the `pdx-chip` host class are. Its rule sat
  with the buttons, a layer below the chip's own base, which painted it transparent in every theme.
- An open menu has a name (#1920): `pdx-dropdown-menu`'s menu is `aria-labelledby` its trigger,
  which is given an id when it has none, and a `pdx-menu` submenu is labelled by the entry that
  opens it. A screen reader read only "menu". `pdx-menu` has a new `labelledBy` prop for it. An
  author's trigger taken out of the dropdown loses `aria-haspopup`, `aria-expanded` and the id it
  was given.
- A loading button no longer shows its label under the spinner (#1925), the CSS button with
  `.pdx-loading` and `pdx-button` with `loading` alike. Its `color: transparent` lost to every
  variant's colour; the label is now hidden by its fill, elements inside it keep their room hidden,
  and the button keeps its idle width. The spinner draws in the variant's label colour, so it shows on
  the variant's fill: on an outline or ghost button it was white on the page, about 1:1.
- A key in a `.pdx-kbd-seq` is the size it is alone (#1932). The sequence set a smaller font on
  itself, which its keys took too (about 9px). The word between two keys is now its own element,
  `<span class="pdx-kbd-then">then</span>`, the only smaller part; a word written as bare text in the
  sequence is drawn at the text's size.
- The CSS breadcrumb draws its plain `<a>` crumbs (#1934): the muted link colour of
  `.pdx-breadcrumb-link`, the primary ink and an underline on hover, the focus ring. They were the
  one element of the trail the design system left unstyled, so they took the host page's link colour.
  The separator has the same room on both sides, as `pdx-breadcrumb`'s, and a crumb's underline no
  longer runs under it.
- `<pdx-link class="pdx-link">` is drawn as the text link (#1934): the class sat on the element,
  which is `display: contents`, and its `<a>` kept the page's link look. `<pdx-link>` without the
  class still draws nothing of its own, as before: a tile or a menu item built on it keeps its look.
- The focus colour reaches 3:1 on the page, a card and an inset field, in light and in dark (#1912,
  WCAG 2.4.11). `--pdx-color-focus` is now `light-dark()` in `tokens.css` and in eight themes whose
  single value failed one scheme: neutral's charcoal was 2.18:1 on the dark page, pragmatic-gold's
  gold 1.91:1 on the light one. Each keeps its hue and chroma; only the lightness moves, in the scheme
  that needed it. A generated theme derives both values the same way, from the brand or `focusColor`,
  and `validate()` reports `CONTRAST_FOCUS_ON_*` for a value under 3:1. A theme that sets its own
  focus colour should write it with `light-dark()`.
- `pdx-flag` draws its stripes on whole device pixels, and equal: the width is four thirds of the
  height rounded so that three vertical stripes share it exactly at the screen's scale, followed when
  the scale changes; the straight shapes draw with crisp edges, so no blended column shows between two
  stripes on a scaled screen. Its corners are square, and the dark scheme rings every flag as the light
  one does.
- `pdx-transfer`'s move buttons draw chevron glyphs, centred, instead of the characters › ‹ » «.
- A popover opens at its trigger inside a transformed, filtered or contained ancestor, which made the
  ancestor the containing block of its fixed position and shifted it.
- SVG elements in the body of a block inside an `<svg>` (an `@for` of `<path>`s) are created in the SVG
  namespace: they were HTML elements, and nothing was drawn.
- A `virtual` `pdx-list` loads its rows' runtime on demand in an app that also uses `pdx-select`
  (#1802). `eachVirtual` shared a file of core's dist with the code pdx-select imports, and a bundler
  never splits a file: the virtual rows were in the entry whether a list drew them or not. It has a
  file of its own now, and a page with `pdx-select` and `pdx-list` is 41.9 KB gzip, from 44.4. An app
  with `pdx-listbox` still carries it, because a listbox's template uses `@for … @virtual`.
- An app that registers `pdx-dialog` no longer carries the move and resize of a floating dialog
  unless one is `draggable` or `resizable` (#1812). `createTransformable` was inside core's main
  file, which a bundler never splits, so the dialog's dynamic import of it saved nothing; it has a
  file of its own now, and `@pdxui/framework/ui` is 410.5 KB gzip, from 415.1.
- `pdx-flag`'s ring is darker in the dark scheme (#1820): it leaned toward the text as much as in
  light, was as bright as a flag's mid-tone stripes and, from a distance, merged with Italy's green.
  It now sits 1.72 to 2.35:1 against the page in the 13 themes, against 2.83 to 3.40 before. Light
  is unchanged.
- `createMemoryFileProvider` types a file seeded as text with its `mime` (#1710), so `download` gives
  the content with its type: an image seeded that way can now be drawn.
- `uploadFile` from `@pdxui/core` rejects with the HTTP client's typed errors (#1814): `HttpError`
  with the status and the server's body (parsed when it is JSON) for a failing response,
  `AbortError` on `abort()`, `HttpTimeoutError` on its timeout. It rejected with a plain `Error`
  whose message held the status, and the body was lost. `HttpError` is an `Error`, so a `catch`
  keeps working; code that read the message (`Upload failed: 500`) reads `err.status` now.
- A modal `pdx-dialog` no longer closes when a press that began inside it is released on its
  backdrop — a line of text selected past the panel's edge (#1709). The click such a press ends with
  is dispatched to what both ends have in common, the backdrop, which took it for a press on itself.
  Only a press that begins on the backdrop closes the dialog now.
- Save All and Revert in a batch-mode `pdx-data-grid` toolbar are buttons again (#1805). Their text
  was written over the `pdx-button` once it had rendered, which removed the `<button>` it drew: the
  toolbar showed two bare words that no keyboard could reach.
- A `pdx-data-grid` cell editor is named after its column (#1804). The text, number, date, select
  and check box editors had no accessible name, so a screen reader announced "edit text" and the
  value without saying which column it was editing. `editorProps` can still name it otherwise.
- A data source no longer drops an edit made while a `sync()` is in flight (#1706). A successful
  sync emptied the whole change set, and a failed one put back only what it had sent, so a second
  edit made during the request was lost and the sync queued behind it found nothing to send. On a
  grid that saves each edit, two cells edited in quick succession was enough. Now only what the
  sync saved leaves the change set, unless the row was edited again meanwhile.
- `pdx-scheduler` installed from npm draws its views in a production build. `@pdxui/ui`'s `sideEffects`
  did not cover a built internal view (`dist/**/*.pdx.js`), which its owner imports only to register
  it, so the bundler dropped the month, week, day, agenda, timeline and year views and the event
  editor, and the scheduler rendered elements nothing defined. Development, which compiles the
  sources, was not affected. (#1700)

- `pdx-rich-text`: an image's `src` gets the media URL policy everywhere a link's `href` gets the
  link one. Markdown parsed into the editor kept any address, and `toHTML` and `toMarkdown` wrote an
  image's address as it was: `![x](javascript:…)` came back as `<img src="javascript:…">`. Now an
  address the image may not load makes no image on parse and an empty `src` on write; `https:`,
  `blob:` and raster `data:image/` are kept. HTML parsed into the editor was already filtered. (#1785)
- `pdx-rich-text`: a mark toggled on a selection that follows plain text comes off again. The check
  for «all of it has the mark» read every position one high and took in the character before the
  selection, so bold on «world» after «Hello » was added a second time instead of removed.
  Subscript and superscript replace each other instead of nesting. (#1696)
- A `@prop` whose type is a union with a function in it, `string | ((file: File) => string)`, called in
  the script is read and then called, as a prop typed as a function is (#1451): the call compiled to
  the prop's read with its arguments dropped, and the value was the function, with nothing said.
  (#1695)
- `getTheme()` and `currentTheme` start from the theme written on `<html>` when the user has saved
  none, as `getScheme()` already did: they answered `neutral` for a page written with
  `pdx-theme="material"`, and a picker showed the wrong theme. (#1694)
- `pdx-autocomplete`, `pdx-select` and `pdx-command` announce one match in the singular in English:
  «1 result available», not «1 results available». Their English defaults were flat strings; they
  are ICU plurals now, as every translation already was. An app that overrides them is unaffected.
  (#1771)

- `$t` and `formatMessage` count Hindi in its own categories: 0 takes the `one` branch, as 1 does.
  Hindi had no rule and fell back to English's, where 0 is `other`. (#1688)

- `$t` and `formatMessage` count Hebrew in its own categories: 2 takes the `two` branch (the dual).
  Hebrew had no rule and fell back to `one`/`other`, so a `two` branch never showed. (#1687)

- The json editor's summary beside a list or an object field is translatable: it read "2 item(s)",
  "empty" and "set" in English whatever the language. It is now `json-editor.items` (an ICU plural,
  "2 items", "1 item"), `json-editor.none` and `json-editor.set`, in Italian too. (#1761)

- What a component builds when it opens follows a language that arrives later: the filter popovers
  (operators, placeholders, buttons), the filter builder's field picker and saved-filters menu, the
  column chooser, the confirm and alert dialogs, the wizard's footer, the json editor's dialog, the
  inline editor's buttons and the rows of the field lists kept the English they were opened with. A
  second test opens each of them, changes the strings and fails on any English left. (#1756)

- The data grid, the entity grid, the list, the pagination and the rich-text toolbar follow a language
  that arrives after they rendered: the empty title, the range ("0 of 0"), the page buttons' names and
  the toolbar buttons' names and tooltips kept the English they were built with. (Part of #1756)

- The cascader, the tree select, the mention, the transfer and the filter builder follow a language
  that arrives after they rendered: their names, placeholders, panel titles, move buttons and the
  filter bar's buttons kept the English they were built with. (Part of #1756)

- The date picker, the calendar and the time picker follow a language that arrives after they
  rendered: the Today and Done buttons, the month and year arrows, the clear button and the time
  segments wrote their strings once and kept the English. A test mounts every component, changes the
  strings and fails on any English left; the components it still names are listed in it, and fixed by
  the next parts. (Part of #1756)

- The editor resolves a project's components where its build does: the folders and the prefix of the
  `pdx()` its Vite config registers, or, without one, of `pdx.config`. It scanned `src/` and `pages/`
  under the default prefix, so a tag from a folder named in `pdx({ components })`, or under the
  project's own prefix, had no hover, completion or definition. It reads them again when either file
  changes. The rule is the compiler's (`projectComponents`), the one `pdx check` follows. (#1746)

- A static `@title` and an `@meta` value are read as the JavaScript string literals they are:
  `@title 'It\'s here'` titles the page `It's here`, where it kept the backslash, and
  `@meta description: 'Don\'t'` writes `Don't`. The route table carries the same text. (#1745)

- `pdx check` resolves a project's components where its build does. When the Vite config registers
  `pdx()`, it reads that call's `components` and `prefix`. Before, it read only `pdx.config.ts`, so a
  folder named in `pdx({ components })` alone had its tags reported `PDX_UNRESOLVED_COMPONENT`, and the
  folder had to be declared twice. `pdx check` and `pdx dev` also apply `pdx.config.ts`'s `prefix` now,
  as `pdx build` did: dev served `app-*` where the build registered the prefix. (#1743)

- A toast pushed past `maxVisible` waits for a place instead of pushing the oldest one out unread: at
  most `maxVisible` (5) show, the rest are shown in order as places free up, and each starts its timer
  when it is shown. The queue has a `waiting` count. `configureToasts({ maxVisible, defaultDuration })`
  from `@pdxui/ui/toast` sets the global queue's options, which could not be set before, and throws
  when called after the queue exists. On a touch screen a toast follows the finger and is swiped away
  toward its stack's edge; `<pdx-toast swipe-direction="none">` turns it off. `onSwipe` takes
  `pointerTypes`, `onMove`, `onRelease` and `onCancel`. (#1703)
- `pdx-number-input` with a `currency` and no `precision` keeps the currency's decimals: 1234.5 dollars
  showed as `$1,235.00`, rounded to the step's decimals (none, at `step="1"`). An amount now takes the
  decimals its format draws.

- A generated page, once hydrated, keeps no `<!--pdx-slot-->` comment where a component's slot was
  given static content only, as `<pdx-button>Open</pdx-button>` is: nothing in it was bound, so the
  parent's walk never reached the region and its markers stayed (60 of them on the dialog's gallery).
  The compiled walk now reaches a component given children and releases each slot's region it does
  not reach into (`releaseProjected`).

- Hovering a filterable `pdx-data-grid` header no longer moves its label or sort caret.
  Headers reserve space for the funnel even while it is hidden. An active filter
  keeps its funnel visible.

- `pdx-image`'s lightbox draws the × of its close button in the middle of the round button. The button
  kept the browser's block layout, so its svg glyph sat in the top-left corner, 8 px off centre.

- A vertical `pdx-slider` fills from the bottom up to its thumb. The fill stayed pinned to the top of
  the track, so it grew downward as the value rose, away from the thumb; a vertical range drew its
  band from the top, not between its two thumbs.

- A generated page (`pdx build --ssg`) keeps the props of a component named after a global attribute.
  A prop called `title`, `hidden`, `lang` or `dir` is read from the host's attribute, which the host
  then takes off; the server wrote the host after that, so the attribute was gone from the page and
  the component, hydrated, had its default (a `pdx-statistic` with no title, a page header with no
  heading). The server now writes the attributes the parent gave, and the hydrated host takes them off.

- An error boundary around a `<slot>` on a hydrated page shows its fallback again when a Retry fails,
  and brings the same children back once it succeeds. A hydrated host does not project its children,
  so nothing had told the boundary which of the nodes it clears are the host's: a Retry rendered a bare
  `<slot>` and the children were gone (`pdx-error-boundary`).

- `pdx-flag`'s ring is whole on both sides of a flag on a screen scaled by a fraction (125%, 150%).
  It was the image's outline, which snapped to device pixels apart from the image: the page showed
  between the ring and one edge, and a vertical stripe there looked unringed. The ring is now the
  host's background round the image, padded 1px inside it, with a -1px margin so the layout is the
  same. A style that set `outline` on the flag's `root` part to restyle the ring sets the host's
  `background` now.

- An `effect()` written after a `$derived` it reads runs, where it threw `Cannot access '<name>' before
  initialization`. A `$derived` the compiler declares inside the setup body (one after a derived that
  reads a script local) is declared where it was written, so a statement below it finds it declared,
  and the comment above it stays above it. Placed by what it read only, one the body did not read went
  to the end of the setup and took every derived reading it there too.

- The editor and `pdx check --types` type an unannotated loader's `params` from every pattern of a page
  with several (`@page '/docs', '/docs/:slug'`). Typed from the first alone, `params.slug` was no param
  and an error. A param every pattern has keeps its type; one only some have is optional.

- `vite preview` serves the pages `pdx build --ssg` wrote at their address. `/about` is
  `about/index.html`, and Vite's preview answered a path with no trailing slash with the app's
  `index.html`: the home page under every address, the client rendering the route over it. With
  `pdx({ hydrate: true })` the preview now answers `/about` with `about/index.html`, as a production
  server's rewrite would.

- `pdx-page-header`, `pdx-sparkline`, `pdx-command`, `pdx-bottom-sheet` and `pdx-signature-pad` render
  in a page generated by `pdx build --ssg`. Each read the browser while it rendered, which stops the
  build, so no app with one of them on a page could be generated. The page header's title is the same
  h1…h6 element, class and part as before.

- A named `@loader` on a page with several patterns (`@page '/docs', '/docs/:slug'`) reads the result
  of the pattern the path matched. The router keeps a loader's result under that pattern, and the
  source read the first one only: on `/docs/data` the page's `doc.data()` was empty, in the browser
  and in a generated page. `loaderSource()` takes the list of a page's patterns, and the compiler
  hands it all of them.

- `:innerHTML` and `:textContent` render on the server as they do in the browser. A page generated
  by `pdx build --ssg` wrote each as an attribute (`innerhtml="…"`, escaped) and kept the template's
  own children, so markdown a page showed with `:innerHTML` was missing from its HTML. The server now
  writes the string as the element's content, and hydration keeps those nodes rather than parsing the
  same string again. A template written by hand with core's `html` tag set both as attributes in the
  browser too; it sets the properties now, as a compiled `.pdx` does. `:innerHTML` is now the
  documented way to show an HTML string (template.md, "Raw HTML"), in place of a ref and an effect,
  which render nothing on the server.

- A page generated by `pdx build --ssg` reads its own route from the router. `currentPath()`,
  `currentParams()` and `currentRoute()` stayed at `/` and `{}` while the server rendered a page, as no
  navigation had set them: every path of a `/docs/:slug` was written with the default slug, the same
  page under each address. The server now publishes the route it prepared before the page renders, as
  a navigation does in the browser, and `currentLoaderData()` reads the matched route's loader there
  too.

- `pdx dev` and `pdx builder` print the address the server listens on. When the requested port was
  taken, Vite moved to the next free one and the CLI still printed the requested port, so the link it
  showed opened whatever held that port.

### Changed

- Three types that were `any` now say what they hold (#1990). The `toast` API takes the queue's
  own types: `toast.success(msg, opts)` an options object of `Partial<ToastData>`, `toast.add` a
  `ToastData`, `toast.promise` a `Promise<T>` and its three messages, with `success` given the
  `T`. A call with a wrong shape is now a compile error instead of a toast that ignores it.
  `TransferItem._raw` is `unknown`, as `_raw` already is in pdx-select and pdx-autocomplete: read
  it after narrowing it. `columnsToFormFields` and `createEditForm` take the columns of any row
  type, `ResolvedColumn<T>[]`.
- The repository no longer says a version that is already published (#1957). Its packages said
  `1.0.0-beta.2`, the version on npm, while describing more than npm's 1.0.0-beta.2 holds (132
  elements in `custom-elements.json`). They now say `1.0.0-beta.3-dev`, and after a publish
  `scripts/publish-local.mjs` moves them to the next version marked unreleased. The blocks'
  requirements, the framework integrations and the docs keep naming the version on npm.
- "Every row" is `all: true` in a `DataRequest`, not `pageSize: 0` (#1957). An export, a select-all
  across pages, a set filter's values and a source with `pageSize: 0` sent `pageSize: 0`, which
  `restTransport` and `pragmaticTransport` passed to the server, and a server that pages with
  `Take(pageSize)` (a Pragmatic `[Query]`) answered with no row: the export was an empty file. Both
  transports read `all` as pages up to the total, 1000 rows a page (`allPageSize`), with
  `readAllPages`, exported by `@pdxui/core`. **Migration**: a transport of your own reads
  `request.all`, and pages with `readAllPages` or asks its server for everything at once. The
  request still carries `pageSize: 0` beside `all: true`, so a transport that read 0 as "all" keeps
  working, but 0 no longer means anything else and will not be sent alone for "all".
- A DataSource reads once for setters called in a row (#1957). With `debounceMs: 0`, `setFilter`
  then `setSort` sent two requests, the first for a query nobody wanted; the read now starts at the
  end of the task, once, for what they made together. `isLoading()` is true from the first call, as
  before; code that read `data()` right after a setter without waiting for the load waits for
  `isLoading()` to be false.
- `restTransport` reads a `204 No Content` and keeps a refusal's body (#1957). A write answered 204
  threw (`res.json()` on an empty body); it now resolves with what it sent. A refusal was
  `new Error("HTTP 422: …")` with the body thrown away; it is an `HttpError`, as the HTTP client's
  and `pragmaticTransport`'s are, with `status`, `url` and the server's body, a ProblemDetails
  included, in `data`. Its message is `HTTP 422 Unprocessable Entity`, without the colon. A non-JSON
  body is kept as text. A Pragmatic backend has its own transport, `pragmaticTransport`.
- `pdx-list` redraws an item replaced under the same key (#1957). An immutable update
  (`items.map(i => i.id === id ? { ...i, name } : i)`) kept the row with the old object's text or
  snippet content until the key changed. The keyed list's rows see their current item now: the
  content is drawn again in the same row element, which keeps its focus and selection. A `virtual`
  list is unchanged.
- `pdx-bulk-actions` is laid out by a stylesheet, `@pdxui/design/components/bulk-actions.css`, not
  by inline styles (#1957). Its inline `display` outranked any app rule but an `!important` one: a
  bar made full width or sticky needed `!important`. An app's rule on `.pdx-bulk-actions` now wins
  at a class's weight; the bar is hidden by its `hidden` attribute. A refused action's
  `disabledReason` is a visible line under the bar, after the action's name, the new `reason` part:
  it was off-screen text only a screen reader could reach. The button's `aria-describedby` still
  names it.
- `pdx-select creatable`'s `pdx-create` is cancelable (#1957). It fired after the fact: the typed
  text was selected whatever the app did with the event. It now fires before, and
  `preventDefault()` selects nothing, for a text the app refuses or an option it creates its own way
  (a dialog, a server call) and selects when it has one. Not cancelled, it selects the text as before.
- `pdx-tabs`' `mount="lazy"` and `mount="unmount"` do what they say (#1957); both only hid the
  inactive panels before. `lazy`: a panel's content is out of the page until its tab first opens, so
  its components do not mount before (measured in Chromium), and stays after. `unmount`: only the
  open tab's content is in the page; leaving a tab takes its content out, destroying its components,
  and opening it again mounts them afresh. `eager`, the default, is unchanged.
- `pdx-drawer mode="push"` is not modal (#1957). It was a modal dialog like the overlay mode: the
  page beside it was hidden from assistive technology, the focus was trapped in the panel and the page
  could not scroll. In push mode the panel is now a named `role="complementary"` region without
  `aria-modal`, with no focus trap, nothing hidden and no scroll lock; Escape closes it while the
  focus is inside it (after anything opened from it), and the focus goes back to the trigger. The
  overlay mode is unchanged.
- `pdx-autocomplete`'s free text is its value as it is typed (#1957), as `pdx-input`'s is: without
  `force-selection`, each keystroke writes `value` and dispatches `value-change`, beside
  `query-change`. It was committed only on Enter or 150 ms after the field was left, so a save
  clicked first, or a form read before the blur, missed it. A pick still writes the option's value
  field, so typing «mi» and picking Milan announces `mi`, then `MXP`. With `force-selection` nothing
  changes: only a pick, a clear or the wipe on blur write the value. A handler that ran once per edit
  on `value-change` now runs as the text is typed.
- The shade ramps follow their role's colour (#1928). `--pdx-primary-50 … -900`, and the same ten
  steps of secondary, accent, danger, warning, success and info, are derived from
  `--pdx-color-{role}` with relative colour syntax: each step keeps its lightness and takes the
  role's hue and a share of its chroma. They were drawn from a separate hue number at a fixed
  chroma, so they could disagree with the role they named: neutral's charcoal primary had a vivid
  blue ramp, and every theme's secondary ramp was red-orange. A theme that changes a role colour now
  gets its ramp with it, and `createTheme()` no longer emits ramps. **Removed**: `--pdx-hue-primary`,
  `-secondary`, `-accent`, `-danger`, `-warning`, `-success` and `-info`, with no alias: no component
  read them, and a theme that set one only coloured a ramp; set the role colour instead.
- Tones stand out where they are painted (#1913). The primary clears 3:1 (WCAG 1.4.11) against the
  page and against a card, in both schemes, and stands out more than the secondary: neutral's
  charcoal was 1.78:1 on the dark page, so in dark it is a lighter grey; pragmatic-gold's light
  primary is a deeper gold, 1.91:1 before; material's dark primary moves from 0.50 to 0.53. The
  engine applies the same rule: `createTheme()` moves a primary the page or the card swallows off
  them by the least amount, and `validate()` reports `PRIMARY_ON_BG`, `PRIMARY_ON_SURFACE` and
  `PRIMARY_BELOW_SECONDARY`. Dialogs, drawers, sheets, the command palette and toasts sit on
  `--pdx-color-overlay`; popups that open from a control — select, menu, popover, date picker and
  the others — on the new `--pdx-color-raised`, a step above, as they open from inside a dialog too.
  In dark each is a step lighter than the one below; in light both are white. Both are derived from
  `--pdx-color-surface` in `tokens.css`, and `createTheme()` no longer emits an overlay; glass's two
  levels are opaque, since most panels have no blur. A switch is drawn as Material 3 draws one, an
  outline when off and filled when on: both states were filled, 1.2:1 apart. The tracks of the
  slider and the linear progress bar show the page behind a ring, so the fill measures against the
  page. A card's border is `--pdx-card-border-width` and `--pdx-card-border-color`: cupertino, glass,
  metro, editorial and neumorphic set the `border` shorthand from the themes' layer, which took the
  `.pdx-card-accent` top edge away, and pragmatic's own top edge covered a coloured accent's colour.
  **Removed**: `--pdx-surface-1 … -5`, with no alias; `--pdx-surface-2` was a menu's tone, read
  `--pdx-color-raised`, and `--pdx-surface-3` a dialog's, read `--pdx-color-overlay`.
- Every font size is a step of the type scale, and no text is under 12px (#1918). `--pdx-text-xs`
  is `0.75rem` at every viewport (it reached 11.2px on a phone), and the 141 sizes the stylesheets
  wrote as rem, em or px literals — badges at 9.6px, chips at 10.4px, em multipliers giving 12.75px
  or 10.2px — now read the nearest step; menu and command items read `sm`. A new step,
  `--pdx-text-hero`, draws the figure behind the result blocks. The avatar's initials take a step per
  size, `--pdx-avatar-font-size`, instead of 0.38 of the box, and the small circular progress shows
  no label, which a 32px ring cannot hold at 12px (the value is still announced). The token lint
  rejects a literal `font-size`, and a scale `createTheme()` generates with `typeScale` stops at 12px
  below the base (a major third's xs was 10.24px). Figures that are compared line up: the number
  input, the data grid's number and currency columns, `pdx-statistic` and a description-list item
  with **`numeric`** (`.pdx-dl-value-numeric` on a native `<dl>`) use tabular digits, at the end.
  The number input's value sits at the end with `controls="none"` and `"right"`, and stays centred
  between its buttons with `"both"`; the alignment is the stylesheet's, keyed on `data-controls`,
  no longer an inline style.
- The accordion's disclosure mark is a pair of states, the same in both tiers (#1937):
  `--pdx-accordion-icon` is `chevron` (› turning to ⌄, the default), `plus-minus` (+ becoming −),
  `caret` (▸ turning to ▾) or `none`. A theme drew a character with `--pdx-accordion-glyph` and moved it
  with a transform, so the default `+` turned into `×` when open, and the CSS accordion and
  `pdx-accordion` drew different marks in the same theme. `pdx-accordion` takes **`icon`** for one
  accordion, and the CSS tier a `.pdx-accordion-{value}` class on the `details` or around it; the mark's
  colour is `--pdx-accordion-icon-color`. **Removed**: `--pdx-accordion-glyph`, `-glyph-size`,
  `-transform-open` and its old name `--pdx-accordion-open-transform`, with no alias, since none has
  an open state a value can keep; a theme that set them now sets `--pdx-accordion-icon`. In
  `createTheme`, `behaviors.accordionIcon` takes the same four values (`arrow` is now `caret`, `plus`
  is `plus-minus`). Editorial draws plus-minus; Corporate, Cyberpunk, Metro and Playful the caret; the
  others the chevron, and the themes' own glyph sizes and timings are gone.
- `pdx-avatar` takes a person's name from `name` (#1921): initials, accessible name and auto colour.
  `alt` is the name of an image's text alternative, and the avatar read the person from it, so a page
  that wrote `name="Ada Lovelace"` showed "?", hidden from screen readers. **`alt` is deprecated**: it
  is still read when `name` is not set, until 1.0, and in development it warns once with the `name`
  to write. `pdx-avatar-group` hands its items' names over as `name`. Overlapping avatars in a group
  now always carry a 2px ring in the surface colour, `--pdx-avatar-group-ring` for a container on
  another surface, where their initials ran into each other; the opt-in class that drew it,
  `.pdx-avatar-group-bordered`, is removed.
- The success, warning and error toasts and alerts take their tint from the theme (#1949): the
  ground is the status's `-soft`, as the info toast and alert already were, and a toast's frame is
  the status colour at low alpha. Their fixed hex and oklch tints were lighter than info's, so the
  info toast read louder than the other three, and kept one hue per status whatever the theme's.
- A refused submit is announced once, by the form (#1920): `pdx-form-field`'s error is no longer
  `role="alert"`, and `pdx-form` says how many fields are left to fix in a polite status of its own,
  «2 fields to fix» (the new `form.invalid` string, in the 22 locale packs), then focuses the first
  field in error as before. A submit with ten invalid fields fired ten announcements at once. A
  field's error is read with its control, which is `aria-describedby` it; an error shown on blur is
  read when the user comes back to the field. A test that found an error by `[role="alert"]` finds
  it by `[data-part="error"]`.
- Escape closes `pdx-alert-dialog` (#1920): `closeOnEscape` defaults to `true`, and Escape runs the
  Cancel path, with the same `pdx-cancel` and `open-change` as the Cancel button, the focus going back
  to the trigger. It was the one popup of nineteen that Escape left open. `close-on-escape="false"`
  keeps the old behaviour.
- The CSS tabs mark the active tab with `aria-selected="true"` only (#1923). `.pdx-tab.active` was
  documented on the Tabs page, but the base stylesheet never drew it: in five themes, `neutral` among
  them, a bar written as documented showed no active tab, and the eight others drew only their own
  override of it, so the same markup looked different from theme to theme. The `.active` selectors
  are gone from the themes, and the page shows `role="tablist"`, `role="tab"` and `aria-selected`.
  An app that wrote `class="pdx-tab active"` writes `aria-selected="true"` (with `role="tab"`)
  instead.
- A CSS menu's checkable item draws its tick from its state (#1924): `.pdx-menu-item` with
  `role="menuitemcheckbox"` or `role="menuitemradio"` keeps the tick's column, so the labels line up,
  and draws the tick when `aria-checked="true"`. The `.pdx-menu-check` helper span is gone, and
  `pdx-menu`, `pdx-context-menu` and `pdx-menubar` no longer write it. The Menu page put the class on
  the item itself, which shrank each item to 1rem with no tick. An app that wrote
  `<span class="pdx-menu-check"></span>` drops it; an item that had no role takes one.
- `<pdx-rich-text>`'s HTML keeps every attribute of the document (#1844): `getHTML()`, the `html`
  output, the source view and a copy now write one shape, which `setHTML()` and an `html` value read
  back as the same document. A task item keeps its checked state, an image its width, alignment,
  caption and title, a merged cell its `colspan`/`rowspan`, a code block its language, an ordered list
  its start and a link its title; before, a value saved as HTML and loaded again lost them. The shape
  changes: blocks are joined with a newline, an image is always a `<figure data-pdx-align>`, a task
  list is `<ul class="task-list">` with a checkbox in each item, a code block is `<pre><code
  class="language-x">`. HTML written by earlier versions still loads, and so does a GitHub task list.
  An image `src` is now filtered by the media policy on the way out too.
- The strings of an event's repetition fields moved from the `scheduler` namespace to
  `recurrence-editor`, the component that now renders them (#1681): `repeats`, `repeatNever`,
  `everyDay`, `everyWeek`, `everyMonth`, `everyYear`, `customRule`, `every`, `unitDays`, `unitWeeks`,
  `unitMonths`, `unitYears`, `onDays`, `repeatEnds`, `endsAfter`, `endsOn`, `times`, `repeatUntil`. An
  app that translated `scheduler.repeats` translates `recurrence-editor.repeats`.

- `pdx-number-input` draws no stepper buttons unless asked: `controls` defaults to `none`, a plain
  field that formats the number, which is what a form and a cell editor want. Add `controls="both"` (or
  `"right"`) where the − and + buttons are wanted. Without them the arrow keys step the digit before
  the caret (`step-mode="auto"`, as `controls="none"` always did); `step-mode="fixed"` steps by `step`
  instead. The editors `pdx-data-grid`, `pdx-inline-edit`, `pdx-form-template` and `pdx-json-editor`
  draw a number input with no steppers too. The field is now a spinbutton with or without them, so its
  value is said with its sign, which `allow-negative` keeps out of the text; PageUp/PageDown and
  Home/End to the bounds stay the steppers' keys.

- `@pdxui/design` depends on `@responsivejs/design` `^1.0.0`, the stable release, in place of the
  pinned `1.0.0-alpha.0` (#1758). An app that installs `@pdxui/design` no longer gets an alpha of
  ResponsiveJS, and the tools need Node 22.12 or later.

- Keyboard focus has one indicator, an outline, and every focusable control in every theme and scheme
  meets WCAG 2.4.13 (#1912): at least 2 px thick, its area changing by 3:1 against what it covers.
  `--pdx-focus-width` is now `2px`, and `--pdx-focus-ring` and `--pdx-input-focus-ring` are removed: a
  theme styles focus with `--pdx-color-focus`, `--pdx-focus-width` and `--pdx-focus-offset` only, and
  a rule that set either removed token sets the outline tokens instead. `--pdx-focus-inset-width` is
  new, the ring drawn inside an element its container clips or packs (a row, a cell, a joined button).
  Fluent draws its ring in the text colour, 1 px off the control. On a selected or pressed fill the
  ring takes the label's colour. A focused `aria-disabled` control is drawn at full opacity. What looks
  different besides the ring: carousel arrows rest on the page colour, the command palette and the
  bottom sheet sit on the dialog's opaque surface (no longer see-through in `glass`), the light
  highlight of `neumorphic`'s shadows is dimmer in dark and its floating panels cast the shadow below
  only, `neumorphic`'s light focus colour is darker, a focused avatar in `pdx-avatar-group` steps out
  of the stack, and a focused field in `pdx-input-group` rings the whole group. A new certification
  check tabs through every scenario in 13 themes × 2 schemes and measures each stop.

- Info has its own colour (#1914). The info banner, alert, toast (its border, tint, icon and progress)
  and callout took the primary, and the info button, chip and badge the accent: every one now reads
  `--pdx-color-info`, its label `--pdx-color-info-text`, its tint `-soft` and its text `-ink`. In
  `neutral` the info banner was charcoal and the info button teal, 15° from success; in
  `pragmatic-gold` the info banner was gold. The four statuses are now at least 45° apart in hue in
  every theme: `cupertino`'s warning moves from 70° to 73°, and `pragmatic` and `pragmatic-gold` paint
  danger a crimson at 10°, 45° from their orange warning, where the red at 25° sat 30° from it.

- Rendered text reaches 4.5:1 (#1915). `pdx-password-input`'s strength label is painted in its
  status's `-ink` (the bar keeps the fill), from a `data-level` the stylesheet reads instead of an
  inline colour: "Fair" was 2.15:1 in `neutral`. The rich text's syntax colours follow `pdx-scheme`
  through `light-dark()`, where a media query on the OS kept the light colours in an app set dark,
  and four light ones are darker to read on every theme's code block. A calendar's days outside the
  month lose their 0.4 opacity (1.8:1; they can still be picked), a scheduler event's time is in the
  event's text colour, and `playful` and `cyberpunk` paint table headers in `--pdx-color-primary-ink`,
  not the fill. A new certification check measures every text of every scenario against what is drawn
  under it, in 13 themes × 2 schemes.

- `pdx-data-grid` tells a failed load from no data (#1916). When its source's `error()` is set, the
  grid shows a `role="alert"` (`data-part="error"`, host state `error`) with a message and a Retry
  button in place of its empty state; Retry calls the source's `refresh()`, so the page, sort and
  filter are kept, and the rows replace the alert once the load answers. The alert stays, focus
  included, while the retry loads; a retry that answers moves the focus into the grid. An
  `@snippet error(err, retry)` replaces its content. Its strings are in every language pack.

- `pdx-list` tells a failed load from no items (#1916), with the same alert as the grid: its source's
  `error()` shows a `role="alert"` (`data-part="error"`, host state `error`) with Retry in place of the
  empty state, Retry refreshes the source (the bound one, or a `<pdx-data-source>`'s, which `refresh()`
  now reloads too), and `@snippet error(err, retry)` replaces its content. The alert, its stylesheet
  (`@pdxui/design/components/data-error.css`) and its strings (`data-error`) are shared by the data
  components still to come, and are loaded the first time a load fails.

- `pdx-chart`, `pdx-entity-grid`, `pdx-kanban` and `pdx-scheduler` tell a failed load from no data
  too (#1916), with the same alert, host state `error`, `data-part="error"` and
  `@snippet error(err, retry)`. The chart reads its source's `error()`, puts the alert in the plot's
  place and refreshes the source on Retry. The other three have no source: the app loads their data,
  so they take a new prop `loadError` (`Error | null`) and emit `pdx-retry` on Retry. While it is set,
  the alert takes the place of the grid, of the board with its empty columns, or of the scheduler's
  view, whose toolbar stays. Clearing it brings the content back and moves the focus there from Retry.

## 1.0.0-beta.2 — 2026-12-01

### Features

- `pdx-mention` reads back the markup it writes (#1555): a `value` with `@[Alice](u1)` shows
  "@Alice", highlighted, with the mention naming `u1`, so a saved comment opened again keeps its
  mentions, and `getMentionMarkup()` and the form give back the markup it was loaded with. Only the
  component's own `trigger`s are read; text with no markup is the text, as before. An outside value was
  taken as plain text, and its mentions were lost.

- `pdx-rating` takes an `icon` (#1552): a `pdx-icon` name drawn in place of the star, `icon="heart"`,
  for the full, the empty and the partly filled position alike, in the rating's size and colours. The
  set's outline glyphs are painted solid. The default, `star`, is the rating's own star, drawn as before.

- `pdx-slider`'s `marks` takes `value:label` entries (#1551): `marks="0:Low,50,100:High"` draws "Low"
  and "High" under their ticks (beside them on a vertical slider), part `mark-label`, and a bare value
  keeps a tick with no label. The marks are redrawn when `marks`, `min`, `max`, `step` or `orientation`
  changes; they were drawn once, on the first render. A vertical slider's marks now run along its track,
  where they all sat at one point.

- `flagRegions()` from `@pdxui/ui/flag/flag-regions`: every region `pdx-flag` draws, read off the
  generated loader map, so a flag the generator adds is in it with no other edit (#1492). It loads no
  flag. The flag page's new "Every flag" section lists them with their codes and names, and a search.
- `@try { maxRetries: 3, autoRetry: true, retryDelay: 2000, onError: report } { … } @catch …` (#1365):
  a block right after `@try` takes core's `errorBoundary` options, each an expression read as the block
  renders, and the editor checks each value against its key. An unknown key, a key twice and a key with
  no value stop the compile. A boundary rendered on the server calls `onError` too, so a fallback that
  reads what it set is the markup the client renders. `onRecover`, an option of `errorBoundary` and a
  key of `@try`, is called when the content renders again after an error — a retry, an automatic retry,
  a `resetOn` change — and is where a state `onError` set is cleared.

- `@prop for as htmlFor: string = ''` reads a prop by an alias (#1239), for a public name no script can
  read: the attribute, the property, the `.d.ts` and the manifest are `for`, the script and the template
  read `htmlFor`. A `@prop` named after a reserved word with no alias is `PDX_PROP_NAME_RESERVED`, at its
  line; it compiled to a module that did not parse, reported as the compiler's fault.

- A component's script may re-export another module, `export { X } from './x'` or `export * from './x'`
  (#1352): the statement is the module's, emitted beside its imports, and the `.d.ts` re-exports it. A
  library component whose entry gives values besides the component (`DataSourceContext`, `toast`,
  `dialog`, `ErrorContext`) keeps them when it moves to `.pdx`. An export of a value the script makes
  stays `PDX_SCRIPT_EXPORT`.

- `@pdxui/ui/icon/icon-map` is a module of its own (#1264): `defineIcons`, the map an imported icon is
  handed to. The compiler imports it from there for the icons a template or script names, where it named
  pdx-icon's module, so registering a page's icons no longer goes through the component's.
  `import { defineIcons } from '@pdxui/ui/icon/pdx-icon'` still works.

- `@prop … { attribute: string }` (or `number`, `boolean`, `json`) says how a prop's attribute is read,
  apart from its type, as on a `@model` (#1347): `@prop columns: number | 'auto' = 3 { attribute: string };`
  reads `columns="2"` as `'2'` and keeps `number | 'auto'` in the `.d.ts` and the manifest. A prop whose
  type unites values read differently, with no option, is `PDX_PROP_ATTRIBUTE_AMBIGUOUS`: it did not
  observe its attribute, and nothing said so.

- `@pdxui/ui`'s browser build serves the parts of core's API a page that drives the components calls
  (#1203): `dist/browser/core/reactivity.js` and `dist/browser/core/i18n.js`. A page that loads one
  button and takes `signal` from `core.js` downloads all of core's API, 131 KB gzip; from
  `core/reactivity.js` it downloads 38.5 KB. `core.js` stays, and every file shares one copy of core.

- `@pdxui/core/reactivity`, `/renderer` and `/component` are built as modules of their own (#1213),
  sharing chunks and one reactive state with the root, as `/i18n` and `/testing` already were. One
  `signal` from `@pdxui/core/reactivity` is 1.8 KB gzip in a production Vite build, and 9.4 KB with
  esbuild, against 4.3 and 12.3 when the sub-path was the root bundle; the root itself fell to 3.6.

### Fixes

- An app that installs the packages from npm runs in `vite dev`. The published `package.json` files
  carried the workspace's `development` export condition, which points at the sources, and Vite
  resolves it in dev: a React, Vue or Angular app was sent to `@pdxui/ui`'s `.pdx` files and stopped
  on `No loader is configured for ".pdx" files` (its production build worked). The packages are
  published without it now, and resolve to their `dist/`. For that dist to bring its CSS in dev, each
  stylesheet a component imports is named by its file, `@pdxui/design/components/tabs.css`: Vite's
  dependency pre-bundle keeps only a `.css` specifier for the page, and bundled any other into a file
  nothing loaded, so a component installed from npm rendered unstyled in dev. `@pdxui/design` exports
  each component and surface sheet, and `native`, by both names; the compiler imports the `.css` one,
  and an app's own `import '@pdxui/design/surfaces/buttons'` keeps working.

- `renderToString` decodes every named character reference in a hand-written `html```
  template's static attribute values, as the browser does (#1540): `title="a &times; b"` is
  `a × b` on the server's page too. It decoded six names and escaped the rest again
  (`a &amp;times; b`), so the server's page and the client's differed. It uses the compiler's table and
  decoder, copied into core's server entry by the compiler's generator; no client bundle carries them.

- `pdx-field-list` reads a form set after it mounts (#1545): a page's effect or a parent that builds
  its form after the list exists gets the form's rows drawn and their row rules checked. The count was
  read once, a tick after setup, and such a list stayed empty over a form that held rows.

- `pdx-chart`'s title is above its legend (#1527). It was drawn on the canvas, at the top of the plot,
  under the legend's DOM row. It is a DOM element now, `[data-part="title"]`, first in the chart; the
  legend and the plot sit in `[data-part="body"]`. A gauge still draws its title in it, as its label.
- `pdx-edit-drawer`'s title is in the drawer's header, beside its close button (#1527); it was a
  heading in the body, under a header holding only the ✕. `pdx-entity-grid` titles it after the row,
  "Edit Alice Johnson", as the row's edit button is named, and "New" for a new record.
- An editable `pdx-data-grid`'s own Edit and Delete are the quiet icon pair of an `actions()` cell,
  the delete turning danger on hover (#1527), as `pdx-field-list`'s remove does (#1518). They were two
  filled buttons, one dark and one red, down every row.
- `pdx-rich-text` draws its placeholder (#1557): the attribute the stylesheet reads was set on the
  wrong element, and an empty editor was blank. A table is laid out in columns (#1558); every cell sat
  on a line of its own.
- `pdx-number-input`'s steppers say where the range ends (#1554): at `max` the increase is
  `aria-disabled` and drawn off, at `min` the decrease, and both on a `readonly` field, which looked
  active and did nothing. `aria-disabled`, not `disabled`, so pressing + up to max keeps the focus on
  it. The stacked steppers of `controls="right"` are drawn off too; they had no disabled look at all.
- `pdx-file-upload` draws the thumbnail of an SVG (#1553). The thumbnail was a `data:` URL, which the
  bound-URL check drops for `image/svg+xml`, so a dropped SVG showed a broken image. It is the file's
  object URL now (`blob:`), released when the file leaves the list.
- `pdx-signature-pad` shows the value it is created with (#1550): `<pdx-signature-pad value="…">`, a
  saved signature shown readonly, stayed an empty pad under its prompt; only a value set later was drawn.
- `pdx-wizard orientation="vertical"` puts its stepper beside the content (#1531). The stepper took
  the wizard's whole width and the panel started under it, so vertical gained nothing over horizontal
  and cost the height. The host is a two-column grid now: the stepper in a rail
  (`--pdx-wizard-rail-width`, 13.75rem), the panel and the footer beside it; where the wizard is too
  narrow for both, the stepper stacks above. A vertical step's title and description share a left
  edge: the step is a button, whose text was centred.
- `pdx-flag`'s ring no longer frames every flag in dark (#1492). It was an outline at -1px, drawn on
  the flag's outermost pixels in the theme's border colour, charcoal in dark. It sits outside the image
  now, in the border leaned toward the text, visible on the page in both schemes.
- The tags of `pdx-tag-input` and the chosen values of `pdx-select multiple` follow the field's size
  and read (#1510). Both were drawn with `.pdx-chip-sm`, 10.4px text at every size, half again
  smaller than the text typed beside them. A tag now takes the field's text size one step down —
  `--pdx-text-xs` at sm, `--pdx-text-sm` by default, `--pdx-text-base` at lg — and its remove button
  is a 24px target.
- `pdx-scheduler`'s all-day label is as tall as its row (#1495). Centred as a grid item, it was its
  own line's height, 13px, "All day" was clipped and the sticky background behind it was a strip; it
  now takes the row's height, with one lane or two, and its text is centred in it.
- `pdx-segmented full` stretches in a flex container (#1509). The root's 100% was of the host, and a
  host in a flex row (a toolbar, a card header, a filter bar) shrank to its content: 169px of 720.
  With `full` the host is a block of the container's width that grows as a flex item and stretches
  in a column.
- A highlighted word in `pdx-rich-text` reads in dark (#1521). `<mark>` had a fixed yellow and no text
  colour, so in dark it took the page's light text: 1.14:1. It is a highlighter pen now, the yellow
  with a dark text, which reads in both schemes; `--pdx-rt-mark-bg` and `--pdx-rt-mark-text` change
  the pair.
- The selected pill of `pdx-tabs variant="pills"` reads in every theme (#1522). Three themes'
  selected-tab rules gave it a background and left the pill's white label: Neumorphic's pressed inset
  (1.22:1), Corporate's inset grey (1.03:1) and Material's state layer (1.24:1); they now leave the
  pills variant alone, which draws its own pair in every theme (#1090). Cupertino set only the text
  colour of its selected segment, over the primary fill (3.9:1): the segment is Apple's raised thumb,
  the text on the surface. Every theme source's selected-tab rule was checked; the others set no
  background, or the whole pair.
- A `pdx-data-grid` column dragged by its edge follows the pointer (#1493): it becomes fixed at its
  rendered width plus the drag, and the other columns keep their flex and fill what is left. Where
  every column was fixed, the grid gave each a share of the free room in proportion, the dragged one
  included, so it landed wider or narrower than the pointer; a column with an explicit `flex` kept
  it. The width is saved as fixed with `state-key` (`GridState.fixedColumns`), and a double click on
  the handle returns the column to auto (`resetWidth`). An auto column no longer cuts its header or a
  cell while another column has the room: its least width is what its content was measured to need,
  a cell up to the column's starting width, so "Active" no longer reads "Act…" beside a roomy Email.

- Closing a `pdx-data-grid` column's filter leaves focus on the funnel that opened it (#1494). The
  popover gave focus back to the funnel, and the header, rebuilt after an Apply or a Clear to mark the
  column, took it away: it fell to the column's sort button, with a ring round its label. A rebuilt
  header now gives the focus back to the same control. On a screen with no hover the funnel always
  shows, so a first tap no longer sorts the column before the funnel can appear.

- `pdx-data-grid selection="single"` draws a radio per row, one name per grid, and no select-all
  (#1526). It drew a checkbox, as `multiple` does: a column of checkboxes says "pick any number", and
  choosing a second row unchecked the first, which a checkbox never does. `multiple` keeps its
  checkboxes and `aria-multiselectable="true"`, and every row says `aria-selected` in both modes.

- An unpaged source is one page (#1523). `pdx-pagination` read a source's `pageSize: 0` as unset and
  paged by 10: "1–10 of 40" and four page buttons over a grid drawing all 40 rows, and page 2 asked
  the source for a page it does not cut. It shows "1–40 of 40" with no page buttons now, and its
  rows-per-page control offers "All", chosen. `pdx-data-grid` makes such a source for every grid
  given plain `data`, and hides its pager then, keeping the row count; `pagination-position`, whose
  default is now unset rather than `bottom`, shows it all the same.

- `pdx-textarea` is as tall as `rows` and `min-rows` say (#1505). The single-line control's fixed
  height (`.pdx-input`) reached the textarea and a 4.5em `min-height` lifted it, so `rows="3"` and
  `rows="5"` were both 72px; with auto-resize an empty textarea measured at its default three rows,
  so `min-rows` 1 or 2 could not make it shorter, and the bounds left out the padding. The height
  rule no longer reaches a `textarea`, the floor is gone, and auto-resize starts at `min-rows` and
  stops at `max-rows` counting the padding. `rows` is ignored when `min-rows` or `max-rows` is set.
- A bounded validator given its own message key keeps its bound (#1514). `min(1, 'validation.ageMin')`
  returned the bare key, so the validation locale's resolver got no `{ min }` and printed what the app
  filled in for it ("Must be at least ?"). `min`, `max`, `minLength` and `maxLength` now return a
  structured message with a custom `msg` too, the `msg` as both key and fallback and the bound as
  params: a plain-text message no resolver knows still renders as written. Code that compared such a
  rule's raw result with the string resolves it with `resolveValidationMessage` instead.
- `pdx-chart` is drawn at the size of its box (#1528). The `height` prop was ignored in the chart's
  own flex layout (the box's `flex: 1` made its basis 0, so it was 200px whatever was asked), and the
  canvas, `height: 100%` of a box whose height did not resolve, fell to its buffer's height: 160px
  in a 200px box, 96px once shrunk. The box now takes `height` as its basis, may shrink, never below
  200px or the height asked if smaller, and the canvas fills it absolutely. A gauge, a pie or a radar
  no longer keeps a line for an X axis it does not draw. The gauge fits its arc to what must fit — the
  track, the open ends and their min/max labels — and puts its label in the arc's hollow under the
  value, left out where the hollow holds the value only.

- A small `pdx-chart` keeps room for its plot (#1529). X labels thin out flat, at most one per 40px,
  and rotate only where not even two fit side by side; a rotated band took the height of a 220px
  chart for labels that thinning keeps flat. The Y axis asks for about one tick per 40px, at least 3
  above 80px of plot: a 120px plot showed "0" and "10K" only. A legend beside the plot is a column of
  items, and moves under the plot where the plot would keep less than half the width.

- A template decodes every named character reference of the HTML standard, as the browser does
  (#1497): `&times;` is ×, `&mdash;` is —, and `&copy` without its semicolon is ©. Only six names were
  decoded, and `&times;` reached the page as "times;". In an attribute value, a legacy name followed by
  `=` or a letter is left as written, so a query string keeps its parameters. A name the standard does
  not have, `&tims;`, stays as written and raises `PDX_UNKNOWN_ENTITY`.

- An app's dev server prints no finding of a library's file (#1503): a `@pdxui/*` package's `.pdx`, or
  anything under `node_modules`. About 25 `@part` lines about the library's own components were printed
  on every page that used them; the library's gate reports them. `PDX_PART_NAME_TAKEN` is no longer
  raised for a part named like a `@prop` or a `@model`: the script reads the prop, the part is the name
  a theme styles.

- Numbers on a page are in one locale, the app's (#1524). A component's `locale` prop wins; with none,
  the app's locale once `initI18n` has run, then the page's `lang`, then the browser's, and a
  `setLocale` redraws what is on screen. `pdx-statistic` formats through `Intl` (it grouped by hand with
  a comma and a point) and takes `currency` and `locale`; its `groupSeparator` is deprecated, kept for
  one release, and no longer defaults to `,`. A `pdx-data-grid` cell, group total and summary, a
  `pdx-chart`, a `pdx-number-input`, a `pdx-inline-edit` and a file size in `pdx-file-upload` follow
  the same locale, where the grid and the chart used the browser's. No currency is assumed: a grid
  currency cell or column with none named shows a number with two decimals and a dev warning, where it
  was EUR, and `pdx-inline-edit`'s `currency` defaults to `''`, no longer `'EUR'`. A column and a
  field definition name it with `currency: 'EUR'`, the same key on both: from one `FieldDefinition[]`
  the grid's cells and the form's number input show it.

- Filter operators speak the app's language everywhere (#1519): the grid's inline filter row, its
  popover and `pdx-filter-builder` read the same `data-grid` strings as the toolbar's chips
  (`filter.<op>`, now with every operator and the date presets), where the shared module had English
  written in its source. The inline operator button's mark is chosen by the operator, not looked up by
  its English label: `=` `≠` `<` `≤` `>` `≥` for comparisons and a short translated word
  (`filter.short.<op>`: "contains", "starts", "empty", "any") for the rest, where it drew `⊃` and `∃`.

- `:tabindex="on ? '0' : null"` on a component no longer gives it a tab stop (#1263). A name the
  platform defines and the component does not declare (`tabIndex`, `hidden`, `title`…) was assigned the
  `null`, and `tabIndex = null` is 0; it is cleared now as on a plain element. A prop the component
  declares takes the `null` as before, back to its default.

- A `@try` around a `<slot>` keeps the children it projects across a Retry (#1365). The projection
  places a host's children once, when it connects, and a retry rendered a new `<slot>` that nothing
  filled: the boundary came back empty. The boundary now keeps the projected children it clears and puts
  them in its next content's slots; an automatic retry too.

- `import { pipe } from '@pdxui/core/renderer'` gives the template helper in a build, as it does in
  development and as its types say (#1213). The sub-path was the root bundle once built, and the
  root's `pipe` is the reactivity operator; the root still names the helper `templatePipe`.

### Changed

- `@pdxui/design/base` is the foundations only, and the CSS-only tier travels with what uses it
  (#1564). Base carried the buttons, inputs, form controls, slider, cards, tables, navigation, code,
  alerts and badges a developer puts on plain HTML, so every page paid for all of them before its
  first paint: 20.9 KB gzipped for a page with one button, 8.8 KB now. Each component imports the
  surface that styles its host (`pdx-button` the buttons' sheet), and the compiler imports the sheet
  of every CSS-only class a template uses (`class="pdx-table"` imports `@pdxui/design/components/table`),
  reading the map the design package publishes, `@pdxui/design/class-sheets.json`. A class built at
  run time from a prefix imports every sheet the prefix reaches; one built from `pdx-` alone is the new
  PDX_RUNTIME_CLASS. A page with one button ships 10.3 KB of CSS, a form page 19.1 (from 24.9).
  `@pdxui/design` still carries everything. New entries: `@pdxui/design/native` (every sheet of the
  tier), `@pdxui/design/surfaces/<name>`, and `@pdxui/design/components/{table,nav,code,feedback,drop-zone}`.
  **Migration** for markup no compiler sees — an app built without the `pdx()` plugin, HTML a server or
  a CMS writes — that is styled with these classes over `@pdxui/design/base`: add
  `import '@pdxui/design/native';` beside the base.

- `@pdxui/framework`'s root exports the API and registers no component (#1565). It re-exported
  `@pdxui/ui`'s root, the barrel, so `import { signal } from '@pdxui/framework'` downloaded every
  component: 336.6 KB gzipped, 12.7 KB now (the router's root, which registers its outlet and link,
  is most of what is left). `autoPageSize` is still exported, from its own module,
  `@pdxui/ui/data-grid/auto-page-size`. An app built with the `pdx()` plugin needs nothing: the
  compiler imports each component its templates use. **Migration** for an app built without the
  plugin that relied on the root to register the components: add `import '@pdxui/framework/ui';`
  once in its entry.

- `import '@pdxui/ui'`, every component for a page with no compiler, no longer puts the whole
  «pragmatic» icon set on the page (#1566): an icon it draws loads by name, as it does everywhere
  else, a frame later the first time. The set was 16.3 KB gzipped on every such page, the CDN build
  and `@pdxui/framework`'s root included (352.3 → 336.6 KB). An app that wants the set up front calls
  `registerPragmaticIcons()` from `@pdxui/ui/icon/pragmatic-icons`. On the CDN the set did not even
  spare the load: the drawn icon's module was fetched beside it.

- `pdx-time-picker` is a field the height of the text inputs (#1517). It was a box with an arrow
  above and below every segment, 96px tall beside a 40px input, so it broke every form row it sat
  in. It is now a text input's frame at each `size`, holding the segments and a clock button; the
  arrows are in a popup the button or Alt+Down opens, Escape closes it and gives the focus back. The
  segments keep their keys, wheel and typed digits. New: `open-change`, `:state(open)`,
  `show()`/`close()`/`toggle()`, the `toggle` and `popup` parts, the `time-picker.choose` string.
  The old box is `inline`, which `pdx-date-picker` uses for its time inside the calendar panel; a
  page that wants the arrows always shown sets it.
- A `pdx-kanban` column a card is held over is marked whole, and makes room for the card (#1496).
  The mark was drawn on the column's list, under the header and with square corners inside a
  rounded column, and the gap the sortable opens moves cards with a transform, so in a full column
  the last card was pushed out of it. The column now wears the mark, its header included, in
  `--pdx-kanban-drop-bg` and `--pdx-kanban-drop-border` (Material sets M3's dragged state layer, the
  primary at 16%), the list draws none, and the list reserves the dragged card's height at its end
  while the card is over it, so the column grows then as the drop will make it grow.
- `pdx-app-shell` adapts to its own width, not the window's (#1533). Its rail kept 300px wherever
  the shell sat, because the only adaptation was a `max-width: 599px` media query: in a 700px split
  view, panel or tile the page got what was left. The shell now measures itself against two tokens
  on its root, `--pdx-app-shell-wide` (1024px) and `--pdx-app-shell-compact` (600px): the full rail
  from wide, the rail collapsed to its icons between the two (the handle still opens it, until the
  shell crosses a threshold), and the drawer below compact, as the media query drew it. The root
  carries `data-width="wide|medium|narrow"`. A shell that fills the window between 600 and 1023px
  now starts with its icons; above and below, nothing changes.
- `pdx-field-list` draws one Add button and a quiet remove (#1518). It drew two Add buttons, one in
  its header and one under its rows, which did the same thing and read as two actions: now there is
  one, under the rows (and under the empty message of a list with none), or in the header with the
  new `add-position="top"`, for a long list. A row's remove was a filled danger button, the loudest
  thing down a column of rows: it is a muted icon, `.pdx-field-list-remove`, with the danger ink on
  the danger tint on hover and focus and a 28px target.
- `form.valid()` is the rules applied to the current values, always (#1513). It was read off the
  messages the fields had shown, which appear only once a field validates (on blur, on change or at
  submit, by `validateOn`), so an untouched form with its required fields empty read valid and
  `:disabled="!form.valid()"` left its submit button enabled. It now runs every field's sync rules,
  the form's `validate` and the schema on the values as they are, counts an async rule as passing
  until it answers, and still counts the server's and the parse errors. What a field shows is
  unchanged: `errors()` and a field's `error()` still appear by `validateOn` and `touched`. An app
  that read `valid()` to decide whether to show messages reads `errors()` instead; `pdx-form`'s
  `:state(valid)` follows `valid()`.
- `pdx-chart`'s series take a categorical palette, `--pdx-chart-1` … `--pdx-chart-8` (#1520), where
  they took the theme's semantic colours: the primary first, dark in both schemes for its white label
  (1.66:1 on a dark card in Neutral), then info, success, warning and danger, so one of five regions
  was drawn in the colour of an error. The palette starts at the primary's hue and turns round the
  wheel, its lightness alternating between neighbours; every entry is 3:1 or more on `surface` and
  `inset` in all 13 themes and both schemes, and consecutive entries stay apart under deuteranopia
  and protanopia. A theme may declare its own. A series that means something asks for a semantic
  colour by name in `series-config` (`"color": "danger"`). A candlestick rises in the theme's success
  and falls in its danger; the fall was drawn in the warning amber.

- `pdx-masked-input`'s `date` preset follows the locale (#1512): DD/MM/YYYY in it-IT, DD.MM.YYYY in
  de-DE, MM/DD/YYYY in en-US, from the new `locale` prop, then the app's, the page's `lang`, the
  browser's. Its value is ISO `YYYY-MM-DD` once the date is complete, and empty while it is incomplete
  or does not exist, as a native date input's; an ISO value set on it shows in the locale's order.
  The month-first pattern and its unmasked digits are the new `date-us` preset. New presets: `iban`
  (grouped by four, mod-97 checked), `phone-e164`, `it-cf` (codice fiscale, its check character),
  `it-vat` (partita IVA, its check digit) and `eu-vat`; a complete value that fails its check sets
  `aria-invalid` and `:state(invalid)`.

- Everything that opens in place draws one disclosure arrow, `.pdx-disclosure` in
  `@pdxui/design/components/disclosure` (#1491): `pdx-tree`, `pdx-tree-select`, a `pdx-nav-menu` group
  and heading, a collapsible `pdx-fieldset`, a `pdx-data-grid` group row and detail toggle. Its shape is
  the theme's `--pdx-disclosure-shape` (`chevron`, `triangle`, `plus`; Cupertino draws the triangle of
  Apple's outline views), with `--pdx-disclosure-size`, `-stroke`, `-rotation` and `-color`.
  `pdx-tree-select`'s arrow was the text `›`, and the grid's `▶`/`▼`. `--pdx-tree-twisty-size` and
  `--pdx-tree-twisty-stroke` still work for this release, as aliases of the disclosure size and stroke
  for the tree; set `--pdx-disclosure-*` instead.

- A control draws its icon as an SVG glyph, not a text character (#1507): close, the chevrons, the
  steppers, the password eye, menu, more and check, in about thirty components. A `pdx-data-grid`
  boolean cell draws a check or a cross with its word (Yes / No) for assistive technology, where it was
  the text `✓`/`✗`; `booleanIcon({ trueLabel, falseLabel })` still writes the labels given.

- A template whose only root is a control-flow node (`@if`, `@switch`, `@for`, …) renders that node
  directly, with no marker block, walk or `replaceWith` around it, as a block already did (#1354).
  `pdx-field-group`'s `.pdx`, an `@if` chain at its root, is 1448 → 1404 B gzip.

- A URL binding (`:href`, `:src`, …) and a bound prop of a component compile to one call to core each,
  `bindUrl` and `bindComponentProp`, instead of an effect written out at every binding (#1346); two
  identical handlers in one `@for` row are declared once. The select the library is porting went from
  7703 to 7389 B gzip. A module compiled by this compiler needs the core released with it.

- A component compiled from `.pdx` is lighter (#1207): a bound attribute, a handler and the `@state`
  runes are one call to core each (`bindAttribute`, `bindNativeProperty`, `bindAttributeOrProperty`,
  `eventHandler`, `ctx.states`) instead of code written out where each is used, and identical blocks
  and walks are declared once per module. `pdx-switch` went from 1411 to 1204 B gzip, the select the
  library is porting from 8981 to 7741 B; mounting them is no slower. A module compiled by this
  compiler needs a core that has those calls, the core released with it; a module compiled before
  still runs on the new core, which keeps everything such a module calls.

- `@pdxui/cli` no longer depends on `@pdxui/lsp` (#1202). `pdx check --types` runs the type-check the
  CLI now ships in its own `dist/`; a new project's `node_modules` is about 31 MB smaller. The CLI names
  `typescript` as an optional peer, as `@pdxui/lsp` does, since the check runs on the project's own
  TypeScript. An editor other than VS Code still installs `@pdxui/lsp` for `pdx-lsp`.

- The source maps of `@pdxui/core`, `@pdxui/compiler` and `@pdxui/router` no longer embed the sources
  (#1208): they name `../src/…`, which each package ships, so a debugger or a stack trace still reaches
  the TypeScript. `@pdxui/lsp` publishes no maps; its code is not minified. Unpacked: lsp 30.8 → 12.0
  MB, core 10.2 → 5.3, compiler 8.4 → 5.1, router 0.7 → 0.5. In development nothing changes: Vite
  runs core from its sources, and an app's production maps name the packages' `dist/` either way.

- `@pdxui/lsp`'s server runs on the project's own TypeScript instead of a copy bundled into it (#1214),
  as the type-check already did: a project's types are answered by the version it pins. `typescript`
  is a required peer of `@pdxui/lsp` now (the compiler, its other peer, already depends on it).
  `dist/server.cjs` goes 11.3 → 1.4 MB and the package 12.0 → 2.1 MB unpacked; measured on ten pages,
  first diagnostics, all ten and memory stay within 4% of the bundled server. The VS Code extension's
  server still carries TypeScript, since an extension installs no dependencies.

## 1.0.0-beta.1 — 2026-11-18

### Features

- `@pdxui/ui` ships a browser build, for a page that loads the library from a CDN with no build step
  (#1163). `https://unpkg.com/@pdxui/ui` (the package's `unpkg` and `jsdelivr` fields) is
  `dist/browser/pdx-ui.js`: every component registered, and core's API re-exported, with core bundled
  in. A page that uses a few components loads them one by one from `dist/browser/`, at the paths the
  library build uses (`dist/browser/button/pdx-button.js`), and core's API from
  `dist/browser/core.js`; every module shares one copy of core. The components' styles come from
  `@pdxui/design`'s single sheet, which `https://unpkg.com/@pdxui/design` now serves
  (`dist/pragmatic-design.css`). The browser build carries no development diagnostics, as core's
  script does not.

### Fixes

- An app's own unlayered `@media print` block overrides the print layer's hidden chrome and removed
  shadows, as the printing page promised (#1162). Those rules were `!important`, and an important
  declaration in a layer beats a normal unlayered one, so the page's own example did not work. They
  are plain declarations now. Three stay `!important`, because what they win against is usually
  inline: the lifted clips of scrolling regions, the stopped transitions and animations, and
  `[data-pdx-no-print]`. The page names them, and its sidebar example now brings back the shell's
  aside too.

- `pdx build --no-minify` leaves the SPA and static builds readable (#1161). Only the standalone build
  read the flag; the other two minified whatever was asked. The default is unchanged.

- `pdx-bottom-nav` names a badged item with what it shows, in the order shown (#1154). The badge is
  drawn before the label, the text read "3Messages" and the name "Messages, 3 new", which fails
  WCAG 2.5.3 (label in name): axe's `label-content-name-mismatch`. The text has a space between the two
  and the `bottom-nav.badge` string is `{badge} {label}`, "3 Messages". An app that translates the
  string keeps the visible words in the order they are shown.

- `focusTrap(container, { escapeDeactivates })` releases the trap on Escape, as its name and the
  accessibility page said (#1160): Tab is no longer held, the page is exposed to screen readers again,
  focus is restored, and the key still reaches the page. It let the key through and kept the trap, so
  an author using `focusTrap` without an overlay left users trapped. Calling the returned function
  after that does nothing: focus is restored once. The default stays `true`. The library's dialogs,
  drawers, sheets, command palette, lightbox, json editor and overlay outlet pass `false` — each
  releases its trap when it closes, and may stay open on Escape — as does `attach:trapFocus`, which
  holds until its scope goes; their behaviour is unchanged.

- `focusRestore()` gives focus to the nearest place still in the document when the saved element was
  removed before `restore()` (#1159), as it promised: the nearest remaining ancestor if it takes focus
  (tabbable, or a `tabindex="-1"` focus target), else the first focusable inside it, else on up. It
  cleared the saved element and focused nothing, so focus fell to `<body>` — after a dialog whose own
  action deleted the row it was opened from, for one.

- `fromResize`, `fromIntersection` and `fromMutation` follow a getter for their target (#1158). They
  called it once, when created: in a component's setup a `:ref` is still empty then, so
  `fromResize(() => card)` observed nothing, ever. The getter is now read in an effect, as
  `fromEvent` reads its own: the bridge observes the element once the getter yields it, moves to a new
  one, lets go on null, and stops on `dispose()`. `fromEvents` takes a getter too.

- The integration page's snippet for components from a CDN registered nothing (#1163). The library's
  modules import `@pdxui/core` and their own stylesheets by bare name, which a browser loads neither
  of; the snippet imported `@pdxui/design` as a module, a CSS file. The page now links the stylesheet
  and imports the browser build.

## 1.0.0-beta.0 — 2026-11-17

The beta: its release notes are [docs/releases/beta.md](docs/releases/beta.md) — how to upgrade with
`pdx migrate`, what it cannot detect, the removed exports, the runtime behaviour that changed and the
browser targets — and the language reference, [docs/language](docs/language/README.md), describes it
(#159).

### Features

- `pdx-scheduler` (#1020): events on a grid of time slots. This first part has the day, week and N-days
  views, an all-day row with bars across days, the current time and the working hours marked, and a
  column per resource (`resources`, grouped by resource or by date). An event's start is an instant
  when it has an offset, a wall time in `time-zone` when it has none, and all day when it is a date
  alone; the zone's DST rules come from `Intl`. Overlapping events share their day side by side. The
  grid is a WAI-ARIA grid with one tab stop: the arrows go from slot to slot, Enter into a slot's events
  and Escape back out, PageUp and PageDown change the period, and the new period is announced. Clicking
  an event, or pressing Enter on it, emits `event-open`; doing the same on an empty slot emits
  `slot-open`. An `event` snippet draws an event. The month view stacks a day's events in lanes, all-day
  and multi-day ones as bars across the week, and counts what does not fit (`day-max-events`) in a
  «+N» that opens the day. The year view is twelve months with the days that have events marked; the
  arrows move by day and week, and Enter opens a day. The agenda lists the events of `agenda-days` days,
  by day. The timeline view puts each resource on a row along the period, a day of slots, a week or a
  month of days or a year of months (`timeline-scale`); a resource's children sit under it, and the
  parent opens and closes with a click, Enter or the arrows (a WAI-ARIA treegrid). Overlapping events
  stack in their row, and only the rows and columns in view are drawn: 500 resources over a day of
  half-hour slots keep fewer than 40 rows in the DOM. The day, week and N-days grids draw only the slots
  in view as well, so a week over a whole day mounts in a fifth of the time (#1085). `views` offers all
  seven by default. With the
  mouse or a pen an event is dragged to another time, day or resource and resized by its edges, a
  drag over empty slots creates one, and something the app made draggable with `useDrag` can be
  dropped on the grid (`external-drop`). Each asks first — `before-move`, `before-resize`,
  `before-create`, `external-drop`, all refusable with `preventDefault()` — then writes `events`,
  which is now a model (`::events`). `prevent-overlap` refuses a place over another event of the same
  resource and says so in `rejected`; the scheduler's `readonly`, and an event's or a resource's
  `readonly`, `draggable` and `resizable`, say who may change what. Escape drops a dragged event back.
  From the keyboard, Space picks a focused event up: the arrows move it a slot, a day or a resource,
  Shift and the arrows move its end, Alt, Shift and the arrows its start, Space or Enter drops it
  through the same `before-move` or `before-resize`, Escape puts it back, and each step is announced;
  a movable event's description says so. Shift and the arrows on an empty cell select slots or days,
  drawn as a drag over them draws them, and Enter creates an event there through the same
  `before-create`; Escape, or an arrow without Shift, drops the selection, and the grid's description
  says so. With a single pointer, an event's ⋯ offers Move and Resize: the event is picked up, and a
  click on a slot puts it there, or ends it there, through the same `before-move` or `before-resize`;
  the ⋯ shows on hover and focus, and always for a coarse pointer. The `event` part is now the box
  that holds the event's button (`eventButton`, which carries its name and takes the focus), its edges
  and its ⋯ (`eventMenu`). An event with an `rrule` is a series, drawn once per occurrence in the
  period: the scheduler's own expander of RFC 5545's FREQ, INTERVAL, COUNT, UNTIL, BYDAY (with
  ordinals), BYMONTHDAY, BYMONTH and WKST, with `exdate`, in the series' wall time, so summer time does
  not move a weekly 9:00; a rule with a part it does not do is drawn once. Moving or resizing an
  occurrence asks with `scope: 'occurrence'`: left so, it writes an override, an event with `seriesId`
  and `recurrenceId` (its series, and the start it replaces); set to `'series'` by the app, it moves
  the whole series. The scheduler has its own editor, a dialog with the event's title, start and end,
  all day, resource and `notes`: Enter or a double click on an event edits it, after `event-open`;
  Enter on an empty slot and a create (a drag, Shift and the arrows) ask `before-create`, then open it
  on the new event. Save asks `before-save` (`{ event, previous, isNew }`; refused, the editor stays
  open), writes `events` and emits `save`, and `create` for a new one; Delete, and the Delete key on
  an event, ask `before-remove`, then remove it (an occurrence goes to its series' `exdate`) and emit
  `remove`. The editor names a missing title and an end before the start. `editor="none"` turns it off
  and keeps the app's `event-open`, `slot-open` and an immediate create. The editor edits how an event
  repeats through fields, never a typed rule: never, every day, week (with its weekdays), month or
  year, every how many, and when it ends (never, after a number of times, on a date); a rule the
  fields cannot say is shown as a custom one and kept as written. On an occurrence of a series it asks
  first how far a change goes, this occurrence or the whole series, and `before-save` / `before-remove`
  carry the choice as `scope`: this occurrence saves an override or goes to `exdate`; the whole series
  changes the series (moved by what the occurrence moved, its overrides dropped when its rule changes)
  or removes it with its overrides. An app adds fields to the editor with `@snippet editorFields(e, set)`,
  drawn under Notes, where `set(patch)` merges its values into the event Save writes; or draws the
  whole editor with `@snippet editorContent(e, actions)`, calling `actions.save(next)`,
  `actions.remove()` and `actions.cancel()`, while the scheduler keeps the dialog, the occurrence or
  series question, `before-save` / `before-remove` and writing `events`. The bar has an «Export» menu
  (`exports` chooses its formats, empty hides it), and the methods `exportCsv`, `exportXlsx` and
  `exportIcs` return the file and save it: CSV and Excel are the period's events, one row each;
  iCalendar is `events` as data, a series with its RRULE and EXDATE, an override with its
  RECURRENCE-ID, a wall time with its zone's VTIMEZONE. `importIcs(text)` reads a file back, a zone that
  is not an IANA one from the file's own VTIMEZONE; it asks `before-import` (`{ events, skipped }`, the
  events may be changed or refused), replaces an event of the same id, adds the others and emits
  `imported`. `exported` says what went out. `print()`, and «Print» in the menu, prints the view and
  period on screen whole — every slot, row and column the windowing leaves out on screen, no scroll, the
  period as its title, events in ink — with the scheduler alone on the page; the browser's own print
  gets the whole scheduler too (`:state(printing)` while it prints). On a narrow scheduler (a container
  query on its own width, under 40rem) the views are a menu, a button named by the view on screen
  (`viewMenu`), «Export» is its icon, and the bar takes two rows instead of four; the view chosen stays
  the view. With a finger, a short tap opens an event, a finger that moves scrolls the grid, and a long
  press (500 ms) lifts the event or an edge, which then follows the finger and is dropped where it is
  let go, asking `before-move` / `before-resize` as the mouse does.

- `createVirtualizer`'s `estimateSize` may read signals: a size known without measuring it, such as a
  row as tall as its content, changes when they change, and the offsets of the items after it follow.
  It used to be summed once per count, so an item that grew kept its old size until the count changed.

- `pdx-localized-input` (#1024): one text in several cultures, `{ [culture]: string }`, the shape of a
  LocalizedString. The cultures are tabs, each named in its own language (`Intl.DisplayNames`), with the
  current locale's first. A culture with no text is marked, in its tab's accessible name too, and an empty
  culture shows the default one's text as its placeholder. With `layout="stacked"` every culture is a
  field. Each field carries its culture's `lang` and `dir` (right to left for Arabic, Hebrew, Persian…).
  It is form-associated: the form submits the JSON, and `required` asks every culture, or with
  `required-scope="default"` the default one, through the form model's `missing` (#1039). `multiline`
  gives a textarea per culture.

- A form model says when its value is missing (#1039): `@model value: T { form, missing: () => expr }`
  makes `required` `valueMissing` while the expression is true, in place of core's own rule (`null`,
  `''`, `false`, an empty array), which never calls an object missing. In TypeScript, `ctx.formMissing(() =>
  …)` in the setup. `required` still decides whether missing is an error, and `error` still wins.

- `pdx-kanban` (#1021): columns of cards. The column an item is in is a field of it (`column-field`), and
  the order inside a column is the order of `items`, which the board writes on a move (`::items`). A card
  moves three ways:
  - by the pointer, dragged by its body;
  - by the keyboard: the board is one tab stop, Space or Enter picks a card up, the arrows carry it,
    Space or Enter drops it, Escape puts it back, and each step is announced;
  - by its Move menu, the single-pointer way that WCAG 2.2 2.5.7 asks for.

  Each way asks a cancellable `before-move` first, and a refused move leaves the board as it was and is
  announced. A column's `limit` shows in its count and marks the column over it. A `cardContent`
  snippet draws a card.

- `@event(cancelable)` (#1035): a `.pdx` dispatches an event its parent can refuse, as a TypeScript
  component does with `ctx.emit(name, detail, { cancelable: true })`. The emitter returns false when a
  listener called `preventDefault()`, so the component writes `if (!beforeMove(d)) return;`. It goes with
  `(bubbles)` in either order, `@event(bubbles, cancelable)`. In TypeScript, `event({ cancelable: true })`
  declares it once in the descriptor, and every `ctx.emit` of that event is cancelable.

- `pdx-signature-pad` (#1019): a signature drawn with a pointer, or typed as a name, that the form
  receives as a PNG data URL. It is form-associated (`name`, `required`, `error`, reset); `min-stroke`
  asks for a stroke of some length before a tap counts; Ctrl+Z takes the last stroke off and Delete
  clears it. The strokes are kept as points, so a resize or a pixel ratio of 2 redraws them sharp. The
  Type mode is the keyboard way to sign: the name is drawn in Alex Brush (SIL OFL 1.1, shipped with the
  component and loaded only by that mode), so the image is the same on every system. The surface is
  paper in both schemes and the exported ink is on a transparent background: `--pdx-signature-paper`,
  `--pdx-signature-ink`, `--pdx-signature-height`, `--pdx-font-signature`.

- Every library component declares its props with the descriptor, `prop<T>()` (#872), where 108 of
  them still used the constructor form `{ type: String, default: '' }`. No prop changed its runtime
  type, default or attribute: the components observe the same attributes, which a test now records.
  `prop()` takes `{ iconName: true }` for a prop whose value names an icon, the constructor form's
  `iconName` key, and the manifest reads it, and a prop's JSDoc `@type`, from a descriptor prop too.
  In `custom-elements.json` an Object, Array or Function prop's type reads `Record<string, unknown> |
  null`, `unknown[]` or a function type instead of `object`, `array` or `function`; `pdx-icon`'s
  `weight` includes its default, `''`.

- The five pickers that draw their own surface have tokens for what they paint in a state (#761):
  `pdx-calendar` `--pdx-calendar-cell-bg-selected`, `-cell-color-selected`, `-cell-bg-in-range` and
  `-cell-color-today`; `pdx-time-picker` `--pdx-time-picker-segment-bg-focus` and
  `-segment-color-focus`; `pdx-color-picker` `--pdx-color-picker-preset-ring-active`; `pdx-transfer`
  `--pdx-transfer-option-bg-selected` and `-check-bg-selected`; `pdx-file-upload`
  `--pdx-file-upload-border-color-dragover` and `-bg-dragover`. Each is listed in the manifest, and a
  certification rule sets it on one element and measures what it draws, in every theme. The time
  picker's focused segment in cupertino, fluent, material and metro, and cupertino's today cell, read
  the tokens too, with the theme's own colour as the fallback.

- The five pickers drawn by the text input's frame list its tokens in their manifest (#761): the
  trigger of `pdx-select`, `pdx-autocomplete`, `pdx-cascader`, `pdx-tree-select` and `pdx-date-picker`
  is `.pdx-input-wrap`, and keeps pdx-input's names, `--pdx-input-border-color`, `-focus`,
  `--pdx-input-border-width`, `--pdx-input-focus-ring` and `--pdx-input-min-height`; select and
  autocomplete also `--pdx-input-border-color-invalid`, `-success` and `-warning`. A certification rule
  sets each on one element and measures what it draws, in every theme. In the fluent theme a select in
  error, success or warning drew its bottom border in the theme's neutral accent instead of the state's
  colour: the theme's select rule beat the frame's state rules, and now leaves them to the input's
  tokens.

- `@model … { attribute: string }` says how a model's attribute is read, apart from its type (#753):
  `string`, `number`, `boolean` or `json`, the descriptor's `type`, beside `form` and comma-separated.
  A select's value is one string from the attribute and an array in multiple mode, `@model value:
  string | string[] | null = null { attribute: string };`, where the type alone read the attribute as
  JSON (`value="1"` the number 1). Such a union with no option is the new warning
  `PDX_MODEL_ATTRIBUTE_AMBIGUOUS`; a reading that does not exist is `PDX_MODEL_ATTRIBUTE_UNKNOWN`.

- `pdx-transfer`'s `size` now draws sm, md and lg (#748). It was a prop that put a
  `pdx-transfer-{size}` class on the frame, which no rule drew; it is now a variant axis on the host,
  md by default, and that class is no longer written there (native markup takes `.pdx-transfer-sm` /
  `-lg` on the frame). The rows, the panel headers and the move buttons step with the size. The search
  fields are native text fields, `.pdx-input` with the text fields' size class, so each is as tall as
  a `pdx-input` of the same size in every theme: in md too, where the search field is now the size of
  a pdx-input (40px in the neutral theme, 56px in material) instead of its own smaller field.

- A library component fed by a DataSource types its snippets from it (#853): `pdx-list` and
  `pdx-data-grid` infer `T` from `:source` as from `:items` and `:data`, so `@snippet item(it) {
  {{ it.name }} }` reads the source's own item, where it was `unknown`. `pdx-select` is generic over
  its options: an option's `raw` in the `item` and `selected` snippets is the app's entry, from
  `:options` or `:source`. A descriptor names its DataSource prop with `generics: { T: { from:
  'items', source: 'source' } }`, which the manifest types `DataSource<T> | null`.

- `pdx migrate` rewrites the alpha's scoped slots to typed snippets (#492). A child's
  `<slot name="row" :item="it">fallback</slot>` becomes `@slot row?: (item: T);` and
  `@render row?.(it) @else { fallback }`, typed by the alpha object form `@slot row: { … }` when there
  is one and `unknown` otherwise; a parent's `<slot name="row" let:item>` and `@slot(row, { item })`
  become `@snippet row(item) { … }`, with the parameters in the order of the child's signature — a
  library component's from its manifest, a project component's from its `@slot` or, in the same run,
  from its alpha outlets. A script `@snippet` body's `${arg}` becomes `{{ arg }}`, and a template prop
  such as `:item-template` on a library component is flagged. The alpha forms are removed (Changed).

- `pdx-data-grid`'s other templates get a typed snippet each (#673), with the alpha slot's context as
  arguments: `editCell(row, column, value, form)`, `filter(column)`, `filterPopover(column, apply,
  clear)`, `toolbarStart(grid)`, `toolbarEnd(grid)` and `empty()`. The per-column ones switch on
  `column.field`, and a column they draw nothing for keeps the grid's own editor, filter input or
  popover. `grid` is core's `DataGrid`; `form` is null in a cell edit, the only edit that draws one.
  The alpha slots `col-edit:{field}`, `filter:{field}`, `filter-popover:{field}`, `toolbar-start`,
  `toolbar-end` and `empty` still render, behind the snippets.

- `__PDX_DEVTOOLS__` v2 gains its last five members (#298), in development only. `delta()` returns
  what changed in the card and the outline since the agent last looked; `actions()` lists the
  `@action`s of the components in the route, with `enabled`, `pending`, `error` and their parameter's
  JSON schema, and `run(component, name, input)` calls one; `sources()` lists the `@fetch`,
  `resource()` and `useQuery` sources and the route's loaders in the async vocabulary; `forms()`
  lists the forms and their fields, a password as `'***'`. A development build registers every
  `@action` with `devAction()`; a production build emits nothing for it. The router reports its
  loaders through `setDevtoolsLoaderSource`. `typeToSchema` moved from the CLI to
  `@pdxui/compiler`, where both read it.

- `PDX_ONE_WAY_EDITED_FIELD` (warning, #678): a one-way `:value` or `:checked` on an `<input>`,
  `<textarea>` or `<select>` whose own `@input`/`@change` handler — inline, or a script function it
  reaches — writes the bound signal. A one-way binding writes when its value changes (#44, which stays),
  so a handler that writes the signal and puts it back left the typed text in the field without a word.
  The field wants `::value`; when the handler is nothing but `x = $event.target.value`, the fix binds it
  two-way and removes the handler. The demos, the reference examples, the showcase's catalog search and
  the builder's brand and theme fields that wrote a field's signal by hand now bind it two-way;
  `page-input`'s stepper keeps its clamp as an `@input` beside `::value.number`, and the builder's
  filter, which nothing else writes, drops a `:value` that only ever wrote its first `''`. With it,
  `PDX_EFFECT_STATE` (CD-D2) counts a `::x="name"` binding as the template's write of `name`, as it
  counted an `@input` handler: a watch that resets what the field chose is not a second copy of state.
- `custom-elements.json` records `formAssociated: true` on a component whose model is declared
  `{ form: true }` (#135): a reader learns that it takes part in a form without running it. All 22
  value inputs of #286 carry it, among them `pdx-toggle-group`, `pdx-rich-text` and `pdx-json-editor`,
  which took no part in a form before.
- A snippet of a library list or menu reads the app's own item (#651). A TypeScript descriptor declares
  a type parameter, `generics: { T: { extends: '{ key: string; label: string }', from: 'items' } }`, the
  manifest records it and types `items` as `T[]`, and the editor infers `T` from `:items`: an invented
  field (`it.lable`) is an error, and a field the app's items carry reads with its type. Declared by
  `pdx-nav-menu`, `pdx-list`, `pdx-sortable-list`, `pdx-breadcrumb`, `pdx-carousel`, `pdx-command`,
  `pdx-timeline`, `pdx-description-list`, `pdx-menu`, `pdx-dropdown-menu`, `pdx-context-menu`,
  `pdx-tree`, `pdx-tree-select`, `pdx-cascader`, `pdx-data-grid` (its rows) and `pdx-autocomplete`
  (an option's `raw`). A menu or a tree types its snippet over the children too, and leaves out what
  it draws itself: a header or a separator is left out when the app writes its `type` as a literal
  (`type: 'header' as const`). Before, every signature carried `[key: string]: unknown`, so an
  invented field was not an error and an app's field read as `unknown`. `pdx-select`, whose created
  option's `raw` is the typed text, and the components whose item is not the app's keep theirs.
- In a library `@variant` rule whose root part is further down a child chain,
  `:scope > .pdx-checkbox-wrap > [data-part="root"]`, the native form is the root part's own compound,
  `.pdx-checkbox-sm`, and the steps before it are dropped (#629). They are the component's markup
  around the element, which a native control does not have. Before, it kept them,
  `.pdx-checkbox-wrap > .pdx-checkbox-sm`, and a bare native input lost its size class.
- A library `@variant` rule may draw several components (#627): `@variant :is(pdx-input, pdx-textarea) size(sm) { … }`
  compiles to one selector, `:where(:is(pdx-input,pdx-textarea)[size="sm"]) …`, and is checked against each
  host's axes. Before, `:is(…)` in the prelude was read as an axis named `is`.
- A form section names the form it inherits (#613): `@form intake: IntakeValues from parent;` makes a
  component projected into `<pdx-form>` a section of that form, and its controls bind its fields as any
  control does, `::value="intake.email"` and `<pdx-form-field :field="intake.email">`. It compiles to
  core's new `inheritedForm(ctx.el)`: each `intake.x` reads the form when asked, so a binding made
  before the form is found — a child connects before its parent, a projected child mounts detached —
  follows it from the moment `<pdx-form>` provides it. The showcase's intake wizard and the employee
  identity group use it.
- `pdx-button` declares its variants (#512): `variant` and `size` are reflected on the host
  (`<pdx-button variant="ghost" size="sm">`), and `size` defaults to `'md'` instead of `''`. Its rules in
  `@pdxui/design` are written once as `@variant pdx-button …` and compiled for the host and for the
  native `<button class="pdx-ghost">`. So are the themes' button overrides, the stylesheets that reach
  the button (toolbar, input group, the coarse-pointer target, the link style), and the theme engine's
  rules, which it writes compiled.
- `@variant` takes several values of one axis, `@variant variant(ghost, danger) { … }`, and matches any of
  them, in a `.pdx` and in `@pdxui/design` alike (#512). Before, a list was ignored and the rule
  applied to every value.
- A TypeScript component declares its variants in its descriptor (#512):
  `variants: { size: ['md', 'sm', 'lg'], variant: { primary: '.pdx-primary', ghost: '.pdx-ghost' } }`.
  Each axis is a prop typed with its values (`ctx.size` is `Signal<'md' | 'sm' | 'lg'>`), defaults to its
  first value, and is reflected on the host as an attribute; a value outside the axis reflects the
  default. The manifest lists every axis with its values, its default and the native selectors a record
  gives (`variants` in `custom-elements.json`), and `pnpm certify:gen` generates one scenario per value,
  each with the rule that the host reflects it. `@pdxui/design` compiles `@variant` rules in its
  stylesheets and theme sources to the host's attribute test, bounded at nested components, plus the
  native selector a value maps, and checks them against the manifest. The library's migration follows
  in #512 and #627–#633.
- The library's menus and pickers take a parent's typed snippet (#491):
  - `pdx-select`: `item(option, index)` and `selected(option)`;
  - `pdx-autocomplete`: `option(option, index, highlighted)`;
  - `pdx-cascader`: `option(node, level, selected)`;
  - `pdx-tree-select`: `node(node, level, expanded)`;
  - `pdx-command`: `item(item, index, active)`;
  - `pdx-menu`, `pdx-dropdown-menu` and `pdx-context-menu`: `item(item)`.

  Each declares the slot in its descriptor, so a page's `@snippet` reaches it and the manifest records
  the slot's signature, which the editor types the snippet's parameters from. The alpha scoped slot
  still renders when no snippet is given. Core's `snippetOrSlot(ctx, name, args)` is what a TypeScript
  component reads either one with.
- The library's lists and navigation take a parent's typed snippet the same way (#595):
  - `pdx-list`: `item(item, index)` and `empty()`;
  - `pdx-sortable-list`: `item(item, index)`;
  - `pdx-description-list`: `value(item, index)`;
  - `pdx-timeline`: `content(item, index)`;
  - `pdx-tree`: `node(node, level, expanded)`;
  - `pdx-breadcrumb`: `item(item, index, isLast)`;
  - `pdx-nav-menu`: `item(item, level, expanded, active)` and `itemActions(item, level, active)`;
  - `pdx-pagination`: `item(page, active)`.

  `pdx-pagination`'s `page` slot and `pdx-nav-menu`'s `actions` slot share their names with a prop, so
  their snippets are named apart; the props and the alpha slots keep their names. `snippetOrSlot`
  takes the alpha slot's name as a fourth argument when it differs from the snippet's.
- So do the remaining inputs and media (#596): `pdx-carousel`'s `slide(slide, index, active)`,
  `pdx-field-list`'s `row(item, index, remove)`, `pdx-file-upload`'s `file(file, status, progress)`,
  `pdx-mention`'s `suggestion(item, index, active)` and `pdx-tag-input`'s `tag(tag, index)`.
  `pdx-nav-menu`'s signatures name every field of its items (`data`, `badgeVariant`, `disabled` and
  the rest).
- `pdx-data-grid` takes a parent's typed snippet, one for every column (#597): `cell(row, column,
  value)` and `header(column)` switch on `column.field`, and `detail(row)` draws an expanded row. A
  column the snippet draws nothing for is drawn by the grid, and a command column it leaves alone keeps
  its Edit and Delete buttons. The alpha slots `col:{field}`, `header:{field}` and `detail` still
  render; `col-edit:{field}`, `filter:{field}`, `filter-popover:{field}`, `toolbar-start`,
  `toolbar-end` and `empty` stay scoped slots for now.
- `@model value: T = d { form };` (`model<T>(d, { form: true })` in a descriptor) makes a component
  form-associated through its model: a native `<form>` submits the model under the host's `name` (a
  string as is, a number as its string, a boolean as a checkbox — its `value` or `on` when true,
  nothing when false —, an array as one entry per item, a `File` as the file, `null` as nothing);
  `form.reset()` and a restored form state write the model, so a parent's `::value` follows; the
  component's `required` and `error` props are its validity; a disabled fieldset sets its `disabled`
  prop. The option was read as part of the default or the type before, and broke the compiled module.
  (#135)
- Seventeen value components of `@pdxui/ui` declare their model `{ form }` instead of wiring the form
  by hand: autocomplete, checkbox, checkbox-group, color-picker, masked-input, mention, number-input,
  otp-input, pin-input, radio, radio-group, rating, segmented, slider, switch, tag-input and toggle.
  `form.reset()` now puts each back to the value it mounted with — before, it left them as they were
  — and a restored form state writes the model; a required `pdx-checkbox` makes the form invalid
  until it is checked. A component whose form value is not its model as it is says what it submits in
  its setup, `ctx.formValue(() => …)`: a clamped number, a group's selection, a mention's markup. A
  control inside another one with a form model — a checkbox in a checkbox group — is the outer one's:
  it does not reset or restore itself after it. (#135)
- The rest of the library's value components take part in a native form through their model, and a
  reset restores them (#135):
  - **The pickers that submitted through a hidden `<input>`:** select, date-picker, time-picker,
    cascader, tree-select and inline-edit. The host submits now, and the hidden input is gone.
  - **The components that did not take part at all:** transfer, rich-text, json-editor and
    file-upload. A file dropped on a `pdx-file-upload` is submitted too; before, only a file picked
    through the dialog reached the form.
  - **The text fields:** input, textarea, password-input and search-input keep submitting through
    their inner native field, which holds the `name` for autofill and password managers. A reset now
    puts the field and its model back to the mounted text; before, it emptied the field and left the
    model as it was.
- A value still waiting in a `::x.debounce(ms)` binding to a form field is written before the form's
  `handleSubmit` validates and before `validate()`, when the page calls them from code as well as on a
  submit event: the submitted value is the one typed (beta rule F6). `required` on a control bound to a form
  field is `PDX_FORM_REQUIRED_IN_MARKUP` (warning): it belongs in the field's rules; `pdx migrate`
  lists it. (#128)
- A control binds a form field through its model: `::value="f.email"`, `::checked="f.accepted"`,
  `::pressed="f.bold"`. The binding writes the field; the control is marked invalid while the field
  shows an error and required when the schema requires it (an `error`/`required` prop on a component,
  `aria-invalid`/`aria-required` otherwise), and leaving it touches the field. `.number`'s parse error
  is the field's error. `<pdx-form-field :field="f.email">` shows a field's error, warning and
  required marker with no `name` and no `<pdx-form>`. In the editor a field is checked as its value
  against the model: `::checked` on a `string` field is an error. A control bound this way is not
  wired again by its `name` inside `<pdx-form>`. (#128)
- In the editor and `pdx check --types`, a named loader's unannotated first parameter is typed from the
  page's pattern: `@page '/users/:id(number)'` gives `params: { id: number }`, as the router coerces it,
  and a param the pattern does not declare is an error. (#564)
- `@params` takes a name alone, `@params { id, tab }`, typed from the page's pattern by the same rule:
  `:id(number)` is a number, every other param a string. `name: type` stays; a name alone the path
  has no param for is `PDX_ROUTE_FIELD_INVALID`. (#564)
- A route loader's results are kept in core's cache, per route, params and query. A page entered
  again shows its kept result at once, `user.stale()` true, while the loader runs again; with
  `@loader user: loadUser { staleTime: 30_000 };` a result younger than that is used with no request.
  A level that stays on screen is not reloaded. `invalidate(['loader:/users/:id'])` — from an
  `@action` or anywhere — drops every result of the route and reloads it if it is on screen; a
  prefetched result enters the cache too. Any other option, or a `staleTime` the compiler cannot read
  as milliseconds, is `PDX_LOADER_UNKNOWN_OPTION`. (#148)
- A route loader decides where a navigation ends: `throw redirect(to, { replace? })` from
  `@pdxui/router` goes to `to` before the route is shown (replacing the abandoned address by default),
  and `throw notFound()` renders the not-found page of that level, with the levels above it kept and
  the address unchanged. `retryNavigation()` runs the navigation on screen again, for an app's own
  error page. (#147)
- A route loader receives a `LoaderContext` (exported from `@pdxui/router`): `params`, coerced by the
  pattern's constraints (`:id(number)` gives a number, every other param a string); `query`, with a
  repeated key as an array; and `signal`, aborted when a newer navigation starts, or the router
  clears its loaders. A prefetched call gets the same context with a signal of its own: the
  navigation that takes it over aborts it when superseded, and one that expires unused is aborted as
  it is dropped. `loaderError(pattern)` keeps a level's last failure until it loads again. A loader
  that takes no argument keeps working. (#505)
- An `@action … with { agent: '…', consequential: true }` is an action an agent may call. `pdx analyze`
  records it under `actions`, with `agent`, `consequential` and `input`, the JSON schema of its
  parameter's type read from the type's text (`{}` for a type it cannot read, such as an interface).
  Since an agent has no capability a person does not, such an action that no control of the template
  runs — no `:action="name"`, no handler calling `name.execute(…)` or `name(…)` — is
  `PDX_AGENT_ACTION_UNBOUND`. Registering the tool waits for the WebMCP adapter. (#502)
- `@action` declares a write in a `.pdx`, as `@fetch` declares a read:
  `@action save(dto: Dto, { signal }) when canSave with { invalidate: [...] } { … }` compiles to a
  `mutation()` whose `fn` runs the body, `when` is `save.enabled()`, and `with` passes
  `mutation()`'s options. The body may span lines and is rewritten like the rest of the script.
  - An unknown option, or a `concurrency` that is not one of the four, is
    `PDX_ACTION_UNKNOWN_OPTION`.
  - In the editor `save` is core's `Mutation`, typed by the parameter and by what the body returns,
    and the body is checked where it is written. (#501)
- `mutation()` takes a `concurrency` policy for a call made while another is pending: `'queue'`
  (the default, as before), `'drop'`, `'coalesce'` or `'parallel'`. No policy aborts the running
  write.
  - `fn` receives `(input, { signal })`, the call's own; `m.cancel()` aborts the running call's
    signal and drops the waiting ones, which reject with an `AbortError` and never become `error()`.
  - `enabled: () => boolean`, read as `m.enabled()`: a call whose turn comes while it is false does
    not run, and rejects with `ActionDisabledError`, exported from `@pdxui/core`.
  - The optimistic value is applied when a call starts and kept as one overlay per running call: a
    failing call removes its own, and a parallel call's value stays.
  - `<pdx-button :action>` stays clickable, showing loading, under `'coalesce'` and `'parallel'`;
    under `'queue'` and `'drop'` it refuses clicks while pending, as before. (#500)
- **Breaking:** one mechanism per direction. Four untyped messaging APIs leave `@pdxui/core`; an
  import of one in a `.pdx` is `PDX_REMOVED_FORM`, and `pdx migrate` flags it:
  - `createBus` → a `@store` for state the app shares, or an `@event` for a message;
  - `createChannel` → `@prop` / `@model` down and `@event` up, or `@expose` + a typed ref;
  - `createCommands` → `@expose` + a typed ref (or `commandfor`);
  - `createCompoundParent`, which no library component used → a token the parent `@provide`s and
    its children `@inject`.
  `discoverChildren` and `exposeOnElement` stay. (#144)
- **Breaking:** the `.pdx` context runes take a token: `@provide CurrentUser = me;`,
  `@inject user from CurrentUser;`, and `@inject theme from Theme = 'light';` for a default when
  nothing above provides one. The token is a `context<T>()` the script imports, and the editor types
  the injected name by it.
  - A string key — `@provide user = …`, `@inject user;`, `@inject user as me;` — is
    `PDX_UNKNOWN_DECLARATION` with the token form as its hint. So is a token the script declares
    itself: the script runs once per component, so the token would be a new one each time and
    nothing else could reach it.
  - The default is emitted as written, before the rest of the script: a literal or an imported
    name. (#496)
  - `pdx migrate` rewrites the string keys. It writes one token per key into `src/contexts.ts`
    (`contexts.ts` at the root without `src/`), keeping the tokens the module already declares, and
    rewrites both sides with an import of the token: `@provide user = v;` → `@provide User = v;`,
    `@inject user as me;` → `@inject me from User;`. The library's keys take the library's tokens
    (`errorContext` → `ErrorContext`, `dataSource` → `DataSourceContext`, `routeParams` →
    `RouteParams`). **A token it writes is `context<unknown>`: give each one its value's type.**
    (#497)
  - The manifests say which contexts a component needs. `pdx analyze` lists each component's
    `provides` and `injects`, each token with the module it is imported from, and an inject with a
    fallback as `optional`. The library's `custom-elements.json` records them under
    `x-pdx-context` — `pdx-list` injects `DataSourceContext`, `pdx-data-source` provides it — and
    the skill's component pages show them. (#498)
- Context values are keyed by typed tokens. `context<T>(name)` returns one; declare it once, in a
  module: `export const CurrentUser = context<User>('current-user');`. The token is the key, compared
  by identity, and carries the value's type (`ContextValue<typeof CurrentUser>` is `User`).
  - The API is `provide(token, value, host)` and `inject(token, host, fallback?)`. `inject` with no
    provider throws, naming the token and the component; with a third argument, `undefined`
    included, it returns that instead. It asks the context protocol too, so a Lit provider of the
    same token answers.
  - **Breaking:** seven functions leave `@pdxui/core`. An import of one in a `.pdx` is
    `PDX_REMOVED_FORM`, and `pdx migrate` flags it:
    - `tryInject(k, el)` and `tryUseProvided(k)` → `inject(token, el, undefined)`;
    - `useProvided(k)` → `inject(token, el)`, or `@inject`;
    - `requestContext(el, k)` → `inject(token, el)`;
    - `provideWritable(k, s)` → `provide(token, s, el)`, since a provided signal is writable;
    - `useWritable(k)` / `tryUseWritable(k)` → `inject(token, el)` / `inject(token, el, undefined)`.
  - **Breaking:** the library's and router's contexts are exported tokens:
    - `DataSourceContext` (`@pdxui/ui/data-source`) replaces `'dataSource'`;
    - `<pdx-data-source :token="Orders">` replaces `name` and its `ds:` key;
    - `ErrorContext` (`@pdxui/ui/error-boundary`) replaces `'errorContext'`;
    - `RouteParams` (`@pdxui/router`) replaces `'routeParams'`;
    - `<pdx-provide :token :value>` replaces `name`, and `:values` takes a `Map` of token to value.
  - A page's `@params` reads `RouteParams` with a fallback, so outside an outlet its params are
    empty instead of a throw.
  - The `.pdx` runes `@provide` / `@inject` take a token since #496. (#495)
- The editor types a `@snippet`'s parameters from the child's `@slot` signature, so `u.nmae` on a
  `User` is an error where it is written.
  - `@generic T extends { id: string };` declares a type parameter. The editor infers it from the
    props that use it (`:items="users"` gives `T = User`), and `T="User"` on the tag sets it.
  - Inside the component, `T` reads as its constraint.
  - `T="User"` is not written into the page.
  - `pdx check --types` does not type snippet parameters yet. (#490)
- Typed snippets: a component declares a template its parent provides, with a signature, and
  renders it where it wants with the values it chooses.
  - The child declares `@slot row: (item: User, index: number);` and renders `@render row(it, i)`.
    `@slot row?: (…)` is optional, and `@render row?.(it) @else { … }` renders the block when the
    parent gives none.
  - The parent writes `@snippet row(u, i) { <span>{{ u.name }}</span> }` inside the child's tag.
    A required slot left unfilled is `PDX_SLOT_REQUIRED`.
  - A snippet is a function the child calls, not a projection: one inside an `@if` that turns true
    later renders. Outside PDX it is a property of the element, `el.row = (item, i) => node`.
  - A `@snippet` in the script now has a template body, compiled like the template (`{{ arg }}`,
    bindings, blocks). A body that uses `${arg}` is still the alpha `html` function until #131
    migrates it. (#489)
- The editor and `pdx check --types` check template expressions under TypeScript's `strict` mode.
  `{{ user.name }}` on a `$signal<User | null>(null)` is an error until it is guarded, and an arrow
  handler's parameter (`@input="e => …"`) is typed as the event, so `e.taget` is an error too.
  - The script is still checked leniently. Its names reach the template with the types the script
    gives them: `$signal(null)`, `$signal([])`, `const rows = []` and an untyped `@prop` stay `any`.
  - A project that type-checks today may see new errors where a template reads a nullable value
    unguarded. (#468)
- A component's own values are tokens, `--pdx-<component>-<property>[-<state>]`, overridable at
  `:root`, on a subtree or on one element. `<pdx-button style="--pdx-button-bg: …">` restyles one
  button, in every theme, on every variant; `--pdx-button-bg-hover` and `--pdx-button-color` likewise.
  - Each component's tokens, with their defaults, are in the manifest (`cssProperties`) and on its
    docs page.
  - Renamed to the convention: `--pdx-button-hover-shadow` → `--pdx-button-shadow-hover`,
    `--pdx-button-hover-transform` → `--pdx-button-transform-hover`, `--pdx-accordion-open-transform` →
    `--pdx-accordion-transform-open`. The old names still apply. (#154)
- `@variants` declares a component's variants once.
  `@variants { variant: { primary, ghost } = primary; size: { sm, md } = md; }` makes each axis a prop
  typed with its values and reflected on the host as an attribute.
  - In the `<style scoped>`, `@variant variant(ghost) { … }` keys rules by it; `and` combines axes,
    and `:scope` in the body is the host. It compiles inside the donut scope on `baseline-2026`, to
    `[data-pdx-<hash>][variant="ghost"] …` on `baseline-2024`, and to `:host([variant="ghost"])` under
    `<template shadow>`.
  - A rule for a value that does not exist is `PDX_VARIANT_UNKNOWN`; a declared value no rule styles,
    `PDX_VARIANT_UNSTYLED`; an axis that cannot be read, `PDX_VARIANTS_MALFORMED`.
  - Library components follow in #512. (#153)
- `attach:` attaches behaviour to an element. `<input attach:tooltip="'Search'">` calls
  `tooltip(el, () => 'Search')` when the element is rendered. Its returned cleanup runs when the
  value changes and when the element goes, with no ref, `onMount` or `onDestroy` written by hand. On
  a component it attaches to the host.
  - Core ships `autofocus`, `trapFocus` and `clickOutside` as attachments, exported from
    `@pdxui/core`; the compiler imports them where a template names them.
  - An unknown name is `PDX_ATTACH_UNKNOWN`, and the editor checks the value against the
    attachment's type.
  - `attach()` is core's runtime for it. (#143)
- `pdx migrate [paths] [--dry]` moves code written in alpha to the beta. Every form the beta removes or
  changes is registered once in the compiler; a removed form is an error, `PDX_REMOVED_FORM`, whose
  message names what to write instead. `pdx migrate` rewrites every form that has a mechanical
  rewrite and lists each place a person has to rewrite — among them, where an arrow function is
  assigned to a `$signal` not typed as a function (#187 changed what that does), a `??=`/`||=`/`&&=`
  with a function on the right, `pdx({ inlineBindings })` in `vite.config`, and an unknown `@defer`
  trigger. A second run changes nothing; `--dry` writes nothing. (#121)
- `pdx({ target: 'baseline-2026' | 'baseline-2024' })` names the browsers the compiled output may rely
  on; `'baseline-2026'` by default. The scoped style is the first output that depends on it (#152). `'baseline-2024'` is a support target
  for apps whose users run older browsers: maintained frozen — fixed, not developed — and retired when
  `@scope` is Baseline widely available, in September 2028. (#121)
- A navigation in progress is visible: `navigation.pending()` from `@pdxui/router` is true from the
  moment the before-hooks accept a navigation until its page is shown, refused, denied or replaced,
  and `navigation.to()` is its target. A `.pdx` that reads `navigation` gets the import from the
  compiler — `@if (navigation.pending()) { <div class="route-progress"></div> }` needs no wiring.
  (#149)
- Kept-alive views are bounded where they live. `<pdx-router-outlet keep-alive-max="n">` keeps at
  most n frozen route pages (default 10), destroying the least recently used past it — before, every
  kept-alive page visited stayed until its own timeout, if it had one. `<component :is @keepAlive(n)>`
  sets the maximum of a dynamic component's cache (default 10); a value that is not a whole number of
  at least 1 is `PDX_KEEPALIVE_MAX`. (#270)
- Initial public release.
- A form's server field errors land on their fields: a submit rejected with RFC 9457 problem
  details carrying an `errors` map (in an `HttpError`'s body, or thrown as it is) shows each message
  on the field it names — `Email` reaches `email`, `Items[0].Name` reaches `items.0.name` — and the
  new `formError()` holds what names no field. They clear on the field's next edit, and all of them
  when a submit starts. (#280)
- A form's second submit waits for the first: `handleSubmit(fn)`'s handler returns the submit's
  promise, and a press while one runs sends nothing and returns the running one's — it used to
  resolve at once, before the save. An autosave keeps one save per field in flight: an
  `onFieldSave` callback that returns its save's promise holds the next save of that field until it
  settles, then sends the newest value once, so two writes of one field no longer race. (#279)
- `useQuery`'s refetch on focus and on reconnect no longer start a request while one is in flight
  for the key — switching tab and back during a slow first load used to abort it and start it
  again — the same rule polling already followed. And polling pauses on a hidden tab whatever
  `refetchOnFocus` says: with the focus refetch off it used to keep polling a background tab.
  (#259)
- Readers of one cache key share one request and one value, as the default cache always promised:
  two components with the same `@fetch` make one request, which is aborted only when the last of
  them goes; a `refetch()` from one replaces it for all, and a value one writes — its answer, its
  `mutate()` — reaches the others without a request. `Cache.subscribe(key, onWrite)` takes the
  listener that carries it (`CacheWriteListener`). (#258)
- One layer retries, and only reads. The HTTP client retries GET, HEAD and OPTIONS by default — no
  longer PUT and DELETE: a write is replayed only when its request asks, `{ retry: 2 }`
  (`RequestOptions.retry`, `false` turns it off for one request). A read source owns its retries:
  `@fetch` and `httpResource` turn the client's off, so `{ retry: 2 }` is three requests at most, not
  twelve. `resource()` and `useQuery` retry with the client's rule and backoff — never a 4xx, with
  jitter and `Retry-After`. **Behaviour change:** a `@fetch` with no `retry` option is no longer
  retried by the client; give it `retry` if it needs one. (#257)
- A request a newer one supersedes, or one in flight when its resource is aborted or disposed, is
  aborted on the network instead of running to the end for an answer nobody reads. `resource()`'s
  fetcher and `useQuery`'s query function receive `{ signal }` (type `ResourceFetcher`); `@fetch` and
  `httpResource` hand it to the HTTP client. A fetcher that takes no parameter keeps working, and its
  superseded requests are still only ignored. (#256)
- `resource().abort()` cancels instead of leaving the source loading for good: it goes back to
  `idle`, or to `success` when it has data, and `error()` is untouched. A request that outlives the
  HTTP client's `timeout` fails with the new `HttpTimeoutError` (exported from `@pdxui/core`) instead
  of an `AbortError`, so a timeout can be told from a cancel; neither is retried. A `catch` that
  tested `AbortError` to detect a timeout tests `HttpTimeoutError` now. (#255)
- A page ships the icons it draws, not the icon set. Each icon of the «pragmatic» set is its own
  module, `@pdxui/ui/icons/<name>`, whose default export is the SVG. The compiler imports the ones it
  can see — `<pdx-icon name="check">`, a literal icon prop (`<pdx-fab icon="edit">`), a literal
  `icon:` in the `.pdx` script — and any other name loads on demand the first time it is drawn. An
  app that wants an icon from a `.ts` module on its first screen imports it and hands it to
  `defineIcons` (from `@pdxui/ui/icon/pdx-icon`). `registerPragmaticIcons()` still puts the whole set
  on the page, and `import '@pdxui/ui'` does it first. On the showcase the `pdx-icon` chunk went from
  16.3 to 6.9 KB gzipped. (#47)
- `pdx-rich-text`'s toolbar registers `pdx-icon`: on a page where the editor drew the only icons,
  every button was empty. (#47)
- `@params` and `@search` report a field they cannot read with `PDX_ROUTE_FIELD_INVALID`, an error,
  instead of dropping it; a quoted type (`id: 'number'`) carries the fix to `id: number`. Both
  blocks may span several lines. (#105)
- `createAuthStore()` returns `getRefreshToken()`: the refresh token `setTokens` stored (and
  persisted with `storageKey`), or `null`. The store kept it and gave no way to read it, so an app
  that refreshes a session had to store it a second time. (#43)
- `PDX_SIGNAL_MUTATED_IN_PLACE` (warning): a `$signal`'s value changed in place — `items.push(x)`,
  `splice`, `sort`, a `Map`/`Set` `set`/`add`/`delete`/`clear`, `user.name = v`, `items[0] = v` —
  sets nothing, so nothing that reads it updates. Reported where it is written, with a fix for a push
  (`items = [...items, x]`) and a field (`user = { ...user, name: v }`). A `$store` and a `:ref`
  target are not reported. (#151) A template event handler is checked too — `@click="items.push(x)"`
  is reported at its attribute, with the same fixes; a name the template binds (a `@for` item, an
  arrow parameter) is not the signal. (#210)
- `<pdx-button :action="save" :action-arg="dto">` runs a write: a click calls `save.execute(dto)`,
  and while `save.pending()` the button is busy and refuses clicks, so a double click sends one
  write. A refusal stays on `save.error()` and is announced as `pdx-action-error`. Any object with
  `execute` and `pending` qualifies, a `mutation()` among them. (#49)

### Changed

- The signal operators speak the async vocabulary (#1169): `fromPromise`, `switchSignal`,
  `exhaustSignal`, `concatSignal` and `retrySignal` return a signal with `data()`, `error()`
  (`Error | null`), `state()` (`'idle' | 'pending' | 'success' | 'error'`) and `pending()`, as a
  resource does. A request with no data yet is `'pending'`; a later one keeps the settled state with
  `pending()` true; `error()` is cleared only by a success, no longer when a request starts. The alpha
  `loading()` and `status()` still answer in this release, deprecated: in a `.pdx` they are
  `PDX_REMOVED_FORM`, and `pdx migrate` flags them (`async-alpha-names`). `loading()` is now true
  only while there is no data, as `state() === 'pending'`; it was true for every request.
- **Breaking:** whitespace at the start and the end of an element's content, and of a block's, is
  no longer a text node (#907, the rule of Svelte 5). `<li> <b>x</b> </li>` renders
  `<li><b>x</b></li>`; between two nodes a run of whitespace is still one space. `<pre>`,
  `<textarea>`, `@raw` text and `&nbsp;` keep what was written. Every row of a list that spaced its
  markup cloned, walked past and laid out those nodes: the `.pdx` pilot's value list, four of them per
  row, mounts at 1.82–1.84× of its TypeScript version, from 1.96–2.05×. `docs/releases/beta.md` says
  what may change for an app.
- **Breaking, for CSS written with the classes alone:** a stepper connector and a push-mode drawer
  backdrop are styled by their own attribute (#891). `.pdx-step-connector[data-status="done"]` replaces
  `.pdx-step[data-status="done"] + .pdx-step-connector`, and `.pdx-drawer-backdrop[push]` replaces
  `.pdx-drawer[push] ~ .pdx-drawer-backdrop`. A sibling combinator beside an attribute can make
  Chromium keep removed elements whose attribute was set while they were in the page, depending on
  how they sit in the tree (#887). Measured, the wizard and the drawer kept nothing with the old
  rules; they change so that `core/tests/design-sibling-attribute.test.ts` allows the shape nowhere
  in the design system, with no exception to judge case by case. Both components set the new
  attributes themselves; markup written by hand adds them, as `docs/releases/beta.md` says.

- **Breaking:** a script `@snippet` whose body uses `${arg}` is a template like any other (#131): the
  `${arg}` is its text. The alpha compiled such a body into an `html` tagged template where `${arg}`
  was the parameter; that path is gone. `pdx migrate` rewrites each `${arg}` to `{{ arg }}`
  (`script-snippet-interpolation`), which renders what the alpha did. Typed snippets are complete:
  `@slot`, `@render` and `@snippet` (#489), `@generic` (#490), the library's components (#491), and the
  alpha's scoped slots and template props removed (#492).

- **Breaking:** the constructor prop form is removed from `component()` (#300). A prop is declared with
  `prop<T>(default, { type? })`, `prop.required<T>()` or `prop.optional<T>()`, and a model with
  `model<T>()`; `props: { label: { type: String, default: '' } }` written by hand is a type error, and in
  development `component()` throws, naming the prop and the builder to use. The types `PropDefinition`
  and `TypedProp` are gone from `@pdxui/core`; `PropMap` names a component's props. A compiled `.pdx`
  declares each `@prop` and `@model` the same way, `prop(default, { type })`, and imports `prop` from
  `@pdxui/core` like the other runtime names it uses.

- A compiled render does less at mount (#685). A binding on a property the native element certainly
  has — `:value`, `:disabled`, `:checked` on an `<input>`, and the like — is the assignment alone, no
  longer a property-or-attribute question asked on every update. A block that is one control-flow node
  alone — an `@else if`, a `@for` row that is one `@if` chain — returns that node instead of cloning a
  marker to replace with it. The DOM is the same. Measured against the library's TypeScript components
  on a production build, the `.pdx` pilot's switch and select mount at 0.74× and 0.92× of their time.

- A `@defer` block whose code has arrived renders in the task its trigger fires in (#685). Each
  `@defer` of a module loads its code through one module-level loader, core's new `deferCode`, shared
  by all its blocks; a block rendered its body a flush after its trigger even when an earlier block had
  loaded that code, and built it into the live page instead of the fragment being appended. The
  `.pdx` pilot's filter popover, whose condition editors are in an `@defer (immediate)`, mounts 100 of
  them at 1.06–1.18× of its TypeScript version, from 1.85×. The first block of a `@defer` still waits
  for its load.
- An `@if` / `@else if` / `@else` chain compiles to one branch, core's new `whenChain`, instead of a
  `when()` nested in the previous one's else for every `@else if` (#685): one effect and two markers
  for the chain. A chain with a `@transition` on any link keeps the nested form. The pilot's value
  list, whose rows are each one chain, mounts at 1.96–2.05× of its TypeScript version, from 2.1–2.3×.

- **Breaking:** the alpha's scoped slots are removed (#492). A parent's `<slot name="row" let:item>`
  and `@slot(row, { item }) { … }`, a child's `<slot name="row" :item="it">`, the object form
  `@slot row: { item: T };` and a template prop such as `:item-template` on a library component are
  each the error `PDX_REMOVED_FORM`, and render nothing; `pdx migrate` rewrites them to `@snippet`,
  `@render` and a `@slot` signature (the object form with the new `slot-object-form` rewrite), and
  lists the template props. Core's `snippetOrSlot`, `renderSlot` and `slotCarrier` leave the exports,
  and `ctx.slot()` the component context: a component written in TypeScript reads its parent's
  snippet with `declaredSnippet(ctx, name, args)`. A `<slot>` with no data still projects content.

- **Breaking:** `pdx-data-grid` reads its snippets only (#492): its alpha scoped slots — `col:{field}`,
  `header:{field}`, `col-edit:{field}`, `filter:{field}`, `filter-popover:{field}`, `detail`,
  `toolbar-start`, `toolbar-end`, `empty` — draw nothing now. The `cell`, `header`, `editCell`,
  `filter` and `filterPopover` snippets switch on `column.field`; `detail`, `toolbarStart`,
  `toolbarEnd` and `empty` take the rest. No component of the library reads an alpha scoped slot any
  more; core's `snippetOrSlot` stays until the alpha slots themselves go.

- **Breaking:** `pdx-field-list`, `pdx-file-upload`, `pdx-mention` and `pdx-tag-input` read their
  snippets only (#492): a parent's alpha scoped slot draws nothing in them now. A field-list row that
  draws its own remove button calls the `row` snippet's third argument, `remove`.

- **Breaking:** `pdx-select`, `pdx-autocomplete`, `pdx-cascader` and `pdx-tree-select` read their
  snippets only (#492): a parent's alpha scoped slot draws nothing in them now. `pdx-select` drops its
  template props, `itemTemplate` and `selectedTemplate`: the `item` and `selected` snippets draw what
  they drew, and `pdx migrate` flags each use.

- **Breaking:** `pdx-command`, `pdx-menu`, `pdx-context-menu` and `pdx-dropdown-menu` read their
  `item` snippet only (#492): a parent's alpha scoped slot draws nothing in them now. `pdx-menu`'s
  `renderItem` callback is unchanged.

- **Breaking:** `pdx-list`, `pdx-nav-menu`, `pdx-pagination` and `pdx-tree` read their snippets only
  (#492): a parent's alpha scoped slot draws nothing in them now. The two slots named apart from
  their snippet go with it: `pdx-nav-menu`'s `actions` is the `itemActions` snippet, and
  `pdx-pagination`'s `page` the `item` snippet; `pdx migrate` writes the snippet names.

- **Breaking:** `pdx-breadcrumb`, `pdx-carousel`, `pdx-description-list`, `pdx-sortable-list` and
  `pdx-timeline` read their snippet only (#492): a parent's alpha scoped slot (`<slot name="item"
  let:item>`) draws nothing in them now; `pdx migrate` rewrites it to the `@snippet` that does. A
  component written in TypeScript reads its parent's snippet alone with core's new
  `declaredSnippet(ctx, name, args)`; `snippetOrSlot` stays for the components not moved yet.

- **Breaking:** `pdx-form-template` takes the beta contract (#293), the last of the form family. Its
  wizard layout is a `pdx-wizard`, one panel per section, in place of a stepper of its own: the
  current step is `aria-current="step"` and says «Step n of N» (A6), a step with an error is held in
  the wizard's cancellable `pdx-before-change`, and the last step's button submits the form.
  `wizardNext()`, `wizardPrev()` and `wizardGoTo(n)` are `next()`, `prev()` and `goTo(n)`, exposed
  beside `getForm()`; the `form-template.wizard.*` and `steps` strings are gone, the wizard's own
  apply. Its events are declared and its pieces are parts. `pdx-form-field` gives its control its
  id again when it is moved, which left a field in a wizard panel with a label naming nothing.
- **Breaking:** `pdx-fieldset`, `pdx-form` and `pdx-auto-form` take the beta contract (#293).
  `pdx-fieldset`'s `collapsed` is a model: its toggle announces `collapsed-change` `{ value }`, which
  replaces the `toggle` event (`pdx migrate` rewrites a listener on it), and invalid, collapsed,
  collapsible and disabled are states of the host. A fieldset in error is described by its message
  (A2). `pdx-form`'s `dirty`, `valid`, `submitting` and `invalid` (its last submit refused) are
  states, and its events are declared. Their pieces are parts.
- **Breaking:** `pdx-form-field`, `pdx-field-group` and `pdx-field-list` take the beta contract
  (#293). `pdx-form-field`'s error, warning and success — one at a time, as the message it shows —
  and its required, optional, disabled and horizontal are states of the host, drawn as the native
  classes are; its wrapper and label keep their base classes, and it carries `form.css`, which drew
  its warning only where a form had brought it. `pdx-field-group`'s `collapsed` is a model
  (`collapsed-change`) and a state, followed after setup too. `pdx-field-list` wraps each cell's
  control in a `pdx-form-field` — named by its column, marked required and described by its error
  (A1, A2) — and registers the controls it builds. Their pieces are parts. `pdx-form` finds the
  first field in error by its control's `aria-invalid`, and focuses that control.
- **Breaking:** `pdx-label`, `pdx-form-actions`, `pdx-input-group` and `pdx-form-section` take the
  beta contract (#293), the first of the form family. `pdx-label`'s required, optional and disabled
  are states of the host, drawn as the native classes are; `pdx-form-actions`' `align` is a variant
  axis, `submitting` a state; `pdx-input-group` adds no class to its host and is a `role="group"`
  with `:state(disabled)`; `pdx-form-section`'s `active` and `invalid` are states, and a section
  that is not active is now hidden, which the class it set never did. Their pieces are parts.
- **Breaking:** `pdx-timeline` takes the beta contract (#292), the last of the data family. `mode`,
  `connectorStyle` and `dotAlign` are variant axes, reflected on the host as `mode`, `connector-style`
  and `dot-align` and drawn by `@variant` rules, in place of the classes on its list and the
  `pdx-tl-root` class on its host. `pending` and `clickable` are states, its pieces are parts, and
  `pdx-click` is declared. A clickable timeline's events share one click and one keydown listener on
  the list: 200 events add no more listeners than 2, where they added 401 against 5.
- **Breaking:** the data composites take the beta contract (#292). `pdx-bulk-actions`,
  `pdx-edit-drawer`, `pdx-entity-grid` and `pdx-relation-picker` declare their events, which stay on
  the host and carry typed details; `pdx-clear` and `pdx-cancel` carry none, where they carried `{}`.
  Their pieces are parts, `pdx-edit-drawer`'s `busy` is `:state(busy)`, and `pdx-relation-picker`
  no longer adds a class to its host. `pdx-bulk-actions`, `pdx-data-source`, `pdx-edit-drawer` and
  `pdx-entity-grid` are certified as themselves, and `pdx-relation-picker` has a showcase page.
- **Breaking:** `pdx-data-grid` takes the beta contract (#292). Its rows' events are one listener per
  type on its body: a grid of 200 rows adds no more listeners than a grid of 2, where it added 2801
  against 29. What a column's `format` returns is shown as text: markup goes through a typed cell
  renderer or the `cell` snippet. Its looks are host states — `:state(striped)`, `hover`,
  `row-clickable`, `compact`, `sticky-header`, `fill-height` — in place of the classes on its inner
  wrapper, and `loading`, `empty` and `editing` are states too; while its source is pending the grid
  is `aria-busy`, and its empty status holds text only while it shows. Its pieces are parts. Its
  capabilities — sortable, filterable, selectable, editable — are in the manifest, from a new
  `@capability` tag.
- `pdx-chart` and `pdx-sparkline` take the beta contract (#292). Their role, name and, for the chart,
  its focus and its arrow keys are declared on the host. The chart's legend, legend buttons, swatches and canvas are parts, and the
  sparkline's canvas; the sparkline is certified as itself.
- **Breaking:** `pdx-filter-builder` takes the beta contract (#292). `value` and `logic` are models:
  an edit of the chips writes `value`, their descriptors, and announces it with `value-change`
  `{ value }`, so `::value` follows it; `pdx-filter-change` is gone, and `pdx migrate` rewrites an
  inline listener on it. A parent's write of `logic` now re-applies the filters to the source. Its bar,
  chips, labels and buttons are parts.
- `pdx-tree` takes the beta contract (#292). Its rows share one click listener on the tree, as its
  keyboard already did: a tree of 200 nodes adds no more listeners than one of 2. A lazy branch on its
  way makes the tree `:state(loading)` and `aria-busy`; `disabled` is `:state(disabled)`; its root,
  rows, groups, twisties, checkboxes and labels are parts.
- **Breaking:** `pdx-list` takes the beta contract (#292), the first of the data family.
  - **No `renderItem`.** An item is drawn by the `item` snippet or scoped slot; `pdx migrate` flags a
    `render-item`, and in a `.pdx` it is `PDX_REMOVED_FORM`.
  - **States, not classes.** `:state(bordered)` (the default), `:state(dividers)`, `:state(loading)`
    and `:state(empty)` on the host; the host no longer carries `pdx-list-root` or `pdx-list-bordered`.
    Its list, items, empty state and overlay are parts.
  - **A3.** A page of a larger source gives each item `aria-setsize` and `aria-posinset`.
- **Breaking:** `pdx-sortable-list` takes the beta contract (#292). `axis` is a variant reflected on
  the host (`[axis="horizontal"]`), its inner list no longer carries `data-axis`, and the host no
  longer carries `pdx-sortable-root`; `disabled` is `:state(disabled)`; its list, items, handles and
  bodies are parts.
- **Breaking:** `pdx-infinite-scroll` takes the beta contract (#292). `:state(loading)`,
  `:state(ended)` and `:state(disabled)` on the host, which no longer carries
  `pdx-infinite-scroll-root`. It is `aria-busy="true"` while loading and has no `aria-busy` otherwise
  (it wrote `"false"`), and its two statuses hold their text only while they have something to say.
  Its sentinel and statuses are parts. A `pdx-list` over the pages it loaded numbers its items from
  the first against the source's total.
- **Breaking:** `pdx-button` and `pdx-button-group` take the beta contract (#291), the last of the
  display, feedback and action family.
  - **No toggle mode.** `toggle`, `pressed`, the `pdx-toggle` event and the `.pdx-pressed` class leave
    the button, with their rules in `buttons.css`: the on/off button is `<pdx-toggle>`. `pdx migrate`
    rewrites a `<pdx-button toggle>` to it (`button-toggle-removed`) and flags one it cannot; in a
    `.pdx`, `toggle` or `pressed` on `<pdx-button>` is `PDX_REMOVED_FORM`.
  - **Loading is a state.** The button is `:state(loading)` while `loading` is set or its `action` is
    pending, and `aria-busy` only then; buttons.css draws the spinner from the state, and the button no
    longer writes `pdx-loading` on its inner button. `label` is the part `[data-part="label"]`.
  - **The group** declares its role and `aria-disabled` on the host; it has no value, no model and no
    event, and a `pdx-toggle` inside it keeps its own `aria-pressed`.
- **Breaking:** `@expose` of a `$signal` or a `$derived` puts its value on the element, not the
  function the component keeps it in (#752). `el.count` reads it; a `$signal` is written with
  `el.count = 5`, which the component sees; a `$derived` is read-only. A caller that wrote
  `ref.count()` or `ref.count.set(5)` reads and writes the property instead. `pdx migrate` flags
  `ref.name()` on the `:ref` of a project component whose exposed name is reactive. The `.d.ts`
  declares the exposed names on the element, a `$derived` `readonly`, with the type written in the
  declaration (`$signal<T>`, `$derived<T>`, an annotation), `unknown` without one. An exposed reactive
  name no longer raises `PDX_UNUSED_REACTIVE`.
- **Breaking:** `pdx-icon` takes the beta contract (#291). Its box is the part `[data-part="root"]`
  (it keeps the `pdx-icon-container` class, which is how the reset sees it), drawn by `icon.css`,
  which travels with the component, at `--pdx-icon-size`; the component no longer writes its layout,
  size or spin inline. `spin` is `:state(spin)`, and `rtl="mirror"` is `:state(mirror)`: in a
  right-to-left context the icon is now drawn flipped — before, it set a `--pdx-icon-rtl` that no rule
  read, and mirrored nothing.
- **Breaking:** `pdx-fab` takes the beta contract (#288), the last of the overlay family.
  - **`open()` is `show()`**; `close()` and `toggle()` stay, and `isOpen` is new. `pdx migrate`
    rewrites `open()` on a `:ref` bound on a `pdx-fab`, and flags it on a lookup.
  - **`open-change` `{ value }`** announces each opening and closing of the speed dial, once. It is
    read-only: the parent never writes it, so it is not a model.
  - **States, not classes.** The open dial, the turned icon and the mask are drawn from the host's
    `:state(open)`; the component no longer sets `pdx-fab-open`, `pdx-fab-dial-open` and
    `pdx-fab-mask-visible`, which stay for native markup. A stylesheet that selected those classes
    on a `pdx-fab` selects `pdx-fab:state(open)` instead.
  - **Parts.** `root` (the button), `menu` (the speed dial), `item`, `label` and `mask`.

- `pdx-split-button` takes the beta contract (#288).
  - **`show()`, `close()`, `toggle()`** open and close its menu from code, and `isOpen` reads it: it
    had no methods, so an invoker command (`command="--show"`) could not reach it.
  - **`open-change` `{ value }`** announces each opening and closing of the menu. It is read-only: the
    parent never writes it, so it is not a model.
  - **A4.** While `loading`, the primary button is `aria-busy="true"` (and draws the shared busy
    overlay), and not otherwise; the host is in the custom state `loading`.
  - **Fixed:** the primary button and the arrow read `loading` and `disabled` when pressed, not when
    built. A split button that started loading never fired `pdx-click` once it had loaded, and one that
    started disabled never opened its menu once enabled.
  - **Focus.** A close gives the focus back to the element that had it when the menu opened, and to
    the arrow otherwise; before, always to the arrow.
  - **States and parts.** `open` and `loading` are custom states on the host. The parts are `root`
    (the button group), `primary`, `trigger` (the arrow), `menu` (on `<body>` while open), `item` and
    `separator`.

- **Breaking:** `pdx-context-menu` takes the beta contract (#288).
  - **`open(x, y)` is `show(x, y)`**; with no point it opens over the area it wraps, so an invoker
    command, `command="--show"`, opens it. `close()` stays; `toggle()` and `isOpen` are new.
    `pdx migrate` rewrites `open(…)` on a `:ref` bound on a `pdx-context-menu`, its arguments kept, and
    flags it on a lookup.
  - **`open-change` `{ value }`** announces each opening and closing. A `show()` at another point while
    open moves the menu and announces nothing; a right-click elsewhere in the area closes it (its press
    is outside the menu) and opens it there. It is read-only: the parent never writes whether the menu
    is open, so it is not a model.
  - **Focus.** A close from inside the menu gives the focus back to the element that had it when the
    menu opened — an invoker outside the area too, where before only an element inside it got it back.
  - **States and parts.** `open` is a custom state on the host. The parts are `root` (the panel, on
    `<body>`), `item`, `separator` and `label`.

- **Breaking:** `pdx-dropdown-menu` takes the beta contract (#288).
  - **`open()` is `show()`**; `close()` and `toggle()` stay, and `isOpen` is new. The alpha handle
    `host.__dropdownMenu` is gone. `pdx migrate` rewrites `open()` on a `:ref` bound on a
    `pdx-dropdown-menu`, and flags it on a lookup.
  - **`open-change` `{ value }`** announces each opening and closing, however it came: the trigger,
    Escape, Tab, an outside press, a chosen entry, a method. It is read-only: the parent never writes
    whether the menu is open, so it is not a model.
  - **Focus.** A close gives the focus back to the element that had it when the menu opened — a
    `command="--show"` invoker elsewhere on the page — and to the trigger otherwise. Before, it always
    went to the trigger.
  - **States and parts.** `open` is a custom state on the host; the built-in button is the part
    `trigger`.

- `pdx-overlay-outlet` takes the beta contract (#288). It draws the dialogs opened from code and opens
  nothing itself, so it gains no open state and no overlay verbs.
  - **Parts.** `root` (the stack), and on each dialog `backdrop`, `panel`, `header`, `title`, `body`,
    `message` and `footer`, with the buttons and field each kind has: `close` (a dialog), `cancel`,
    `confirm` and `confirm-input` (a confirm), `ok` (an alert). A dialog's own state stays on it:
    `data-open` while it shows.
  - **Certified.** It has a manifest at last: a confirm and an alert opened from code, in every theme —
    geometry, axe, hostile CSS, the focus on the alert on top and its trap, and a visual baseline.

- `pdx-toast` takes the beta contract (#288). It holds the toasts of the global queue and opens
  nothing itself, so it gains no open state and no overlay verbs.
  - **A4.** A dismissed toast stays 300 ms to slide out; for those it is no longer a `status` (or an
    `alert`) and is `inert`, so a screen reader is not left with a live region holding a message that
    has gone, and its buttons are out of reach. Before, it kept its role and its text until it was
    removed.
  - **Parts.** `root` (the stack), and on each toast `toast`, `icon`, `title`, `message`, `action`,
    `close` and `progress`. A toast's own state stays on it: its type class, and `data-open` while it
    shows.

- **Breaking:** `pdx-tooltip` takes the beta contract (#288).
  - **`hide()` is `close()`**; `show()` and `toggle()` stay. `pdx migrate` rewrites `hide()` on a
    `:ref` bound on a `pdx-tooltip`, and flags it on a lookup.
  - **`open-change` `{ value }`** announces each show and hide, once. It is read-only: the parent
    never writes the tooltip's open state, so it is not a model.
  - **States and parts.** `open` is a custom state on the host, and so is the side the tooltip went
    to after flipping, `placed-top`, `placed-bottom`, `placed-left` or `placed-right`; the arrow is
    drawn from it. The floating element no longer carries `data-visible`, and the stylesheet no longer
    reads its `[data-placement]`. The parts are `root` (the element that is `role="tooltip"`) and
    `arrow`.

- **Breaking:** `pdx-menu` takes the beta contract (#288).
  - **`open` is a model.** Escape and a chosen entry close the menu itself and announce it with
    `open-change` `{ value }`, so `::open="x"` follows them. Before, they emitted `pdx-close` and the
    menu stayed open until its owner set `open` back. `pdx-close` is gone; `pdx migrate` turns
    `@pdx-close` on a `pdx-menu` into `@open-change`.
  - **`closeAll()` is `close()`**, and `show()` and `toggle()` are new; `closeSubmenu()` stays.
    `pdx migrate` rewrites `closeAll()` on a `:ref` bound on a `pdx-menu`, and flags it on a lookup.
  - **Focus.** A close while the focus is in the menu gives it back to the element that had it when the
    menu opened, not to `<body>`.
  - **States and parts.** `open` is a custom state on the host. The parts are `root` (the element that
    is `role="menu"`), `item`, `separator` and `label`.
  - `pdx-dropdown-menu`, which draws its list with a `pdx-menu`, closes on its `open-change`.

- **Breaking:** `pdx-command` takes the beta contract (#288).
  - **`open` is a model.** The palette writes it when it opens or closes itself — the hotkey, Escape,
    the backdrop, a chosen command — and announces it with `open-change` `{ value }`, so `::open="x"`
    follows it. Before, a palette bound with `:open` stayed open in the parent's state after Escape
    unless `@pdx-close` wrote it back. `pdx-open` and `pdx-close` are gone; `pdx migrate` turns them
    into `@open-change`.
  - **`openPalette()` and `closePalette()` are gone:** they were aliases of `show()` and `close()`,
    and `pdx migrate` rewrites them.
  - **States and parts.** `open` is a custom state on the host; the panel and backdrop no longer carry
    `data-open`. The parts are `root` (the panel), `backdrop`, `input`, `list`, `group`, `option`,
    `empty` and `footer`.
  - **Its status region is empty while the palette is closed**: it said «N commands available» to a
    page that showed no palette.

- **Breaking:** `pdx-popover` takes the beta contract (#288).
  - **`open` is a model.** The popover writes it when it opens or closes itself — its trigger, Escape,
    a click outside — and announces it with `open-change` `{ value }`, so `::open="x"` follows it.
    Setting it opens and closes the popover in every trigger mode; it was read in `trigger="manual"`
    alone, so an `open` attribute on a click popover now opens it.
  - **`hide()` is `close()`**, the overlay verb; `show()` and `toggle()` stay. `pdx migrate` rewrites
    `hide()` on a `:ref` bound on a `pdx-popover` of the same file, and flags it on a lookup.
  - **States and parts.** `open` is a custom state on the host; the panel is the `root` part.
  - **Focus.** Escape gives the focus back to the element that had it when the popover opened — a
    button with `command="--show"` that is not the trigger — and to the trigger otherwise. The same
    holds for every component on `usePopover`.

- **Breaking:** `pdx-bottom-sheet` takes the beta contract (#288).
  - **`open` is a model.** The sheet writes it when it closes itself — Escape, the ✕, the backdrop, a
    swipe down — and announces it with `open-change` `{ value }`, so `::open="x"` follows it.
    `pdx-close` is gone; `pdx migrate` turns `@pdx-close` on a `pdx-bottom-sheet` into
    `@open-change`.
  - **States and parts.** `open` and `dragging` are custom states on the host; the sheet and backdrop
    no longer carry `data-open` or `data-dragging`. The parts are `root` (the sheet), `backdrop`,
    `handle`, `header`, `close`, `body` and `footer`.
  - **`pdx-before-close` and `pdx-detent-change` are declared** and do not bubble.

- **Breaking:** `pdx-drawer` takes the beta contract (#288).
  - **`open` is a model.** The drawer writes it when it closes itself — Escape, the ✕, the backdrop, a
    swipe — and announces it with `open-change` `{ value }`, so `::open="x"` follows it. `pdx-close`
    is gone; `pdx migrate` turns `@pdx-close` on a `pdx-drawer` into `@open-change`.
  - **States and parts.** `open` and `loading` are custom states on the host; in place, the panel and
    backdrop no longer carry `data-open`. Moved under `<body>` because an ancestor traps fixed
    positioning, they still do while open: a host state cannot reach them there. The parts are `root`
    (the panel), `backdrop`, `header`, `close`, `body`, `footer` and `resize`.
  - **Busy while loading.** The panel is `aria-busy="true"` while `loading`, not the host (A4).
  - **`pdx-before-close` stays on the drawer**: it no longer bubbles, as no undeclared event does
    (#138).

- **Breaking:** `pdx-alert-dialog` takes the beta contract (#288).
  - **`open` is a model.** Confirm, Cancel and Escape (with `close-on-escape`) write it and announce
    `open-change` `{ value }`, so `::open="x"` follows them. `pdx-confirm` and `pdx-cancel` stay, and
    are declared.
  - **States and parts.** `open` and `loading` are custom states on the host; the backdrop no longer
    carries `data-open`. The parts are `root` (the panel), `backdrop`, `header`, `body`, `footer`,
    `cancel`, `confirm` and `confirm-input`.
  - **Fixed with it:** nothing said the dialog was busy while `loading`. The panel is now
    `aria-busy="true"` while `loading` (A4).

- **Breaking:** `pdx-dialog` takes the beta contract (#288).
  - **`open` is a model.** The dialog writes it when it closes itself — Escape, the backdrop, its close
    button — and announces it with `open-change` `{ value }`, so `::open="x"` follows it. `pdx-close`
    is gone; `pdx migrate` turns `@pdx-close` on a `pdx-dialog` into `@open-change`.
  - **States and parts.** `open`, `loading`, `scroll-top` and `scroll-bottom` are custom states on the
    host; the backdrop no longer carries `data-open`, nor the body `pdx-scroll-top` or
    `pdx-scroll-bottom`. The parts are `root` (the panel), `backdrop`, `header`, `close`, `body` and
    `footer`. The overlay outlet and native markup keep `[data-open]`.
  - **Busy while loading.** The panel is `aria-busy="true"` while `loading`, not the host (A4).
  - **`pdx-before-close` stays on the dialog**: it no longer bubbles, as no undeclared event does (#138).

- **Breaking:** `pdx-file-upload` takes the beta contract (#287).
  - **States and parts.** `disabled` and `dragover` are custom states on the host; the drop zone no
    longer carries the `disabled` or `dragover` class. The parts are `root` (the frame), `dropzone`,
    `list`, `file`, `remove` and `progress`.
  - **Busy while uploading.** The file list is `aria-busy="true"` while a file uploads (A4).
  - **Fixed with it:** inside a `pdx-form-field` the drop zone kept its own name, «Drop files here or
    click to browse», and no description: the field took the hidden file input for its control. The
    drop zone is now named by the label and described by the hint and the error (A1, A2).
  - Its form value was already right: one `File` entry per file under its name, and a reset empties
    it. A browser test now holds it, in one form with `pdx-transfer` and `pdx-calendar`.

- **Breaking:** `pdx-color-picker` takes the beta contract (#287).
  - **The popup is announced as an overlay's.** `open-change` with `{ value }`, once per change, and
    the host is in `:state(open)` while it is open. Inline, there is no popup to open.
  - **The overlay verbs.** `show()`, `close()` and `toggle()` drive the popup. `open()`, set on the
    element undeclared, is gone; `pdx migrate` rewrites it to `show()` on a `:ref` of the picker and
    flags it on a lookup.
  - **States and parts.** `disabled` and `readonly` are custom states on the host; the swatch no
    longer carries the `disabled` class. The parts are `root` (the swatch), `popup`, `area`, `hue`,
    `alpha`, `input`, `clear` and `preset`.
  - **Fixed with it:** inside a `pdx-form-field` the swatch kept its own name, «Pick color», and no
    description: the field took the hex field of the closed panel for its control. The swatch is now
    named by the label and described by the hint and the error (A1, A2).
- **Breaking:** `pdx-calendar` takes the beta contract (#287). It has no popup, so no
  `open-change`.
  - **It takes part in a form.** With a `name`, a form submits its value, a range or several dates
    one entry each, and a reset restores it. Without one it submits nothing, which is the calendar a
    `pdx-date-picker` draws.
  - **States and parts.** `disabled` is a custom state on the host; the frame no longer carries the
    `disabled` class. The parts are `root` (the frame, a `group`), `nav`, `prev`, `title`, `next`,
    `grid` and `cell`. Inside a date picker, the picker's own parts are its children: select them
    with `pdx-date-picker > [data-part="root"]`, as a bare descendant selector also finds the
    calendar's.
- **Breaking:** `pdx-time-picker` takes the beta contract (#287). It has no popup, so no
  `open-change`.
  - **States and parts.** `disabled` is a custom state on the host; the frame no longer carries the
    `disabled` class. `disabled` set after the mount now takes every segment out of the tab order;
    before, it was read once, when the segments were built. The parts are `root` (the frame, a
    `group`), `segment` (a `spinbutton`), `arrow` and `separator`.
- **Breaking:** `pdx-date-picker` takes the beta contract (#287), as `pdx-cascader` did.
  - **The panel is announced as an overlay's.** `open-change` with `{ value }` replaces `pdx-open` and
    `pdx-close`, once per change, and the host is in `:state(open)` while it is open. `pdx migrate`
    rewrites the listeners.
  - **The overlay verbs.** `show()`, `close()` and `toggle()` drive the panel. `openPopover()` and
    `closePopover()`, set on the element undeclared, are gone; `pdx migrate` rewrites the calls.
  - **States and parts.** `disabled` and `readonly` are custom states on the host; the trigger no
    longer carries their classes. `disabled` and `readonly` set after the mount now reach the trigger,
    which leaves the tab order, and the editable input. The parts are `root` (the trigger), `input`
    (`editable`), `clear`, `popup`, `preset` and `calendar`.
- **Breaking:** `pdx-transfer` takes the beta contract (#287).
  - **The model is the way.** `getValue()` and `setValue()` are gone: read and set `value`, the
    target values. `pdx migrate` rewrites `getValue()` on a `:ref` to `.value` and flags `setValue()`.
  - **States and parts.** `disabled` is a custom state on the host; the frame no longer carries the
    `disabled` class. The parts are `root` (the frame, a `group`), `panel`, `search`, `list`,
    `option` and `move`.
  - **Fixed with it:** inside a `pdx-form-field`, the transfer's two search filters were marked
    `aria-required` and `aria-invalid` with the field, though they filter and are not the value. The
    field leaves them alone now, as it does `pdx-json-editor`'s sub-fields; the group is named by the
    label and described by the hint and the error (A1, A2).
  - **Not done:** `size` sets a class no stylesheet reads, so it draws nothing today; it becomes a
    real sm/md/lg axis in #748.
- **Breaking:** `pdx-tree-select` takes the beta contract (#287), as `pdx-cascader` did.
  - **The panel is announced as an overlay's.** `open-change` with `{ value }` replaces `pdx-open` and
    `pdx-close`, once per change. `show()`, `close()` and `toggle()` replace the undeclared
    `openTreeSelect()` and `closeTreeSelect()`. `pdx migrate` rewrites the listeners and the calls.
  - **The model is the way.** `getValue()` and `setValue()` are gone: read and set `value`.
    `pdx migrate` rewrites `getValue()` on a `:ref` to `.value` and flags `setValue()`.
  - **States and parts.** `open`, `disabled` and `loading` (a branch being fetched) are custom states
    on the host; the trigger no longer carries `disabled`. The parts are `root`, `clear`, `popup`,
    `search`, `tree`, `node` and `toggle`.
  - **Fixed with it:** `disabled` set after the mount left the trigger in the tab order and
    enabled-looking. Both follow the prop now.
  - **A4.** While a branch is fetched the tree is `aria-busy`, beside the row. The rows already carry
    `aria-level`, `aria-setsize` and `aria-posinset` (A3), now held by a browser test.
- **Breaking:** `pdx-cascader` takes the beta contract (#287).
  - **The panel is announced as an overlay's.** `open-change` with `{ value }` replaces `pdx-open` and
    `pdx-close`, once per change: the clear button no longer announces a close of a panel that was not
    open. `show()`, `close()` and `toggle()` replace the undeclared `openCascader()` and
    `closeCascader()`. `pdx migrate` rewrites the listeners and the calls.
  - **The model is the way.** `getValue()` and `setValue()` are gone: read and set `value`.
    `pdx migrate` rewrites `getValue()` on a `:ref` to `.value` and flags `setValue()`.
  - **States and parts.** `open`, `disabled` and `loading` (a branch being fetched) are custom states
    on the host; the trigger no longer carries `disabled`, nor the chevron `open`. The parts are
    `root`, `clear`, `popup`, `search`, `list`, `option` and `spinner`.
  - **Fixed with it:** `disabled` set after the mount left the trigger looking and tabbing as enabled —
    its class and its `tabindex` were written once. Both follow the prop now.
  - **A4.** The list holding a branch being fetched is `aria-busy`, beside the option.
- **Breaking:** `pdx-autocomplete` takes the beta contract (#287).
  - **The popup is announced as an overlay's.** `open-change` with `{ value }`, once per change: a
    keystroke that keeps it open announces nothing. `show()` replaces `open()`; `close()` stays and
    `toggle()` is new. `pdx migrate` rewrites `ac.open()` on a `:ref` of the file and flags a call on
    a lookup of the tag (`autocomplete-open-show`, `autocomplete-open-unbound`).
  - **States and parts.** `open`, `invalid`, `success`, `warning`, `disabled`, `readonly` and
    `loading` are custom states on the host; the frame no longer carries `pdx-input-error`,
    `pdx-input-success`, `pdx-input-warning`, `disabled`, `readonly` or `focused`, nor the panel
    `open`. The parts are `root`, `input`, `clear`, `spinner`, `popup`, `list` and `option`.
  - **Fixed with it:** `error`, `success` and `warning` coloured nothing — no rule read the classes
    the frame carried. They draw from the custom states now, as `pdx-input`'s do.
  - **A-rules.** With `error` the combobox is `aria-invalid`; while loading the list is `aria-busy`;
    the options carry `aria-setsize` and `aria-posinset` among all the matches, `max-items` showing
    part of them.
- **Breaking:** `pdx-select` takes the beta contract (#287), the first of the pickers.
  - **The popup is announced as an overlay's.** `open-change` with `{ value }`, `true` on open and
    `false` on close, replaces `pdx-open` and `pdx-close`, and does not bubble. The popup is driven by
    `show()`, `close()` and `toggle()`, which replace `openSelect()`, `closeSelect()` and
    `toggleSelect()`. `pdx migrate` rewrites both (`open-change-event`, `select-overlay-verbs`).
  - **States and parts.** `open`, `invalid`, `success`, `warning`, `disabled`, `readonly`, `loading`
    and `multiple` are custom states on the host; the trigger no longer carries the `error`,
    `success`, `warning`, `disabled`, `readonly` and `multiple` classes, nor the panel `open` (native
    markup keeps them). The parts are `root` (the trigger), `search`, `tag`, `clear`, `spinner`,
    `popup`, `list` and `option`.
  - **A-rules.** With `error` the combobox is `aria-invalid`; while loading the list is `aria-busy`;
    the options of a virtualized list carry `aria-setsize` and `aria-posinset`, so a screen reader
    hears an option's place among all of them, not among those rendered.
- **Breaking:** `pdx-rating` takes the beta contract (#286).
  - **States and parts.** `disabled`, `readonly` and `focused` are custom states on the host; the frame
    no longer carries `pdx-rating-disabled`, `pdx-rating-readonly` or `pdx-rating-focused` (native
    markup keeps the first two). The frame is the `root` part, and each star a `star` part.
  - **A1/A2.** Inside a `pdx-form-field` its slider is named by the label, described by the hint and
    the error, and `aria-invalid` with it — the wiring `pdx-slider`'s thumbs got. A `slider` may not
    carry `aria-required`: the label's marker says it.
- **Breaking:** `pdx-slider` takes the beta contract (#286).
  - **States.** `disabled`, `invalid` and `dragging` are custom states on the host. The frame no longer
    carries `disabled`, `error` or `pdx-slider-dragging`; native markup keeps the first two.
  - **Parts.** `root`, `track`, `fill`, `thumb` and `mark`.
  - **Orientation.** A variant axis reflected on the host, where `slider.css` draws the column; the
    frame no longer carries `pdx-slider-vertical`, which native markup keeps.
  - **A2.** With `error`, every thumb is `aria-invalid`. Inside a `pdx-form-field`, the thumbs were
    named by the label and nothing more: they are now described by the hint and the error, and
    `aria-invalid` with it. A `slider` may not carry `aria-required`: the label's marker says it.
- **Breaking:** `pdx-segmented` takes the beta contract (#286).
  - **States and parts.** `disabled` is a custom state on the host. The frame is the `root` part, and
    each segment an `item` part.
  - **Orientation.** A variant axis reflected on the host, where `segmented.css` draws the column; the
    frame no longer carries `pdx-segmented-vertical`, which a native segmented control keeps.
  - **Fixed:** with no value chosen, every segment had `tabindex="-1"`, so Tab never reached the
    control; the first enabled segment now holds the tab stop. The arrows also started from the chosen
    segment rather than the focused one, so with nothing chosen ArrowRight went to the first segment.
    They now move on from the focus.
- **Breaking:** `pdx-button-group` loses its selection modes (#286, decision 51): selecting among
  buttons is `pdx-toggle-group`. `mode`, `value` and `pdx-change` are gone; the button group is the
  action group, `role="group"`, with no state on its buttons.
  - `pdx migrate` rewrites `<pdx-button-group mode="single|multiple">` whose children are plain
    buttons holding text to `<pdx-toggle-group type="…">` with `pdx-toggle` items. Each item keeps its
    `value` or takes its text as one. The group's `variant` stays when outline or ghost; any other is
    `solid`.
  - An inline `@pdx-change` handler becomes `@value-change`, its `detail` read as `detail.value`.
  - A group it cannot rewrite is flagged with the reason: an icon child, a binding on a button, a
    handler that is a reference, a bound mode or variant. In a `.pdx`, `mode` on the group is
    `PDX_REMOVED_FORM`. `mode="none"` is dropped.
  - A migrated single group differs in one way: a click on the checked toggle clears the value.
- `pdx-toggle-group type="single"` is an APG radio group (#286), the pattern `pdx-button-group`'s
  `mode="single"` has, so that mode can move here: the host is a `radiogroup` with
  `aria-orientation`, each toggle a `radio` with `aria-checked`. It has one tab stop, on the checked
  toggle or else the first enabled one, and the arrows select the toggle they reach and wrap at the
  ends. A click on the checked toggle still clears the value. `multiple` is unchanged: a `group` of
  `aria-pressed` buttons, each in the tab order, the arrows moving the focus only.
  - `pdx-toggle` gains `radio`, which the group sets on its toggles: the button is a `radio` with
    `aria-checked` instead of `aria-pressed`. The pressed look follows either attribute.
  - Inside a `pdx-form-field`, a single group takes `aria-required` and `aria-invalid` itself, as
    `pdx-radio-group` does.
- **Breaking:** `pdx-toggle-group` takes the beta contract (#286).
  - **Model.** `value` is a model, announced with `value-change` and `{ value }`: `::value` binds it
    both ways. The group no longer emits `pdx-change` or `valuechange`; a listener on one is
    `PDX_REMOVED_FORM`, and `pdx migrate` rewrites an inline handler (`detail.values` becomes
    `$event.detail.value.split(',').filter(Boolean)`).
  - **Form.** It is form-associated: a form submits one entry per pressed toggle under its `name`,
    and `form.reset()` restores the value it mounted with. It was outside the form.
  - **Host.** The element is the group: `role="group"`, `aria-label` and `aria-disabled` are host
    bindings, the `pdx-toggle-group` class is on the host, and the inner `<div>` is gone. It no longer
    carries `aria-orientation`, which a `group` may not.
  - **States and orientation.** `disabled` is a custom state; `orientation` is a variant axis
    reflected on the host, where `toggle.css` draws the column; the `pdx-toggle-group-vertical` class
    is gone.
  - **Fixed:** a vertical group squared its inner corners only in part: the first toggle kept its
    bottom-left corner rounded and the last its top-right, from the row's rules.
- **Breaking:** `pdx-toggle` takes the beta contract (#286).
  - **States.** `pressed` and `disabled` are custom states on the host.
  - **Variant.** `variant` (outline, ghost, solid) is a variant axis reflected on the host, where
    `toggle.css` draws it; the button no longer carries `pdx-outline`, `pdx-ghost`, `pdx-solid` or
    `pdx-toggle-on`. The pressed look keys by the button's `aria-pressed`, on a native
    `.pdx-toggle-btn` too.
  - **Parts.** The native button is `root`.
  - **In a form field.** `pdx-form-field` names the button with its label and describes it with its
    hint and error: before, the toggle had no control the field could find.
  - **Form value.** Unchanged and now measured: the element's `value` (or `on`) while pressed, no
    entry otherwise.
- **Breaking:** `pdx-radio-group` and `pdx-checkbox-group` take the beta contract (#286).
  - **States.** `invalid` and `disabled` are custom states on the host.
  - **Orientation.** A variant axis reflected on the host, `[orientation]`, where `forms.css` draws
    the row; the host's `horizontal` class is gone.
  - **Host.** `role`, `aria-disabled` and the radio group's `aria-orientation` are host bindings. The
    checkbox group carries no `aria-orientation`: a `group` may not.
- **Breaking:** `pdx-checkbox`, `pdx-radio` and `pdx-switch` take the beta contract (#286).
  - **States.** `checked`, `invalid` and `disabled` are custom states on the host, with
    `indeterminate` on the checkbox and `loading` on the switch. The controls no longer carry
    `pdx-checkbox-error`, `pdx-radio-error`, `pdx-toggle-error` or `pdx-toggle-loading`, nor their
    wrappers `disabled`.
  - **Parts.** `root` stays the native control (the size variants key by it, #664); `label` and
    `description` join it.
  - **pdx-switch's A-rules.** With `error` it is `aria-invalid`, and while `loading` it is
    `aria-busy`: neither was marked before.
  - **Form value.** Unchanged and now measured: the element's `value` (or `on`) when checked, no
    entry otherwise. `name` is a host binding on all three.
- `pdx-json-editor` has a certification manifest and a showcase page (#286): its contract,
  axe, hostile CSS and keyboard in all 13 themes, and visual baselines of the editor and of its
  open sub-modal. The site's gallery is ported from the showcase page, like the others; the page
  written for the site is gone.
- `pdx-json-editor` takes the beta contract (#286): its host is a `role="group"` named by its
  schema's `label`; its parts are `entry` (a scalar field), `branch` (an object or list of objects)
  and `dialog` (the sub-modal a branch opens).
- **`pdx-form-field` around a json editor** (#286): it took the editor's first sub-field as its
  control, so the field's label named that one sub-field and its error described it alone; and it
  passed `error` to every `pdx-input` inside, so every sub-field turned red. The editor's group is the
  control now, named by the label and described by the hint and the error; its sub-fields keep their
  own names and are neither required nor in error. `disabled` still reaches them.
- **Breaking:** `pdx-rich-text` takes `pdx-input`'s contract (#286).
  - **Events.** `pdx-focus`, `pdx-blur` and `pdx-ready` are declared and no longer bubble (#138): a
    listener goes on the element.
  - **States.** `readonly` is a custom state on the host; the editing area no longer carries
    `pdx-rt-readonly`, and is `aria-readonly` while read-only.
  - **Parts.** `toolbar`, `field` (the frame around the text) and `input` (the editing area).
- **`pdx-form-field` wires a contenteditable textbox** (#286): `pdx-rich-text`'s editing area was no
  control the field knew, and got neither the label nor the error. It is now named by the label and
  takes `aria-required`, `aria-invalid` and the description; a task list's checkbox inside it is
  content, not the field's control.
- **Breaking:** `pdx-inline-edit` takes `pdx-input`'s contract (#286).
  - **States.** `disabled`, `readonly` and `editing` are custom states on the host; its root no
    longer carries them as classes.
  - **Parts.** `root`, `display` (the value at rest, `role="button"`), `editor`, `save`, `cancel`.
  - **Methods and events.** `startEdit()`, `confirmEdit()` and `cancelEdit()` are exposed through
    the declaration, no longer assigned to the element by hand; `focus()` and `blur()` join them.
    `pdx-cancel` is declared. `name` is a host binding.
- **`pdx-form-field` wires an inline edit at rest** (#286). Its display, a `role="button"`, was no
  control the field knew: it got neither the label nor the error. It is now named by the label and
  its value and described by the hint and the error; while the editor is open, the editor's text box
  takes the field's usual wiring.
- **Breaking:** `pdx-tag-input` takes `pdx-input`'s contract (#286).
  - **States.** `invalid`, `success`, `warning`, `disabled`, `readonly` and `loading` are custom
    states on the host; its frame no longer carries them as classes.
  - **Parts.** `root` (the frame, `role="group"`), `input` (the text box), `tag` and `remove`.
  - **A2 and A4.** With `error` the text box is `aria-invalid`; while `loading` the group is
    `aria-busy`, no longer the host.
  - **Host.** `name` is a host binding (#133).
- `pdx-mention` takes the same contract (#286): custom states `disabled` and `readonly`; parts
  `root`, `input` (the textarea), `list` and `option`; `pdx-select` declared; `focus()` and `blur()`
  exposed; `name` a host binding.
  - **Fixed:** `disabled` or `readonly` set after mount now reach the textarea. They were read once,
    when it was built, so a field disabled later stayed editable.
- **Breaking:** `pdx-otp-input` takes `pdx-input`'s contract (#286).
  - **States.** `invalid` and `disabled` are custom states on the host; its group no longer carries
    `error` or `disabled`.
  - **Parts.** `root` (the cells' group), `cell` and `separator`.
  - **A2.** With `error`, each cell is `aria-invalid`: the group's role may not carry it.
  - **Events.** `pdx-complete` is declared, with `detail: { value }`.
- **`pdx-form-field` wires a group control** (#286). Around a `role="group"` or `role="radiogroup"`
  (`pdx-otp-input`, `pdx-radio-group`, a time picker's segments, …) it now points the group's
  `aria-describedby` at the hint and the error. The error's `aria-invalid` goes on a radiogroup
  itself; in a `group`, whose role may carry neither, the text boxes inside take `aria-invalid` and
  `aria-required`. It marked none of them before.
- **Breaking:** `pdx-number-input` takes `pdx-input`'s contract (#286).
  - **States.** They are custom states on the host: `invalid`, `disabled`, `loading`, and with
    `color-by-sign` `negative` and `positive`. Its group and field no longer carry `disabled`,
    `error`, `pdx-number-negative` or `pdx-number-positive`.
  - **Parts.** `root` (the group), `field` (the frame around the text), `input`, `decrement`,
    `increment` and `sign`.
  - **Disabled is drawn.** A disabled number input is now dimmed like the other fields. The class
    used to sit on the group, where no rule drew it.
  - **Busy.** While `loading`, the textbox is `aria-busy`, not the host.
  - **The design CSS** reaches a frame that is the `field` part inside the `root`. This is the
    pickers' structure too.
- **Breaking:** `pdx-textarea`, `pdx-password-input`, `pdx-search-input` and `pdx-masked-input` take
  `pdx-input`'s contract (#286). Their states are custom states on the host, and their frames no
  longer carry state classes:
  - textarea: `invalid`, `success`, `warning`, `disabled`, `readonly`, `loading`, `over-limit`;
  - password: `invalid`, `disabled`, `loading`;
  - search: `disabled`, `loading`;
  - masked: `invalid`, which is also set when a complete date or time is out of range, and `disabled`.

  Their pieces are named parts: `root`, `input`, and the textarea's `footer`, `count`, `word-count`,
  the password's `toggle`, `strength`, the search's `prefix`, `spinner`, `clear`, `shortcut`. While
  `loading`, the textarea and the password input mark their textbox `aria-busy` rather than the host;
  the search input marks its searchbox, which nothing marked before. The over-limit colour reaches
  the character count by its part, so a textarea's word count is never coloured.
- **Breaking:** `pdx-input` shows its states as custom states on the host (#286): `:state(invalid)`,
  `success`, `warning`, `disabled`, `readonly`, `loading` and `over-limit`. Its frame no longer carries
  the `error`, `success`, `warning`, `disabled` and `readonly` classes, nor its count `over`. A
  stylesheet that selected them inside the component selects the state and the part instead,
  `pdx-input:state(invalid) [data-part="root"]`. Its parts are `root`, `input`, `prefix`, `suffix`,
  `clear`, `spinner` and `count`. A native `.pdx-input-wrap` keeps the classes. While `loading`, the
  textbox is `aria-busy`. The frame's state colours read `--pdx-input-border-color-invalid`,
  `-success` and `-warning`, which default to the semantic colours.
- **Breaking:** `pdx-pin-input` is removed (#286): a masked PIN is `<pdx-otp-input mask>`. With `mask`,
  the otp-input takes the two defaults the pin-input added: `autocomplete="off"`, and the group name
  «PIN», the new component string `otp-input.maskedLabel` (the `pin-input` strings are gone). Without
  `mask` nothing changes. `pdx migrate` rewrites `<pdx-pin-input>` to `<pdx-otp-input mask>` with
  `length="4"` where none was written (pin-input had 4 cells, otp-input has 6), and flags an override of
  the `pin-input` strings and an existing `<pdx-otp-input mask>` that leaves its label or autocomplete to
  the new defaults. The `@pdxui/ui/pin-input` subpath is gone.
- **Breaking:** `pdx-dialog` and `pdx-sidebar` declare their axes (#633), reflected on the host with
  their defaults, and drawn by `@variant` rules.
  - `pdx-dialog`: `size` (sm, md, lg, xl, full). Its panel, the root part, no longer carries
    `.pdx-dialog-{size}`; the class stays for pdx-alert-dialog, the overlay outlet and native markup.
  - `pdx-sidebar`: `position` (left, right). The host no longer carries `.pdx-sidebar-right`, and the
    class is gone from the CSS: nothing used it on native markup.
  - These keep their props: `pdx-drawer`'s `position`, `size` and `mode`, drawn on its panel, which
    an overlay drawer moves to `<body>` where no host rule reaches it, and whose `size` also takes
    any CSS width; and `pdx-edit-drawer`'s `position` and `size`, passed on to its drawer.
- **Breaking:** the surfaces, navigation and display components declare their axes (#632), reflected
  on the host with their defaults, and drawn by `@variant` rules; where native markup has a class for
  the same look, the rule compiles to it too.
  - `pdx-card`: `variant` (default, outline, elevated, flat). Its root no longer carries
    `.pdx-card-{variant}`; it is `data-part="root"`.
  - `pdx-fieldset`: `variant` (bordered, filled, plain) and `size` (sm, md, lg). Its fieldset no
    longer carries `.pdx-fieldset-{variant}` or `.pdx-fieldset-{size}`.
  - `pdx-tabs`: `variant` (line, card, pills). The host no longer carries `.pdx-tabs-card` or
    `.pdx-tabs-pills`, and those classes are gone from the CSS: nothing used them on native markup.
    `[pdx-tab-style="pill"]`, the theme's pill mode, is unchanged. With the class gone, the design
    reset no longer reaches into a card or pills tabs' panels, as it never did for line tabs.
  - `pdx-description-list`: `size` (sm, md, lg). Its list no longer carries `.pdx-dl-{size}`.
  - `pdx-statistic`: `size` (sm, md, lg). The host no longer carries `.pdx-statistic-sm`/`-lg`, and
    those classes are gone from the CSS.
  - `pdx-wizard`: `size` (md, sm). Its stepper, its root part, no longer carries `.pdx-stepper-sm`;
    a native stepper keeps it.
  - `pdx-nav-menu`: `size` (md, sm), `indicator` (fill, border), `chevron` (start, end) and
    `actions` (inline, overlay). The host no longer carries `.pdx-nav-{look}-{value}`, and those
    classes are gone from the CSS.
  - `pdx-kbd`: `size` (sm, md, lg). Its combo no longer carries `.pdx-kbd-{size}`; a native key keeps it.
  - `pdx-avatar-group`: `size` (xs, sm, md, lg, xl), still passed to every avatar. Its overflow badge
    no longer carries `.pdx-avatar-size-{size}`, and those classes are gone from the CSS.
  - These keep their props, since the CSS does not draw them: `pdx-divider`'s `variant` and
    `pdx-icon`'s and `pdx-avatar`'s `size` and `shape`, all inline styles (`pdx-icon` also takes a
    number of pixels).
- **Breaking:** `pdx-badge`, `pdx-banner`, `pdx-progress` and `pdx-toast` declare their axes (#631),
  reflected on the host with their defaults, and drawn by `@variant` rules that also compile to the
  native classes.
  - `pdx-badge`: `variant` (primary, secondary, success, danger, warning, info, muted, outline, and
    outline with a colour), `size` (sm, md, lg) and `shape` (pill, square). Its counter no longer
    carries `.pdx-badge-{variant}`, `.pdx-badge-{size}` or `.pdx-badge-square`, nor its dot
    `.pdx-dot-{variant}`; the element is `data-part="root"`. A native dot keeps its `.pdx-dot-{variant}`.
  - `pdx-banner`: `variant` (info, success, warning, danger, and error, danger's other name). Its root
    no longer carries `.pdx-banner-{variant}`.
  - `pdx-progress`: `size` (sm, md, lg). Its track and its ring no longer carry `.pdx-progress-{size}`.
  - `pdx-toast`: `position` (top-right, top-left, bottom-right, bottom-left, top-center, bottom-center).
    Its container no longer carries the `position` attribute; it is `data-part="root"`. A native
    `.pdx-toast-container` keeps its `position` attribute.
  - These keep their props, since they only pass them on or choose markup: `pdx-progress`'s `variant`,
    set as an attribute on its bar and ring, which the stylesheet draws; `pdx-alert-dialog`'s
    `variant`, which picks its confirm button's class; and `pdx-spinner`'s and `pdx-block-ui`'s
    `variant`, and `pdx-spinner`'s `size`, an inline pixel size.
- **Breaking:** `pdx-chip` and `pdx-fab` declare their axes (#630), reflected on the host with their
  defaults, and drawn by `@variant` rules that also compile to the native classes.
  - `pdx-chip`: `variant` — outline (the default, the base look), primary, success, danger, warning,
    info, tonal, tonal-primary, tonal-success, tonal-danger, tonal-warning — and `size` (sm, md, lg).
    Its pill no longer carries `.pdx-chip-{variant}` or `.pdx-chip-{size}`; it is `data-part="root"`:
    `pdx-chip[variant="danger"] > [data-part="root"]`.
  - `pdx-fab`: `variant` (primary, secondary, danger), `size` (sm, md, lg) and `position` (bottom-right,
    bottom-left, top-right, top-left). Its button no longer carries `.pdx-fab-{variant}` or
    `.pdx-fab-{size}`; it is `data-part="root"`. The host no longer carries `.pdx-fab-{position}`: the
    `position` attribute places it, `pdx-fab[position="top-left"]`.
  - `pdx-button-group`, `pdx-toggle`, `pdx-split-button` and `pdx-dropdown-menu` keep `variant` and
    `size` as plain props: they only forward them to a `pdx-button` or to a native button, which draw
    them.
- **Breaking:** the choice controls declare `size` as a variant axis, sm, md and lg, and `pdx-slider`
  its `color`, primary, success and warning (#629). Each is reflected on the host, the default
  included, and drawn by `@variant` rules that also compile to the native classes on the element
  alone, so `<input type="checkbox" class="pdx-checkbox pdx-checkbox-sm">` is sized as before. CSS that
  reached a control through the class it put on its own elements must target the host instead:
  - `pdx-checkbox`, `pdx-radio` and `pdx-switch` no longer put `.pdx-checkbox-{size}`,
    `.pdx-radio-{size}` and `.pdx-toggle-{size}` on their input, which carries `data-part="root"`:
    `pdx-checkbox[size="sm"] > label > [data-part="root"]`.
  - `pdx-segmented`, `pdx-slider` and `pdx-rating` no longer put `.pdx-segmented-{size}`,
    `.pdx-slider-{size}` and `.pdx-rating-{size}` on their root, nor `pdx-slider` `.pdx-slider-{color}`:
    `pdx-slider[color="success"] > [data-part="root"] .pdx-slider-fill`.
  - `pdx-checkbox-group` and `pdx-radio-group` keep `size` as a plain prop: they pass it to their
    children, which carry the axis. `pdx-rating`'s `color` stays a plain prop: it takes any colour.
- **Breaking:** the pickers declare `size` as a variant axis (#628), as the text fields do (below). It
  is reflected on the host, `md` included, and drawn by `@variant` rules that also compile to the
  native classes, so native markup is styled as before. CSS that reached a picker through the class
  it put on its own elements must target the host's `size` instead:
  - `pdx-select`, `pdx-autocomplete`, `pdx-cascader`, `pdx-tree-select` and `pdx-date-picker` no
    longer put `.pdx-input-{size}` on their trigger, which carries `data-part="root"` and shares the
    text fields' size rules: `pdx-select[size="sm"] > [data-part="root"]`.
  - `pdx-time-picker` no longer puts `.pdx-time-picker-{size}` on its fields' group, `pdx-color-picker`
    `.pdx-color-swatch-{size}` on its swatch, and `pdx-file-upload` `.pdx-file-upload-{size}` on its
    root: each is `data-part="root"`, and the sizes are sm, md and lg. pdx-time-picker now follows a
    size set after it is drawn; it read it once.
  - `pdx-transfer` keeps `size` as a plain prop: its `.pdx-transfer-{size}` class was drawn by no rule.
- **Breaking:** the text fields declare `size` as a variant axis (#627). It is reflected on the host,
  `md` included (`<pdx-input size="md">`), and drawn by `@variant` rules in `@pdxui/design` keyed on it,
  which also compile to the native classes, so `<input class="pdx-input pdx-input-sm">` is styled as
  before. A size outside the axis reflects `md`. CSS that reached a component through the class it put
  on its own elements must target the host's `size` instead:
  - `pdx-input`, `pdx-password-input`, `pdx-search-input`, `pdx-textarea`, `pdx-masked-input`,
    `pdx-tag-input` and `pdx-number-input` no longer put `.pdx-input-{size}` on their frame. The frame
    carries `data-part="root"`: `pdx-input[size="sm"] > [data-part="root"]`. pdx-number-input's inner
    field is `data-part="field"`.
  - `pdx-otp-input` no longer puts `.pdx-otp-{size}` on its cells' wrapper:
    `pdx-otp-input[size="sm"] > [data-part="root"] .pdx-otp-cell`.
  - `pdx-label` and `pdx-form-field` no longer put `.pdx-field-label-{size}` on their label:
    `pdx-label[size="sm"] > [data-part="root"]`, `pdx-form-field[size="sm"] > [data-part="root"] > .pdx-field-label`.
  - `pdx-form-field` passes a size other than `md` on to its controls, as it passed any size it was
    given; its reflected default is not passed on.
  - `pdx-input-group`, `pdx-pin-input` and `pdx-inline-edit` keep `size` as a plain prop. They pass
    it on to their children and draw no size of their own.
- **Breaking:** in a form section, a control is no longer wired to the form above by its `name`, nor a
  `<pdx-form-field>` by its `name` (#613). A section is a component that declares
  `@form x: Values from parent;` or calls `useForm()` / `tryUseForm()`. A named control with no binding
  there is `PDX_REMOVED_FORM`, as inside `<pdx-form :form>` since #128.
  - `pdx migrate` (`form-name-binding`) rewrites it to the declared form, `::<model>="x.email"` and
    `:field="x.email"`. A section that only calls `useForm()` / `tryUseForm()` names no values type,
    so it is flagged: declare `@form x: Values from parent;` and bind to it.
  - `pdx-form` no longer pushes its values into the controls it finds by `name`. A control shows its
    field through its binding, so `setValues()` and `reset()` reach every bound control.
  - With the wiring gone, `registerCompilerFormControl()` is gone from `@pdxui/compiler`, and so are
    `pdx({ formControls })` and `compile()`'s `modelEventOf` option. `formControls` had stopped
    reaching the compiler: it registered into a registry nothing read.
  - The showcase's intake window, details and billing steps and its employee identity group are
    migrated. The refused-on-another-tab count reads each field's name from its control.
- **Breaking:** `pdx-button` no longer puts its variant class on its inner `<button>` (#512). The
  variant is the host's attribute, `<pdx-button variant="ghost">`, and the design system styles it
  through `@variant pdx-button` rules; the inner `<button>` carries `data-part="root"`, its base class
  `pdx-button`, the same for every variant, and its state classes, `pdx-loading` and `pdx-pressed`. CSS that styled a `pdx-button` through
  `.pdx-primary` and friends on its inner button must target the host instead:
  `pdx-button[variant="primary"] > [data-part="root"]`. A native `<button class="pdx-primary">`
  is styled as before.
- **Breaking:** what a native `<form>` receives from some value components (#135).
  - **Lists:** `pdx-tag-input` and `pdx-checkbox-group` submit one entry per item under their `name`,
    as a native multi-select does, instead of one entry holding the JSON array. A range `pdx-slider`
    submits two entries, the low and the high, instead of `"20,80"`.
  - **Empty fields:** an empty `pdx-otp-input`, `pdx-pin-input`, `pdx-masked-input` or
    `pdx-color-picker` submits an empty entry, as a native text input does, instead of none.
  - **Autocomplete:** a picked `pdx-autocomplete` suggestion submits its value, the code its model
    holds, instead of the label shown. Free text is submitted as typed, as before.
  - **More lists:** a multiple `pdx-select`, a multiple `pdx-tree-select`, `pdx-transfer`, a range
    `pdx-date-picker` and a `pdx-cascader` path submit one entry per item instead of a comma-joined,
    JSON or `start/end` entry.
  - **Inline edit:** `pdx-inline-edit` submits text and numbers as they are and a boolean as
    `true`/`false`, with JSON only for an object, instead of JSON for every value (`"\"Jane\""`). With
    no value it submits nothing, instead of an empty entry.
  - **Documents and files:** `pdx-rich-text` (a JSON document as JSON) and `pdx-json-editor` submit
    under their `name`. An empty `pdx-file-upload` submits what an empty native file input does: one
    file with no name.
- **Breaking:** inside `<pdx-form :form="f">`, a control is no longer wired to its field by its `name`,
  nor a `<pdx-form-field>` by its `name`: each is `PDX_REMOVED_FORM`. A control binds through its
  model, `::value="f.email"`, and a form field names its field, `:field="f.email"`. `pdx migrate`
  (`form-name-binding`) writes both, the control's model from its manifest, and keeps the control's
  `name` as the full path inside a `<pdx-field-group>`; a control with no manifest entry or with
  several models (`pdx-checkbox`: `checked`, `indeterminate`) is flagged. A form section follows in
  #613, below. The showcase's and the demo pages' forms are migrated. (#128)
- **Breaking:** a form's fields are its members: `f.email`, a nested one `f['customer.name']`, beside
  `f.valid()` and `f.reset()`. `f.fields` is gone; `f.fields.x` in a `.pdx` is `PDX_REMOVED_FORM`, and
  `pdx migrate` rewrites it to `f.x` in `.pdx` and `.ts` files, for the names a file declares as a form.
  - A field named like a member of the form — `valid`, `errors`, `reset`, `dirty`, `state`, `touched`,
    `getValues`, `handleSubmit`, `array` and the others — is `PDX_FORM_FIELD_RESERVED` on an inline
    `@form`, and `createForm` throws with that code for any form. `pdx migrate` flags it: the field's
    name is also the server's, so the rename is the author's.
  - A name known only at run time is read with `formField(form, name)`, which returns the field or
    `undefined` and never a member; `formFieldNames(form)` lists the fields. Both are exported from
    `@pdxui/core`. A form typed by a record types no field members: it reads them this way. (#128)
- **Breaking:** `pdx-relative-time`'s wording length is `format-style` (`formatStyle`), no longer
  `style`. A prop named `style` replaced the element's own `style`, so `el.style.color = …` threw.
  `pdx migrate` rewrites `style="long"`, `"short"` and `"narrow"` on the tag; any other `style` is an
  inline style and is left. (#545)
- One reading rule for declarations: any of them may span lines when it opens a balanced `{ … }` or
  `( … )` on its first line. `@prop size: {`, a `@slot` signature, `@fetch`'s and `@loader`'s options,
  `@title $t(…)` and a `@snippet`'s parameters were misread when wrapped; they compile as their
  one-line form. A body (`@raw`, `@action`, `@snippet`) keeps its lines. (#524)
- A design stylesheet that reads another component's token, as the first argument of a `var()`, fails
  `pnpm lint`. What components shared is now global: `--pdx-control-min-height` and
  `--pdx-control-radius`, read with the old token as the fallback alias, so a theme that sets
  `--pdx-button-min-height`, `--pdx-input-min-height` or `--pdx-button-radius` still applies.
  `pdx-input`'s manifest no longer lists `--pdx-input-height`, which nothing declared. (#514)
- A `<style scoped>` block of a component whose template writes nothing inside a component's tag
  compiles, on `baseline-2026`, to the donut scope's single-root form: `@scope ([data-pdx-H]) to (…)`,
  each selector `:scope S` alone, same specificity. The showcase's CSS falls 63.0 → 62.3 KB gzip. (#511)
- A level whose own params are unchanged but whose query changed runs its loader again: the query is
  part of what a loader is called with, and two queries are two results. (#148)
- The router keeps loader results in core's cache, which is now part of every routed app's entry:
  about 1.5 KB gzip, measured on the showcase (41.1 → 42.6 KB). (#148)
- A route loader that fails no longer mounts its page as if nothing had happened: the level renders
  its error page, with a **Try again** button that runs the loader again, and the levels above it stay.
  `currentNavError()` is `'500'` there, at `currentNavErrorDepth()`; a registered error page for
  `'500'` replaces the default one. The router's strings gain `loaderFailed` and `retry`. (#147)
- `@loader` names what it loads: `@loader user: loadUser;` declares `user`, a source with the async
  vocabulary read from the router's state of the page's pattern — `user.data()`, `user.state()`,
  `user.error()`, `user.pending()`, and `@await (user as u)` reads it. In the editor `user.data()` is
  typed by what the function returns. `loaderSource(pattern)` and the `LoaderSource` type are exported
  from `@pdxui/router`.
  - The anonymous `@loader loadUser;` is `PDX_REMOVED_FORM`, and so are `currentLoaderData()` and
    `currentLoaderState()`, which leave `@pdxui/router`. `pdx migrate` names the loader after its
    function, `@loader loadUser: loadUser;`, rewrites the page's readers to `loadUser.data()` and
    `loadUser.state()`, and flags them on a page with no loader. It flags a loader that reads
    `location` or `currentParams()`: the router hands it its params. (#506)
- **Breaking:** `::x` on a component listens to its model's event only. The alpha listening to
  `pdx-input` and `pdx-change` is gone: every value component of the library declares its model, the
  last one, `pdx-pin-input`, with this change (`value-change`; it no longer emits `pdx-input`).
  - On a library component's prop that is not a model, `::x` is now `PDX_TWO_WAY_NOT_MODEL`, as on a
    project's component: `::page` on `pdx-pagination` was one-way in all but name.
  - An element whose class is defined after the binding — a component loaded later — is listened to
    once it is defined; it bound one way.
  - The form binding, compiled without the library's manifest, binds a control by the beta convention,
    `value-change` and `detail.value`, not `pdx-change`. (#125)
- The pickers declare their value as a model, announced with `value-change` and `{ value }`:
  `pdx-select`, `pdx-autocomplete`, `pdx-cascader`, `pdx-tree-select`, `pdx-transfer`, `pdx-tag-input`,
  `pdx-mention`, `pdx-date-picker`, `pdx-time-picker`, `pdx-calendar` and `pdx-color-picker`. `::value`
  binds each both ways, and a form binds each to its model.
  - The value is the mode's whole value: a multiple select's array of values, the cascader's path,
    `[start, end]` for a range or a week of the calendar and the date picker, and in `datetime` mode the
    date and its time, `2026-03-14T09:30` — so changing the time alone is a change of the value.
  - **Breaking:** they no longer emit `pdx-change`, `pdx-input` or `change`. A listener on one is
    `PDX_REMOVED_FORM`, and `pdx migrate` rewrites an inline handler through each component's mapping:
    the parts that are not the value are read from the element — `selectedItem`, `getLabels()`,
    `getLabel()`, `getRange()`, `getTime()`, `getQuarter()`, `getHex()`, `getChanges()` and the rest.
  - `pdx-autocomplete`'s value is the committed value — the picked suggestion's value field, or free
    text confirmed — not the text typed: `el.value` is the code, `getText()` the label shown and
    `getSelectedItem()` the suggestion. The text typed is a declared event, `query-change`, and
    `pdx-tag-input`'s draft is `draft-change`; `pdx migrate` rewrites `@pdx-input` on them to those
    (`alphaRename` in the manifest, `@alpharename` on the JSDoc).
  - `pdx-color-picker` and `pdx-mention` commit with a native `change` bubbling to the host, as the text
    fields do: on the hex field's or the textarea's own, and dispatched when a drag ends, a preset or a
    mention is picked.
  - At its `min` or `max`, `pdx-time-picker` announces nothing: the step comes back to the value it
    holds.
  - `pdx-json-editor` no longer drops, after its first edit, a sub-modal's apply, a removed row, or now
    a select or tag input inside it: the rebuild guard marked the build stale when the editor's own
    write re-ran its track. (#481)
- The text fields declare their value as a model, announced live with `value-change` and `{ value }`:
  `pdx-input`, `pdx-textarea`, `pdx-number-input` (`number | null`), `pdx-password-input`,
  `pdx-search-input`, `pdx-masked-input` (the unmasked value) and `pdx-otp-input`. `::value` binds each
  both ways, and a form binds each to its model.
  - They no longer emit `pdx-input` or `pdx-change`. The commit, on blur or Enter, is the inner input's
    native `change`, which bubbles to the host: `@change` saves on commit and reads
    `$event.currentTarget.value`. A stepper of `pdx-number-input` and the clear buttons dispatch that
    `change` themselves.
  - `pdx migrate` rewrites `@pdx-input` to `@value-change` and `@pdx-change` to `@change`, so a commit
    handler stays a commit handler, and `detail.value` reads the element's `value`. The manifest
    records the commit event as `alphaCommit` (`@alphacommit` on the JSDoc).
  - `pdx-masked-input`'s alpha `detail.formatted` and `detail.valid` are its methods `getFormatted()`
    and `isValid()`, and `pdx migrate` rewrites them so.
  - `::value.lazy` on a component's model writes on that native `change`, not on the model's event.
  - `pdx-search-input` keeps `pdx-search` and `pdx-clear`, `pdx-otp-input` keeps `pdx-complete`, and
    `pdx-pin-input` still announces `pdx-input`.
  - A library control created before its class is defined — `pdx-field-list` creates its controls
    without importing them — is wired to its model's event once the class is defined; it was wired to
    the alpha one.
  - In the editor and `pdx check --types`, a handler's `$event.currentTarget` on a component is that
    component's element, with the props, models and methods its manifest lists, so
    `@change="e => save(e.currentTarget.value)"` is checked. `pdx check --types` types the project's
    components as the editor does; it typed none. (#479)
- The editors and the upload declare their value as a model, announced with `value-change` and
  `{ value }`: `pdx-rich-text`, `pdx-json-editor`, `pdx-inline-edit`, and `pdx-file-upload`, whose
  value is the `File[]` it holds. `::value` binds each both ways — on `pdx-file-upload` for the first
  time: it had no `value`.
  - They no longer emit `pdx-change`. A listener on it is `PDX_REMOVED_FORM`, and `pdx migrate`
    rewrites an inline handler: `detail.doc`, `detail.html` and `detail.text` of the rich text are
    `detail.value`, and its `detail.wordCount` is `getWordCount()`. The rich text's event no longer
    bubbles.
  - `getFormControlConfig()` describes the choice controls (#480) and `pdx-inline-edit` by their
    model's event, not the alpha one. (#482)
- The choice controls declare their value as a model and announce it with the model's event, whose
  detail is `{ value }`: `checked-change` on `pdx-checkbox`, `pdx-switch` and `pdx-radio`,
  `pressed-change` on `pdx-toggle`, `value-change` on `pdx-radio-group`, `pdx-checkbox-group`,
  `pdx-segmented`, `pdx-rating` and `pdx-slider`. `::checked`, `::pressed` and `::value` bind them both
  ways, and a form binds each to its model.
  - They no longer emit `pdx-change`, `change`, `pdx-pressed-change` or `pressedchange`. A listener on
    one is `PDX_REMOVED_FORM`, and `pdx migrate` rewrites an inline handler — `e.detail.checked` on a
    checkbox becomes `e.detail.value`, its `value` and `indeterminate` the element's — and lists a
    handler it cannot. `@change` is flagged, not rewritten: a native `change` from the inner input
    still reaches the host.
  - `pdx-checkbox` also has `indeterminate` as a model, `indeterminate-change`, so a tristate's step
    from indeterminate to unchecked is announced.
  - `pdx-checkbox-group`'s value is the comma-separated selection; `values` is `value.split(',')`.
  - `pdx-slider` keeps `pdx-change-end` at the end of a drag. (#480)
- `@defer` has two phases. `@defer (interaction; prefetch idle)` fetches the block's code when the
  browser is idle and mounts it on the first pointer or focus entry; without `; prefetch` both start
  together, as before. A prefetch goes through the prefetch queue, the render's load ahead of it, and a
  prefetch that fails shows nothing: the render loads again.
  - `when (expr)` is a trigger in either phase: it fires the first time the expression is true, and
    does not un-fire.
  - `@error (err, retry)` names the load's error and a `retry` that loads the code again, as
    `@await`'s `@error` does.
  - `@defer (hover)` is `PDX_REMOVED_FORM`: it was `interaction` under another name, and `pdx migrate`
    rewrites it. (#281)
- Two script forms the compiler read wrongly, in silence, are errors. A `$` rune outside its place —
  `$signal`, `$derived`, `$store` that are not the whole initialiser of a top-level declaration,
  `$effect`, `$watch` that are not a top-level statement — is `PDX_RUNE_POSITION`, its hint naming the
  core function for that place; it was left as written and undefined at run time, and an `$effect`
  inside an `if` was lifted out of it. An `@store` `persist` other than `'local'` or `'session'` is
  `PDX_UNKNOWN_DECLARATION`; it kept the store in `sessionStorage`. `pdx migrate` lists both. (#278)
- `@page` is the one home of every route field. Further paths are aliases, and the options are
  `keepAlive`, `preload`, `prefetch`, `label`, `transition` and `meta`:
  `@page '/users', '/people' { prefetch: 'hover', transition: 'fade', meta: { requiresAuth: true } };`.
  - `@route { … }`, `@alias`, `@prefetch`, the script's `@transition` and `@meta { … }` are
    `PDX_REMOVED_FORM`; `@meta name: '…'` writes the head only. The template's `@transition` modifier
    of `@if` and `@for` stays.
  - `@head { … }` is removed: `@title` and `@meta` write the head.
  - An option `@page` does not have is `PDX_PAGE_UNKNOWN_OPTION`; it used to be ignored.
  - `pdx migrate` rewrites each removed form: `@route` into `@page` and the declarations it carried,
    `@head` into `@title` and `@meta` lines. (#277)
- A `<style scoped>` stops at nested components. Under the default `target: 'baseline-2026'` a scoped
  block compiles to a CSS `@scope` that starts at the host and ends where a child component begins,
  so a rule styles the component's own elements and no longer the inside of a child.
  - Content a component writes inside a child's tag stays in its scope: the compiler marks it
    `data-pdx-<hash>-in`. Core sets `data-pdx-root` on every component host.
  - `:scope` in a scoped block is the host, on both targets.
  - A scoped rule weighs what it weighed before against global CSS.
  - `target: 'baseline-2024'` keeps the ancestor form, which still reaches into children.
  - A child is styled through its `[data-part]`, `:state()` and tokens. `pdx migrate` lists each
    scoped selector that reached inside one (`scoped-reaches-child`).

  (#152)
- Routes are types. The build and the dev server write `.pdx/routes.d.ts` from the app's `@page`
  patterns, and the editor and `pdx check --types` read it.
  - `navigate('/users/:id', { id: 42 })` checks; an unknown path, a wrong param, or a concrete URL in `navigate()` is a type error.
  - A param is typed by its constraint: `:id(number)` is a `number`, anything else a `string`.
  - A concrete URL is `navigate.url('/users/42')`.
  - `<pdx-link to="/users/:id" :params="{ id: u.id }">` is checked the same way. It now takes `params` as a property, so a binding works, and points its `href`, click and active state at the filled URL; the pattern used to end up in the `href`.
  - `pdx migrate` turns a literal URL in `navigate()` into `navigate.url()` and lists the calls whose path is computed.
  - `RouteRegistry`, `RoutePath`, `RouteParams` and `RouteArgs` are exported from `@pdxui/router`.

  (#150)
- `@await` understands a source, binds its result with `as`, and decides by state, not truthiness.
  `@await (users as list) { … } @loading { … } @error (e, retry) { … }` takes an `@fetch`, a resource,
  `useQuery` or a promise.
  - `@loading` shows while there is no data yet, and `@error` when a first load fails; `retry` calls `refetch()`.
  - The body gets the result as `list`, typed in the editor, and stays through a refresh, including a failed one.
  - A plain `null`, `0` or `''` renders the body; `undefined` and `false` wait. They used to stay on `@loading`.
  - `maxMs` is a timeout to `@error` with an `AwaitTimeoutError`, exported from `@pdxui/core`; it used to render the body over a pending promise.
  - `minMs` is a delay, and both timers restart when the block starts waiting again.
  - A type assertion in the expression goes in its own parentheses: `@await ((x as T) as list)`.
  - `maxMs` not greater than `minMs` is `PDX_AWAIT_TIMING`.
  - `pdx migrate` parenthesises an alpha `@await (x as T)` and flags every `maxMs` and plain operand.
  - The compiler emits `awaitBlock()`, new in core; `awaitReady` and `awaitTimed` follow the same rules.

  (#145)
- Every async source speaks one vocabulary: `data()`, `error()`, `state()`, `pending()`, and
  `stale()` where it caches. That holds for a resource (`@fetch`, `resource()`, `httpResource()`),
  `useQuery` and a mutation.
  - `state()` is `'idle' | 'pending' | 'success' | 'error'`: `'pending'` is a first load, and a refresh keeps `'success'` with `pending()` true.
  - `error()` is `null` when there is none, and only a new success clears it.
  - A failed refresh keeps the data, with `state()` `'error'` and `stale()` true; it used to look like a refresh in progress.
  - `resourceWhen` renders its success branch for `null`, `0`, `false`, and `undefined` too, with a warning in development.
  - Removed: `loading()`, `isPending()`, `status()`, `useQuery`'s `isLoading()`, `hasData()` and `isStale()`, the `state()` values `'loading'`, `'reloading'`, `'stale'` and `'local'`, the `ResourceStatus` type, and `resourceWhen`'s `stale` and `reloading` branches.
  - A route loader's state is `'idle' | 'pending' | 'success' | 'error'`; it was `'loading'` and `'done'`.
  - `pdx migrate` rewrites `isPending()` to `pending()` and the loader's words, and lists the rest.

  (#141)
- A component's events no longer bubble unless they are declared to, Angular's `output()` rule: an
  event named `change` or `close` was, on an ancestor, the native one of every input inside. In a
  `.pdx`, `@event saved: T;` stays on the host and `@event(bubbles) saved: T;` bubbles and crosses
  shadow roots; `pdx migrate` writes `(bubbles)` on every existing `@event`, and
  `PDX_EVENT_BUBBLES_UNUSED` lists the ones nothing hears above the component. `$emit` is removed
  (`PDX_REMOVED_FORM`): dispatch with the function `@event` declares, which `pdx migrate` writes for
  you. **The `@pdxui/ui` components' events stay on the component too**, `pdx-change` included: a
  listener on a `<form>`, a section or `document` that heard every field's `pdx-change` hears nothing
  — listen on the component. `emit()` and `ctx.emit()` take `{ bubbles: true }`, and a descriptor's
  `event({ bubbles: true })`, to opt in. (#138)
- `inlineBindings` is no longer in the type of `pdx()`'s options: a typed `vite.config.ts` that still
  sets it does not compile. An untyped config is still told, `PDX_INLINE_BINDINGS_IGNORED`. (#121)
- A `.pdx` renders through one path, in dev as in a build: the dev server compiles a template to the
  same DOM code a production build ships, so nothing it shows can be missing from the built app.
  `pdx({ inlineBindings })` no longer selects a render path; a value given is reported as
  `PDX_INLINE_BINDINGS_IGNORED` — remove it. The tagged template, `html`, stays in `@pdxui/core` for
  components written by hand. Two consequences in dev, already true in a build: an HTML comment in a
  template is not put in the DOM, and `${…}` in an attribute inside a `@for` is text, as it is
  everywhere else. A component's `::name` two-way binding now reaches the prop it declares, as `:name`
  does (`::withborder` is `withBorder`). (#107)
- A project made by `pdx new project` imports `@pdxui/design/base` and `@pdxui/design/themes/neutral`
  instead of the whole design system, and depends on `@pdxui/design`: each component brings its own
  CSS, and the page no longer loads every component's CSS and all 13 themes before it renders one.
  `@pdxui/framework/css` still loads everything. (#46)
- Dependency tracking keeps an effect's or a computed's subscriptions between runs and updates them
  in place: a source read twice in one run is recorded once, and a re-run that reads the same
  sources touches no subscription. Measured on the flush benchmark, 1.2× to 4× the updates per
  second depending on the case. Nothing a run sees changes. (#116)
- An effect reading a computed runs only when the computed's value changed. A source change used
  to re-run it even when the computed recomputed to the same value: `computed(() => n() % 2)` and
  three writes of `n` that keep it at 1 ran an effect on it three times, now none. (#115)
- A template event handler runs inside `batch()`: `@click="a = 1; b = 1; c = 1"` runs an effect
  reading the three once, on the finished state, instead of three times on states half written. An
  `async` handler is batched up to its first `await`; code outside a template handler still flushes
  per write. `batchHandler(fn)`, which the compiler emits, is exported from `@pdxui/core`. (#114)
- A `mutation()` called while it is pending queues the call instead of rejecting with "Mutation
  already in progress": calls run one at a time, in call order, each with its own result, and a
  failed one does not stop the next. `pending()` stays true until the queue is empty. The
  double-submit guard is `<pdx-button :action>`. (#50)
- Context requests follow the Web Components context protocol: the `context-request` event carries
  the key itself, compared by identity, with `callback` and `subscribe`. A provider or consumer
  from another library (Lit's `@lit/context`, for one) and PDX now find each other; a request
  built with the old private `{ name: key }` shape is no longer answered. `provide` honours
  `subscribe: true` for a provided signal. (#103)
- Without a DOM, `html``` throws an error that names the call instead of returning an empty
  fragment. (#93)
- In a `.pdx`, an assignment to a `$signal` stores its value as it is: an arrow function assigned
  (`onSave = () => save()`) is now stored, not called, and `onSave()` calls it. `x ??= v`, `x ||= v`
  and `x &&= v` store `v` the same way; `x.peek()` and `x.setRaw(v)` reach the signal; `++`, `--`
  and `+=` are unchanged. (#187)

### Fixes

- A project made by `pdx new project` builds when it is installed with pnpm. It declared
  `@pdxui/framework` and `@pdxui/design`, and the compiled `.pdx` imports `@pdxui/core`, a library
  tag's module from `@pdxui/ui` and `@pdxui/router` by name: npm puts those at the top of
  `node_modules`, pnpm does not, and the build stopped on `Rollup failed to resolve import
  "@pdxui/core"`. It now declares `@pdxui/core`, `@pdxui/design`, `@pdxui/router` and `@pdxui/ui`. An
  existing project of `.pdx` files installed with pnpm adds the same three to its dependencies.

- An `@event` whose emitter would be a reserved word of JavaScript — `@event delete`, `@event 'import'`,
  `@event new` — is `PDX_EVENT_NAME_RESERVED` (error), named, with a name to use instead. It compiled to
  `const delete = …`, a module that does not parse, and the compiler stopped on `PDX_TS_UNSUPPORTED`
  blaming code the author never wrote.

- `pdx-scheduler` reads a dragged pointer on the cell under it, not on the cell an event drawn over it
  belongs to. An end dragged a slot down was redrawn under the pointer, and the next move read the
  event's own start cell: the end flipped on every move, and where it was dropped depended on how
  many moves there were. A move counts from the cell pressed, not from the event's start cell.

- A typed `@slot` counts as declared for `PDX_UNDECLARED_REF`: a component may test the snippet its
  parent passes (`@if (row)`) or hand it on to a child (`:row="row"`) without an error that said the
  name was not declared.

- `pdx-toggle-group` reads a toggle's `value` property, not only its attribute. A template that binds
  it, `<pdx-toggle :value="day.code">`, writes the property and no attribute: such toggles were never
  pressed by the group's value, and a click on one changed nothing.

- `pdx-time-picker`'s AM/PM segment on a 12-hour clock is a valid spinbutton: its `aria-valuenow` was
  the word «AM» or «PM», which assistive technology reads as no value and axe rejects
  (`aria-valid-attr-value`). It is now 0 or 1, from `aria-valuemin` 0 to `aria-valuemax` 1, with the
  word in `aria-valuetext`.

- `watch()`, and so `$watch`, created inside a running effect no longer makes that effect depend on
  it. It read a getter source, and ran an `immediate` callback, tracked by whatever effect was
  running: a component that watches a ref, mounted by another component's effect, re-ran that effect
  each time its own render set the ref, which mounted it again. The site's props playground built
  `pdx-scheduler` a hundred times before the runtime broke the loop. Both are read untracked now.

- `hidden` hides every component (#1018). The browser's `[hidden] { display: none }` is a user-agent
  rule, and a component stylesheet that sets `display` outranks it: 416 component tags and classes —
  `pdx-empty-state`, `pdx-tabs`, `.pdx-badge` among them — drew an element carrying `hidden`. The reset
  now says `[hidden]:not([hidden="until-found"]) { display: none !important; }` in its first layer,
  and the four component rules that guarded their own `[hidden]` are gone.

- `<pdx-icon>` warns in development when a name is not in its set, for any set, once per name and
  set (#1017). The «pragmatic» resolver warned on every draw — a list of 100 rows with one wrong icon
  warned 100 times — and a set registered with `registerIconSet` drew nothing in silence.

- A template that reads a `<script>` name starting with `_` is an error, `PDX_PRIVATE_REF` (#1016).
  Such a name is private to the script and the setup does not return it, but it counted as declared,
  so nothing said so and the read failed at runtime (`ctx._x is not a function`). Props, events,
  snippets and imports reach the template whatever they are called.

- `@pdxui/core/i18n` and `@pdxui/core/testing` run what they type (#1015). Both took their types
  from their own module and, in a build, their code from the root bundle, which has neither
  `setFallbackLocale`, `resetI18n`, `getTranslation`, `clearTranslations`, `isLocaleLoaded`,
  `clearLoadedLocales`, `clearFormatCache` nor any of `testing`'s helpers (`mount`, `fireEvent`,
  `tick`, `waitFor`…): they typechecked, worked in dev and were `undefined` once built. Each is now
  an entry of its own, sharing its modules with the root, so a locale set through one is the
  locale read through the other.

- A component's mount no longer makes an attribute signal and an effect for every prop (#910): an
  attribute change reaches its prop by a call from `attributeChangedCallback`, as a property set
  reaches it by the setter, and `attr()` makes its signal on first use. 500 `pdx-input`s mount in
  0.79–0.91× the time, 500 `pdx-select`s in 0.86–0.95×.
- A `.pdx` compiles with one parse of its script for the design checks, and one per body for the
  unused-variable check (#915). The six design checks each parsed the same script again, and the
  unused-variable check parsed a body again for every name it looked up: together 11.5% of a dev
  compile, now 2.5%. The diagnostics are the same.
- A virtual list reads its total height without summing every row (#913). The total is the sum of
  the estimates, taken once per item count, plus what the measured rows changed. It used to be the
  row offsets extended to the last row, so each measurement that changed a row's size summed the
  whole list again on the next read, rows never drawn included. The `dashboard` scenario's 10,000
  events summed 29,986 rows per mount of the board; the board now mounts in 0.80× the time.
- `html` finds a template's bindings once, not again in every clone (#898). The places a template's
  values go are kept with the parsed template as paths, and a clone reaches them directly instead of
  scanning its elements, attributes, comments and text. Every component of the library renders
  through it: 100 `pdx-button`s and 100 `pdx-input`s mount in 0.82× the time, 100 `pdx-select`s in
  0.91×, 100 `pdx-entity-grid`s in 0.92×.
- `sanitizeSVG` parses an icon once, not once per instance that draws it (#896): every named
  `pdx-icon` and every menu icon goes through it. A `pdx-rich-text`, whose toolbar draws about 20,
  mounts in 0.59× the time it did, 100 editors from 133.5 to 79.4 ms until drawn. It keeps the
  sanitised output of its last 256 distinct inputs.
- `pdx-tree` marks the rows on screen to select or check a node, instead of building the whole tree
  again (#904): the clicked row keeps the focus, and a lookup by id or a branch's check state no
  longer walks the tree. On a tree of 1,110 expanded nodes, 20 selections cost 0.12× the script
  time (120.5 against 14.4 ms) and 20 checks 0.13× (169.8 against 22.3 ms).
- A virtual list (`@for … @virtual`, and `pdx-select`'s long lists) no longer sums every row again
  for each row it measures (#900). A measurement equal to the estimate changes nothing, and a
  changed row recomputes the offsets after it once, when they are next read. Scrolling the
  `dashboard` scenario's 10,000 events through rows not yet measured costs half the script time,
  46.5 against 23.2 ms.
- The cache no longer keeps a version signal for every key it ever saw (#906). A key's version is
  dropped once the key has no entry and nothing reads the version: where its entry is evicted or
  removed, and by `gc()`. A session that went through 100,000 distinct keys, a resource's way,
  kept 62 MB in versions; it now keeps 290 KB, the versions of its 200 entries.
- `pdx-calendar` and `pdx-date-picker` draw four to five times faster (#894): 100 calendars
  from 826 to 190 ms until drawn, 100 date pickers from 795 to 147 ms, timed against each other in one
  run. The calendar engine (`formatWithCalendar`, `getMonthNames`, `getDayNames`,
  `getDateFormatOrder`, `is12HourClock`) built a new `Intl.DateTimeFormat` on every call, once per day
  cell, and that construction was 52% of a calendar's mount. It now keeps one per locale and options.
- A virtual `pdx-data-grid` keeps the rows that stay in view when it scrolls (#902): only the rows
  that enter the window are built and only the ones that leave it are disposed, where every scroll
  rebuilt the whole window. A frame that receives several scroll events renders once. Scrolling a
  grid of 10,000 rows by 3 rows a step costs 0.57× the script time, 44.6 against 25.3 ms.
- A library string read outside a component's scope no longer leaks (#889). `getComponentString()` —
  what `uiString()` in `@pdxui/ui` reads — created a new computed on every call; one read in a
  frame's build or an event handler belonged to nothing, and the string registry kept it for the life
  of the page. `pdx-rich-text` grew the heap by 7.6 KB per mounted instance that way, 14 computeds a
  mount, without end. It now gives one cached computed per component, key and fallback.
- 19 components no longer stay in memory after they are removed (#881): `pdx-bottom-nav`,
  `pdx-breadcrumb`, `pdx-calendar`, `pdx-cascader`, `pdx-context-menu`, `pdx-data-grid`,
  `pdx-date-picker`, `pdx-entity-grid`, `pdx-filter-builder`, `pdx-menubar`, `pdx-mention`,
  `pdx-nav-menu`, `pdx-navbar`, `pdx-otp-input`, `pdx-pagination`, `pdx-popover`, `pdx-sidebar`,
  `pdx-toolbar` and `pdx-transfer`. Each of them kept every instance ever mounted, 4 to 108 KB of heap
  apiece, so a page that mounted and removed them grew without end: the translated attributes they
  write were held in a list with a strong reference to the function that reads them, and that
  function reached the component. The others that kept their instances had causes of their own,
  tracked in the same issue.
- A function binding of `html` that returns a template — `${() => open() ? html`…` : ''}` — now owns
  the effects of that template (#881). Only its first run's belonged to anything before: each later
  run left the previous template's bindings running on nodes taken out of the page, and created new
  ones that nothing would dispose. A binding of that kind which read a long-lived signal, a library
  string, kept its component alive: `pdx-select` kept every instance, 43 KB each. A hand-written
  component that builds its content this way now releases it when the content changes or the
  component is removed.
- `pdx-col` and `pdx-form-field` no longer stay in memory after they are removed (#881). Each added a
  listener to something global and never took it off: `pdx-col` a `change` listener on four media
  query lists, `pdx-form-field` a callback on the validation locale. Both are removed when the
  component is destroyed now, and a `pdx-col` removed before its first frame adds none.
- The dividers of `pdx-list` and `pdx-sortable-list` no longer make Chromium keep removed elements
  (#881). They were drawn with `[data-part="item"] + [data-part="item"]`, and in Chromium a sibling
  combinator beside an attribute selector can keep alive, after their removal, elements whose
  attribute of that name was set while they were in the page, depending on how they sit in the tree.
  `pdx-carousel`, `pdx-rich-text` and `pdx-avatar-group` set their `data-part` after inserting the
  element, and kept every removed root, the first two their whole component through it. The dividers now
  select by position, `:nth-child(n + 2 of [data-part="item"])`, and draw the same.
- The first error boundary of a page — `pdx-error-boundary`, `@try`, `@await` — is no longer kept for
  the life of the page once it is removed (#881). The resolver that finds the boundary enclosing a
  failing component was a function created inside the first boundary, and it kept that boundary's
  fallback, its component, and the container it was removed with, siblings included.
- A collapsible section of `pdx-form-template` (#847) is opened and closed by a real button in its
  legend, named by the section, with `aria-expanded` and `aria-controls`: Tab reaches it, Enter and
  Space toggle it. It was a `<legend role="button">` with a click listener, which Tab went past, so a
  collapsed section's fields could not be reached without a mouse. Its chevron is part of the button.
- `pdx-inline-edit`'s `edit-on="icon"` was documented and behaved as `click`. It now does what it
  says: the pencil is a real button, the `edit` part, named «Edit {value}», and the only thing that
  opens the editor; the value is then no button and no tab stop, the pencil is always shown, and
  closing the editor puts focus back on it. Inside a `pdx-form-field` the pencil is the field's
  control, named by its label. `edit-on` set after mount takes effect for all three values, and the
  prop is declared with its enum. (#710)
- In a single `pdx-toggle-group`, an arrow pressed before the next frame could leave the toggle it
  reached unchosen: it decided from the toggles' `pressed` attributes, which follow the group's value
  a frame later. It decides from the value. (#286)
- `pdx-otp-input` follows a change after it is first drawn: a new `length`, `separator`, `error`,
  `disabled` or `mask`, and a value set from outside, reach the cells. The first build wrote over the
  class it found its container by, and every later build found none and did nothing. (#659)
- `form-fields-member` no longer reads a translation key that starts with a form's name,
  `$t('intake.fields.requester')`, as a read of `intake.fields`: a file with a form named like its
  strings was told its keys were a removed form. (#613)
- `pdx-select`'s `item` slot receives each option's position in the list as `index`; it was always
  `0`. (#491)
- A `pdx-mention` whose `value` a parent sets submits that text in a native form; before, it kept
  submitting the markup of the text it replaced. (#135)
- A `@prop`, `@model` or typed `@slot` named after one of the `HTMLElement` members whose replacement
  breaks the element — `style`, `children`, `dataset`, `classList`, `className`, `innerHTML`,
  `textContent`, `shadowRoot` and the `on*` event handlers — is `PDX_NAME_RESERVED`, and a TypeScript
  descriptor is warned in development. A prop `onclick` was never called on a click, and code outside
  the component that used the element's member broke. `id`, `title`, `prefix` and `offsetTop` stay
  allowed. (#545)
- An `@action` whose parameter type has a comma in its type arguments — `dto: Omit<Person, 'id'>`,
  `Record<string, number>` — compiles. The parameter list was split at that comma, the declaration
  was dropped as not a form of `@action`, and its body was left in the script. (#578)
- A `@defer` whose trigger has parentheses of its own — `when (…)`, `idle(ms)`, `timer(ms)` — keeps
  the components it renders out of the route's chunk. The compiler did not recognise the block, gave
  them a static import too, and the bundler put them back where the page loads. (#245)
- A page that stays mounted while its route loader runs again — the same route, another id — no
  longer renders its `@await` body with the alias undefined, which threw in a binding and logged an
  unhandled effect error. The router wrote a level's data, state and error one by one, and a reader
  saw the level with its data gone and its state still `'success'`; it writes them as one now. (#569)
- An `export` of a value in a component's script is `PDX_SCRIPT_EXPORT`, and the declaration is
  compiled without it. It landed inside `setup()`, where it is a syntax error, and the module failed
  to load with no word from the compiler. A type export, a `@store` module and a `.pdx.ts` module
  are unchanged. (#551)
- A `$` rune as the value of `@provide` (`@provide Theme = $signal('dark');`) is
  `PDX_RUNE_POSITION`. It was emitted as written, and `$signal` was not defined when the setup ran.
  (#550)
- A `@prop`, `@model` or typed `@slot` named after a member of the element (`body`, `track`, `emit`,
  `frame`, `attr`, the lifecycle callbacks, the form-associated API) is `PDX_NAME_RESERVED`. It
  replaced that member: a slot named `body` replaced the render method, and the component rendered
  nothing. A TypeScript descriptor is warned in development. `form` stays allowed for form
  components. (#542)
- A component whose only declaration is a `@part` mounts: its part's ref is a signal, which the module
  called without importing, so the setup threw. (#153)
- The child components of a kept-alive route page keep their state when the page is frozen: they
  were destroyed by the move that froze it, and set up again on return. They are frozen with the
  page — `onHide`, then `onShow` — and destroyed with it when the outlet discards it. (#268)
- A template directive no plugin registers — `@tooltip ('Save') { … }` in an app without the plugin
  that provides it — raises `PDX_UNKNOWN_DIRECTIVE` (warning), once per name in a file. It was
  written into the page as text with no diagnostic. Literal `@word (…)` text is written `@@word`.
  (#296)
- A scoped slot outlet's fallback that interpolates or holds a block —
  `<slot name="row" :item="it"><span>{{ it.label }}</span></slot>` — renders inside the outlet, only
  when the parent gives no fill. It was emitted beside the outlet, so it rendered next to the parent's
  fill, with an orphan `</slot>` on the template path. The outlet is now one node of the template
  parser, its fallback a body like any block's. (#276)
- A `$signal`, `$derived` or `$store` whose type argument has a comma, parentheses or an arrow —
  `$signal<Record<string, string>>({})`, `$signal<(A & B)[]>([])`, `$signal<() => void>(…)` — is read
  as a rune. It was split in two or left as code, and in a `.pdx.ts` store shipped `$signal` in the
  JavaScript with no diagnostic. A plain `<script>` whose only rune has a type argument is in the new
  mode, and a rune declaration that cannot be read is `PDX_UNKNOWN_DECLARATION`. (#275)
- `@show` false hides text at the root of its block too: `@show (open) { Details: <b>…</b> }` left
  «Details:» on the page. A root text node is swapped for a placeholder while hidden and put back,
  current, when shown; elements still take `display: none`. The template path's text binding also
  updates a text node that is out of the page, as the inline path's did. (#265)
- A `pdx-list` that has finished loading no longer announces «Loading»: its loading overlay, a
  spinner with `role="status"`, stayed in the accessibility tree while transparent. It is
  `aria-hidden` unless drawn, and the list is `aria-busy` while its source loads. (#299)
- A `pdx-data-grid` column header is named by its label alone: a screen reader announced a sortable,
  filterable «Name» column as «Name Filter Name». Each header is `aria-labelledby` its label, and a
  `header:{field}` slot's content now sits in that label span (`.pdx-dg-th-label`), as the default
  text does. (#263)
- A `:ref` goes back to `null` when its element leaves the page — its `@if` branch turns false, its
  `@for` row is removed, the component is destroyed — on both render paths; it kept the detached
  element. Two branches of an `@if`/`@else` binding the same ref leave it on the element shown.
  Both paths bind through core's new `bindRef`. (#262)
- A `@defer` body rendered after its load or a later trigger is disposed with its block: its
  bindings belonged to no scope, so removing the block (an `@if` around it, the component destroyed)
  left them re-running on detached nodes. Each state of the block now renders in its own scope.
  (#261)
- A production build renders an interpolated array as its items, as dev does — it printed `a,b` — and
  fires `@click.enter` on a click: a key filter applies to keyboard events only. Both render paths
  now interpolate through core's new `bindInterpolation`. (#100)
- `@swipe.left|right|up|down`, `@longpress` and `@pinch` call their handler, in dev and in a build:
  neither render path wired them, and on the template path a handler such as `n++` ran once at render.
  Both now hand the element to core's new `bindGesture`, with the handler built as an `@event`'s is.
  (#99)
- A production build binds `:class` and `:style` written as objects: `<p :class="{ active: on }">`
  rendered `class="[object Object]"`, and `:style="{ color: c }"` set nothing. Both render paths now
  expand the object into one `:class.x` / `:style.x` per key, the same way. (#96)
- A scoped slot outlet, `<slot name="cell" :row="r">`, renders the parent's `@slot(cell, { row })`
  fill with its scope: the child collected the fills only after rendering, so the default was always
  shown. A self-closing outlet with no fill no longer fails the mount with `defaultFn is not a
  function`. (#221)
- `@stagger` and `@mode` on an `@for` animate the list: the n-th row that arrives waits n × stagger
  ms, `@mode('out-in')` holds arriving rows until the leaving ones are gone, and `@mode('in-out')`
  keeps leaving rows until the arriving ones have entered. The list reconciler read only `enter`,
  `exit` and `move`, so both were accepted and did nothing. (#207)
- The editor no longer reports `Cannot find name` on a call to a `@snippet` or to `$emit`: the
  snippet is declared as a function of its parameters, `$emit(event, detail?)` is declared, and
  `$watch` takes `once` and `name` as core's `watch` does. (#206)
- Style rewrites produce the CSS that was written. A selector list inside `:is()`, `:where()`,
  `:not()` or `:has()` is scoped as one selector instead of being split. `responsive(1rem, 2rem)`
  grows by 1rem (taken as 16px) across the range instead of 1px. `bind()` follows a `$signal` and a
  `$derived`, which failed the mount with `ctx.name is not a function`. A `<style src>` block is no
  longer empty in a production build. A plain `<style>` rewrites `responsive()` and `bind()` as a
  scoped one does. (#205)
- Page declarations compile to the route they describe. `@page '/x' { keepAlive: true }` registers
  `keepAlive: true`, not `NaN`. `@search`'s `searchParams` is read as a `$derived` in the script too —
  `searchParams.page + 1` was `NaN` — and is declared for `pdx check` and the editor. A `@page`
  options block or a route `@meta` may span lines. A page's second path and an `@alias` carry every
  field of its route and are checked like the first. `@route`'s `search`, `params` and `meta` are read
  to their own closing brace, and their fields are checked with `PDX_ROUTE_FIELD_INVALID`. (#204)
- `@fetch` options read signals and props like the rest of the script: `enabled: () => ready`
  threw `ReferenceError: ready is not defined`, and `ready` was reported unused. A declaration whose
  options block goes on to the next lines keeps it. `@form` imports from `@pdxui/core` only core's
  validators, an object's sub-field rules included; a rule of the script's own is called as its
  function, and a rule that is neither is `PDX_FORM_UNKNOWN_RULE` (error). A form whose schema,
  `validate`, `source`, `parent` or own rule reads a `const` of the script is created after it,
  instead of reading it before it is initialised. (#203)
- Three script forms compile as written. `$derived(a * 2,)` — a trailing comma, also in `$signal`
  and `$store` — no longer emits a module that does not parse, and a `$derived` the compiler cannot
  read reports `PDX_REWRITE_FALLBACK` as a warning instead of only on the console.
  `@event pdx-change: number;` is `PDX_MALFORMED_EVENT` (error) instead of declaring an event named
  `pdx`; `$emit('pdx-change', value)` dispatches a hyphenated name. `let state = $store(…)` keeps
  `let`, so assigning it again no longer throws. (#202)
- The names a block binds are in its scope whatever they are called: `@catch (problem, again)` and
  `@await … @error (fail, again)` read `problem`, `fail` and `again` instead of `ctx.problem`, which
  threw when the error rendered — only `err`, `retry` and a few other names worked. A destructured
  `@for (pairs as { key, value }; …)` no longer reports `key` and `value` as `PDX_UNDECLARED_REF`.
  (#201)
- A production build compiles `<component :is="view" @keepAlive>` and the shorthand `<input :value>`
  to a module that parses — both were a `SyntaxError` that stopped the page loading — and a scoped
  slot outlet `<slot :row="row">` to the same `renderSlot` call as in dev, not a literal `<slot>`
  element. (#200)
- A template pipe renders its value: `{{ name | upper }}`, a chain, and `{{ price | money('EUR') }}`
  (the value first, then the arguments), in dev and in a build, following the signal it reads. The
  compiled module called core's signal operator `pipe` instead of the value chain `templatePipe`, so
  the page showed a function's source; a pipe the script imports is now called by its own name.
  (#199)
- `pdx build` and `pdx dev` on a project whose `vite.config` registers `pdx()` — as the one
  `pdx new project` writes does — use that plugin and add no second one. With two, every module was
  compiled twice and a production build rendered nothing (`component is not defined`). (#197)
- `$signal()` with no initial value compiles to a signal that starts at `undefined`. It compiled to
  `signal(, { name })`, a module that did not parse wherever it was imported. (#186)
- `@params { id: number }` declares `id` for the page: the template reads `{{ id }}` and the script
  `id`, coerced to the declared type, and it follows a navigation that changes the param without a
  remount. The compiler emitted the value under another name, so the template raised
  `PDX_UNDECLARED_REF` and the script read `undefined`; the editor declares the name too. (#185)
- In a `<style scoped>`, the rule after a statement at-rule (`@layer a, b;`, `@import …;`,
  `@charset …;`) is scoped: it was read as part of the at-rule and applied to the whole page. At-rule
  names are matched in any case and as whole names, so `@CONTAINER` is scoped like `@container` and
  `@media-x` is not treated as `@media`. (#180)
- A production build renders a component that uses `@let`: the build read the `@let` name as a
  signal and the component threw at mount (`ctx.total is not a function`), rendering nothing. (#162)
- Two dialogs opened from code in one batch — `dialog.open(…)` then `dialog.confirm(…)` in one
  click — each close on Escape. The one underneath registered its Escape for the dialog on top and
  never closed. `overlayStack.onDismiss(id, callback)` registers for a given overlay. (#114)
- Scoped `<style scoped>` rules inside `@container` and `@starting-style` now apply only to the
  component. Before, they were emitted unscoped and applied to every matching element on the page.
  (#104 — entry by @jay23606, from #166)
- A production build keeps `@transition`, `@stagger`, `@mode` and `@move` on `@if` and `@for`: the
  inline render path dropped them, so an animation played in dev and not in the shipped app. (#85)
- `@pdxui/core`, a compiled component and a `@pdxui/ui` component can be imported in Node:
  `component()` registers nothing where there is no custom element registry. (#93)
- A `@fetch` URL that interpolates a signal or a prop refetches when it changes. It used to name a
  variable that does not exist. (#101)
- A subscriber or an error handler that throws during a write no longer stops every later effect in
  the page. (#102)
- A top-level `const` or `let` with a type annotation (`const SORT: Sort[] = […]`) reaches the
  template. It was left out of the setup's return: `undefined` in dev, and in a production build
  the component threw at mount and rendered nothing. (#44)
- In a production build, `::value` on a component (`<pdx-select ::value="country">`) and on a
  `<select>` updates the signal again: the build listened to `input` on everything, and a
  component's `pdx-change` or a select's `change` never reached it. Both builds now share core's
  `bindTwoWay`, newly exported, which also sanitises a URL name such as `::formaction`. (#97)
- A production build loads a component used only inside `@defer`: the trigger used to fire and
  leave an unknown, empty element. (#98)
- In a production build, a binding writes a property only when its value changes. It wrote again
  whenever the row it read from was replaced, so a field being typed in took back the saved value
  when another field's save landed. (#44)
- Pasting HTML into `pdx-rich-text` no longer leaves a stray space node between two blocks: the
  whitespace a source puts between `<p>`s is layout, and is dropped. A space between inline nodes is
  kept. (#74)
