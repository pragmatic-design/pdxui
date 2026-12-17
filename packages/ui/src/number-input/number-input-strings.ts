// The English defaults of 'number-input', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `negative` names the sign toggle, pressed while the value is negative.
registerComponentStrings('number-input', { increase: 'Increase', decrease: 'Decrease', negative: 'Negative', caretHint: 'The arrow keys change the digit before the cursor' });
