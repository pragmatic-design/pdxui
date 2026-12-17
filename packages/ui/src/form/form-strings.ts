// The English defaults of 'form', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// What a refused submit says, once, in the form's polite status (#1920): the fields in error.
registerComponentStrings('form', { invalid: '{count, plural, one {# field to fix} other {# fields to fix}}' });
