import { registerComponentStrings } from '@pdxui/core';
import { uiString } from '../shared/i18n';

registerComponentStrings('code-viewer', {
    code: 'Source code', files: 'Source files', wrap: 'Wrap lines', expand: 'Full screen', collapse: 'Exit full screen',
    find: 'Find in file', previous: 'Previous match', next: 'Next match', more: 'Show more lines', close: 'Close search',
    previousLines: 'Show previous lines', missing: 'No matches', plain: 'Showing plain text',
});
export const text = (key: string) => uiString('code-viewer', key);
