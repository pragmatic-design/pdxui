// The English defaults of 'shared', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// Shared popovers over the grid and the filter builder.
registerComponentStrings('shared', {
    columns: 'Columns', and: 'AND', or: 'OR', apply: 'Apply', clear: 'Clear', selectAll: 'Select all',
    addCondition: '+ Add condition', removeCondition: '- Remove condition',
    // The value list of an enum filter while it loads, and when nothing matches.
    loading: 'Loading…', noMatches: 'No matches',
    // The value inputs' placeholders, and the enum filter's select and search.
    from: 'From…', to: 'To…', value: 'Value...', date: 'Date...', select: 'Select…', search: 'Search…',
});
