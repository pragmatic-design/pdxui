### `<pdx-scheduler>`

Events in time: day, week, month, year, agenda and timeline views, by resource.

**Takes a DataSource:** it reads one: see its props.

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

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `resources` | — | SchedulerResource[] | `[]` | The resources: each with its own columns in the time grid, where children are drawn as their leaves; each a row of the timeline, children under their parent. Empty: one column per day, one timeline row. |
| `views` | — | ('day' \| 'week' \| 'days' \| 'month' \| 'year' \| 'agenda' \| 'timeline')[] | `['day', 'week', 'days', 'month', 'year', 'agenda', 'timeline']` | The views the bar offers, in order; one or none hides the switcher. |
| `timelineScale` | `timelinescale` | 'day' \| 'week' \| 'month' \| 'year' | `'week'` | The timeline's period and its columns: a day of slots, a week or a month of days, a year of months. |
| `days` | `days` | number | `3` | How many days the `days` view shows. |
| `agendaDays` | `agendadays` | number | `7` | How many days the `agenda` view lists, from the reference date. |
| `dayMaxEvents` | `daymaxevents` | number | `3` | How many events a day of the month shows before its «+N». |
| `groupBy` | `groupby` | 'resource' \| 'date' | `'resource'` | With resources: each resource's days together (`resource`) or each day's resources (`date`). |
| `weekends` | `weekends` | boolean | `true` | Show Saturday and Sunday in the day columns and the month. |
| `firstDay` | `firstday` | number | `-1` | The first day of the week, 0 = Sunday … 6 = Saturday; -1: the locale's. |
| `startHour` | `starthour` | string | `'00:00'` | The first visible hour, `HH:mm`. |
| `endHour` | `endhour` | string | `'24:00'` | The end of the visible hours, `HH:mm`, up to `24:00`. |
| `scrollTo` | `scrollto` | string | `'08:00'` | The hour the time grid opens scrolled to. |
| `slotMinutes` | `slotminutes` | number | `30` | The length of a slot, in minutes. |
| `businessHours` | — | BusinessHours | `{ 1: { start: '09:00', end: '18:00' }, 2: { start: '09:00', end: '18:00' }, 3: { start: '09:00', end: '18:00' }, 4: { start: '09:00', end: '18:00' }, 5: { start: '09:00', end: '18:00' } }` | The working hours per weekday, shaded outside; a resource's own `businessHours` win in its columns. |
| `nowIndicator` | `nowindicator` | boolean | `true` | Draw a line at the current time. |
| `timeZone` | `timezone` | string | `''` | The IANA time zone events are shown in. Empty: the browser's. |
| `locale` | `locale` | string | `''` | Locale for dates and times. Empty: the page's language (`lang`), then the browser's. |
| `label` | `label` | string | `''` | The scheduler's accessible name. Empty: «Scheduler». |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `readonly` | `readonly` | boolean | `false` | No event is moved, resized or created; an event or resource can still allow it for itself. |
| `preventOverlap` | `preventoverlap` | boolean | `false` | Refuse a move, resize or create that would overlap another event of the same resource. |
| `createId` | — | () => string | `recordId` | The id of an event the scheduler creates. |
| `editor` | `editor` | 'dialog' \| 'none' | `'dialog'` | The built-in editor: `dialog` opens it on Enter or a double click on an event, on Enter on an empty slot, and on a create; `none` leaves those to the app (`event-open`, `slot-open`, `create`). |
| `exports` | — | ('csv' \| 'xlsx' \| 'ics' \| 'print')[] | `['csv', 'xlsx', 'ics', 'print']` | What the bar's «Export» menu offers, in order: the period's events as CSV or Excel, `events` as iCalendar, and printing the view. Empty hides it. |
| `loadError` | — | Error \| null | `null` | The error of the app's last load of the events (#1916), or null. While it is set, the error alert takes the view's place under the toolbar: a failed load is not an empty calendar. |
| `events` | — | SchedulerEvent[] | `[]` | The events. A start or end with an offset or `Z` is an instant; without one, a wall time in `time-zone`; a date alone, all day. One with `rrule` is a series, drawn once per occurrence; one with `seriesId` and `recurrenceId` replaces an occurrence of its series. Written by the scheduler after a move, resize or create the app allowed. |
| `view` | `view` | 'day' \| 'week' \| 'days' \| 'month' \| 'year' \| 'agenda' \| 'timeline' | `'week'` | The view on screen. |
| `date` | `date` | string | `''` | The reference date (ISO). Empty: today. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `exportCsv(save?)` | The period's events as a CSV file, one row each, saved unless `save` is false. |
| `exportXlsx(save?)` | The period's events as an Excel workbook, one row each, saved unless `save` is false. |
| `exportIcs(save?)` | `events` as an iCalendar file — a series with its rule, an override with its RECURRENCE-ID — saved unless `save` is false. |
| `importIcs(text)` | The iCalendar file `text` added to `events`, asking `before-import` first, which may change the events or refuse them: an event of the same id is replaced, the others added, and `imported` is emitted. What it added and what it skipped, or null when it was refused. |
| `print()` | The view and period on screen printed whole — every slot, row and column, no scroll, the period as its title — and the scheduler alone on the page. The page is redrawn before the browser's print is asked for: window.print() blocks, and what the runtime redraws in a microtask would not be drawn yet. |

