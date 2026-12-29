**Use it when** events live in time and someone plans them: a day or week of slots, by person, room or
machine, a month, a year, an agenda, or a timeline of resources in rows — moved, resized, created, edited,
repeated, exported.
**Not when** only dates are picked → `pdx-date-picker` or `pdx-calendar`; a list of past happenings →
`pdx-timeline`; a board of stages → `pdx-kanban`.

**Pitfalls**
- A start or end has three shapes, and the shape is the meaning: `2026-09-21T09:00` is a wall time in
  `time-zone`, `2026-09-21T07:00:00Z` (or with an offset) an instant, `2026-09-21` a whole day, its `end`
  the day AFTER the last. The scheduler writes a changed event back in the shape it was written in.
- Bind `::events`: the scheduler writes `events` itself after every change the app allowed. Refuse a change
  in its `before-*` (`before-move`, `before-resize`, `before-create`, `before-save`, `before-remove`,
  `before-import`) with `preventDefault()`, never by putting the old array back afterwards.
- Load by period: `period-change` gives the view's `start` and `end`, once at mount and then at each move; fetch those events and set `events`.
- A series is one event with `rrule` (FREQ, INTERVAL, COUNT, UNTIL, BYDAY, BYMONTHDAY, BYMONTH, WKST) and
  `exdate`; an override is its own event with `seriesId` and `recurrenceId`. A drawn occurrence's `id` is
  the scheduler's (`<series>::<start>`), not one of `events`. `scope` on `before-move` / `before-resize`
  is the app's to set ('occurrence', the default, or 'series'); the editor asks the reader.
- `import` and `export` are reserved words: the events after them are `imported` and `exported`; the
  delete is `remove`.
- `editorFields(event, set)` adds to the built-in editor and validates nothing: check what `set` wrote in
  `before-save`. `editorContent(event, actions)` replaces the fields and buttons, not the dialog.
- The app's own fields ride on the event (`client`, `priority`): `events` keeps them, the files do not —
  CSV and Excel carry title, times, resource and notes; iCalendar also the colour, the rule and the
  exceptions.

**Composes with** `useDrag` from `@pdxui/core` (an app element dropped on the grid, `external-drop`) ·
a file input for `importIcs(text)` · `pdx-splitter` beside a list of unplanned work to drag in.

**Gantt.** Pass sorted open ISO dates to `scheduleTasks(tasks, workdays)` from `@pdxui/core`.
Use `after` for predecessor IDs or `links` for FS, SS, FF and SF links with signed workday
`lag`. Bound dates with `earliest` and `latestFinish`. A milestone needs `milestone: true`
and `duration: 0`. Read `critical` and `float` from the returned rows. Add one calendar day
to a regular task’s inclusive `finish` for the end of its timeline event. Validate in
`before-move`, commit in `move`, then redraw the plan from one history step. See Gantt · June campaign.
For editing use `createTaskPlan({ tasks, workdays })` or pass a DataSource in
`source` instead of `tasks`. Bind both views to `rows()`. Use `preview(id, patch)`
before the drop, `move(id, day)` for the exact date, and `edit(id, patch)` for
links and durations. Enable history on a supplied source. After `sync()` check
the source's `error()` and leave rejected edits available for retry or undo.

Use the Scheduler timeline for resource lanes and Gantt for a dependency
chart. Import `resourcePlan` from `@pdxui/ui/scheduler/planning`. Supply a
task array or a DataSource plus a map of resource IDs to positive capacities.
A task has an id, title, ordered segments and optional `after` task IDs.
Each segment has a start, an exclusive end, one resource or several, and
optional units per resource. Use ISO timestamps with offsets across zones.

Bind `plan.events` to Scheduler. Use `plan.change(event.id, to)` during
before-move or before-resize and prevent the event on conflict. For a split
use `plan.split(event.id, timestamp)`. Each proposal returns an updated item
and the conflicts for the resulting window. Commit accepted items with
`source.update(item)` or replace the corresponding array entry. Invalid
ranges or unknown resources throw. Capacity, overlapping segments and
finish-to-start dependencies are checked only for the loaded window.
Load every relevant assignment and check again on the server when saving.
Missing predecessors are reported separately.
