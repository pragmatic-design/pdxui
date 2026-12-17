// The English defaults of 'scheduler', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `toolbar` names the bar above the grid, `views` its view buttons; `daysView` is the N-days view,
// `{count}` its days. `time` and `resource` name the grid's corner headers. `eventName` is an
// event's accessible name: `{title}`, then `{when}` (its time or «All day», and its date).
// `eventNameTimeFirst` names a month's timed event, which shows `{time}` before `{title}`: the name
// says what is shown, in that order (WCAG 2.5.3), then `{when}`, its days.
// `more` is the month's «+N» on a day, `moreName` its name (`{date}` the day it opens); `dayName` is
// a day of the year view with `{count}` events; `noEvents` is the agenda with nothing in its period.
// `instructions` is the off-screen text a movable event points at with aria-describedby; `lifted`
// is said when Space picks an event up, `{when}` its time, days and resources; `cancelled` when
// Escape puts it back. `createInstructions` describes the grid where events can be created;
// `selected` is said at each Shift+arrow over empty cells, `{when}` the range; `selectCancelled` when
// Escape drops it. `menu` names an event's ⋯ button, `moveItem` and `resizeItem` its two choices;
// `picked` / `pickedResize` are said when one of them picks the event up, for a click on a slot.
// `editEvent` names the built-in editor's dialog (`newEvent` a new one's); the `…Field`, `startDate`
// and the like label its controls; `titleRequired` and `endBeforeStart` are its errors; `saved` and
// `deleted` are said when a save or a delete is done. `applyTo` asks, on an occurrence of a series,
// how far a change goes (`thisOccurrence`, `wholeSeries`); how an event repeats is
// pdx-recurrence-editor's, and its strings are its own (#1681). `export` names the bar's menu and `exportCsv` / `exportXlsx` /
// `exportIcs` its formats, `print` its last item; `startColumn` and `endColumn` head an exported
// file's columns. `viewMenu` names the narrow bar's menu of views by the view on screen.
registerComponentStrings('scheduler', {
    label: 'Scheduler', toolbar: 'Calendar', previous: 'Previous period', next: 'Next period', today: 'Today',
    views: 'View', day: 'Day', week: 'Week', daysView: '{count} days', month: 'Month', year: 'Year', agenda: 'Agenda', timeline: 'Timeline',
    allDay: 'All day', time: 'Time', resource: 'Resource', eventName: '{title}, {when}', eventNameTimeFirst: '{time} {title}, {when}',
    more: '+{count} more', moreName: '{count, plural, one {# more event} other {# more events}}, {date}',
    dayName: '{date}, {count, plural, =0 {no events} one {# event} other {# events}}', noEvents: 'No events in this period',
    newEvent: 'New event', moved: '{title} moved', resized: '{title} resized', created: '{title} created',
    refused: '{title} not changed', overlapRefused: '{title} not changed: it would overlap {count, plural, one {# event} other {# events}}',
    instructions: 'Press Space to pick the event up, the arrow keys to move it, Shift and the arrow keys to move its end, Alt, Shift and the arrow keys to move its start, Space or Enter to drop it, and Escape to cancel.',
    lifted: '{title} lifted. {when}.', cancelled: 'Move cancelled. {title} is back.',
    createInstructions: 'Shift and the arrow keys select empty slots, Enter creates an event over them, and Escape cancels.',
    selected: '{when} selected.', selectCancelled: 'Selection cancelled.',
    menu: 'Change {title}', moveItem: 'Move', resizeItem: 'Resize',
    picked: '{title} picked up. Choose the slot to move it to, or press Escape.',
    pickedResize: '{title} picked up. Choose the slot it should end in, or press Escape.',
    editEvent: 'Edit event', titleField: 'Title', startsField: 'Starts', endsField: 'Ends',
    startDate: 'Start date', startTime: 'Start time', endDate: 'End date', endTime: 'End time', notesField: 'Notes',
    save: 'Save', delete: 'Delete', cancel: 'Cancel',
    titleRequired: 'Give the event a title.', endBeforeStart: 'The end must come after the start.',
    saved: '{title} saved', deleted: '{title} deleted',
    applyTo: 'Apply to', thisOccurrence: 'This occurrence', wholeSeries: 'The whole series',
    export: 'Export', exportCsv: 'CSV (.csv)', exportXlsx: 'Excel (.xlsx)', exportIcs: 'iCalendar (.ics)',
    startColumn: 'Start', endColumn: 'End', print: 'Print', viewMenu: 'View: {view}',
});