**Events:** `before-create` → `detail: { start: string; end: string; resource: string | null; allDay: boolean; conflicts: SchedulerEvent[] }` — A drag over empty slots is about to create an event there (ISO, UTC); `preventDefault()` refuses it.; `before-import` → `detail: { events: SchedulerEvent[]; skipped: IcsSkipped[] }` — `importIcs` is about to add a file's events: `events` may be changed or replaced, `skipped` says what the file had that the scheduler cannot draw, and why; `preventDefault()` refuses them.; `before-move` → `detail: { event: SchedulerEvent; from: { start: string; end: string; resource?: string | string[] }; to: { start: string; end: string; resource?: string | string[] }; conflicts: SchedulerEvent[]; scope?: 'occurrence' | 'series' }` — An event is about to move, to another time, day or resource; `preventDefault()` refuses it. For an occurrence of a series, `scope` is 'occurrence' (it becomes an override in `events`); set it to 'series' to move the whole series.; `before-remove` → `detail: { event: SchedulerEvent; scope?: 'occurrence' | 'series' }` — An event is about to be removed, from the editor's Delete or with the Delete key; `preventDefault()` refuses it. On an occurrence of a series, `scope`: 'occurrence' adds it to the series' `exdate`, 'series' removes the series (`event`) and its overrides. (Not `delete`, a reserved word, #1130.); `before-resize` → `detail: { event: SchedulerEvent; edge: 'start' | 'end'; from: { start: string; end: string; resource?: string | string[] }; to: { start: string; end: string; resource?: string | string[] }; conflicts: SchedulerEvent[]; scope?: 'occurrence' | 'series' }` — An event is about to be resized by one edge; `preventDefault()` refuses it. `scope` as for `before-move`.; `before-save` → `detail: { event: SchedulerEvent; previous: SchedulerEvent | null; isNew: boolean; scope?: 'occurrence' | 'series' }` — The editor's Save is about to write an event: `previous` is it as it was, null for a new one; `preventDefault()` refuses it and the editor stays open. On an occurrence of a series, `scope` says what the reader chose: 'occurrence' writes an override, 'series' changes the series (`event` is then the series).; `create` → `detail: { event: SchedulerEvent }` — An event was created, by a drag over empty slots, the keyboard, the editor or a drop from outside, and added to `events`.; `date-change` → `detail: { value: string }` — Fired when the component writes `date`. Does not bubble.; `event-open` → `detail: { event: SchedulerEvent }` — An event was clicked, or Enter pressed on it.; `events-change` → `detail: { value: SchedulerEvent[] }` — Fired when the component writes `events`. Does not bubble.; `exported` → `detail: { format: 'csv' | 'xlsx' | 'ics'; count: number }` — A file went out, from the bar's menu or a method: its format and how many events it holds. (Not `export`, a reserved word, #1130.); `external-drop` → `detail: { data: unknown; start: string; end: string; resource: string | null; allDay: boolean; conflicts: SchedulerEvent[] }` — Something the app made draggable with `useDrag` was dropped on the grid: its data and where (ISO, UTC); `preventDefault()` refuses it, else an event is created there from `data.title` and `data.duration` (minutes).; `imported` → `detail: { events: SchedulerEvent[]; skipped: IcsSkipped[] }` — A file's events were added to `events`, an event of the same id replaced. (Not `import`, a reserved word.); `move` → `detail: { event: SchedulerEvent; from: { start: string; end: string; resource?: string | string[] }; to: { start: string; end: string; resource?: string | string[] }; conflicts: SchedulerEvent[]; scope?: 'occurrence' | 'series' }` — An event moved; `events` is already written. `event` is the override written, or the series moved, as `scope` says.; `pdx-retry` — Retry was pressed in the error alert: load the events again, and clear `load-error` when they answer.; `period-change` → `detail: { view: 'day' | 'week' | 'days' | 'month' | 'year' | 'agenda' | 'timeline'; start: string; end: string }` — The period on screen: once at mount, then each time it changes, by the bar, the keyboard, or a day opened from the month or the year.; `rejected` → `detail: { action: 'move' | 'resize' | 'create'; event: SchedulerEvent | null; to: { start: string; end: string; resource?: string | string[] }; reason: 'overlap' | 'prevented'; conflicts: SchedulerEvent[] }` — A move, resize or create was refused: by `prevent-overlap` (`overlap`) or by the app (`prevented`).; `remove` → `detail: { event: SchedulerEvent; scope?: 'occurrence' | 'series' }` — An event was removed; `events` is already written.; `resize` → `detail: { event: SchedulerEvent; edge: 'start' | 'end'; from: { start: string; end: string; resource?: string | string[] }; to: { start: string; end: string; resource?: string | string[] }; conflicts: SchedulerEvent[]; scope?: 'occurrence' | 'series' }` — An event was resized; `events` is already written. `event` and `scope` as for `move`.; `save` → `detail: { event: SchedulerEvent; previous: SchedulerEvent | null; isNew: boolean; scope?: 'occurrence' | 'series' }` — The editor saved an event; `events` is already written.; `slot-open` → `detail: { start: string; end: string; resource: string | null; allDay: boolean }` — An empty slot or day was clicked, or Enter pressed on it: its start and end (ISO, UTC), its resource, and whether it is a whole day.; `view-change` → `detail: { value: 'day' | 'week' | 'days' | 'month' | 'year' | 'agenda' | 'timeline' }` — Fired when the component writes `view`. Does not bubble.

