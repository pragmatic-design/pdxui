// The English defaults of 'entity-grid', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// A row's action buttons are named after the row, `{label}`, not every row's "Edit" and "Delete".
// `confirmOne` / `confirmMany` title the confirmation a delete asks for; `bulkDelete`
// is the bulk bar's button, `confirm` the dialog's, `actions` the header of the actions column.
registerComponentStrings('entity-grid', {
    add: 'New', actions: 'Actions', edit: 'Edit {label}', delete: 'Delete {label}', bulkDelete: 'Delete', confirm: 'Delete',
    confirmOne: 'Delete {label}?', confirmMany: '{count, plural, one {Delete # record?} other {Delete # records?}}',
});
