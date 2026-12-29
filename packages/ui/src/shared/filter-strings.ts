// The names of the filter operators, and the short mark the inline filter's button draws (#1519).
// Shared by the grid (its inline row, its popover, its toolbar chips) and pdx-filter-builder: one set
// of names, translated once.
//
// They are the grid's strings, `data-grid`'s `filter.<op>`: the keys apps already translate
// (`setLocaleStrings({ 'data-grid': { 'filter.contains': 'Contiene' } })`). This module registers
// them, so a filter builder that never loads the grid has them too; the grid's other strings stay in
// data-grid/grid-i18n.ts. Declared under `sideEffects`, as the bundler must keep the registration.

import { registerComponentStrings, getComponentString } from '@pdxui/core';
import type { FilterOperator } from '@pdxui/core';

registerComponentStrings('data-grid', {
    // A load that failed (#1916): what the error state says, and its button, which loads again.
    'error.title': 'The data could not be loaded.',
    'error.retry': 'Retry',
    'filter.operatorMenu': '{column} filter operator',
    'filter.blanks': '(Blanks)',
    'filter.all': 'All',
    'filter.yes': 'Yes',
    'filter.no': 'No',
    'filter.contains': 'Contains',
    'filter.eq': 'Equals',
    'filter.neq': 'Not equals',
    'filter.startswith': 'Starts with',
    'filter.endswith': 'Ends with',
    'filter.gt': 'Greater than',
    'filter.gte': 'Greater or equal',
    'filter.lt': 'Less than',
    'filter.lte': 'Less or equal',
    'filter.isnull': 'Is empty',
    'filter.isnotnull': 'Is not empty',
    'filter.in': 'In',
    'filter.notin': 'Not in',
    'filter.between': 'Between',
    // A date's comparisons read as time.
    'filter.on': 'On',
    'filter.notOn': 'Not on',
    'filter.after': 'After',
    'filter.onOrAfter': 'On or after',
    'filter.before': 'Before',
    'filter.onOrBefore': 'On or before',
    // The relative date presets.
    'filter.today': 'Today',
    'filter.yesterday': 'Yesterday',
    'filter.thisweek': 'This week',
    'filter.thismonth': 'This month',
    'filter.thisyear': 'This year',
    'filter.last7days': 'Last 7 days',
    'filter.last30days': 'Last 30 days',
    // The inline filter button's mark for an operator with no symbol: a short word. The full name is
    // the button's tooltip and its accessible name.
    'filter.short.contains': 'contains',
    'filter.short.startswith': 'starts',
    'filter.short.endswith': 'ends',
    'filter.short.isnull': 'empty',
    'filter.short.isnotnull': 'any',
    'filter.short.in': 'in',
    'filter.short.notin': 'not in',
    'filter.short.between': 'between',
});

const text = (key: string): string => getComponentString('data-grid', key)();

/** A date's comparisons, by the key of their temporal name. */
const DATE_KEYS: Partial<Record<FilterOperator, string>> = {
    eq: 'filter.on', neq: 'filter.notOn',
    gt: 'filter.after', gte: 'filter.onOrAfter',
    lt: 'filter.before', lte: 'filter.onOrBefore',
};

/** The operator's name, in the app's language: a date's comparisons read as time ("On or after"). */
export function operatorLabel(op: FilterOperator, type?: string): string {
    const key = (type === 'date' && DATE_KEYS[op]) || `filter.${op}`;
    return text(key) || op;
}

/** The comparisons a spreadsheet user reads as symbols. */
const SYMBOLS: Partial<Record<FilterOperator, string>> = {
    eq: '=', neq: '≠', lt: '<', lte: '≤', gt: '>', gte: '≥',
};

/**
 * The mark the inline filter's button draws for `op`, chosen by the operator, never by its label: a
 * comparison's symbol, a short word for the others (translated, `filter.short.<op>`), and the full
 * name for an operator that has neither (the date presets).
 */
export function operatorMark(op: FilterOperator, type?: string): string {
    return SYMBOLS[op] ?? (text(`filter.short.${op}`) || operatorLabel(op, type));
}
