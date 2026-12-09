// Dragging a tab along the strip, for pdx-tabs' `reorderable`. A module of its own, imported the first
// time a strip is reorderable: the pointer drag is core's `useSortable`, and a page of plain tabs does
// not load it.

import { useSortable } from '@pdxui/core';

export interface TabsDragOptions {
    /** The tabs the pointer can grab and drop between: the ones on the strip, not those in the menu. */
    tabs: () => HTMLElement[];
    vertical: boolean;
    /** Whether a drag may start now: `reorderable` is a prop and can change while mounted. */
    enabled: () => boolean;
    /** A tab was dropped: `to` is its index among the strip's tabs once it is there. */
    onDrop: (tab: HTMLElement, to: number) => void;
}

/** Makes `strip`'s tabs draggable along it; the returned function undoes it. */
export function dragTabs(strip: HTMLElement, options: TabsDragOptions): () => void {
    const sortable = useSortable(() => strip, {
        items: () => options.tabs(),
        axis: options.vertical ? 'vertical' : 'horizontal',
        itemSelector: '[data-tab]:not([data-tab-overflow])',
        // The keyboard reorder is pdx-tabs' own, Ctrl+Shift and the strip's arrows: the arrows alone
        // already move between tabs, so the composable's Space-to-lift would take Space from a tab
        // that `activation="manual"` activates with it.
        a11y: false,
        disabled: () => !options.enabled(),
        onReorder: (from, to) => {
            const tab = options.tabs()[from];
            if (tab) options.onDrop(tab, to);
        },
    });
    return () => sortable.dispose();
}
