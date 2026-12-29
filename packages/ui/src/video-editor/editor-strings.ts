import { registerComponentStrings } from '@pdxui/core';
import { uiString } from '../shared/i18n';

registerComponentStrings('video-editor', {
    select: 'Select range', selection: 'Selection', undo: 'Undo', redo: 'Redo', reset: 'Reset',
    start: 'Start (s)', end: 'End (s)', in: 'Mark in', out: 'Mark out',
    load: 'Load timeline', preview: 'Play selection', export: 'Export selection',
    working: 'Preparing file…', ready: 'File ready.', failed: 'Export failed. Try again.',
    cancel: 'Cancel export', invalid: 'Choose a start before the end, within the video.',
    move: 'Move selection with arrows, hold Shift for whole seconds', smaller: 'Zoom out', larger: 'Zoom in',
    samples: 'Frame preview unavailable. You can still trim by time.',
    live: 'Trimming requires a video with a known duration.',
});
export const text = (key: string) => uiString('video-editor', key);
