// pdx-chart's keyboard walk (#1727): the arrow keys walk the points, each announced, and the engine
// shows its tooltip. pdx-chart wires it, as it wires chart-a11y.ts; the point the keyboard is on is
// held here.

import type { ChartEngine, ChartConfig } from './core/engine';
import type { ChartDataTable } from './core/describe';
import type { MarkRef, PointHit } from './core/types';
import { navigableSeries, markText, bulletSentence } from './core/describe';
import { isSelected } from './core/selection';
import { keyStep } from './chart-a11y';
import { uiString } from '../shared/i18n';
import './chart-strings';

/** What the walk reads from the component, and asks of it. Getters: each is read when a key is pressed. */
export interface KeyboardWalkContext {
    /** The chart's host: a key is the walk's only when the host itself has the focus. */
    host: HTMLElement;
    /** What the keyboard walks: the data table's rows, or a sankey's nodes. */
    stops(): ChartDataTable | null;
    engine(): ChartEngine | null;
    config(): ChartConfig;
    /** The series the legend has hidden: not walked. */
    hiddenSeries: ReadonlySet<string>;
    selection(): MarkRef[];
    /** Whether a mark can be selected now; Space toggles it then. */
    canSelect(): boolean;
    toggle(ref: MarkRef): boolean;
    /** Enter on a point: a click on it. */
    pointClicked(hit: PointHit): void;
    focus(hit: PointHit | null): void;
    context(hit: PointHit, x: number, y: number): boolean;
    /** Say a text in the chart's live region. */
    announce(text: string): void;
}

/** The walk's handlers, and the point it is on. */
export interface KeyboardWalk {
    onKeydown(e: KeyboardEvent): void;
    /** Leave the point: no tooltip, nothing announced. */
    clearFocus(): void;
    /** Read aloud the point the keyboard is on, and whether it is selected. */
    announceFocus(names: string[]): void;
    /** The row of `stops` the keyboard is on; -1 for none. */
    focusIndex(): number;
}

/**
 * The arrow keys walk the points: ←/→ along a series, ↑/↓ from series to series where there are
 * several (where there is one, they walk its points too). Home/End, Escape; Enter clicks the point,
 * Space toggles its selection (#1620).
 */
export function keyboardWalk(ctx: KeyboardWalkContext): KeyboardWalk {
    let focusIndex = -1;
    let focusSeries = 0;

    function announceFocus(names: string[]): void {
        const stops = ctx.stops();
        if (!stops || focusIndex < 0) return;
        const series = names[focusSeries] ?? '';
        const selected = isSelected(ctx.selection(), series, stops.indices[focusIndex]);
        const selectedWord = selected ? uiString('chart', 'selected') : null;
        // A bullet reads as a sentence (#1675): "Revenue: 60 of target 80, in band 50–75".
        const config = ctx.config();
        if (config.type === 'bullet') {
            const text = bulletSentence(config, focusIndex, uiString('chart', 'bullet'), uiString('chart', 'noTarget'));
            ctx.announce(selectedWord ? `${text}, ${selectedWord}` : text);
            return;
        }
        ctx.announce(markText(stops, focusIndex, series, names.length > 1, selectedWord));
    }

    function clearFocus(): void {
        if (focusIndex >= 0) ctx.focus(null);
        focusIndex = -1;
        focusSeries = 0;
        ctx.engine()?.focusPoint?.(null);
        ctx.announce('');
    }

    function onKeydown(e: KeyboardEvent): void {
        const stops = ctx.stops();
        if (e.target !== ctx.host || !stops) return;
        const names = navigableSeries(ctx.config(), ctx.hiddenSeries);
        const step = keyStep(e.key, focusIndex, focusSeries, stops.rows.length - 1, names.length);
        if (!step) {
            if (e.key === 'Escape' && focusIndex >= 0) { e.preventDefault(); clearFocus(); }
            else if ((e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) && focusIndex >= 0) {
                const hit = ctx.engine()?.pointInfo?.(names[focusSeries] ?? '', stops.indices[focusIndex]);
                const box = ctx.host.getBoundingClientRect();
                if (hit && !ctx.context(hit, box.left + box.width / 2, box.top + box.height / 2)) e.preventDefault();
            } else if (e.key === 'Enter' && focusIndex >= 0) {
                e.preventDefault();
                const hit = ctx.engine()?.pointInfo?.(names[focusSeries] ?? '', stops.indices[focusIndex]);
                if (hit) { ctx.pointClicked(hit); announceFocus(names); }
            } else if (e.key === ' ' && focusIndex >= 0 && ctx.canSelect()) {
                e.preventDefault();
                ctx.toggle({ series: names[focusSeries] ?? '', index: stops.indices[focusIndex] });
                announceFocus(names);
            }
            return;
        }
        e.preventDefault();
        const next = ctx.config().type === 'heatmap' ? ctx.engine()?.heatStep(focusIndex, e.key) : step.index;
        if (next === undefined || next < 0) return;
        focusIndex = next;
        focusSeries = Math.min(step.series, names.length - 1);
        ctx.engine()?.focusPoint?.(focusIndex);
        ctx.focus(ctx.engine()?.pointInfo?.(names[focusSeries] ?? '', stops.indices[focusIndex]) ?? null);
        announceFocus(names);
    }

    return { onKeydown, clearFocus, announceFocus, focusIndex: () => focusIndex };
}