**Renders:** roles `columnheader` · `grid` · `gridcell` · `group` · `row` · `rowgroup` · `rowheader` · `toolbar` · `treegrid`

**Slot:** `error` — Shown in place of the error alert's message and Retry while `load-error` is set: a snippet `error(err, retry)`, the error and the function that emits `pdx-retry`.; `event` — What an event draws; without it, its time and title.; `editorFields` — Fields the app adds to the built-in editor, under Notes: `set(patch)` merges its values into the event Save writes (a key set to `undefined` is left out). Validate in `before-save`.; `editorContent` — The editor's content, drawn by the app in place of the built-in fields and buttons; the scheduler keeps its dialog, the occurrence / series question, `before-save` / `before-remove` and writing `events`.

**States:** `:state(disabled)` — `disabled` is set.; `:state(dragging)` — An event is being moved, resized or created with the pointer.; `:state(lifted)` — An event is picked up from the keyboard.; `:state(selecting)` — Empty slots or days are selected from the keyboard, to create an event over.; `:state(printing)` — The page is being printed: every slot, row and column is drawn.; `:state(error)` — The app's load failed (`load-error`): the error alert says so, with Retry, in the place of the view; the toolbar stays.

**Parts:** `[data-part="root"]` — The scheduler, a `role="group"` named by `label`.; `[data-part="toolbar"]` — The bar above the grid: previous, today, next, the period and the views.; `[data-part="error"]` — The error alert, `role="alert"`, a message and a Retry button, under the toolbar in the view's place while `load-error` is set.; `[data-part="prev"]` — The button to the previous period.; `[data-part="todayButton"]` — The button back to today.; `[data-part="next"]` — The button to the next period.; `[data-part="period"]` — The period on screen, which names the grid.; `[data-part="viewSwitcher"]` — The view buttons, shown when `views` offers more than one and the scheduler is wide.; `[data-part="viewMenu"]` — The views as a menu, a button named by the view on screen: in place of the view buttons when the scheduler is narrow.; `[data-part="exportButton"]` — The bar's «Export» button, which opens the formats `exports` offers.; `[data-part="grid"]` — The `role="grid"` of the time slots, of the month's days, or of the timeline's rows (a `treegrid` when resources nest), which scrolls.; `[data-part="columnHeader"]` — A day's or a resource's header, a weekday's in the month, a slot's, day's or month's in the timeline.; `[data-part="rowHeader"]` — A resource's name at the start of its timeline row; a parent's carries the row's `aria-expanded`.; `[data-part="allDayRow"]` — The row of all-day events.; `[data-part="slot"]` — A cell: a time slot of a day and resource, its all-day cell, a day of the month or of the year, a resource's slot, day or month in the timeline.; `[data-part="event"]` — An event, the box that holds its button, its edges and its ⋯; `[data-before]` / `[data-after]` mark one that goes on past the piece shown, `[data-movable]` one that can be dragged, `[data-dragging]` the one being dragged.; `[data-part="eventButton"]` — An event's button: its name, what the `event` snippet draws; a click or Enter opens it.; `[data-part="eventMenu"]` — An event's ⋯ button, which opens «Move» and «Resize»: shown on hover and focus, always for a coarse pointer.; `[data-part="resizeHandle"]` — An edge of an event that resizes it, `[data-edge="start"]` or `[data-edge="end"]`.; `[data-part="more"]` — A month day's «+N», the events that did not fit; it opens the day.; `[data-part="yearMonth"]` — A month of the year view, a `role="grid"` of its own.; `[data-part="agendaList"]` — The agenda's list of days.; `[data-part="nowLine"]` — The line at the current time.

**Tokens:** `--pdx-scheduler-bar-height`; `--pdx-scheduler-column-min`; `--pdx-scheduler-event-color`; `--pdx-scheduler-header-height`; `--pdx-scheduler-height`; `--pdx-scheduler-lane-height`; `--pdx-scheduler-slot-height`; `--pdx-scheduler-time-width`; `--pdx-scheduler-timeline-column`. Set one at `:root`, on a subtree, or on the element itself.

