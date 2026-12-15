// The English defaults for every user-visible string @pdxui/ui renders.
//
// They live in one file, keyed by component, for one reason: a consumer translating the library
// needs to SEE the list. Scattered across forty components they would be invisible, and an Italian
// app would ship with "Close dialog", "Previous page" and "Pagination" in its accessibility tree
// because nothing named them. `packages/core/tests/i18n-no-literal-strings.test.ts` fails on a new
// literal, so this file is the only place a string can be added.
//
// The grid keeps its own registry (`data-grid/grid-i18n.ts`): it has ~60 keys of its own and moving
// them here would bury this list.

import { registerComponentStrings, getComponentString, formatMessage, componentStringsChanged, effect } from '@pdxui/core';

/** component → key → English default. */
const DEFAULTS: Record<string, Record<string, string>> = {
    'app-layout': { mainNav: 'Main navigation', aside: 'Secondary' },
    // `pin` and `unpin` name the pin beside an entry, `{name}` the entry's label; `noMatch` holds the
    // search as `{query}`.
    'app-shell': {
        nav: 'Main navigation', all: 'All', favourites: 'Favourites', recent: 'Recent',
        search: 'Search', close: 'Close', noMatch: 'Nothing matches “{query}”',
        pin: 'Pin {name}', collapse: 'Collapse navigation', expand: 'Expand navigation', menu: 'Menu',
    },
    // Names and button texts here rather than as prop defaults, which no locale could reach. The
    // prop still wins when it is set; these are what the component says when it is not.
    // `typeToConfirm` holds the text to type as `{text}`: the component renders it in <strong>, so the
    // sentence is split around the placeholder, never concatenated. The confirm service,
    // `dialog.confirm()`, reads these same keys.
    'alert-dialog': { confirm: 'Confirm', cancel: 'Cancel', title: 'Are you sure?', typeToConfirm: 'Type {text} to confirm:' },
    'auto-form': { submit: 'Save', reset: 'Reset' },
    'edit-drawer': { save: 'Save', cancel: 'Cancel', edit: 'Edit', new: 'New' },
    // What a component shows when the prop that names the text is not set.
    'empty-state': { title: 'No data' },
    'error-boundary': { retry: 'Retry', maxRetries: 'Max retries reached', message: 'Something went wrong.' },
    'infinite-scroll': { end: 'No more data', loading: 'Loading...' },
    // `toggle` names a panel's toggle when the group has no label to name it.
    'field-group': { edit: 'Edit', toggle: 'Show or hide section' },
    // The bar's two buttons, when `submit-label` / `reset-label` are not set (`reset-label="none"` hides
    // the reset button). Registered by pdx-form-actions itself before it moved to .pdx (#1210).
    'form-actions': { submit: 'Submit', reset: 'Reset' },
    // What a refused submit says, once, in the form's polite status (#1920): the fields in error.
    form: { invalid: '{count, plural, one {# field to fix} other {# fields to fix}}' },
    list: { empty: 'No items' },
    // The error state of a data component (#1916), in the empty state's place when a load failed:
    // pdx-list, pdx-chart, pdx-entity-grid, pdx-kanban and pdx-scheduler (shared/data-error.ts).
    'data-error': { title: 'The data could not be loaded.', retry: 'Retry' },
    // `field` names one culture's field, `{label}` the field's and `{language}` the culture's own name;
    // `missing` follows a culture's name, in its tab, while it has no text.
    // `language` names the flag layout's prefix, the menu of the cultures; `{language}` is the active one's name.
    // `allLanguages` names the `expandable` button that opens every culture in a dialog.
    'localized-input': { label: 'Text', languages: 'Languages', field: '{label} ({language})', missing: 'missing', language: 'Language: {language}', allLanguages: 'All languages' },
    // A move said out loud: `{title}` is the card, `{column}` the column's label, `{position}` and
    // `{total}` its place in it, counted from 1. `count` / `countLimit` are the column's header count.
    // `move` names a card's Move menu button; the menu's entries are `up`…`moveTo`.
    kanban: {
        label: 'Board', roleDescription: 'movable card', empty: 'No cards',
        instructions: 'Press Space or Enter to pick the card up, the arrow keys to move it, Space or Enter to drop it, and Escape to cancel. The Move menu does the same.',
        lifted: '{title} lifted. {column}, position {position} of {total}.',
        moved: '{column}, position {position} of {total}.',
        dropped: '{title} dropped. {column}, position {position} of {total}.',
        refused: 'Move refused. {title} is back in {column}.',
        cancelled: 'Move cancelled. {title} is back in {column}.',
        count: '{count}', countLimit: '{count} of {limit}',
        move: 'Move {title}', up: 'Move up', down: 'Move down', top: 'Move to top', bottom: 'Move to bottom',
        moveTo: 'Move to {column}',
    },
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
    scheduler: {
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
    },
    // `empty` / `signed` name the drawing surface with its state, `{label}` being the field's name;
    // `draw` / `type` are the two ways to sign, `type` the one a keyboard reaches; `cleared` is announced.
    'signature-pad': {
        label: 'Signature', placeholder: 'Sign here', empty: '{label}, empty', signed: '{label}, signed',
        draw: 'Draw', type: 'Type', typeLabel: 'Type your name', clear: 'Clear', undo: 'Undo',
        cleared: 'Signature cleared',
    },
    // The reorder said out loud. `position` is the one a screen-reader user hears most, and it
    // speaks the POSITION rather than the index — "2 of 5", not "index 1" — which is dnd-kit's rule
    // and the difference between a usable announcement and a debugging one. `instructions` is the
    // off-screen text every handle points at with aria-describedby; `draggable` is the handle's
    // aria-roledescription, which replaces the deprecated aria-grabbed.
    'sortable-list': {
        draggable: 'draggable',
        reorder: 'Reorder {label}',
        instructions: 'Press Space or Enter to lift the item, the arrow keys to move it, Space or Enter to drop it, and Escape to cancel.',
        position: 'Position {position} of {total}.',
        lifted: '{label} lifted.',
        dropped: '{label} dropped.',
        cancelled: 'Reorder cancelled.',
    },
    // `add` names the "+" button of `addable`, `more` the menu of the tabs a narrow strip cannot show.
    // `moved` is said when a tab is reordered: `{label}` the tab, `{position}` and `{total}` its new
    // place among the tabs, counted from 1, as the sortable list says it.
    // The context menu of a closable tab (#1931): "after" rather than "to the right", which a
    // right-to-left strip reverses.
    tabs: {
        add: 'Add tab', more: 'More tabs', close: 'Close', closeOthers: 'Close other tabs',
        closeAfter: 'Close tabs after this one', moved: '{label}, position {position} of {total}.',
    },
    // The strength levels are the meter's text, the input's description and a polite announcement.
    'password-input': {
        show: 'Show password', hide: 'Hide password',
        weak: 'Weak', fair: 'Fair', good: 'Good', strong: 'Strong',
    },
    // A row's action buttons are named after the row, `{label}`, not every row's "Edit" and "Delete".
    // `confirmOne` / `confirmMany` title the confirmation a delete asks for; `bulkDelete`
    // is the bulk bar's button, `confirm` the dialog's, `actions` the header of the actions column.
    'entity-grid': {
        add: 'New', actions: 'Actions', edit: 'Edit {label}', delete: 'Delete {label}', bulkDelete: 'Delete', confirm: 'Delete',
        confirmOne: 'Delete {label}?', confirmMany: '{count, plural, one {Delete # record?} other {Delete # records?}}',
    },
    fab: { label: 'Actions' },
    // The zoom / lightbox trigger's name, `{alt}` the image's alt, else `image`; `close` is the
    // lightbox dialog's close button. The rest is the lightbox's (#1612): a gallery's previous and
    // next buttons and its counter, `{current}` of `{total}`; the toolbar's zoom, download and
    // new-tab controls.
    image: {
        view: 'View {alt}', zoom: 'Zoom {alt}', image: 'image', close: 'Close',
        previous: 'Previous image', next: 'Next image', counter: '{current} / {total}',
        zoomIn: 'Zoom in', zoomOut: 'Zoom out', download: 'Download', newTab: 'Open in a new tab',
    },
    progress: { label: 'Progress' },
    rating: { label: 'Rating' },
    // `selected` is the footer count; `{n}` is the number of rows ticked.
    'relation-picker': { add: 'Add selected', selected: '{n} selected' },
    'split-button': { menu: 'More actions' },
    // `success`…`info` are an item's status, read out in place of the dot's colour; an
    // item's own `statusLabel` says it better ("Completed").
    timeline: { pending: 'In progress...', success: 'success', warning: 'warning', error: 'error', info: 'info' },
    // The "N results available" strings are read by screen readers on every keystroke. English
    // pluralisation lives in the default, an ICU plural, so one match is «1 result» (#1771); a locale
    // that needs different rules replaces the whole string, which is why the count is a placeholder
    // and not a concatenation.
    autocomplete: { clear: 'Clear', noResults: 'No results', resultsAvailable: '{n, plural, one {# result available} other {# results available}}' },
    // The "+N" counter's name, `{count}` the people it stands for; `member` names a clickable avatar
    // whose item has no name, `{n}` its position.
    'avatar-group': { more: '{count} more', member: 'Member {n}' },
    // A dot badge's name: `{variant}` is the variant it shows, e.g. "danger indicator".
    badge: { indicator: '{variant} indicator' },
    banner: { close: 'Close' },
    // A badged item's name holds what it shows, in the order shown: the badge sits before the label,
    // "3 Messages" (WCAG 2.5.3, label in name, #1154). A translation keeps the visible words in order.
    'bottom-nav': { label: 'Bottom navigation', badge: '{badge} {label}' },
    // `handle` names the drag handle, a slider over the detents; `height` is its value text.
    'bottom-sheet': { close: 'Close', label: 'Bottom sheet', handle: 'Sheet height', height: '{percent}% of the screen' },
    // `expand` names the collapse ellipsis, a button that shows the hidden part of the path.
    breadcrumb: { label: 'Breadcrumb', expand: 'Show path' },
    // `selected` is the count's text; a locale pluralises it with an ICU block:
    // `{count, plural, one {# selezionato} other {# selezionati}}`.
    // The result of an action's `run` (#1917): its summary, a failed item, and the retry.
    'bulk-actions': {
        label: 'Bulk actions', clearSelection: 'Clear selection', selected: '{count} selected',
        succeeded: '{count} succeeded', failed: '{count} failed', failedItem: '{id}: {reason}', retryFailed: 'Retry failed',
    },
    calendar: { label: 'Calendar' },
    // `label` names the region; `slide` names each slide; the rotation control's two states.
    carousel: {
        next: 'Next slide', previous: 'Previous slide', goToSlide: 'Go to slide {n}',
        label: 'Carousel', slide: '{n} of {total}',
        stopRotation: 'Stop slide rotation', startRotation: 'Start slide rotation',
    },
    // `searchLabel` names the search input, `results` its listbox, `clear` the clear button.
    cascader: { level: 'Level {n}', searchLabel: 'Search options', results: 'Search results', clear: 'Clear' },
    // `remove` names a chip's × after what it removes, not just "Remove".
    chip: { remove: 'Remove {label}' },
    // The name of the menu panel (role="menu").
    'context-menu': { label: 'Context menu' },
    // The collapse toggle's name when the fieldset has no legend to name it.
    fieldset: { toggle: 'Show or hide section' },
    // `area` is the colour area's value text, `dialog` the popup's name.
    'color-picker': {
        clear: 'Clear color', color: 'Color', presets: 'Color presets',
        hex: 'Hex color', hue: 'Hue', opacity: 'Opacity', pick: 'Pick color',
        area: 'Saturation {s}%, brightness {v}%, {color}', dialog: 'Color picker',
    },
    command: {
        palette: 'Command palette', commands: 'Commands',
        noResults: 'No results', commandsAvailable: '{n, plural, one {# command available} other {# commands available}}', search: 'Search commands',
        // The visible texts: `noResults` above is what the live region announces, `empty`
        // is the message in the list, and the three hints are the footer's.
        placeholder: 'Type a command...', empty: 'No results found.',
        navigate: 'Navigate', select: 'Select', close: 'Close',
    },
    dialog: { close: 'Close dialog', label: 'Dialog' },
    drawer: { close: 'Close', label: 'Drawer' },
    'dropdown-menu': { label: 'Menu' },
    // pdx-file-manager (#1710). `root` is the first crumb, the top folder's name. `newFolderName` is
    // the name a new folder starts with, for the user to change; `newFolder` the button. The `error*`
    // strings say why the provider refused, by the FileProviderError's code; `errorFailed` is any other
    // failure. `deleteTitle` asks before deleting `{n}` entries.
    'file-manager': {
        label: 'Files', root: 'Files', toolbar: 'File actions', newFolder: 'New folder', newFolderName: 'New folder',
        upload: 'Upload', rename: 'Rename', renameLabel: 'New name for {name}', delete: 'Delete', view: 'View',
        icons: 'Icons', details: 'Details', search: 'Search in this folder', name: 'Name', size: 'Size',
        modified: 'Modified', empty: 'This folder is empty', noMatch: 'Nothing here matches', choose: 'Choose',
        dropHint: 'Drop files here to upload',
        uploading: '{n, plural, one {Uploading # file…} other {Uploading # files…}}',
        uploaded: '{n, plural, one {# file uploaded} other {# files uploaded}}',
        deleteTitle: '{n, plural, one {Delete # item?} other {Delete # items?}}',
        deleteMessage: 'This cannot be undone.',
        deleted: '{n, plural, one {# item deleted} other {# items deleted}}',
        folders: 'Folders', moved: '{n, plural, one {# item moved} other {# items moved}}',
        // The context menu's entries (rename, delete, newFolder and upload are the toolbar's), what a
        // copy announces, and a column head's name while the details are sorted by it.
        open: 'Open', cut: 'Cut', copy: 'Copy', paste: 'Paste',
        copied: '{n, plural, one {# item copied} other {# items copied}}',
        sortedAscending: '{column}, sorted ascending', sortedDescending: '{column}, sorted descending',
        // The preview pane (`show-preview`): its name, what it says with no entry selected or none it
        // can draw, a PDF's link, and what a folder's details say it is.
        preview: 'Preview', previewEmpty: 'Select a file to preview it', previewNone: 'No preview available',
        openNewTab: 'Open in a new tab', folder: 'Folder',
        selectedCount: '{n, plural, one {# selected} other {# selected}}',
        errorNotFound: 'It is no longer there.', errorConflict: 'That name is already taken.',
        errorForbidden: 'You are not allowed to do that.', errorInvalid: 'That name cannot be used.',
        errorFailed: 'That did not work. Try again.',
    },
    // `drop` is the dropzone's text and name when `label` is not set. `remove` names a
    // file's × after the file; `rejected` is one refused file under the zone, `{reason}` one of
    // tooLarge / notAccepted / tooMany; the upload errors show in the file's row.
    'file-upload': {
        remove: 'Remove {name}', drop: 'Drop files here or click to browse', maxSize: 'Max {size}',
        rejected: '{name}: {reason}', tooLarge: 'File too large (max {size})', notAccepted: 'File type not accepted',
        tooMany: 'Too many files (max {n})', uploadFailed: 'Upload failed ({status})', networkError: 'Network error',
        // With `directory` (#1704): the zone's label, and why a dropped folder is refused when it cannot be read.
        dropFolder: 'Drop a folder here or click to browse', unreadable: 'Could not be read',
        // With `edit` (#1861): the dialog an image is edited in before it is added, and its two buttons.
        editTitle: 'Edit {name}', editApply: 'Apply', editCancel: 'Cancel',
    },
    // `dialog` names the field picker, the popover "+ Add Filter" opens.
    // A chip's label and its ✕ are named after the chip, so two chips do not read the same.
    'filter-builder': {
        clearAll: 'Clear all', removeFilter: 'Remove filter: {filter}', editFilter: 'Edit filter: {filter}',
        selectField: 'Select field...', addFilter: '+ Add Filter', dialog: 'Add filter',
        // Saved filters (#1621): the menu, its empty list, the name form and the overwrite question.
        saved: 'Saved filters', savedEmpty: 'No saved filters', saveAs: 'Save as…', save: 'Save', cancel: 'Cancel',
        name: 'Filter name', renameShort: 'Rename', rename: 'Rename {name}', deleteShort: 'Delete', delete: 'Delete {name}',
        overwrite: '“{name}” already exists. Overwrite it?', overwriteYes: 'Overwrite',
    },
    input: { clear: 'Clear', loading: 'Loading' },
    'json-editor': {
        apply: 'Apply', cancel: 'Cancel', edit: 'Edit…', empty: 'No items — use "＋ Add item" below.',
        addItem: '＋ Add item', removeItem: 'Remove item {n}',
        // The summary beside a complex field: a list's rows, and an object that has a value or not.
        items: '{n, plural, one {# item} other {# items}}', none: 'empty', set: 'set',
    },
    mention: { label: 'Mentions' },
    menubar: { label: 'Menu' },
    'nav-menu': { label: 'Navigation', badge: '{label}, {badge} new', noResults: 'No results', resultsAvailable: '{n, plural, one {# result available} other {# results available}}' },
    // pdx-notification-center (#1700): `label` names the bell and the panel; `bellUnread` is the
    // bell's name while some are unread, `{n}` how many; `arrived` is announced when one comes in.
    'notification-center': {
        label: 'Notifications', bellUnread: 'Notifications, {n} unread', markAll: 'Mark all as read',
        filter: 'Show', all: 'All', unread: 'Unread', today: 'Today', yesterday: 'Yesterday',
        empty: 'No notifications', emptyUnread: 'No unread notifications', loading: 'Loading…',
        remove: 'Remove {title}', arrived: 'New notification: {title}',
    },
    // `label` names the group of cells; a cell says its place in it. A masked entry is a PIN, not a
    // one-time code: its own group name, `maskedLabel`.
    'otp-input': { digit: 'Digit {n} of {total}', label: 'Verification code', maskedLabel: 'PIN' },
    navbar: { mainNav: 'Main navigation', toggle: 'Toggle menu' },
    // `negative` names the sign toggle, pressed while the value is negative.
    'number-input': { increase: 'Increase', decrease: 'Decrease', negative: 'Negative', caretHint: 'The arrow keys change the digit before the cursor' },
    // `ok` is the button of the `dialog.alert()` service.
    overlay: { close: 'Close', ok: 'OK' },
    'page-header': { breadcrumb: 'Breadcrumb' },
    // pdx-pdf-viewer (#1714). `label` names the pages when the viewer's `label` is not set; `page` names
    // each page and each thumbnail, and is what going to a page announces; `of` follows the page number
    // field. `panel` is the side panel's button, `find` the find button and field; `match` counts the
    // matches beside the field and is what moving between them announces.
    'pdf-viewer': {
        label: 'PDF document', toolbar: 'Document tools', previous: 'Previous page', next: 'Next page',
        pageNumber: 'Page number', of: 'of {n}', page: 'Page {n} of {count}',
        zoomOut: 'Zoom out', zoomIn: 'Zoom in', zoom: 'Zoom', fitWidth: 'Fit width', fitPage: 'Fit page',
        rotate: 'Rotate clockwise', error: 'The document could not be opened.',
        panel: 'Side panel', thumbnails: 'Thumbnails', outline: 'Outline',
        find: 'Find in document', findPrevious: 'Previous match', findNext: 'Next match', closeFind: 'Close find',
        match: '{n} of {count}', noMatches: 'No matches',
        print: 'Print', preparingPrint: 'Preparing to print…', printError: 'The document could not be printed.',
        download: 'Download',
        // The signature fields (#1714): the design mode's toolbar and the kinds it places.
        fields: 'Signature fields', signature: 'Signature', initials: 'Initials', date: 'Date', text: 'Text',
        required: 'Required', removeField: 'Remove field', movableField: 'movable field',
        fieldInstructions: 'Arrow keys move the field; with Shift, further. Alt with the arrow keys resizes it. Delete removes it.',
        // A field's name, «Signature, page 2, required, filled in», joined with commas.
        fieldName: '{kind}, page {page}', isRequired: 'required', filled: 'filled in',
        // The sign mode's toolbar, and the pad a signature or initials are drawn in.
        signing: 'Signing', fieldsCount: 'Fields: {count}', fieldOf: 'Field {n} of {count}',
        previousField: 'Previous field', nextField: 'Next field',
        requiredLeft: 'Required fields left: {n}', readyToFinish: 'Every required field is filled in', finish: 'Finish',
        signatureTitle: 'Your signature', initialsTitle: 'Your initials', apply: 'Apply', cancel: 'Cancel',
    },
    pagination: {
        label: 'Pagination', previous: 'Previous page', next: 'Next page',
        first: 'First page', last: 'Last page', pageSize: 'Rows per page',
        // "1–10 of 47": positional, so the separators travel with the translation.
        range: '{from}–{to} of {total}',
        // The range of an empty set.
        none: '0 of 0',
        // A page number button's name.
        page: 'Page {n}',
        // The rows-per-page choice of an unpaged source: every row on one page.
        all: 'All',
    },
    // The toolbar buttons' names. The shortcut is appended at render, outside the string,
    // so a translation cannot lose it: 'Bold' becomes "Bold (Ctrl+B)".
    'rich-text': {
        toolbar: 'Text formatting', label: 'Rich text editor',
        bold: 'Bold', italic: 'Italic', underline: 'Underline', strike: 'Strikethrough', code: 'Code',
        link: 'Link', highlight: 'Highlight', heading1: 'Heading 1', heading2: 'Heading 2', heading3: 'Heading 3',
        heading: 'Heading', quote: 'Blockquote', codeblock: 'Code block', bulletList: 'Bullet list',
        orderedList: 'Ordered list', taskList: 'Task list', list: 'List', image: 'Insert image',
        hr: 'Horizontal rule', undo: 'Undo', redo: 'Redo', source: 'View HTML source',
        alignLeft: 'Align left', alignCenter: 'Align center', alignRight: 'Align right', alignFull: 'Align full',
        // The button whose menu holds the four above, for a paragraph or heading (#1698).
        align: 'Text alignment',
        // The mail-merge variables (#1699): the toolbar button that inserts one, and the list `{{` opens.
        insertVariable: 'Insert variable', variables: 'Variables',
        // The symbol panel's button and title (#1866); the panel's own strings are in rich-text/symbol-strings.ts.
        insertSymbol: 'Special characters',
        // The editor over the whole window, and the document printed alone (#1868).
        fullscreen: 'Full screen', print: 'Print',
        // The toolbar's menu of the groups a narrow toolbar cannot show (#1869).
        more: 'More',
        // The keyboard shortcuts dialog (#1871): its title (also its toolbar button), its groups, and the
        // names of the shortcuts no toolbar button names.
        shortcuts: 'Keyboard shortcuts', groupText: 'Text', groupBlocks: 'Blocks', groupLists: 'Lists',
        groupEditing: 'Editing', heading4: 'Heading 4', heading5: 'Heading 5', heading6: 'Heading 6',
        hardBreak: 'Line break', undoInputRule: 'Undo automatic formatting', selectAll: 'Select all',
        suggestionNext: 'Next suggestion', suggestionPrevious: 'Previous suggestion',
        suggestionInsert: 'Insert suggestion', suggestionClose: 'Close suggestions',
        removeImage: 'Remove image',
        // The link and image popovers (#1697): their fields, buttons, and why a value is refused.
        linkUrl: 'Link URL', linkText: 'Text', linkNewTab: 'Open in a new tab', removeLink: 'Remove link',
        imageUrl: 'Image URL', imageAlt: 'Alt text', imageDecorative: 'Decorative (no alt text)',
        imageWidth: 'Width (px)', imageFromUrl: 'From URL',
        apply: 'Apply', insert: 'Insert', cancel: 'Cancel',
        invalidUrl: 'Enter a valid address', altRequired: 'Describe the image, or mark it decorative',
        invalidWidth: 'Enter a width in whole pixels',
        // The table button: its size grid (`tableSize` names a cell) and the menu it opens inside a table (#1696).
        table: 'Table', insertTable: 'Insert table', tableSize: '{rows} × {cols}',
        addRowBefore: 'Insert row above', addRowAfter: 'Insert row below', addColumnBefore: 'Insert column before',
        addColumnAfter: 'Insert column after', deleteRow: 'Delete row', deleteColumn: 'Delete column',
        deleteTable: 'Delete table', toggleHeaderRow: 'Header row',
        // The colour buttons and their panel; a swatch is named by the theme's role it takes its colour from.
        textColor: 'Text color', highlightColor: 'Highlight color', removeColor: 'Remove color', customColor: 'Custom color',
        colorMuted: 'Muted', colorPrimary: 'Primary', colorAccent: 'Accent', colorDanger: 'Danger',
        colorWarning: 'Warning', colorSuccess: 'Success', colorInfo: 'Info',
        subscript: 'Subscript', superscript: 'Superscript', indent: 'Increase indent', outdent: 'Decrease indent',
        clearFormatting: 'Clear formatting',
        // The find and replace panel (#1864): its name, fields, buttons, and the count of matches.
        find: 'Find', findReplace: 'Find and replace', replaceWith: 'Replace with', findPrevious: 'Previous match',
        findNext: 'Next match', matchCase: 'Match case', wholeWord: 'Whole word', toggleReplace: 'Toggle replace',
        replace: 'Replace', replaceAll: 'Replace all', closeFind: 'Close', findCount: '{current} of {total}',
        noResults: 'No results',
    },
    'search-input': { clear: 'Clear search', searching: 'Searching', placeholder: 'Search...' },
    select: {
        clear: 'Clear', loading: 'Loading', search: 'Search...',
        noResults: 'No results', optionsAvailable: '{n, plural, one {# option available} other {# options available}}',
        create: 'Create "{query}"', listbox: 'Options',
        // A chip's remove button, and the summary chip when `maxTagCount` is 0.
        remove: 'Remove {label}', selected: '{n} selected',
    },
    // pdx-listbox (#1673): its filter field's name and placeholder, its empty state, and its name
    // when the page gives it none.
    listbox: { search: 'Filter options', noResults: 'No options', listbox: 'Options' },
    // Shared popovers over the grid and the filter builder.
    shared: {
        columns: 'Columns', and: 'AND', or: 'OR', apply: 'Apply', clear: 'Clear', selectAll: 'Select all',
        addCondition: '+ Add condition', removeCondition: '- Remove condition',
        // The value list of an enum filter while it loads, and when nothing matches.
        loading: 'Loading…', noMatches: 'No matches',
        // The value inputs' placeholders, and the enum filter's select and search.
        from: 'From…', to: 'To…', value: 'Value...', date: 'Date...', select: 'Select…', search: 'Search…',
    },
    sidebar: { label: 'Sidebar' },
    spinner: { loading: 'Loading' },
    // `minimumOf` / `maximumOf` name the range thumbs of a labelled slider.
    slider: { minimum: 'Minimum', maximum: 'Maximum', value: 'Value', minimumOf: '{label}, minimum', maximumOf: '{label}, maximum' },
    splitter: { label: 'Resize panels' },
    toast: { dismiss: 'Dismiss' },
    toolbar: { label: 'Toolbar' },
    transfer: { label: 'Transfer' },
    // `clear` names the clear button, a glyph with no text; `expand` and `collapse` a branch's toggle,
    // `{label}` the branch.
    'tree-select': { clear: 'Clear', expand: 'Expand {label}', collapse: 'Collapse {label}' },
    // A switch's name when it has neither a label nor an aria-label, nor a field to name it, so a
    // locale can translate it.
    switch: { label: 'Toggle' },
    // `added` / `removed` are announced politely as tags come and go.
    'tag-input': { label: 'Tag input', add: 'Add tag', remove: 'Remove {tag}', added: '{tag} added', removed: '{tag} removed' },
    popover: { label: 'Popover' },
    // pdx-popconfirm's question and its two answers (#1677), when the props leave them empty.
    popconfirm: { title: 'Are you sure?', confirm: 'Confirm', cancel: 'Cancel' },
    // pdx-recurrence-editor (#1681), formerly pdx-scheduler's: `repeats` and the `every…` labels name how
    // often it repeats, `customRule` a rule the fields cannot say, `every` with a `unit…` every how many,
    // `onDays` a weekly rule's weekdays, `monthlyOn` a monthly rule's day — `onMonthDay`, `onLastMonthDay`
    // or `onNthWeekday`, its `nth…` the ordinal — and `repeatEnds` / `endsAfter` / `endsOn` / `times` /
    // `repeatUntil` when it stops. The `summary…` strings make the line under the fields, each wrapping
    // the `{rule}` before it: «Every 2 weeks on Monday and Wednesday, until March 31, 2027».
    'recurrence-editor': {
        label: 'Repeat',
        repeats: 'Repeats', repeatNever: 'Never', everyDay: 'Every day', everyWeek: 'Every week', everyMonth: 'Every month',
        everyYear: 'Every year', customRule: 'Custom rule', every: 'Every',
        unitDays: 'days', unitWeeks: 'weeks', unitMonths: 'months', unitYears: 'years', onDays: 'On',
        monthlyOn: 'On', onMonthDay: 'Day {day}', onLastMonthDay: 'The last day', onNthWeekday: 'The {nth} {weekday}',
        nth1: 'first', nth2: 'second', nth3: 'third', nth4: 'fourth', nthLast: 'last',
        repeatEnds: 'Ends', endsAfter: 'After', endsOn: 'On', times: 'Times', repeatUntil: 'End repeat',
        summaryNone: 'Does not repeat', summaryCustom: 'Custom rule',
        summaryDaily: '{n, plural, one {Every day} other {Every # days}}',
        summaryWeekly: '{n, plural, one {Every week} other {Every # weeks}}',
        summaryMonthly: '{n, plural, one {Every month} other {Every # months}}',
        summaryYearly: '{n, plural, one {Every year} other {Every # years}}',
        summaryOnDays: '{rule} on {days}', summaryOnMonthDay: '{rule} on day {day}',
        summaryOnLastMonthDay: '{rule} on the last day', summaryOnNthWeekday: '{rule} on the {nth} {weekday}',
        summaryCount: '{rule}, {n, plural, one {once} other {# times}}', summaryUntil: '{rule}, until {date}',
    },
    // pdx-copy-button's label in its three states (#1678), when the props leave them empty.
    'copy-button': { copy: 'Copy', copied: 'Copied', failed: 'Copy failed' },
    // `back`, `next`, `complete` and `stepOf` are registered by the component itself
    // (`wizard/wizard-strings.ts`) and are NOT repeated here: two defaults for one key means whichever
    // module loads last wins, which is not a thing anyone should have to reason about.
    // `stepAnnounce` is said politely when the step changes.
    wizard: { navigation: 'Wizard navigation', steps: 'Wizard steps', stepAnnounce: 'Step {current} of {total}: {label}' },
    // `category` heads the data table's first column, `legend` names the legend's button group,
    // `gauge` is a gauge's name with its reading.
    chart: {
        summary: '{type} chart', points: ', {n} data points',
        category: 'Category', legend: 'Legend', gauge: '{label}: {value} of {min}–{max}', gaugeLabel: 'Gauge',
        // A selected point (#1620): after its value in the data table and in what the keyboard announces.
        selected: 'selected',
        // A sankey's node, as the keyboard reads it (#1674): "Budget: in 80, out 80".
        incoming: 'in', outgoing: 'out',
        // A bullet, as the keyboard reads it (#1675); `noTarget` stands for a bullet without one.
        bullet: '{label}: {measure} of target {target}, in band {band}', noTarget: 'none',
        // A treemap's drill-down path (#1676): its name, and its top level's.
        treemapPath: 'Treemap levels', treemapRoot: 'All',
    },
    // The sparkline's text alternative. A short series is read out; a long one is
    // summarised. The separator is a string too: with a decimal comma, "4,1, 4,3" reads badly.
    sparkline: {
        summary: 'Trend: {values}, last {last}',
        summaryLong: 'Trend of {n} values from {first} to {last}, low {min}, high {max}',
        separator: ', ',
        empty: 'No data',
    },
};

