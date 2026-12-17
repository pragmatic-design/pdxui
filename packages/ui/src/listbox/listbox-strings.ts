// The English defaults of 'listbox', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// pdx-listbox (#1673): its filter field's name and placeholder, its empty state, and its name
// when the page gives it none.
registerComponentStrings('listbox', { search: 'Filter options', noResults: 'No options', listbox: 'Options' });
