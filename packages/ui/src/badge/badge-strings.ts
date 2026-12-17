// The English defaults of 'badge', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// A dot badge's name: `{variant}` is the variant it shows, e.g. "danger indicator".
registerComponentStrings('badge', { indicator: '{variant} indicator' });
