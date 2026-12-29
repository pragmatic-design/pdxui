import { registerComponentStrings } from '@pdxui/core';
import { uiString } from '../shared/i18n';

registerComponentStrings('diagram', {
    label: 'Diagram', board: 'Whiteboard', failed: 'Could not open this document.',
    smaller: 'Zoom out', larger: 'Zoom in', fit: 'Fit', note: 'New note', text: 'Item text',
    pen: 'Pen', stroke: 'Sketch', undo: 'Undo', redo: 'Redo', map: 'Board overview', next: 'Next section',
});

export const caption = (key: string) => uiString('diagram', key);