/**
 * Install the English defaults. Called once on import. They are defaults, not overrides: an app's
 * `setLocaleStrings` wins over them whether it runs before this or after, and
 * `clearComponentStrings()` drops the overrides and leaves these in place. Exported for
 * the tests that want to start from a known registry.
 */
export function registerUiDefaults(): void {
    for (const [component, strings] of Object.entries(DEFAULTS)) {
        registerComponentStrings(component, strings);
    }
}

registerUiDefaults();

/**
 * Read a string for a component. Reactive: called inside a template function or a `ctx.track`, it
 * re-runs when a locale is loaded.
 *
 * Called once in an imperative `setAttribute` it captures the value of that moment, which is why
 * an attribute written from a library string goes through `uiAttr()` instead.
 */
export function uiString(component: string, key: string): string {
    return getComponentString(component, key)();
}

/**
 * Write an attribute from a library string, and keep it right when the locale changes.
 *
 * `uiString()` inside a template or a `ctx.track()` is already reactive — it reads a computed. This
 * is for the other half, and it is most of them: a component that names an element imperatively.
 *
 *     el.setAttribute('aria-label', uiString('breadcrumb', 'label'));   // captured at build time
 *     uiAttr(el, 'aria-label', () => uiString('breadcrumb', 'label'));  // and kept
 *
 * ONE effect for the whole library, not one per attribute: a locale switch is rare and an effect
 * per element would cost more to keep than the writes cost to repeat. Nothing here keeps a removed
 * component alive, and a `<pdx-router-outlet>` that freezes a page into a DocumentFragment
 * (keepAlive) keeps its translations — which is why a disconnected element is NOT dropped: only a
 * collected one is.
 *
 * The element is held weakly, and so is its `read`: `_readers` is a WeakMap keyed by the element. A
 * `read` written inside a component's setup keeps alive the closure it was made in, and through it
 * `ctx` and the element itself; held in the list beside a WeakRef, it kept every instance that ever
 * called this, and the WeakRef never cleared (#881). A WeakMap's value lives only as long as its key
 * is reachable from somewhere else, so the `read` that reaches its own element no longer holds it.
 */
