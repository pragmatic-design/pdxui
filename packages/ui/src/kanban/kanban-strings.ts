// The English defaults of 'kanban', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// A move said out loud: `{title}` is the card, `{column}` the column's label, `{position}` and
// `{total}` its place in it, counted from 1. `count` / `countLimit` are the column's header count.
// `move` names a card's Move menu button; the menu's entries are `up`…`moveTo`.
registerComponentStrings('kanban', {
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
});
