// The English defaults of 'filter-builder', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// `dialog` names the field picker, the popover "+ Add Filter" opens.
// A chip's label and its ✕ are named after the chip, so two chips do not read the same.
registerComponentStrings('filter-builder', {
    clearAll: 'Clear all', removeFilter: 'Remove filter: {filter}', editFilter: 'Edit filter: {filter}',
    selectField: 'Select field...', addFilter: '+ Add Filter', dialog: 'Add filter',
    // Saved filters (#1621): the menu, its empty list, the name form and the overwrite question.
    savedReload: 'Reload the page to use saved filters',
    saved: 'Saved filters', savedEmpty: 'No saved filters', saveAs: 'Save as…', save: 'Save', cancel: 'Cancel',
    name: 'Filter name', renameShort: 'Rename', rename: 'Rename {name}', deleteShort: 'Delete', delete: 'Delete {name}',
    overwrite: '“{name}” already exists. Overwrite it?', overwriteYes: 'Overwrite',
});
