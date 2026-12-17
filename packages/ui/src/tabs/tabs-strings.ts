// The English defaults of 'tabs', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `add` names the "+" button of `addable`, `more` the menu of the tabs a narrow strip cannot show.
// `moved` is said when a tab is reordered: `{label}` the tab, `{position}` and `{total}` its new
// place among the tabs, counted from 1, as the sortable list says it.
// The context menu of a closable tab (#1931): "after" rather than "to the right", which a
// right-to-left strip reverses.
registerComponentStrings('tabs', {
    add: 'Add tab', more: 'More tabs', close: 'Close', closeOthers: 'Close other tabs',
    closeAfter: 'Close tabs after this one', moved: '{label}, position {position} of {total}.',
});
