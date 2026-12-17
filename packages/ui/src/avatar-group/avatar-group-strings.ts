// The English defaults of 'avatar-group', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// The "+N" counter's name, `{count}` the people it stands for; `member` names a clickable avatar
// whose item has no name, `{n}` its position.
registerComponentStrings('avatar-group', { more: '{count} more', member: 'Member {n}' });
