// The English defaults of 'popconfirm', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// pdx-popconfirm's question and its two answers (#1677), when the props leave them empty.
registerComponentStrings('popconfirm', { title: 'Are you sure?', confirm: 'Confirm', cancel: 'Cancel' });
