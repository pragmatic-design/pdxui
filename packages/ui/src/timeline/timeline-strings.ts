// The English defaults of 'timeline', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `success`…`info` are an item's status, read out in place of the dot's colour; an
// item's own `statusLabel` says it better ("Completed").
registerComponentStrings('timeline', { pending: 'In progress...', success: 'success', warning: 'warning', error: 'error', info: 'info' });
