// The English defaults of 'app-shell', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `pin` and `unpin` name the pin beside an entry, `{name}` the entry's label; `noMatch` holds the
// search as `{query}`.
registerComponentStrings('app-shell', {
    nav: 'Main navigation', all: 'All', favourites: 'Favourites', recent: 'Recent',
    search: 'Search', close: 'Close', noMatch: 'Nothing matches “{query}”',
    pin: 'Pin {name}', collapse: 'Collapse navigation', expand: 'Expand navigation', menu: 'Menu',
});
