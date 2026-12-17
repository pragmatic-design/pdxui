// The English defaults of 'bottom-nav', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// A badged item's name holds what it shows, in the order shown: the badge sits before the label,
// "3 Messages" (WCAG 2.5.3, label in name, #1154). A translation keeps the visible words in order.
registerComponentStrings('bottom-nav', { label: 'Bottom navigation', badge: '{badge} {label}' });
