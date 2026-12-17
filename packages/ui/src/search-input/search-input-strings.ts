// The English defaults of 'search-input', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

registerComponentStrings('search-input', { clear: 'Clear search', searching: 'Searching', placeholder: 'Search...' });
