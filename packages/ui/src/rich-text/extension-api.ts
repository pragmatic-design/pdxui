// An application can extend an existing preset without registering an editor.
export { StarterKit, MinimalKit, DocumentKit } from './extensions/starter-kit.js';
export { shortcut, type Extension, type CommandFn, type EditorStateRef } from './state/plugin.js';
export { createTransaction } from './state/state.js';
export { toggleMark } from './commands/base.js';
export { marksAtSelection, createSelection, selFrom, selTo } from './model/selection.js';
