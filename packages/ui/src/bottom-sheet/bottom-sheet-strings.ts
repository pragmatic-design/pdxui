// The English defaults of 'bottom-sheet', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `handle` names the drag handle, a slider over the detents; `height` is its value text.
registerComponentStrings('bottom-sheet', { close: 'Close', label: 'Bottom sheet', handle: 'Sheet height', height: '{percent}% of the screen' });