**Shapes:** `SchedulerEvent { id: string; title: string; start: string; end: string; allDay?: boolean; resource?: string | string[]; color?: string; readonly?: boolean; draggable?: boolean; resizable?: boolean; background?: boolean; rrule?: string; exdate?: string[]; seriesId?: string; recurrenceId?: string; notes?: string }` · `SchedulerResource { id: string; label: string; color?: string; children?: SchedulerResource[]; readonly?: boolean; draggable?: boolean; resizable?: boolean; businessHours?: BusinessHours }` · `IcsSkipped { uid: string; title: string; reason: string }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**A week** — Events from an array: a start with a time is a timed event, a date alone is all day. Overlapping events share their day, and the line marks the current time. Click an event or an empty slot, or focus the grid and press Enter: the scheduler says which with `event-open` and `slot-open`.

```html
<pdx-scheduler label="Team calendar" :events="events" first-day="1" scroll-to="08:00" @event-open="onEvent" @slot-open="onSlot"></pdx-scheduler>
<p class="pdx-txt-small pdx-ink-muted">{{ last }}</p>
```

```js
import { at } from './week.pdx';

const events = [
  { id: 'e1', title: 'Stand-up', start: at(0, '09:00'), end: at(0, '09:30') },
  { id: 'e2', title: 'Design review', start: at(1, '10:00'), end: at(1, '12:00') },
  { id: 'e3', title: 'Customer call', start: at(1, '11:00'), end: at(1, '12:00') },
  { id: 'e4', title: 'Lunch & learn', start: at(2, '12:30'), end: at(2, '13:30') },
  { id: 'e5', title: 'Offsite', start: at(3), end: at(5) },
  { id: 'e6', title: 'Release', start: at(4, '16:00'), end: at(4, '17:00') },
];
let last = $signal('Nothing opened yet.');

function onEvent(e) { last = 'Opened ' + e.detail.event.title + '.'; }
function onSlot(e) { last = 'Slot from ' + new Date(e.detail.start).toLocaleString() + (e.detail.allDay ? ', all day.' : '.'); }
```

**Month, year and agenda** — The same events in the other views. The month stacks a day's events under its number, all-day and multi-day events as bars, and counts what does not fit in a `+N` that opens the day; `day-max-events` sets how many fit. The year marks the days that have events, and a day opens on Enter or a click. The agenda lists the period's events by day, `agenda-days` of them.

```html
<pdx-scheduler label="Team calendar, month" view="month" first-day="1" :events="events" day-max-events="2" @event-open="onEvent"></pdx-scheduler>
<p class="pdx-txt-small pdx-ink-muted">{{ last }}</p>
```

```js
import { at } from './week.pdx';

const events = [
  { id: 'v1', title: 'Planning', start: at(-7, '09:00'), end: at(-7, '10:00') },
  { id: 'v2', title: 'Conference', start: at(-3), end: at(1) },
  { id: 'v3', title: 'Stand-up', start: at(1, '09:00'), end: at(1, '09:30') },
  { id: 'v4', title: 'Design review', start: at(1, '10:00'), end: at(1, '12:00') },
  { id: 'v5', title: 'Customer call', start: at(1, '14:00'), end: at(1, '15:00') },
  { id: 'v6', title: 'Retro', start: at(1, '16:00'), end: at(1, '17:00') },
  { id: 'v7', title: 'Release', start: at(4, '16:00'), end: at(4, '17:00'), color: 'var(--pdx-color-success)' },
  { id: 'v8', title: 'Holiday', start: at(10), end: at(12), color: 'var(--pdx-color-warning)' },
];
let last = $signal('Nothing opened yet.');

function onEvent(e) { last = 'Opened ' + e.detail.event.title + '.'; }
```

**By resource** — Give it `resources` and each one gets its own columns: an event goes where its `resource` says, and one that names two shows in both. A resource's `color` tints its events, and its own `businessHours` shade its columns. `group-by="date"` puts each day's resources together instead.

```html
<pdx-scheduler label="Rooms" view="day" :date="today" :resources="rooms" :events="bookings" :views="['day', 'week']" scroll-to="08:00"></pdx-scheduler>
```

```js
import { at } from './week.pdx';

const today = at(1);
const rooms = [
  { id: 'atlas', label: 'Atlas', color: 'oklch(0.6 0.15 250)' },
  { id: 'borealis', label: 'Borealis', color: 'oklch(0.6 0.15 150)', businessHours: { 2: { start: '10:00', end: '16:00' } } },
  { id: 'cirrus', label: 'Cirrus', color: 'oklch(0.6 0.15 30)' },
];
const bookings = [
  { id: 'b1', title: 'Interview', start: at(1, '09:00'), end: at(1, '10:00'), resource: 'atlas' },
  { id: 'b2', title: 'Workshop', start: at(1, '10:00'), end: at(1, '12:30'), resource: 'borealis' },
  { id: 'b3', title: 'All hands', start: at(1, '14:00'), end: at(1, '15:00'), resource: ['atlas', 'cirrus'] },
  { id: 'b4', title: 'Maintenance', start: at(1), end: at(2), resource: 'cirrus' },
];
```

**Drag, resize, create** — With the mouse or a pen, drag an event to another time or room, pull its top or bottom edge to resize it, or drag over empty slots to create one. With a finger, a long press lifts the event or its edge first, so a finger that moves still scrolls; from the keyboard, Space picks an event up, and its ⋯ offers «Move» and «Resize» to a single pointer. Drag the card below onto a room to book it. Each change asks first — `before-move`, `before-resize`, `before-create`, `external-drop` — and the app can refuse it with `preventDefault()`; then the scheduler writes `events`. Here `prevent-overlap` refuses a room that is already booked, and `rejected` says so. The workshop is `readonly`.

```html
<div class="drag-demo">
  <div class="job" :ref="jobEl">Site visit · 1 h</div>
  <pdx-scheduler label="Rooms, bookable" view="day" :date="today" :resources="rooms" :events="bookings" :views="['day', 'week']" scroll-to="08:00" prevent-overlap
    @events-change="commit($event.detail.value)"
    @move="onMove" @resize="onResize" @create="onCreate" @rejected="onRejected"></pdx-scheduler>
  <div>
    <button type="button" :disabled="!changes.canUndo()" @click="changes.undo()">Undo booking</button>
    <button type="button" :disabled="!changes.canRedo()" @click="changes.redo()">Redo booking</button>
  </div>
