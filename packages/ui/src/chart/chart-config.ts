// pdx-chart's config, from the values of its props (#1657, out of the component), and the rows a
// `source` holds.

import type { ChartConfig } from './core/config';
import type { Selectable } from './core/selection';

/**
 * The props the config is read from, as values; `locale` resolved, `selectable` already 'none' where
 * the chart cannot select. What only a gauge reads is a function, called for a gauge alone: inside an
 * effect, a chart that is not a gauge then does not depend on its title or its gauge props.
 */
export interface ChartProps {
    type: string;
    data: unknown[];
    xField: string;
    yField: string;
    seriesNames: string;
    seriesConfig: string;
    /** The gauge's title and its reading. */
    gauge(): { title: string; min: number; max: number; value: number; format: string };
    heatValueField?: string;
    /** A sankey's link fields, read for a sankey alone. */
    sankey(): { sourceField: string; targetField: string; valueField: string };
    /** A treemap's fields, its nested depth and its drill-down path, read for a treemap alone. */
    treemap(): { childrenField: string; valueField: string; depth: number; path: string[] };
    /** A bullet's fields and shape, read for a bullet alone. */
    bullet(): { targetField: string; rangesField: string; orientation: 'horizontal' | 'vertical'; independentScales: boolean };
    smooth: boolean;
    stacked: boolean;
    tooltip: boolean;
    legend: boolean;
    legendPosition: string;
    xAxisName: string;
    yAxisName: string;
    yAxisRightName: string;
    xFormat: string;
    yFormat: string;
    yRightFormat: string;
    zoom: string;
    locale: string;
    currency: string;
    selectable: Selectable;
}

/** The engine's config for these props. */
export function chartConfig(p: ChartProps): ChartConfig {
    const rows = (p.data as Record<string, unknown>[]) || [];
    const distribution = p.type === 'histogram' || p.type === 'pareto' ? p.type : undefined;
    const chartType = distribution ? 'bar' : (p.type as ChartConfig['type']) || 'line';
    let seriesConfigParsed: ChartConfig['series'] | undefined;
    if (p.seriesConfig) {
        // Not JSON: drawn without it, from the other props, as the TypeScript version did.
        try { seriesConfigParsed = JSON.parse(p.seriesConfig); } catch { seriesConfigParsed = undefined; }
    }

    const gauge = chartType === 'gauge' ? p.gauge() : null;
    const config: ChartConfig = {
        type: chartType,
        data: rows,
        xField: p.xField || undefined,
        yField: p.yField ? p.yField.split(',').map(s => s.trim()) : undefined,
        series: seriesConfigParsed,
        seriesNames: p.seriesNames ? p.seriesNames.split(',').map(s => s.trim()) : undefined,
        // The title is the DOM one above the legend (#1527); the canvas draws it only for a gauge, as its label.
        title: gauge ? gauge.title || undefined : undefined,
        smooth: p.smooth,
        stacked: p.stacked,
        tooltip: p.tooltip,
        legend: p.legend,
        legendPosition: (p.legendPosition as ChartConfig['legendPosition']) || undefined,
        xAxisName: p.xAxisName || undefined,
        yAxisName: p.yAxisName || undefined,
        yAxisRightName: p.yAxisRightName || undefined,
        xFormat: p.xFormat || undefined,
        yFormat: p.yFormat || undefined,
        yRightFormat: p.yRightFormat || undefined,
        zoom: p.zoom === 'inside' ? 'inside' : undefined,
        // The page's locale, not the browser's: an English page in an Italian browser
        // would print "24.500".
        locale: p.locale,
        currency: p.currency || undefined,
        selectable: p.selectable,
    };
    if (distribution) {
        config.distribution = distribution;
        config.stacked = false;
        const names = config.seriesNames;
        if (distribution === 'pareto') {
            config.xField ||= 'key';
            config.series = [
                { field: 'value', name: names?.[0] || 'value', type: 'bar' },
                { field: 'cumulative', name: names?.[1] || 'cumulative', type: 'line', yAxisIndex: 1 },
            ];
            config.yRightFormat = 'percent';
        } else {
            config.series = [{ field: 'count', name: names?.[0] || 'count', type: 'bar' }];
        }
    }
    if (chartType === 'heatmap') config.heatValueField = p.heatValueField;
    if (chartType === 'sankey') {
        const f = p.sankey();
        config.sankey = { sourceField: f.sourceField || undefined, targetField: f.targetField || undefined, valueField: f.valueField || undefined };
    }
    if (chartType === 'treemap') {
        const t = p.treemap();
        config.treemap = {
            childrenField: t.childrenField || undefined, valueField: t.valueField || undefined,
            depth: Number.isFinite(t.depth) && t.depth >= 1 ? Math.floor(t.depth) : 2, path: [...t.path],
        };
    }
    if (chartType === 'bullet') {
        const b = p.bullet();
        config.bullet = {
            targetField: b.targetField || undefined, rangesField: b.rangesField || undefined,
            orientation: b.orientation === 'vertical' ? 'vertical' : 'horizontal', independentScales: b.independentScales,
        };
    }
    if (gauge) {
        config.gauge = {
            value: gauge.value,
            min: gauge.min,
            max: gauge.max,
            format: gauge.format || undefined,
            label: gauge.title || undefined,
        };
    }
    return config;
}

// A second chart can use a painter synchronously after a successful import.
// Keep failures retryable and never retain the chart that requested it.
export let loadedPlots: ChartConfig['special'];
export async function loadPlots() {
    return loadedPlots ??= await import('./core/special-plots');
}

/** What the chart reads rows from: a DataSource's `data` signal, legacy `rows`, a `subscribe`, or an array. */
export type RowSource = {
    data?: unknown[] | (() => unknown[]);
    rows?: unknown[] | (() => unknown[]);
    subscribe?: (fn: () => void) => () => void;
    error?: () => Error | null;
    isLoading?: () => boolean;
    refresh?: () => unknown;
};

/**
 * The rows `src` holds now. Read inside an effect, a DataSource's `data` signal subscribes it, so the
 * chart repaints on a change of data. createDataSource exposes `data` as a reactive signal (like
 * pdx-data-grid reads) — it has NO `rows` and NO `subscribe`, so checking only those would leave the
 * chart without rows.
 */
export function rowsOf(src: RowSource | unknown[]): unknown[] {
    if (Array.isArray(src)) return src;
    if (typeof src.data === 'function') return src.data(); // DataSource signal
    if (Array.isArray(src.data)) return src.data;
    if (typeof src.rows === 'function') return src.rows();
    if (Array.isArray(src.rows)) return src.rows;
    return [];
}
