---
name: pdxui-layout
description: "PDX (@pdxui/ui) layout and shell components — pdx-app-layout, pdx-app-shell, pdx-page-header, navbar, sidebar, splitter, scroll-area, row/col grid, aspect-ratio, masonry, toolbar, affix, scroll-spy — with props and events. Use when building the page structure or app shell of a .pdx app."
---

# UI · Layout & shell

> Page structure and application shell.  (14 components)  ·  catalogue generated from the library's custom-elements manifest.
> Cross-cutting playbook, recipes and gotchas: the **`pdxui`** skill.
> **Names.** Bind a prop by its kebab-case name, `:max-height="620"`, `:empty-title="t"`: the component
> receives the camelCase prop (`maxHeight`). In a `.pdx` template the camelCase form, `:maxHeight`, compiles
> to the same binding. **Attr** is the HTML attribute for a static value — `maxheight`, and `max-height` too.

## Components

Each page has the props, events, slots and API, the notes, and the examples of the component's demo.

- [`<pdx-affix>`](references/pdx-affix.md) — Pin an element while scrolling.
- [`<pdx-app-layout>`](references/pdx-app-layout.md) — App shell: header, left/right sidebars, footer, and everything else as the main area.
- [`<pdx-app-shell>`](references/pdx-app-shell.md) — An application's chrome, drawn from a navigation model: a rail of the reader's own entries — home,
favourites, recents — and a catalogue of every entry the app has, grouped and searchable, beside
it. Entries the reader has no permission for are not drawn. A choice goes through the router when
one runs. It adapts to its own width, not the window's: the full rail from `--pdx-app-shell-wide`
(1024px), the rail collapsed to its icons from `--pdx-app-shell-compact` (600px), and below that a
modal drawer opened from the bar.

The app fills three slots: `brand` (the rail's head), `bar` (the top bar: title, search, the
profile menu) and `foot` (the rail's foot: environment, version); the page goes in the default slot.
- [`<pdx-aspect-ratio>`](references/pdx-aspect-ratio.md) — Lock content to a fixed ratio.
- [`<pdx-col>`](references/pdx-col.md) — A responsive grid column.
- [`<pdx-masonry>`](references/pdx-masonry.md) — A staggered, Pinterest-style grid.
- [`<pdx-navbar>`](references/pdx-navbar.md) — A top navigation bar.
- [`<pdx-page-header>`](references/pdx-page-header.md) — Breadcrumb, title and page actions.
- [`<pdx-row>`](references/pdx-row.md) — A responsive grid row.
- [`<pdx-scroll-area>`](references/pdx-scroll-area.md) — A styled, custom scrollbar region.
- [`<pdx-scroll-spy>`](references/pdx-scroll-spy.md) — Highlight the section you’re viewing.
- [`<pdx-sidebar>`](references/pdx-sidebar.md) — Collapsible side navigation.
- [`<pdx-splitter>`](references/pdx-splitter.md) — Resizable panes.
- [`<pdx-toolbar>`](references/pdx-toolbar.md) — A row of grouped actions.
