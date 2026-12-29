import { registerComponentStrings } from '@pdxui/core';
import { uiString } from '../shared/i18n';

registerComponentStrings('code-editor', {
    noHints: 'No matching suggestions', code: 'Source code', find: 'Find', previous: 'Previous', next: 'Next', replace: 'Replace', all: 'Replace all',
    with: 'Replace with', missing: 'No matches', go: 'Go to line', lines: '{count} lines',
    cursor: 'Ln {line}, Col {column}', issues: 'Diagnostics', undo: 'Undo', redo: 'Redo', readonly: 'Read only',
    retry: 'Try again', load: 'The editor could not load.', analysis: 'Unable to check this version of the file.',
});

export const text = (key: string) => uiString('code-editor', key);
