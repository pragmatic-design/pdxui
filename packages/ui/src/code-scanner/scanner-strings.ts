import { registerComponentStrings } from '@pdxui/core';
import { uiString } from '../shared/i18n';

registerComponentStrings('code-scanner', {
    start: 'Start camera', choose: 'Choose image', stop: 'Stop', reading: 'Scanning…', found: 'Code read',
    none: 'No matching code found.', unsupported: 'Code scanning is unavailable for this format.',
    denied: 'Camera permission denied.', camera: 'Camera unavailable.',
    image: 'Cannot open this image.', decode: 'Cannot read the code.',
});

export const text = (key: string) => uiString('code-scanner', key);
