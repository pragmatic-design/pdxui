// The English defaults of 'breadcrumb', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `expand` names the collapse ellipsis, a button that shows the hidden part of the path.
registerComponentStrings('breadcrumb', { label: 'Breadcrumb', expand: 'Show path' });
