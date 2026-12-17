// The English defaults of 'switch', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// A switch's name when it has neither a label nor an aria-label, nor a field to name it, so a
// locale can translate it.
registerComponentStrings('switch', { label: 'Toggle' });