interface BoundAttr { ref: WeakRef<Element>; attr: string }

const _bound: BoundAttr[] = [];
const _readers = new WeakMap<Element, Map<string, () => unknown>>();
let _watching = false;

/** The key `uiText` binds under: not a valid attribute name, so it cannot collide with one. */
const TEXT = '#text';
/** The prefix `uiProp` binds a property under, `.options`: not a valid attribute name either. */
const PROP = '.';

function write(el: Element, attr: string, value: unknown): void {
    if (attr === TEXT) el.textContent = value as string;
    else if (attr.startsWith(PROP)) (el as unknown as Record<string, unknown>)[attr.slice(PROP.length)] = value;
    else el.setAttribute(attr, value as string);
}

/** Re-apply every live binding and forget the collected ones. */
function reapplyUiAttrs(): void {
    let live = 0;
    for (const entry of _bound) {
        const el = entry.ref.deref();
        const read = el && _readers.get(el)?.get(entry.attr);
        if (!el || !read) continue;
        write(el, entry.attr, read());
        _bound[live++] = entry;
    }
    _bound.length = live;
}

export function uiAttr(el: Element, attr: string, read: () => string): void {
    bind(el, attr, read);
}

/**
 * Write an element's text from a library string, and keep it right when the locale changes: what
 * `uiAttr()` does for an attribute, for a button or a label built imperatively. It replaces the
 * element's children, so it is for an element whose whole content is that string.
 *
 *     todayBtn.textContent = uiString('date-picker', 'today');           // captured at build time
 *     uiText(todayBtn, () => uiString('date-picker', 'today'));          // and kept
 */
