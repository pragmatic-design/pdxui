import { registerComponentStrings } from '@pdxui/core';
import { uiString } from '../shared/i18n';

registerComponentStrings('diff-viewer', {
    title: 'Changes', file: 'Review file', layout: 'Layout', unified: 'Unified', split: 'Split',
    all: 'Show full file', collapse: 'Changes only', spaces: 'Ignore whitespace',
    find: 'Find in both versions', previous: 'Previous match', next: 'Next match', missing: 'No matches',
    prevChange: 'Previous change', nextChange: 'Next change', position: 'Change {position} of {count}',
    changes: '{count} changes', one: '1 change', expand: 'Show {count} unchanged lines',
    before: 'Before', after: 'After', oldLine: 'Original line {line}', newLine: 'Updated line {line}',
    add: 'Added', remove: 'Removed', noBreak: 'No final newline', empty: 'No changes',
    previousPage: 'Previous page', nextPage: 'Next page', range: '{first}–{last} of {total}',
    coarse: 'Extensive changes. Some edits are grouped together.',
});

export const text = (key: string) => uiString('diff-viewer', key);
