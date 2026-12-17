// The English defaults of 'autocomplete', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// The "N results available" strings are read by screen readers on every keystroke. English
// pluralisation lives in the default, an ICU plural, so one match is «1 result» (#1771); a locale
// that needs different rules replaces the whole string, which is why the count is a placeholder
// and not a concatenation.
registerComponentStrings('autocomplete', { clear: 'Clear', noResults: 'No results', resultsAvailable: '{n, plural, one {# result available} other {# results available}}' });
