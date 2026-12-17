// The English defaults of 'form-actions', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// The bar's two buttons, when `submit-label` / `reset-label` are not set (`reset-label="none"` hides
// the reset button). Registered by pdx-form-actions itself before it moved to .pdx (#1210).
registerComponentStrings('form-actions', { submit: 'Submit', reset: 'Reset' });
