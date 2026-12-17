// The English defaults of 'sortable-list', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// The reorder said out loud. `position` is the one a screen-reader user hears most, and it
// speaks the POSITION rather than the index — "2 of 5", not "index 1" — which is dnd-kit's rule
// and the difference between a usable announcement and a debugging one. `instructions` is the
// off-screen text every handle points at with aria-describedby; `draggable` is the handle's
// aria-roledescription, which replaces the deprecated aria-grabbed.
registerComponentStrings('sortable-list', {
    draggable: 'draggable',
    reorder: 'Reorder {label}',
    instructions: 'Press Space or Enter to lift the item, the arrow keys to move it, Space or Enter to drop it, and Escape to cancel.',
    position: 'Position {position} of {total}.',
    lifted: '{label} lifted.',
    dropped: '{label} dropped.',
    cancelled: 'Reorder cancelled.',
});
