// The English defaults of 'pagination', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

registerComponentStrings('pagination', {
    label: 'Pagination', previous: 'Previous page', next: 'Next page',
    first: 'First page', last: 'Last page', pageSize: 'Rows per page',
    // "1–10 of 47": positional, so the separators travel with the translation.
    range: '{from}–{to} of {total}',
    // The range of an empty set.
    none: '0 of 0',
    // A page number button's name.
    page: 'Page {n}',
    // The rows-per-page choice of an unpaged source: every row on one page.
    all: 'All',
});
