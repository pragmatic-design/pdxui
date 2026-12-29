Use Gantt to edit project dependencies on a working-day calendar. Use
Scheduler for timed appointments and core's `scheduleTasks` for dates alone.

- Pass `:workdays` in increasing ISO date order and `:tasks` with stable
  string IDs, titles and whole-day durations. Include enough days for
  downstream work. Set `duration: 0, milestone: true` for a milestone.
- `parent` groups rows. `after` lists predecessors. Use `links` for FS,
  SS, FF or SF with a signed lag in working days.
- Enable `editable` for bar dragging, renaming, resource labels, progress
  and dependency editing. Each field change is undoable with history.
  Add `creatable` for new tasks and range drawing and `context-menu` for
  row commands and subtasks. Bind `::day-width` and `::collapsed` to persist
  view settings.
- Add `reorderable` with `editable` for the title grip. Drag, Up, Down,
  Home and End move whole branches among siblings. Change the parent
  separately in the inspector. Use a complete project and persist decimal
  `order` and nullable `parent` through the source. Missing ranks use input
  positions. Tied ranks can update multiple siblings in one undo step.
  Array edits are local. A replacement array starts a new project.
- On a selected task the upper grip changes duration at a fixed start.
  Extending it can set `earliest` when a finish constraint would otherwise
  pull the start earlier. The lower triangle changes progress. Each drop
  is one edit. Use the details panel to let both dates reschedule.
- Select a predecessor bar to expose its Start and Finish points. Drag
  to a successor point or activate both points in order by touch or keyboard.
  The two boundaries choose FS, SS, FF or SF. Edit the signed lag and type
  together on the successor under **Edit dependency**. Handle
  `pdx-task-error` for duplicate predecessors, cycles or impossible dates.
- Supply `baselineStart` and `baselineFinish` for a dashed comparison below
  the bar. Bind `::show-baseline` to persist its visibility. For custom move
  controls use the inclusive `minStartOffset` and `maxStartOffset` returned
  by `scheduleTasks`. The critical path's `float` only measures slip before
  the project end or a deadline changes.
- Replacing the task array opens a new project. For shared edits pass
  `:source` with `pageSize: 0` and `history: true`. Return all ancestors
  and predecessors. Keep IDs stable across saves. Support create, update
  and destroy when enabling creation and undo. Dispose the source in its owner.

Use the bar to move a task, its ends to resize duration and the progress control for completion. A row move changes outline order. Assignments and workload are separate from row order. Check business calendars and reject failed remote saves in your transport.
