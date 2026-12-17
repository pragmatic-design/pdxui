// The English defaults of 'copy-button', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// pdx-copy-button's label in its three states (#1678), when the props leave them empty.
registerComponentStrings('copy-button', { copy: 'Copy', copied: 'Copied', failed: 'Copy failed' });
