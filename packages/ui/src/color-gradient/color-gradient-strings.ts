import { registerComponentStrings } from '@pdxui/core';
import { uiString } from '../shared/i18n';

registerComponentStrings('color-gradient', {
    gradient: 'Gradient', angle: 'Angle', position: 'Position', stop: 'Color stop',
    add: 'Add stop', remove: 'Remove stop', reverse: 'Reverse',
    invalid: 'Unsupported gradient.', reset: 'Reset',
});

export const text = (key: string) => uiString('color-gradient', key);
