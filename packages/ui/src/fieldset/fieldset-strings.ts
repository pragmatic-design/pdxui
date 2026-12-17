// The English defaults of 'fieldset', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// The collapse toggle's name when the fieldset has no legend to name it.
registerComponentStrings('fieldset', { toggle: 'Show or hide section' });
