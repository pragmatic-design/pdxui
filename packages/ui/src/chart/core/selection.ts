// The chart's selection (#1620): which marks are selected, what a click on one does, and how the
// marks are drawn while some are. Pure: pdx-chart owns the model, the engine draws with `emphasis`.

import type { MarkRef } from './types';

/** `selectable`: no selection, one mark, or any number. */
export type Selectable = 'none' | 'single' | 'multiple';

/** The chart types whose marks can be selected: a bar, a slice, a stage, a cell, a line's point, a sankey's node, a bullet. */
export const SELECTABLE_TYPES: ReadonlySet<string> = new Set(['bar', 'histogram', 'pareto', 'pie', 'doughnut', 'funnel', 'heatmap', 'line', 'area', 'scatter', 'sankey', 'bullet']);

const same = (a: MarkRef, b: MarkRef): boolean => a.series === b.series && a.index === b.index;

/**
 * The selection after `ref` is clicked: a selected mark is deselected; otherwise `single` replaces
 * the selection with it and `multiple` adds it. Null when nothing changes (`none`).
 */
export function toggleMark(current: readonly MarkRef[], ref: MarkRef, mode: Selectable): MarkRef[] | null {
    if (mode === 'none') return null;
    if (current.some(m => same(m, ref))) return current.filter(m => !same(m, ref));
    const mark = { series: ref.series, index: ref.index };
    return mode === 'single' ? [mark] : [...current, mark];
}

/** Whether `series`/`index` is in the selection. */
export function isSelected(selection: readonly MarkRef[], series: string, index: number): boolean {
    return selection.some(m => m.series === series && m.index === index);
}

/** How a mark is drawn while marks are selected. */
export interface Emphasis {
    /** 1 for a selected mark, 0.4 for the others. */
    alpha(series: string, index: number): number;
    /** A selected mark is outlined in a multiple selection, where several are. */
    outlined(series: string, index: number): boolean;
}

/** The drawing of a selection, or null when nothing is selected: every mark as it always was. */
export function emphasis(selection: readonly MarkRef[], multiple: boolean): Emphasis | null {
    if (!selection.length) return null;
    return {
        alpha: (series, index) => (isSelected(selection, series, index) ? 1 : 0.4),
        outlined: (series, index) => multiple && isSelected(selection, series, index),
    };
}
