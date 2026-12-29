// The chart's scales: X by what its first point is (a time, a number, a category), and a Y scale for
// each axis the series are on. A function of what the engine holds (#1657), out of the engine.

import type { ChartArea, Series } from './types';
import type { ChartConfig } from './config';
import type { LegendItem } from './legend';
import type { ChartNumbers } from './numbers';
import type { CandlePoint } from '../series/candlestick';
import { linearScale, categoryScale, timeScale, numericDomain, seriesYDomain, type Scale } from './scales';
import { yTickCount } from './axis';
import { candleDomain } from '../series/candlestick';

/** What the scales are built from. */
export interface ScaleInput {
    config: ChartConfig;
    series: readonly Series[];
    legendItems: readonly LegendItem[];
    /** Per series: which Y axis (0 = left, 1 = right). */
    seriesAxisIndex: readonly number[];
    candleData: CandlePoint[];
    area: ChartArea;
    numbers: ChartNumbers;
    /** The series as the zoom shows them. */
    visible(series: Series[]): Series[];
}

/** The scales built. One left out is one this chart does not set: the engine keeps what it had. */
export interface ChartScales {
    xScale?: Scale;
    yScale?: Scale;
    yScaleRight?: Scale | null;
}

/** The scales for `input`'s chart, in its plot area. */
export function buildScales(input: ScaleInput): ChartScales {
    const { config, series, area, numbers } = input;
    const noAxes = ['pie', 'doughnut', 'gauge', 'radar', 'heatmap', 'funnel', 'sankey', 'bullet', 'treemap'].includes(config.type);
    if (noAxes) return {};
    if (!series.length && config.type !== 'candlestick') return {};

    // Candlestick uses its own data for scales
    if (config.type === 'candlestick' && input.candleData.length) {
        const cats = input.candleData.map(c => String(c.x));
        const [yMin, yMax] = candleDomain(input.candleData);
        return {
            xScale: categoryScale(cats, [area.x, area.x + area.width]),
            yScale: linearScale([yMin, yMax], [area.y + area.height, area.y], numbers.compact),
        };
    }
    if (!series.length) return {};

    const allVisible = input.visible(series.filter((_, i) => input.legendItems[i]?.visible !== false));
    const firstPoint = allVisible[0]?.data[0];
    if (!firstPoint) return {};

    // X scale. Time-axis heuristic: it takes an ISO-like date (YYYY-MM...), not
    // any string with a '-' that passes Date.parse — "Q1-2020" would end up
    // on the time axis. Iterative min/max: the spread on large
    // datasets blows the stack.
    let xScale: Scale;
    const xVal = firstPoint.x;
    const isoLike = typeof xVal === 'string' && /^\d{4}-\d{2}/.test(xVal) && !isNaN(Date.parse(xVal));
    if (config.distribution === 'pareto') {
        // A numeric or date-like category is still a rank. Preserve even 1 and '1' as separate slots.
        xScale = categoryScale(allVisible[0].data.map(p => p.x), [area.x, area.x + area.width], true);
    } else if (xVal instanceof Date || isoLike) {
        const dates = allVisible[0].data.map(p => p.x instanceof Date ? p.x : new Date(p.x as string));
        let minT = Infinity;
        let maxT = -Infinity;
        for (const d of dates) {
            const t = d.getTime();
            if (t < minT) minT = t;
            if (t > maxT) maxT = t;
        }
        xScale = timeScale(
            [new Date(minT), new Date(maxT)],
            [area.x, area.x + area.width],
            numbers.locale,   // the chart's locale, as its numbers
        );
    } else if (typeof xVal === 'number') {
        const vals = allVisible[0].data.map(p => p.x as number);
        xScale = linearScale(numericDomain(vals, 0), [area.x, area.x + area.width], numbers.compact);
    } else {
        const cats = allVisible[0].data.map(p => String(p.x));
        xScale = categoryScale(cats, [area.x, area.x + area.width]);
    }

    // Y scales — separate for left (index 0) and right (index 1).
    // A name→index Map: findIndex inside the loops would be O(n²), and with duplicate names
    // it would always map the first series.
    const nameToIdx = new Map<string, number>();
    series.forEach((os, i) => { if (!nameToIdx.has(os.name)) nameToIdx.set(os.name, i); });
    const leftSeries = allVisible.filter(s => input.seriesAxisIndex[nameToIdx.get(s.name) ?? 0] === 0);
    const rightSeries = allVisible.filter(s => input.seriesAxisIndex[nameToIdx.get(s.name) ?? 0] === 1);

    // Bars and areas from zero, stacks at every boundary (seriesYDomain).
    const buildYScale = (seriesList: Series[]): Scale | null => {
        if (!seriesList.length) return null;
        // Niced for the tick count drawYAxis asks for, so its end ticks are labelled.
        const tickCount = yTickCount(area.height);
        const [yMin, yMax] = seriesYDomain(seriesList, !!config.stacked, tickCount);
        return linearScale([yMin, yMax], [area.y + area.height, area.y], numbers.compact);
    };

    return {
        xScale,
        yScale: buildYScale(leftSeries.length ? leftSeries : allVisible)!,
        yScaleRight: !rightSeries.length ? null : config.distribution === 'pareto'
            ? linearScale([0, 100], [area.y + area.height, area.y]) : buildYScale(rightSeries),
    };
}
