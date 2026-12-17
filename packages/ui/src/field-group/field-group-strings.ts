// The English defaults of 'field-group', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `toggle` names a panel's toggle when the group has no label to name it.
registerComponentStrings('field-group', { edit: 'Edit', toggle: 'Show or hide section' });
