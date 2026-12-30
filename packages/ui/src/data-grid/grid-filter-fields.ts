// What the grid's header and inline filter row read about a column's filter, apart from the popover
// (#1975): the header marks a filtered column and the filter row lists the operators when the grid
// mounts, and the popover is a chunk the grid loads on demand (grid-parts.ts).

import type { GridContext, AnyColumn } from './grid-context';
import { getFieldOperators, type FilterFieldInfo } from '../shared/filter-fields';

/** Get operators for a column — delegates to shared module. */
export function getOperatorsForColumn(col: AnyColumn) {
    return getFieldOperators(colToFieldInfo(col));
}

/** Check if a column has an active popover filter. */
export function isColumnFiltered(gc: GridContext, field: string): boolean {
    return Object.hasOwn(gc.popoverFilters, field);
}

/** A column's header filter button, as the header is now. */
export function columnFunnel(gc: GridContext, field: string): HTMLElement | null {
    return gc.getHeaderEl?.()?.querySelector<HTMLElement>(
        `[role="columnheader"][data-field="${CSS.escape(field)}"] .pdx-dg-filter-icon`) ?? null;
}

/** Convert AnyColumn to FilterFieldInfo for the shared module. */
export function colToFieldInfo(col: AnyColumn): FilterFieldInfo {
    return {
        field: col.field,
        label: col.header,
        type: col.type,
        operators: col.def.filterOperators,
        options: col.def.filterOptions,
        multiple: col.def.filterMultiple,
        searchable: col.def.filterSearchable,
        optionsSource: col.def.filterOptionsSource,
        setFilter: col.def.filterSet,
        currency: col.def.currency,
        format: typeof col.def.format === 'string' ? col.def.format : undefined,
    };
}
