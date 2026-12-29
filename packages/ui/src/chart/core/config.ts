// What pdx-chart hands the engine: the chart's type, its rows and how to read and print them.

import type { LegendPosition } from './legend';
import type { GaugeConfig } from '../series/gauge';
import type { Selectable } from './selection';

/** Use one field name for the drawing, pointer hits and keyboard selection. */
export function heatFields(config: ChartConfig) {
    const row = config.data[0] ?? {};
    const keys = Object.keys(row);
    const x = config.xField || keys[0];
    const y = (Array.isArray(config.yField) ? config.yField[0] : config.yField) || keys[1];
    const value = config.heatValueField || keys.find(k => k !== x && k !== y && typeof row[k] === 'number') || keys[2];
    return { x, y, value };
}

/** Numeric rows occupy the same slots in the painter and the keyboard's stage list. */
export function pointValue(raw: unknown) {
    return raw == null || raw === '' ? NaN : Number(raw);
}

export interface SeriesConfig {
    field: string;
    name?: string;
    /** Override chart type for this series (mixed charts). */
    type?: 'line' | 'bar' | 'area';
    /** Assign to right Y-axis (index 1). */
    yAxisIndex?: number;
    smooth?: boolean;
    area?: boolean;
    dash?: number[];
    color?: string;
}

/** Use one label for the histogram's axis, tooltip and accessible table. */
export function binLabel({ from, to }: Record<string, unknown>) {
    if (from == null) return to == null ? '(−∞, +∞)' : '< ' + to;
    return to == null ? '≥ ' + from : '[' + from + ', ' + to + ')';
}

export interface ChartConfig {
    distribution?: 'histogram' | 'pareto';
    heatValueField?: string;
    special?: typeof import('./special-plots');
    type: 'line' | 'bar' | 'area' | 'pie' | 'doughnut' | 'scatter' | 'gauge' | 'radar' | 'candlestick' | 'heatmap' | 'funnel' | 'sankey' | 'bullet' | 'treemap';
    data: Record<string, unknown>[];
    xField?: string;
    yField?: string | string[];
    /** Advanced: per-series config (overrides yField). */
    series?: SeriesConfig[];
    seriesNames?: string[];
    title?: string;
    smooth?: boolean;
    stacked?: boolean;
    tooltip?: boolean;
    legend?: boolean;
    /** Legend position: top (default), bottom, left, right. */
    legendPosition?: LegendPosition;
    xAxisName?: string;
    yAxisName?: string;
    /** Right Y-axis name (dual axis). */
    yAxisRightName?: string;
    /** X-axis format: 'currency', 'percent', 'compact', or template '{value}%'. */
    xFormat?: string;
    /** Left Y-axis format. */
    yFormat?: string;
    /** Right Y-axis format. */
    yRightFormat?: string;
    /** Enable zoom: 'inside' (mouse wheel + drag). */
    zoom?: 'inside' | false;
    /** Gauge-specific config. */
    gauge?: Partial<GaugeConfig>;
    /** A sankey's link fields (#1674): each row is a link. Defaults: `source`, `target`, `value`. */
    sankey?: { sourceField?: string; targetField?: string; valueField?: string };
    /**
     * A bullet's fields and shape (#1675): each row is a bullet, `xField` its label and `yField` its
     * measure. Defaults: `target`, `ranges` (an array of thresholds), horizontal, one shared scale.
     */
    bullet?: { targetField?: string; rangesField?: string; orientation?: 'horizontal' | 'vertical'; independentScales?: boolean };
    /**
     * A treemap's fields and view (#1676): rows nest by `childrenField` (default `children`), a leaf's
     * value is `valueField` (default `value`), `xField` names a node. `depth` levels are drawn nested
     * (default 2), under the node `path` names — the drill-down, `[]` for the root.
     */
    treemap?: { childrenField?: string; valueField?: string; depth?: number; path?: string[] };
    /** The locale numbers are printed in (BCP 47). Default: the runtime's. */
    locale?: string;
    /** ISO 4217 code for the 'currency' format. Default: 'USD'. */
    currency?: string;
    /** Whether a click selects a mark (#1620): the pointer over a mark says so. */
    selectable?: Selectable;
}