</div>
<p class="pdx-txt-small pdx-ink-muted" aria-live="polite">{{ last }}</p>
<div class="dispatch" :ref="panel">
  <h3 class="pdx-txt-heading">Simultaneous calls</h3>
  <p>{{ calls.length }} calls start at 10:00. Scroll across the day or switch to the list to read every title.</p>
  <button type="button" :disabled="adaptive.isMobile()" @click="list = !list">
    {{ list || adaptive.isMobile() ? 'Show day' : 'Show agenda' }}
  </button>
  <pdx-scheduler label="Calls" :date="today" :view="list || adaptive.isMobile() ? 'agenda' : 'day'"
    :views="['day']" :events="calls" start-hour="09:00" end-hour="12:00" readonly></pdx-scheduler>
</div>
```

```js
import { useDrag, onDestroy, createHistory, useAdaptive } from '@pdxui/core';
import { at } from './week.pdx';

const today = at(1);
const rooms = [
  { id: 'atlas', label: 'Atlas', color: 'oklch(0.6 0.15 250)' },
  { id: 'borealis', label: 'Borealis', color: 'oklch(0.6 0.15 150)' },
];
let bookings = $signal([
  { id: 'd1', title: 'Interview', start: at(1, '09:00'), end: at(1, '10:00'), resource: 'atlas' },
  { id: 'd2', title: 'Workshop', start: at(1, '10:00'), end: at(1, '12:00'), resource: 'borealis', readonly: true },
  { id: 'd3', title: 'Planning', start: at(1, '13:00'), end: at(1, '14:00'), resource: 'atlas' },
]);
let last = $signal('Nothing changed yet.');
let jobEl = $signal(null);

// The card is the app's own element: useDrag makes it a source the scheduler's grid accepts.
const job = useDrag(() => jobEl, { data: () => ({ title: 'Site visit', duration: 60 }) });
onDestroy(() => job.dispose());

const changes = createHistory({ limit: 20 });
function commit(next) {
  const prior = bookings;
  bookings = next;
  changes.push({ undo: () => bookings = prior, redo: () => bookings = next });
}
let list = $signal(false);
let panel = $signal<HTMLElement | null>(null);
const adaptive = useAdaptive({ container: () => panel, breakpoint: 520 });
const calls = Array.from({ length: 20 }, (_, i) => ({
  id: 'call-' + String(i).padStart(2, '0'), title: 'Call ' + (i + 1),
  start: at(1, '10:00'), end: at(1, '10:' + ['01', '05', '15'][i % 3]),
}));

function onMove(e) { last = e.detail.event.title + ' moved.'; }
function onResize(e) { last = e.detail.event.title + ' now ends at ' + e.detail.to.end.slice(11, 16) + '.'; }
function onCreate(e) { last = e.detail.event.title + ' created.'; }
function onRejected(e) { last = e.detail.reason === 'overlap' ? 'Refused: that room is already booked.' : 'Refused by the app.'; }
```

**Editing an event** — Enter or a double click on an event opens the built-in editor; Enter on an empty slot, or a drag over empty slots, opens it on a new one. It edits the title, the start and end, all day, how the event repeats — every day, week (on which weekdays), month or year, and until when — the resource and the notes. Save asks `before-save`, Delete `before-remove`. On an occurrence of «Stand-up», a weekly series, it asks first whether the change is for this occurrence or the whole series. The app adds its own fields with `@snippet editorFields(e, set)` — here a client, saved with the event; `@snippet editorContent(e, actions)` draws the editor's content instead, and `editor="none"` turns it off.

```html
<pdx-scheduler label="Team, editable" view="week" :date="today" ::events="items" :views="['week', 'month', 'agenda']" scroll-to="08:00"
  @save="onSave" @remove="onRemove">
  @snippet editorFields(e, set) {
    <pdx-form-field label="Client">
      <pdx-input :value="e.client ?? ''" @value-change="set({ client: $event.detail.value })"></pdx-input>
    </pdx-form-field>
  }
</pdx-scheduler>
<p class="pdx-txt-small pdx-ink-muted" aria-live="polite">{{ last }}</p>
```

```js
import { at } from './week.pdx';

