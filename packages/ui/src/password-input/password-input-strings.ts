// The English defaults of 'password-input', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// The strength levels are the meter's text, the input's description and a polite announcement.
registerComponentStrings('password-input', {
    show: 'Show password', hide: 'Hide password',
    weak: 'Weak', fair: 'Fair', good: 'Good', strong: 'Strong',
});
