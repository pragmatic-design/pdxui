import { registerComponentStrings } from '@pdxui/core';
import { uiString } from '../shared/i18n';

registerComponentStrings('knowledge-graph-3d', {
    open: '3D', hand: 'Pan', hint: 'Drag to orbit · Shift to pan · Ctrl/⌘ + wheel or pinch to zoom',
    keys: 'Arrows rotate. Alt and drag orbits even in Pan mode. Shift and arrows pan. Plus and minus zoom. Home resets the view. Choose List to browse notes.',
    unavailable: 'The 3D view is unavailable. Use the list, open the map or try 3D again.',
});
export const spatialText = (key: string) => uiString('knowledge-graph-3d', key);
