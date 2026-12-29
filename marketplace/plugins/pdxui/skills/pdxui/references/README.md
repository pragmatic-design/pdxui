# Component catalogue — index by area

> 158 components across 8 areas. Each area is a **skill of its own**, `pdxui-<area>`
> (with its props/events catalogue). **Look here before building: the component almost always exists already.**

## Layout & shell — skill `pdxui-layout`

Page structure and application shell.

- `<pdx-affix>` — Pin an element while scrolling.
- `<pdx-app-layout>` — App shell: header, left/right sidebars, footer, and everything else as the main area.
- `<pdx-app-shell>` — An application's chrome, drawn from a navigation model: a rail of the reader's own entries — home,
favourites, recents — and a catalogue of every entry the app has, grouped and searchable, beside
it. Entries the reader has no permission for are not drawn. A choice goes through the router when
one runs. It adapts to its own width, not the window's: the full rail from `--pdx-app-shell-wide`
(1024px), the rail collapsed to its icons from `--pdx-app-shell-compact` (600px), and below that a
modal drawer opened from the bar.

The app fills three slots: `brand` (the rail's head), `bar` (the top bar: title, search, the
profile menu) and `foot` (the rail's foot: environment, version); the page goes in the default slot.
- `<pdx-aspect-ratio>` — Lock content to a fixed ratio.
- `<pdx-col>` — A responsive grid column.
- `<pdx-masonry>` — A staggered, Pinterest-style grid.
- `<pdx-navbar>` — A top navigation bar.
- `<pdx-page-header>` — Breadcrumb, title and page actions.
- `<pdx-row>` — A responsive grid row.
- `<pdx-scroll-area>` — A styled, custom scrollbar region.
- `<pdx-scroll-spy>` — Highlight the section you’re viewing.
- `<pdx-sidebar>` — Collapsible side navigation.
- `<pdx-splitter>` — Resizable panes.
- `<pdx-toolbar>` — A row of grouped actions.

## Navigation & menus — skill `pdxui-navigation`

Navigation, menus, entries, pagination.

- `<pdx-bottom-nav>` — Mobile bottom navigation.
- `<pdx-breadcrumb>` — Show the path to here.
- `<pdx-command>` — A ⌘K command palette.
- `<pdx-context-menu>` — A right-click menu.
- `<pdx-dropdown-menu>` — A button that opens an action menu.
- `<pdx-fab>` — A floating action button.
- `<pdx-link>` — A link that navigates without a reload and marks itself active.
- `<pdx-menu>` — A list of actions.
- `<pdx-menubar>` — A desktop-style menu bar.
- `<pdx-nav-menu>` — A multi-level navigation menu.
- `<pdx-navigation-menu>` — A site's horizontal navigation whose items open panels of links: a mega menu.
- `<pdx-navigation-menu-item>` — One entry of a navigation menu: a link, or a trigger with its panel.
- `<pdx-pagination>` — Page through long results.
- `<pdx-router-outlet>` — Where the page the current route matches is rendered.
- `<pdx-split-button>` — A primary action plus a menu.
- `<pdx-tabs>` — Switch between panels.

## Data display & data-bound — skill `pdxui-data`

Grids, charts, lists and data sources.

- `<pdx-bulk-actions>` — An action bar for the current selection.
- `<pdx-calendar>` — A month calendar surface.
- `<pdx-chart>` — Charts from your data.
- `<pdx-chat>` — Send messages, follow a long conversation and review optional streaming replies before taking action.
- `<pdx-data-grid>` — Sortable, filterable, virtual data table.
- `<pdx-data-source>` — One reactive source of rows for grids, lists, selects, charts and forms.
- `<pdx-description-list>` — Key/value pairs, neatly aligned.
- `<pdx-diagram>` — Embed flowcharts and architecture diagrams or edit steps, connections and layout with undo and redo.
- `<pdx-empty-state>` — A friendly “nothing here yet”.
- `<pdx-entity-grid>` — A CRUD grid: create, edit, delete, bulk.
- `<pdx-file-manager>` — A folder's files over a provider: browse, upload, rename, delete, or pick files.
- `<pdx-filter-builder>` — Build complex filters visually.
- `<pdx-gantt>` — Schedule work across a project, inspect dependencies and see how a change shifts delivery.
- `<pdx-infinite-scroll>` — Load more as you scroll.
- `<pdx-kanban>` — Columns of cards, moved by pointer, keyboard or menu.
- `<pdx-knowledge-graph>` — Trace an answer to its sources and explore related notes, links and backlinks on a map or in a list.
- `<pdx-knowledge-graph-3d>` — Explore connected memories in three dimensions and trace their sources across a shared map and list.
- `<pdx-list>` — Data-driven list with custom rows.
- `<pdx-org-chart>` — Explore how teams report to one another and move an entire branch to a new manager.
- `<pdx-pdf-viewer>` — A PDF document's pages over an engine: zoom, rotate, go to a page, select its text.
- `<pdx-pivot-grid>` — Compare measures across two hierarchies and inspect the underlying records.
- `<pdx-relative-time>` — Auto-updating “3 days ago”.
- `<pdx-scheduler>` — Events in time: day, week, month, year, agenda and timeline views, by resource.
- `<pdx-sortable-list>` — A list the user can put in another order, by dragging a row's handle or from the keyboard alone.

It emits `pdx-reorder` with the indices and never writes to `items`: the application applies the
move, so the array it owns stays the one source of truth.
- `<pdx-sparkline>` — A tiny inline trend chart.
- `<pdx-speech-button>` — Dictate into a selection, review a draft or add voice to a chat while keeping keyboard input available.
- `<pdx-statistic>` — A big number with label and trend.
- `<pdx-timeline>` — A vertical sequence of events.
- `<pdx-tree>` — A hierarchy the user navigates.
- `<pdx-video-editor>` — Trim an interval with two handles or exact times, undo changes and export through an application adapter.
- `<pdx-video-player>` — Play local or remote video on request with captions, transcript navigation, speed controls and timed previews.
- `<pdx-whiteboard>` — Gather notes, images and sketches on a local canvas and save the board for another session.
- `<pdx-workflow>` — Follow a request through a diagram, inspect its decisions and replay failure and recovery from an array or DataSource.
- `<pdx-workflow-editor>` — Build a process with decisions, correct ambiguous outcomes, try paths and publish a validated definition.

## Form building — skill `pdxui-forms`

Form composition, sections, auto-form, wizard.

- `<pdx-auto-form>` — A form generated from a schema.
- `<pdx-captcha>` — Load an optional challenge or accessible alternative on request and submit a short-lived response for server verification.
- `<pdx-field-group>` — Group related fields together.
- `<pdx-field-list>` — Repeatable arrays of fields.
- `<pdx-fieldset>` — A bordered, titled group of fields.
- `<pdx-form>` — Schema-driven form with validation.
- `<pdx-form-actions>` — The submit/cancel action bar.
- `<pdx-form-field>` — Label, control, hint and error in one.
- `<pdx-form-section>` — A titled section within a form.
- `<pdx-form-template>` — Render a whole form from a layout.
- `<pdx-inline-edit>` — Click text to edit it in place.
- `<pdx-input-group>` — Inputs joined with addons and buttons.
- `<pdx-json-editor>` — Edit nested JSON through a schema.
- `<pdx-wizard>` — A guided multi-step flow.

## Inputs (form controls) — skill `pdxui-inputs`

Every input and selection control.

- `<pdx-autocomplete>` — Suggestions as you type.
- `<pdx-block-editor>` — Write articles with slash commands, reorder blocks by keyboard or drag, and save versioned documents.
- `<pdx-cascader>` — Drill through nested options.
- `<pdx-checkbox>` — On/off box with an indeterminate state.
- `<pdx-checkbox-group>` — A managed set of checkboxes.
- `<pdx-code-editor>` — Edit source files with a continuous viewport, find and replace, undo and optional diagnostics.
- `<pdx-color-picker>` — Choose a color visually.
- `<pdx-date-picker>` — Pick a date from a calendar.
- `<pdx-diff-viewer>` — Review source changes side by side or inline, search both versions and open a discussion on any line.
- `<pdx-file-preview>` — Review a local attachment or a stored document before opening or sharing it.
- `<pdx-file-upload>` — Drag-and-drop or browse to upload; an image can be edited before it is added.
- `<pdx-image-editor>` — Crop, straighten, turn, flip, resize, colour, annotate and redact an image, and export it; the edit is a model that reopens. A redaction is in the export only: the source is not changed, so keep only the export where what was hidden matters.
- `<pdx-input>` — Text field with sizes, states and addons.
- `<pdx-listbox>` — An inline list to pick one option or several, for a form: groups, a filter, type-ahead.
- `<pdx-localized-input>` — One text in several languages, a tab each, and a dialog to edit them all at once.
- `<pdx-masked-input>` — Input that enforces a fixed format.
- `<pdx-mention>` — Type @ to mention people.
- `<pdx-number-input>` — Numeric field with steppers and formatting.
- `<pdx-otp-input>` — One-time-code entry boxes, masked for a PIN.
- `<pdx-password-input>` — Password field with reveal and strength.
- `<pdx-radio>` — Pick a single option from a set.
- `<pdx-radio-group>` — A managed set of radios.
- `<pdx-rating>` — Star rating with halves and tooltips.
- `<pdx-recurrence-editor>` — Edit how often something repeats, as an RFC 5545 RRULE, with a summary in words.
- `<pdx-rich-text>` — A WYSIWYG editor.
- `<pdx-search-input>` — Search box with clear and shortcuts.
- `<pdx-segmented>` — A compact set of exclusive options.
- `<pdx-select>` — A searchable dropdown select.
- `<pdx-signature-pad>` — Draw or type a signature; the form gets a PNG.
- `<pdx-slider>` — Pick a number by dragging.
- `<pdx-switch>` — Toggle a setting on or off.
- `<pdx-tag-input>` — Type to add removable tags.
- `<pdx-textarea>` — Multi-line text input that can auto-grow.
- `<pdx-time-picker>` — Set hours and minutes.
- `<pdx-toggle>` — A pressable on/off button.
- `<pdx-toggle-group>` — Exclusive or multi-select set of toggles.
- `<pdx-transfer>` — Move items between two lists.
- `<pdx-tree-select>` — Select from a tree of options.

## Overlay & feedback — skill `pdxui-overlay`

Dialog, drawer, popover, toast, banner.

- `<pdx-alert-dialog>` — A confirm / cancel modal.
- `<pdx-banner>` — A persistent inline message.
- `<pdx-block-ui>` — Block a region while it’s busy.
- `<pdx-bottom-sheet>` — A panel that rises from the bottom.
- `<pdx-dialog>` — A modal window with focus trap.
- `<pdx-drawer>` — A panel that slides in from an edge.
- `<pdx-edit-drawer>` — A drawer holding a schema-driven form.
- `<pdx-notification-center>` — An inbox behind a bell: unread count, read and unread, grouped by day, over a provider.
- `<pdx-overlay-outlet>` — A mount point for overlays.
- `<pdx-popconfirm>` — A confirmation beside its trigger, for a destructive action: the row stays in view.
- `<pdx-popover>` — Floating content anchored to a trigger.
- `<pdx-relation-picker>` — Pick existing rows for a relation.
- `<pdx-toast>` — Transient, stacked notifications.
- `<pdx-tooltip>` — A hint on hover or focus.

## Atoms & display — skill `pdxui-display`

Visual primitives and simple containers.

- `<pdx-accordion>` — Expandable, collapsible sections.
- `<pdx-avatar>` — User image or initials, any size.
- `<pdx-avatar-group>` — Stacked avatars with an overflow count.
- `<pdx-badge>` — A small count or status dot on anything.
- `<pdx-barcode>` — Print Code 128, EAN and UPC labels with check digits and adjustable module width.
- `<pdx-button>` — Clickable action — 9 variants, sizes, loading and icons.
- `<pdx-button-group>` — Joined buttons that read as one control.
- `<pdx-card>` — A surface for grouped content.
- `<pdx-carousel>` — A swipeable slideshow.
- `<pdx-chip>` — Compact, optionally removable tag.
- `<pdx-code-scanner>` — Read barcodes and QR codes from a photo or camera, with one-shot and continuous capture.
- `<pdx-color-gradient>` — Edit a linear gradient with draggable color stops, opacity and angle, then save its CSS value.
- `<pdx-copy-button>` — Copy a value to the clipboard, with a copied state a screen reader hears.
- `<pdx-divider>` — A plain or labeled separating line.
- `<pdx-flag>` — A country's or region's flag, 4:3, drawn as an image from its own SVG: a page loads the flags it
shows, one small module each, not the set. Named by the region in the page's language, or hidden
from assistive technology when `decorative` (the name is said beside it). A region it has no flag
for draws nothing. The drawings are flag-icons' (MIT), taken by `scripts/gen-flags.mjs`.
- `<pdx-highlight>` — Mark the matches of a query in a text, case- and accent-insensitive.
- `<pdx-icon>` — Crisp SVG icons from a shared set.
- `<pdx-image>` — Lazy, responsive image with placeholder.
- `<pdx-kbd>` — Render keyboard keys and shortcuts.
- `<pdx-label>` — A form label tied to its control.
- `<pdx-map>` — Choose places in a directory, load a map on request and synchronize pins with selection.
- `<pdx-meter>` — A level within a known range, coloured by how it reads; parts of a whole with a legend.
- `<pdx-progress>` — Linear progress, determinate or not.
- `<pdx-qr-code>` — Create QR codes for links, tickets and text with adjustable error correction and SVG export.
- `<pdx-share>` — Share a public link through a device, the clipboard, email or social networks.
- `<pdx-spinner>` — A lightweight loading indicator.

## Infrastructure — skill `pdxui-infra`

Provider, error boundary, plumbing.

- `<pdx-error-boundary>` — Catch and recover from render errors.
- `<pdx-provide>` — Provide context to a subtree.

## Strings the components render

Every key `@pdxui/ui` and `@pdxui/router` register, with its English default: `component-strings.md`.

## What core and the router export

Every value export of `@pdxui/core` and `@pdxui/router`, with its signature, its doc and the specifier
that imports it (`mount` is in `@pdxui/core/testing`, not the barrel): `api.md`. Generated by
`packages/site/scripts/gen-api.mjs`, the same page the site serves as docs/api.

## Blocks

Ready screens to copy with `npx pdx add <block>` — a not-found page and others — by category, with what
each one uses: `blocks.md`.

