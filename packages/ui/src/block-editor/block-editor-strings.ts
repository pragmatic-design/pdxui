import { registerComponentStrings } from '@pdxui/core';
import { uiString } from '../shared/i18n';

registerComponentStrings('block-editor', {
    title: 'Document', count: '{count} blocks', single: '{count} block', add: 'Add block', undo: 'Undo', redo: 'Redo',
    preview: 'Preview', edit: 'Edit', actions: 'Block actions', insert: 'Insert below', change: 'Turn into',
    text: 'Paragraph', heading: 'Heading', quote: 'Quote', bullet: 'Bullet', code: 'Code', task: 'Checklist',
    image: 'Image caption', check: 'Complete task {index}', missing: 'Media unavailable · {ref}',
    duplicate: 'Duplicate', remove: 'Delete', up: 'Move up', down: 'Move down', close: 'Close',
    search: 'Find a command', empty: 'No matching commands', field: '{type} {index}',
    hint: 'Write, or type / for commands', shortcut: 'Type / on an empty line to choose a block type.',
    jump: 'Go to block', previous: 'Previous blocks', next: 'Next blocks', range: '{first}–{last} of {total}',
    unavailable: 'Dragging is unavailable. Use Move up and Move down instead.',
    invalid: 'Unable to open the document. Check the format and block IDs.',
});
export const text = (key: string) => uiString('block-editor', key);
