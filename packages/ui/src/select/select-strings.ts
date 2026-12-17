// The English defaults of 'select', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

registerComponentStrings('select', {
    clear: 'Clear', loading: 'Loading', search: 'Search...',
    noResults: 'No results', optionsAvailable: '{n, plural, one {# option available} other {# options available}}',
    create: 'Create "{query}"', listbox: 'Options',
    // A chip's remove button, and the summary chip when `maxTagCount` is 0.
    remove: 'Remove {label}', selected: '{n} selected',
});
