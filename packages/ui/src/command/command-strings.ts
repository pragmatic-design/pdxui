// The English defaults of 'command', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

registerComponentStrings('command', {
    primaryShortcut: 'Ctrl / ⌘',
    palette: 'Command palette', commands: 'Commands',
    noResults: 'No results', commandsAvailable: '{n, plural, one {# command available} other {# commands available}}', search: 'Search commands',
    // The visible texts: `noResults` above is what the live region announces, `empty`
    // is the message in the list, and the three hints are the footer's.
    placeholder: 'Type a command...', empty: 'No results found.',
    navigate: 'Navigate', select: 'Select', close: 'Close',
});