const today = at(1);
let items = $signal([
  { id: 'standup', title: 'Stand-up', start: at(0, '09:00'), end: at(0, '09:15'), rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' },
  { id: 'review', title: 'Design review', start: at(1, '11:00'), end: at(1, '12:30'), client: 'Northwind', notes: 'Bring the print proofs.' },
  { id: 'offsite', title: 'Offsite', start: at(3), end: at(5), allDay: true },
]);
let last = $signal('Nothing saved yet.');

function onSave(e) {
  const d = e.detail;
  const scope = d.scope === 'series' ? ', the whole series' : d.scope === 'occurrence' ? ', this occurrence' : '';
  last = d.event.title + (d.isNew ? ' created' : ' saved') + scope + (d.event.client ? ' — client ' + d.event.client : '') + '.';
}
function onRemove(e) {
  last = e.detail.event.title + (e.detail.scope === 'occurrence' ? ', this occurrence,' : '') + ' deleted.';
}
```

**Export, import, print** — The bar's «Export» menu saves the period's events as CSV or Excel — one row each, a series as its occurrences — or `events` as iCalendar, the data itself: a series with its rule, an override with the occurrence it replaces, a wall time with its time zone. «Print» prints the view whole, every hour and resource, with the scheduler alone on the page. `exports` chooses what the menu offers. The same are methods for the app's own buttons — `exportCsv()`, `exportXlsx()`, `exportIcs()`, `print()` — and `importIcs(text)` reads a calendar file back, asking `before-import` first. Each answers a promise: what writes and reads the files is loaded the first time one is asked for, and at idle when the bar offers an export.

```html
<div class="demo-row">
  <pdx-button variant="outline" @click="saveIcs()">Save as .ics</pdx-button>
  <label class="pick">Import an .ics <input type="file" accept=".ics,text/calendar" @change="importFile($event)"></label>
</div>
<pdx-scheduler :ref="schedulerEl" label="Team calendar" view="week" :date="today" ::events="items" :views="['week', 'month', 'agenda']" scroll-to="08:00"></pdx-scheduler>
<p class="pdx-txt-small pdx-ink-muted" aria-live="polite">{{ last }}</p>
```

```js
import { at } from './week.pdx';

const today = at(1);
let items = $signal([
  { id: 'standup', title: 'Stand-up', start: at(0, '09:00'), end: at(0, '09:15'), rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' },
  { id: 'launch', title: 'Launch call', start: at(2, '15:00'), end: at(2, '16:00') },
]);
let schedulerEl = $signal(null);
let last = $signal('Nothing exported or imported yet.');

async function saveIcs() {
  const blob = await schedulerEl?.exportIcs();
  if (blob) last = 'Saved ' + items.length + ' events as iCalendar (' + blob.size + ' bytes).';
}
async function importFile(e) {
  const file = e.target.files?.[0];
  if (!file || !schedulerEl) return;
  const result = await schedulerEl.importIcs(await file.text());
  last = result
    ? 'Imported ' + result.events.length + ' events' + (result.skipped.length ? ', skipped ' + result.skipped.length + ': ' + result.skipped.map((s) => s.title + ' (' + s.reason + ')').join('; ') : '') + '.'
    : 'The import was refused.';
  e.target.value = '';
}
```

**Plan a recording session** — Recording needs both the studio and a producer. Split it to move one part independently. Each room has one place. Editing must follow the final recording. Drag a bar across rows or resize its edge. Try moving editing into the producer's meeting.

```html
<div class="demo-row">
  <pdx-button size="sm" :disabled="plan.events.length > 3" @click="split()">Split recording</pdx-button>
  <pdx-button size="sm" variant="outline" @click="tryMeeting()">Check double booking</pdx-button>
  <pdx-button size="sm" variant="outline" @click="reset()">Restore plan</pdx-button>
</div>
<output>{{ plan.events.length }} segments · {{ message }}</output>
<pdx-scheduler label="Recording resources" view="timeline" timeline-scale="day" :views="['timeline']"
  :date="today" :resources="lanes" :events="plan.events" scroll-to="08:00" editor="none"
  @before-create="$event.preventDefault()" @before-move="check" @before-resize="check" @move="save" @resize="save" />
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';
import { resourcePlan, type ResourceTask } from '@pdxui/ui/scheduler/planning';
import { at } from './week.pdx';

const today = at(1);
const capacity = { room: 1, producer: 1, suite: 1 };
const lanes = [{ id: 'room', label: 'Studio' }, { id: 'producer', label: 'Producer' }, { id: 'suite', label: 'Edit suite' }];
const tasks: ResourceTask[] = [
  { id: 'rec', title: 'Record', segments: [{ start: at(1, '09:00'), end: at(1, '11:00'), resource: ['room', 'producer'] }] },
  { id: 'meet', title: 'Meeting', segments: [{ start: at(1, '12:00'), end: at(1, '13:00'), resource: 'producer' }] },
  { id: 'edit', title: 'Edit', after: ['rec'], segments: [{ start: at(1, '12:00'), end: at(1, '14:00'), resource: 'suite' }] },
];
const schedule = createDataSource({ data: tasks, pageSize: 0 });
const plan = $derived(resourcePlan(schedule, capacity));
let message = $signal('Ready');
type Change = CustomEvent<{ event: { id: string }; to: { start: string; end: string; resource?: string | string[] } }>;
function check(e: Change) {
  const proposal = plan.change(e.detail.event.id, e.detail.to);
  if (proposal.conflicts.length) {
    e.preventDefault();
    message = 'Blocked by ' + proposal.conflicts[0].kind;
  }
}
function save(e: Change) {
  const proposal = plan.change(e.detail.event.id, e.detail.to);
  if (!proposal.conflicts.length) schedule.update(proposal.item);
  message = 'Updated ' + proposal.item.title;
}
function split() {
  const first = plan.events.find(item => item.id === 'rec:0')!;
  const middle = Math.floor((Date.parse(first.start) + Date.parse(first.end)) / 2);
  const proposal = plan.split(first.id, new Date(middle).toISOString());
  if (!proposal.conflicts.length) schedule.update(proposal.item);
  message = 'Recording split in two';
}
function tryMeeting() {
  const test = plan.change('edit:0', { start: at(1, '12:00'), end: at(1, '13:00'), resource: 'producer' });
  message = test.conflicts.length ? 'Blocked by ' + test.conflicts[0].kind : 'Available';
}
function reset() {
  for (const task of tasks) schedule.update(task);
  message = 'Ready';
}
onDestroy(() => schedule.dispose());
```

**Timeline** — `view="timeline"` puts each resource on a row along the period: `timeline-scale` is a day of slots, a week or a month of days, or a year of months. A resource's `children` sit under it, and the parent opens and closes with a click, Enter or the arrows. Events that overlap stack in their row. Only the rows and columns in view are drawn, so this fleet of 200 vans costs what a screenful does.

```html
<pdx-segmented label="Timeline scale" :value="scale" options='["day","week","month","year"]' @value-change="e => scale = e.detail.value"></pdx-segmented>
<pdx-scheduler label="Fleet" view="timeline" :timeline-scale="scale" :date="today" :resources="fleet" :events="jobs" :views="['timeline']" scroll-to="08:00"></pdx-scheduler>
```

```js
import { at } from './week.pdx';

const today = at(1);
let scale = $signal('week');
// Two depots of vans, then the long tail of the fleet.
const fleet = [
  { id: 'north', label: 'North depot', children: [{ id: 'n1', label: 'Van N1', color: 'oklch(0.6 0.15 250)' }, { id: 'n2', label: 'Van N2', color: 'oklch(0.6 0.15 250)' }] },
  { id: 'south', label: 'South depot', children: [{ id: 's1', label: 'Van S1', color: 'oklch(0.6 0.15 150)' }, { id: 's2', label: 'Van S2', color: 'oklch(0.6 0.15 150)' }] },
  ...Array.from({ length: 196 }, (_, i) => ({ id: 'v' + i, label: 'Van ' + (i + 1) })),
];
const jobs = [
  { id: 'j1', title: 'Delivery', start: at(1, '08:30'), end: at(1, '12:00'), resource: 'n1' },
  { id: 'j2', title: 'Pickup', start: at(1, '10:00'), end: at(1, '11:30'), resource: 'n1' },
  { id: 'j3', title: 'Service', start: at(0), end: at(3), resource: 'n2', color: 'var(--pdx-color-warning)' },
  { id: 'j4', title: 'Long haul', start: at(1, '14:00'), end: at(3, '18:00'), resource: 's1' },
  { id: 'j5', title: 'Inspection', start: at(2, '09:00'), end: at(2, '10:00'), resource: 'south' },
  ...Array.from({ length: 196 }, (_, i) => ({ id: 'f' + i, title: 'Route ' + (i + 1), start: at(1 + (i % 3), '09:00'), end: at(1 + (i % 3), '15:00'), resource: 'v' + i })),
];
```

**Gantt · June campaign** — Design and copy wait for the brief. Publishing needs both. Move a bar along its own row, or focus it and use Space, arrows and Enter. Weekends and June 12 are closed. Bars span elapsed time. Float counts how many workdays a task can slip without delaying the launch. Extend Design and watch how much time Copy gains.

```html
@if (!opened) {
  <pdx-button @click="opened = true">Plan the launch</pdx-button>
}
@defer (when (opened)) {
  <div class="tools">
    <pdx-button size="sm" @click="extend()">Extend design</pdx-button>
    <pdx-button size="sm" variant="outline" :disabled="!changes?.canUndo()" @click="changes?.undo(); notice = ''">Undo</pdx-button>
    <pdx-button size="sm" variant="outline" :disabled="!changes?.canRedo()" @click="changes?.redo(); notice = ''">Redo</pdx-button>
  </div>
  <p class="pdx-txt-small" role="status">{{ notice }} Publish on {{ release }}.</p>
  <p class="pdx-txt-small">Critical tasks · {{ critical }}</p>
  <pdx-scheduler label="Campaign timeline" view="timeline" timeline-scale="month"
    date="2026-06-01" :views="['timeline']" :resources="lanes" :events="bars"
    editor="none" readonly @before-move="checkMove" @move="move"></pdx-scheduler>
  <pdx-data-grid label="Dependencies" :columns="columns" :data="rows"></pdx-data-grid>
}
```

```js
import { addDays, createTaskPlan, isWeekend, type ScheduleTask } from '@pdxui/core';

type Task = ScheduleTask & { title: string };
type Move = CustomEvent<{ event: { id: string }; to: { start: string; resource?: string } }>;
const days = Array.from({ length: 30 }, (_, i) => addDays('2026-06-01', i))
  .filter(day => !isWeekend(day) && day !== '2026-06-12');
const initial: Task[] = [
  { id: 'brief', title: 'Brief', duration: 2 },
  { id: 'design', title: 'Design', duration: 2, after: ['brief'] },
  { id: 'copy', title: 'Copy', duration: 1, after: ['brief'] },
  { id: 'publish', title: 'Publish', duration: 1, after: ['design', 'copy'] },
];
const columns = [
  { field: 'title', header: 'Task' }, { field: 'after', header: 'Waits for' },
  { field: 'duration', header: 'Workdays', type: 'number' },
  { field: 'float', header: 'Float', type: 'number' },
  { field: 'start', header: 'Start', minWidth: 120 }, { field: 'finish', header: 'Finish', minWidth: 120 },
];
const lanes = initial.map(task => ({ id: task.id, label: task.title }));
const project = createTaskPlan({ tasks: initial, workdays: days });
const changes = project.history;
let opened = $signal(false);
let notice = $signal('');
const plan = $derived(project.rows());
const critical = $derived(plan.filter(row => row.critical).map(row => row.task.title).join(', '));
const release = $derived(plan.find(row => row.id === 'publish')!.start);
const rows = $derived(plan.map(({ task, start, finish, float }) => ({
  ...task, after: task.after?.join(', ') || '—', start, finish, float,
})));
const bars = $derived(plan.map(({ task, start, finish }) => ({
  id: task.id, title: task.title, resource: task.id, start, end: addDays(finish, 1),
  allDay: true, draggable: true, resizable: false,
})));

function checkMove(e: Move) {
  const { event, to } = e.detail;
  if (to.resource !== event.id) {
    notice = 'Move a task within its own row.';
    e.preventDefault();
    return;
  }
  try {
    const proposed = project.preview(event.id, { earliest: to.start });
    if (proposed.find(row => row.id === event.id)?.start === to.start) return;
    notice = 'Choose an open day after all prerequisites.';
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    notice = error.message + '.';
  }
  e.preventDefault();
}
function move(e: Move) {
  project.move(e.detail.event.id, e.detail.to.start);
  notice = '';
}
function extend() {
  try {
    const design = plan.find(row => row.id === 'design')!.task;
    project.edit('design', { duration: design.duration + 1 });
    notice = '';
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    notice = error.message + '.';
  }
}
```

**What an event draws** — The `event` snippet draws an event's content; the scheduler keeps its place, its size and its accessible name. Without the snippet an event shows its time and title.

```html
<pdx-scheduler label="Clinic" view="days" :days="3" :date="start" :events="visits" start-hour="08:00" end-hour="18:00" scroll-to="08:00">
  @snippet event(e) {
    <strong>{{ e.title }}</strong>
    <span class="pdx-ink-muted">{{ e.patient }} · {{ e.reason }}</span>
  }
</pdx-scheduler>
```

```js
import { at } from './week.pdx';

const start = at(1);
const visits = [
  { id: 'v1', title: 'Check-up', patient: 'Fido', reason: 'booster', start: at(1, '09:00'), end: at(1, '09:45') },
  { id: 'v2', title: 'Surgery', patient: 'Birba', reason: 'spay', start: at(2, '10:00'), end: at(2, '12:00'), color: 'oklch(0.55 0.18 25)' },
  { id: 'v3', title: 'Follow-up', patient: 'Argo', reason: 'limping', start: at(3, '15:00'), end: at(3, '15:30') },
];
```

**Working week and hours** — Without `weekends` the week is Monday to Friday. `start-hour` and `end-hour` bound the visible day, `slot-minutes` sets the grid's step, and `business-hours` shades the time outside work. `time-zone` shows the events in an IANA zone: a start with an offset is an instant, placed at its time there.

```html
<pdx-scheduler label="Support rota" :weekends="false" first-day="1" start-hour="07:00" end-hour="19:00" slot-minutes="15" time-zone="America/New_York" :business-hours="hours" :events="shifts"></pdx-scheduler>
```

```js
import { at } from './week.pdx';

const hours = { 1: { start: '08:00', end: '17:00' }, 2: { start: '08:00', end: '17:00' }, 3: { start: '08:00', end: '17:00' }, 4: { start: '08:00', end: '17:00' }, 5: { start: '08:00', end: '13:00' } };
const shifts = [
  { id: 's1', title: 'Early shift', start: at(0, '07:00'), end: at(0, '11:00') },
  { id: 's2', title: 'Hand-over', start: at(2, '13:00'), end: at(2, '13:15') },
  // 14:00 UTC is 09:00 in New York in winter, 10:00 in summer.
  { id: 's3', title: 'Global sync', start: at(3, '14:00') + 'Z', end: at(3, '15:00') + 'Z' },
];
```
