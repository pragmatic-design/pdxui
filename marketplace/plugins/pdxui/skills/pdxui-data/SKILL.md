---
name: pdxui-data
description: "PDX data UI for .pdx apps. Use data-grid, pivot-grid, data-source, filter-builder, chart, kanban, gantt, scheduler, tree, org-chart, diagram, whiteboard, workflow editor, knowledge-graph-3d, chat, speech-button, file-manager, PDF viewer, video player or editor."
---

# UI · Data display & data-bound

> Grids, charts, lists and data sources.  (34 components)  ·  catalogue generated from the library's custom-elements manifest.
> Cross-cutting playbook, recipes and gotchas: the **`pdxui`** skill.
> **Names.** Bind a prop by its kebab-case name, `:max-height="620"`, `:empty-title="t"`: the component
> receives the camelCase prop (`maxHeight`). In a `.pdx` template the camelCase form, `:maxHeight`, compiles
> to the same binding. **Attr** is the HTML attribute for a static value — `maxheight`, and `max-height` too.

## Data Grid tasks

- [Load a remote filter](recipes/remote-filter.md) for a searchable list of allowed values.
- [Select matching rows across pages](recipes/select-matching.md) for a bulk action.
- [Choose another grid task](references/pdx-data-grid/index.md) for editing, paging, grouping and export.
Read the full [grid reference](references/pdx-data-grid.md) for column options and additional examples.

## Components

Each page has the props, events, slots and API, the notes, and the examples of the component's demo.

- [`<pdx-bulk-actions>`](references/pdx-bulk-actions.md) — An action bar for the current selection.
- [`<pdx-calendar>`](references/pdx-calendar.md) — A month calendar surface.
- [`<pdx-chart>`](references/pdx-chart.md) — Compare data series and explore individual points.
- [`<pdx-chat>`](references/pdx-chat.md) — Send messages, follow a long conversation and review optional streaming replies before taking action.
- [`<pdx-data-grid>`](references/pdx-data-grid.md) — Sortable, filterable, virtual data table.
- [`<pdx-data-source>`](references/pdx-data-source.md) — One reactive source of rows for grids, lists, selects, charts and forms.
- [`<pdx-description-list>`](references/pdx-description-list.md) — Key/value pairs, neatly aligned.
- [`<pdx-diagram>`](references/pdx-diagram.md) — Embed flowcharts and architecture diagrams or edit steps, connections and layout with undo and redo.
- [`<pdx-empty-state>`](references/pdx-empty-state.md) — A friendly “nothing here yet”.
- [`<pdx-entity-grid>`](references/pdx-entity-grid.md) — A CRUD grid: create, edit, delete, bulk.
- [`<pdx-file-manager>`](references/pdx-file-manager.md) — A folder's files over a provider: browse, upload, rename, delete, or pick files.
- [`<pdx-filter-builder>`](references/pdx-filter-builder.md) — Build complex filters visually.
- [`<pdx-gantt>`](references/pdx-gantt.md) — Schedule work across a project, inspect dependencies and see how a change shifts delivery.
- [`<pdx-infinite-scroll>`](references/pdx-infinite-scroll.md) — Load more as you scroll.
- [`<pdx-kanban>`](references/pdx-kanban.md) — Columns of cards, moved by pointer, keyboard or menu.
- [`<pdx-knowledge-graph>`](references/pdx-knowledge-graph.md) — Trace an answer to its sources and explore related notes, links and backlinks on a map or in a list.
- [`<pdx-knowledge-graph-3d>`](references/pdx-knowledge-graph-3d.md) — Explore connected memories in three dimensions and trace their sources across a shared map and list.
- [`<pdx-list>`](references/pdx-list.md) — Data-driven list with custom rows.
- [`<pdx-org-chart>`](references/pdx-org-chart.md) — Explore how teams report to one another and move an entire branch to a new manager.
- [`<pdx-pdf-viewer>`](references/pdx-pdf-viewer.md) — A PDF document's pages over an engine: zoom, rotate, go to a page, select its text.
- [`<pdx-pivot-grid>`](references/pdx-pivot-grid.md) — Compare measures across two hierarchies and inspect the underlying records.
- [`<pdx-relative-time>`](references/pdx-relative-time.md) — Auto-updating “3 days ago”.
- [`<pdx-scheduler>`](references/pdx-scheduler.md) — Events in time: day, week, month, year, agenda and timeline views, by resource.
- [`<pdx-sortable-list>`](references/pdx-sortable-list.md) — Reorder a list with a pointer or the keyboard.
- [`<pdx-sparkline>`](references/pdx-sparkline.md) — A tiny inline trend chart.
- [`<pdx-speech-button>`](references/pdx-speech-button.md) — Dictate into a selection, review a draft or add voice to a chat while keeping keyboard input available.
- [`<pdx-statistic>`](references/pdx-statistic.md) — A big number with label and trend.
- [`<pdx-timeline>`](references/pdx-timeline.md) — A vertical sequence of events.
- [`<pdx-tree>`](references/pdx-tree.md) — Navigate a hierarchy and load branches on demand.
- [`<pdx-video-editor>`](references/pdx-video-editor.md) — Trim an interval with two handles or exact times, undo changes and export through an application adapter.
- [`<pdx-video-player>`](references/pdx-video-player.md) — Play local or remote video. Enable the timeline for clip selection or open the Video Editor extension for editing tools.
- [`<pdx-whiteboard>`](references/pdx-whiteboard.md) — Gather notes, images and sketches on a local canvas and save the board for another session.
- [`<pdx-workflow>`](references/pdx-workflow.md) — Follow a request through a diagram, inspect its decisions and replay failure and recovery from an array or DataSource.
- [`<pdx-workflow-editor>`](references/pdx-workflow-editor.md) — Build a process with decisions, correct ambiguous outcomes, try paths and publish a validated definition.
