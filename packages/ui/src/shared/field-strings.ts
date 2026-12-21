// The English defaults of 'field', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// What a label says of a field that may be left empty: <pdx-label> and <pdx-form-field>, `optional` (#1996).
registerComponentStrings('field', { optional: '(optional)' });
