import { expect, it } from 'vitest';
import { buildScales } from '../../src/chart/core/build-scales';
import { chartNumbers } from '../../src/chart/core/numbers';
import type { ChartConfig } from '../../src/chart/core/config';

function scales(values: number[], keys: (string | number)[], showBars = true) {
    const config: ChartConfig = { type: 'bar', distribution: 'pareto', data: [] };
    const points = values.map((y, index) => ({ index, x: keys[index], y, raw: {} }));
    return buildScales({
        config, numbers: chartNumbers('en'), area: { x: 0, y: 10, height: 200, width: 300 },
        candleData: [], seriesAxisIndex: [0, 1], visible: series => series,
        legendItems: [{ name: 'Value', visible: showBars, color: 'red' }, { name: 'Share', visible: true, color: 'blue' }],
        series: [
            { name: 'Value', type: 'bar', color: 'red', data: points.map(p => ({ ...p, y: 2 })) },
            { name: 'Share', type: 'line', color: 'blue', data: points },
        ],
    });
}

it('keeps the right axis at 0–100% for a partial range, a single category, or zero weights', () => {
    for (const values of [[60, 85], [100], [0, 0]]) {
        const { yScaleRight } = scales(values, ['A', 'B']);
        expect(yScaleRight!.map(0)).toBe(210);
        expect(yScaleRight!.map(100)).toBe(10);
    }
});

it('treats numeric IDs, dates and lookalike keys as distinct ranked categories even when bars are hidden', () => {
    for (const keys of [[41, '1', 1], ['2026-03', '2026-01', '2026-02']]) {
        const { xScale } = scales([60, 90, 100], keys, false);
        expect(keys.map(key => xScale!.map(key))).toEqual([50, 150, 250]);
    }
});
