// The English defaults of 'json-editor', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

registerComponentStrings('json-editor', {
    source: 'JSON source', invalidSource: 'Invalid JSON at line {line}, column {column}.',
    expectList: 'Expected a JSON array.', expectObject: 'Expected a JSON object.',
    sourceFailed: 'The source editor could not be opened.',
    apply: 'Apply', cancel: 'Cancel', edit: 'Edit…', empty: 'No items — use "＋ Add item" below.',
    addItem: '＋ Add item', removeItem: 'Remove item {n}',
    // The summary beside a complex field: a list's rows, and an object that has a value or not.
    items: '{n, plural, one {# item} other {# items}}', none: 'empty', set: 'set',
});
