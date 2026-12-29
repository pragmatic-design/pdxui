import type { CompositeFilter, FilterDescriptor, FilterField } from '@pdxui/core';
import { closeFilterPopover, createEmptyState, openFilterPopoverFor, stateToFilter } from '../shared/filter-popover';
import { filterToState } from '../shared/filter-state';
import '../button/pdx-button.pdx';
import '@pdxui/design/components/filter-popover.css';

type Condition = FilterDescriptor | CompositeFilter;

export function editFilter(
    anchor: HTMLElement, field: FilterField, filter: Condition | undefined,
    apply: (filter: Condition | null) => void, source: { distinctValues: (field: string) => Promise<unknown[]> },
    pointer: boolean, signal: AbortSignal,
) {
    const state = (filter && filterToState(filter, field)) ?? createEmptyState(field);
    signal.addEventListener('abort', () => closeFilterPopover(anchor), { once: true });
    return openFilterPopoverFor(field, state, anchor, {
        onApply: value => apply(stateToFilter(field.field, value, field.type)),
        onClear: () => apply(null),
        onClose: () => anchor.setAttribute('aria-expanded', 'false'),
    }, { owner: anchor, source, pointer, current: () => !signal.aborted && anchor.isConnected });
}
