// The chart's series, read from its rows: the points of each, its colour and type, which Y axis it is
// on, and the legend's items. A pie's legend lists its categories, a candlestick and a heatmap read
// their rows their own way. A function of the config and the theme (#1657), out of the engine.

import type { ChartTheme, DataPoint, Series } from './types';
import type { ChartConfig } from './config';
import type { LegendItem } from './legend';
import { seriesColor } from './theme';
import { computeSlices, type PieSlice } from '../series/pie';
import { parseCandleData, type CandlePoint } from '../series/candlestick';
import { parseHeatmapData, type HeatmapCell } from '../series/heatmap';
import { bulletFieldsOf, bulletRows } from '../series/bullet';

/** A heatmap's grid: its cells, its labels and its value range. */
export interface HeatmapData { cells: HeatmapCell[]; xLabels: string[]; yLabels: string[]; min: number; max: number }

/** What the rows make. A candlestick's and a heatmap's data are there only for that type. */
export interface BuiltSeries {
    series: Series[];
    /** Per series: which Y axis (0 = left, 1 = right). */
    seriesAxisIndex: number[];
    legendItems: LegendItem[];
    candleData?: CandlePoint[];
    /** A heatmap's grid, and its value field: the series its cells' clicks name. */
    heatmap?: { data: HeatmapData; valueField: string };
}

/**
 * The series of `config`, coloured by `theme`. `previousLegend` is the legend before this rebuild: a
 * pie's slice it had switched off stays off. Null when there are no rows (a gauge needs none).
 */
export function buildSeries(config: ChartConfig, theme: ChartTheme, previousLegend: readonly LegendItem[]): BuiltSeries | null {
    const { type, data, xField, series: seriesConfigs } = config;
    if (!data?.length && type !== 'gauge') return null;

    // A sankey's and a treemap's rows are links and nested nodes, not points (#1674, #1676): one
    // series, named '' as their marks are, and no legend. Their layouts are series/sankey.ts's and
    // series/treemap.ts's.
    if (type === 'sankey' || type === 'treemap') return { series: [{ name: '', data: [], color: '', type }], seriesAxisIndex: [0], legendItems: [] };
    // A bullet's one series is its measure (#1675), its points one per row; the target and the ranges
    // are read by series/bullet.ts. No legend: there is one series.
    if (type === 'bullet') {
        const f = bulletFieldsOf(config);
        const points = bulletRows(data, f).map(r => ({ x: r.label, y: r.measure, raw: data[r.index], index: r.index }));
        const name = config.seriesNames?.[0] || f.measure;
        return { series: [{ name, data: points, color: seriesColor(theme, 0), type }], seriesAxisIndex: [0], legendItems: [] };
    }

    const xKey = xField || Object.keys(data[0] ?? {})[0];
    const isPie = type === 'pie' || type === 'doughnut';
    const seriesAxisIndex: number[] = [];

    // Non-numeric values (null/undefined/NaN/strings): they do NOT become false
    // zeros that distort the series. With stacked, the sum per
    // index needs alignment → fallback 0; otherwise the point is skipped.
    const stackedMode = !!config.stacked;
    const toPoints = (rows: Record<string, unknown>[], field: string): DataPoint[] => {
        const out: DataPoint[] = [];
        for (let idx = 0; idx < rows.length; idx++) {
            const raw = rows[idx][field];
            const n = raw == null || raw === '' ? NaN : Number(raw);
            if (Number.isNaN(n)) {
                if (stackedMode) out.push({ x: rows[idx][xKey], y: 0, raw: rows[idx], index: idx });
                continue;
            }
            out.push({ x: rows[idx][xKey], y: n, raw: rows[idx], index: idx });
        }
        return out;
    };

    let series: Series[];
    // Advanced series config vs simple yField
    if (seriesConfigs?.length) {
        series = seriesConfigs.map((sc, i) => {
            const points: DataPoint[] = toPoints(data, sc.field);
            seriesAxisIndex.push(sc.yAxisIndex ?? 0);
            const seriesType = sc.type || (type === 'area' ? 'line' : type);
            return {
                name: sc.name || sc.field,
                data: points,
                color: seriesColor(theme, i, sc.color),
                type: seriesType,
                smooth: sc.smooth ?? config.smooth,
                area: sc.area ?? (sc.type === 'area' || type === 'area'),
                markers: points.length <= 30,
                dash: sc.dash,
            } satisfies Series;
        });
    } else {
        const yKeys = Array.isArray(config.yField) ? config.yField :
            config.yField ? [config.yField] :
            Object.keys(data[0] ?? {}).filter(k => k !== xKey && typeof data[0][k] === 'number');
        const names = config.seriesNames || yKeys;

        series = yKeys.map((key, i) => {
            const points: DataPoint[] = toPoints(data, key);
            seriesAxisIndex.push(0);
            return {
                name: names[i] || key,
                data: points,
                color: seriesColor(theme, i),
                type: type === 'area' ? 'line' : type,
                smooth: config.smooth,
                area: type === 'area',
                markers: points.length <= 30,
            } satisfies Series;
        });
    }

    // Legend items with icon hints. A pie's are its CATEGORIES: it has one series, and a legend
    // of series would never appear on it — three slices, and nothing to say which is which.
    // A rebuild (new data, a theme change) keeps what the legend had switched off.
    const wasHidden = new Set(previousLegend.filter(l => !l.visible).map(l => l.name));
    const legendItems: LegendItem[] = isPie
        ? (series[0]?.data ?? []).map((p, i) => {
            const name = String(p.x ?? '');
            return { name, color: seriesColor(theme, i), visible: !wasHidden.has(name), icon: 'circle' as const };
        })
        : series.map(s => ({
            name: s.name, color: s.color, visible: true,
            icon: s.type === 'bar' ? 'rect' as const : s.type === 'line' ? 'line' as const : 'circle' as const,
        }));

    const built: BuiltSeries = { series, seriesAxisIndex, legendItems };

    // Candlestick: parse OHLC data
    if (type === 'candlestick' && data.length) {
        const candleX = xField || Object.keys(data[0])[0];
        built.candleData = parseCandleData(data, candleX);
    }

    // Heatmap: parse grid data
    if (type === 'heatmap' && data.length) {
        const keys = Object.keys(data[0]);
        const heatX = xField || keys[0];
        const yKeys = Array.isArray(config.yField) ? config.yField : [config.yField || keys[1]];
        const valField = keys.find(k => k !== heatX && !yKeys.includes(k) && typeof data[0][k] === 'number') || keys[2];
        built.heatmap = { data: parseHeatmapData(data, heatX, yKeys[0], valField), valueField: valField };
    }
    return built;
}

/** A pie's slices, of the categories the legend leaves on: the ones left share the circle. */
export function pieSlicesOf(series: readonly Series[], palette: string[], legendItems: readonly LegendItem[]): PieSlice[] {
    const hidden = new Set(legendItems.filter(l => !l.visible).map(l => l.name));
    return series.length > 0 ? computeSlices(series[0].data, palette, hidden) : [];
}
