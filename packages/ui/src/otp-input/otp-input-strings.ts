// The English defaults of 'otp-input', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `label` names the group of cells; a cell says its place in it. A masked entry is a PIN, not a
// one-time code: its own group name, `maskedLabel`.
registerComponentStrings('otp-input', { digit: 'Digit {n} of {total}', label: 'Verification code', maskedLabel: 'PIN' });