export function uiText(el: Element, read: () => string): void {
    bind(el, TEXT, read);
}

/**
 * Write a property of a component built imperatively from library strings, and write it again when
 * the locale changes: a `<pdx-select>` whose `options` name the filter operators. The value is
 * assigned again as a whole, so `read` builds a new one each time.
 *
 *     sel.options = ops.map(op => ({ value: op, label: opLabel(op) }));         // captured
 *     uiProp(sel, 'options', () => ops.map(op => ({ value: op, label: opLabel(op) })));  // and kept
 */
export function uiProp(el: Element, prop: string, read: () => unknown): void {
    bind(el, PROP + prop, read);
}

function bind(el: Element, attr: string, read: () => unknown): void {
    write(el, attr, read());
    let readers = _readers.get(el);
    if (!readers) {
        readers = new Map();
        _readers.set(el, readers);
    }
    // A second binding of the same attribute replaces the read, and keeps the one entry: a footer
    // re-labelled on every step would otherwise add an entry each time.
    const known = readers.has(attr);
    readers.set(attr, read);
    if (!known) {
        _bound.push({ ref: new WeakRef(el), attr });
        // A long list writes thousands of these; without an occasional sweep the array only grows.
        if (_bound.length % 512 === 0) reapplyUiAttrs();
    }
    if (_watching) return;
    _watching = true;
    effect(() => {
        componentStringsChanged();
        reapplyUiAttrs();
    });
}

/**
 * Fill `{name}` placeholders: `format(uiString('pagination','range'), { from, to, total })`. An ICU
 * plural block — `{count, plural, one {# item} other {# items}}` — is resolved for the current locale
 * first, by the same code as `$t()`, so a translation can pluralise a string.
 */
export function format(template: string, values: Record<string, string | number>): string {
    return formatMessage(template, values);
}

/**
 * The text before and after one `{name}` placeholder, for a sentence whose placeholder is rendered as
 * its own node: «Type <strong>DELETE</strong> to confirm:». A translation may move the placeholder
 * anywhere in the sentence; one without it is shown whole, before the node.
 */
export function aroundPlaceholder(template: string, name: string): [before: string, after: string] {
    const token = `{${name}}`;
    const at = template.indexOf(token);
    return at < 0 ? [template, ''] : [template.slice(0, at), template.slice(at + token.length)];
}
