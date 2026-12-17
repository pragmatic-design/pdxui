// The English defaults of 'relation-picker', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `selected` is the footer count; `{n}` is the number of rows ticked.
registerComponentStrings('relation-picker', { add: 'Add selected', selected: '{n} selected' });
