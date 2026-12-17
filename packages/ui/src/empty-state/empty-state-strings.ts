// The English defaults of 'empty-state', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// What a component shows when the prop that names the text is not set.
registerComponentStrings('empty-state', { title: 'No data' });
