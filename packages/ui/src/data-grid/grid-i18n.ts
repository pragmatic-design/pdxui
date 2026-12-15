// Grid i18n — translatable strings via @pdxui/core component string registry.
// All grid modules use t() instead of hardcoded strings.

import { registerComponentStrings, getComponentString, getComponentStrings, computed } from '@pdxui/core';
// The operators' names and marks, `filter.<op>`: registered by the module the filter builder shares (#1519).
import '../shared/filter-strings';

// Register English defaults
registerComponentStrings('data-grid', {
    'filter.forColumn': 'Filter {column}',
    'filter.remove': 'Remove filter {column}',
    'sort.remove': 'Remove sort {column}',
    // Multi-sort said out loud: the header's hint and the level's accessible description.
    'sort.hint': '{column} · Shift+click to add to the sort',
    'sort.position': 'Sort {n} of {total}, {dir}',
    'group.remove': 'Remove group {column}',
    // The toolbar's «Group by» menu and its chip.
    'group.by': 'Group by',
    'group.none': 'None',
    'group.chip': 'Group: {column}',
    'selectRow': 'Select row {n}',
    // What the header checkbox selected, when the source holds more than the page (#1917).
    'selectScope.page': '{count} selected on this page.',
    'selectScope.selectAll': 'Select all {total}',
    'selectScope.all': 'All {count} selected.',
    'selectScope.clear': 'Clear selection',
    // The detail row's toggle.
    'detail.expand': 'Expand row',
    'detail.collapse': 'Collapse row',
    // A tree row's toggle (#1670): it shows or hides the row's children.
    'tree.expand': 'Show child rows',
    'tree.collapse': 'Hide child rows',
    // The names of the two header cells that have no text: the detail toggles' and a single
    // selection's.
    'detail.column': 'Details',
    'selection.column': 'Selection',
    // The group of rows with no value, and the set filter's option for them.
    'group.empty': '(Empty)',
    // A group row's toggle button.
    'group.toggle': '{column}: {value}, {count} rows',
    'group.toggleOne': '{column}: {value}, {count} row',
    'filter.blanks': '(Blanks)',
    'filter.apply': 'Apply',
    'filter.clear': 'Clear',
    // The toolbar's clear-all button, whose content is only a ✕.
    'filter.clearAll': 'Clear all filters',
    'filter.addFilter': '+ Add Filter',
    // The inline filter's operator button and its menu, and the Add Filter menu.
    'filter.operatorFor': '{column} filter: {operator}',
    'filter.operatorMenu': '{column} filter operator',
    'filter.addFilterMenu': 'Add a filter on',
    'filter.title': 'Filter: {field}',
    'filter.all': 'All',
    'filter.yes': 'Yes',
    'filter.no': 'No',
    'filter.placeholder': 'Filter...',
    'filter.valuePlaceholder': 'Value...',
    'filter.minPlaceholder': 'Min...',
    'filter.datePlaceholder': 'Date...',
    'filter.fromPlaceholder': 'From...',
    'logic.and': 'AND',
    'logic.or': 'OR',
    'toolbar.reload': 'Reload',
    'toolbar.columns': 'Columns',
    'toolbar.export': 'Export',
    // The export menu and its two formats.
    'toolbar.exportMenu': 'Export as',
    'toolbar.exportCsv': 'CSV (.csv)',
    'toolbar.exportXlsx': 'Excel (.xlsx)',
    // The quick search field's name and placeholder.
    'toolbar.search': 'Search',
    // The toolbar's name.
    'toolbar.label': 'Table tools',
    'toolbar.sort': 'Sort',
    'toolbar.filter': 'Filter',
    'groupBar.dropHere': 'Drag columns here to group',
    'empty.title': 'No data',
    // A load that failed (#1916): what the error state says, and its button, which loads again.
    'error.title': 'The data could not be loaded.',
    'error.retry': 'Retry',
    'pagination.rows': '{count} rows',
    'pagination.row': '{count} row',
    'sort.asc': 'Ascending',
    'sort.desc': 'Descending',
    // The card layout's sort menu (#1614): its name, and an entry, `{column}` its header and `{dir}`
    // one of the two above.
    'toolbar.sortMenu': 'Sort by',
    'sort.option': '{column}, {dir}',
    'columns.title': 'Columns',
    'selectAll': 'Select all',
    'edit.save': 'Save',
    'edit.cancel': 'Cancel',
    'edit.saveAll': 'Save All',
    'edit.revert': 'Revert',
    // The toolbar's buttons that take an edit back and apply it again (#1706).
    'edit.undo': 'Undo',
    'edit.redo': 'Redo',
    'edit.addRow': 'Add',
    'edit.delete': 'Delete',
    'edit.edit': 'Edit',
    'edit.dialogTitle': 'Edit Record',
    // A `rowMenu` cell's trigger, when the column does not name it after its row.
    'row.actions': 'Row actions',
    // The row groups of the rows pinned above and below the body (#1707).
    'pinned.top': 'Pinned rows, top',
    'pinned.bottom': 'Pinned rows, bottom',
});

/** Get a translated grid string (reactive signal, auto-unwrapped for imperative DOM). */
export function t(key: string): string {
    return getComponentString('data-grid', key)();
}

const gridStrings = getComponentStrings('data-grid');
const sameStrings = (a: Record<string, string>, b: Record<string, string>): boolean => {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((k) => a[k] === b[k]);
};

/**
 * Changes when the grid's own strings change: a dictionary for `data-grid` installed or replaced.
 *
 * Not core's `componentStringsChanged`, which changes whenever ANY component registers its
 * defaults — and a component registers them when its module is imported. Tracked by the grid's
 * build, that rebuilt every grid on the page each time a lazy chunk or an editor loaded on first
 * use arrived (#407): the header was replaced under the pointer and an open filter popover closed.
 */
export const gridStringsChanged = computed(() => gridStrings(), { equals: sameStrings, name: 'data-grid:strings' });
