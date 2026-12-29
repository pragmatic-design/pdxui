import type { PivotRange, PivotSlice, PivotView } from '@pdxui/core';

/** Keep physical field names for drill-down, but expose a single contiguous
 * coordinate space to selection, resize, keyboard, clipboard and CSV. */
export function pivotColumns(view: PivotView, measures: number, frozen: string[], hidden: string[]) {
    const total = view.columnCount + measures;
    if (!frozen.length && !hidden.length) return { ...view, count: total, leading: 0, indices: undefined };

    const leading = new Map(frozen.map(key => [key, -1]));
    const omit = new Set(hidden);
    const rest: number[] = [];
    for (let i = 0; i < total; i++) {
        const key = view.columnKey(i)!;
        if (omit.has(key)) continue;
        if (leading.has(key)) leading.set(key, i);
        else rest.push(i);
    }
    const pins = [...leading.values()].filter(i => i >= 0);
    const order = pins.concat(rest);
    function indices(range: PivotRange, fixed: number) {
        const start = range.columnStart ?? 0;
        const window = order.slice(start, start + (range.columnCount ?? order.length));
        return fixed ? pins.slice(0, fixed).concat(window) : window;
    }
    return {
        ...view, count: order.length, leading: pins.length, indices,
        columnKey: (index: number) => view.columnKey(order[index]),
        slice(range: PivotRange = {}, fixed = 0) {
            return projectColumns(view.slice({ ...range, columnIndices: indices(range, fixed) }), range, fixed);
        },
    };
}

export function projectColumns(page: PivotSlice, range: PivotRange, fixed: number) {
    for (let i = 1; i < page.columns.length; i++) {
        page.columns[i].index = i + 1 + (i > fixed ? range.columnStart ?? 0 : 0);
    }
    return page;
}

/** Keep room for a scrollable measure even in a narrow container. Releasing
 * stickiness does not discard the user's preferred order or saved pins. */
export function frozenCount(preferred: number, width: number, edge: (i: number) => number) {
    let count = 0;
    while (count < preferred && edge(count + 1) + 154 + 152 <= width) count++;
    return count;
}
