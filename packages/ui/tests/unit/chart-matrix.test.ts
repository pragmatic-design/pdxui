import { expect, it } from 'vitest';
import { heatStep, heatValueColour, parseHeatmapData } from '../../src/chart/series/heatmap';
import { contrastRatio, parseRgb } from '../../src/chart/core/color';

it('ignores absent, blank and invalid readings in the colour scale', () => {
    const rows = [null, 8, 3, ' ', Infinity, 'missing'].map((value, x) => ({ x, y: 'day', value }));
    const grid = parseHeatmapData(rows, 'x', 'y', 'value');
    expect([grid.min, grid.max]).toEqual([3, 8]);
    expect(grid.xLabels).toHaveLength(6);
});

it('falls back to a high contrast ink when neither theme candidate is readable', () => {
    const fill = 'rgb(125, 125, 125)';
    const ink = heatValueColour(fill, 'rgb(65, 65, 65)', 'rgb(235, 235, 235)')!;
    expect(contrastRatio(parseRgb(ink)!, parseRgb(fill)!)).toBeGreaterThanOrEqual(4.5);
});

it('indexes sparse coordinates independently, preserves record indices and skips a missing value', () => {
    const grid = parseHeatmapData([
        { x: 'a|b', y: 'c', v: 1 }, { x: 'a', y: 'b|c', v: 2 },
        { x: 'a', y: 'c', v: 0 }, { x: 'a|b', y: 'c', v: 4 },
        { x: 'a|b', y: 'b|c', v: null },
    ], 'x', 'y', 'v');
    expect(grid.positions.size).toBe(3);
    expect(heatStep(grid, -1, 'Home')).toBe(3);
    expect(heatStep(grid, 3, 'ArrowRight')).toBe(2);
    expect(heatStep(grid, 2, 'ArrowDown')).toBe(1);
    expect(heatStep(grid, 1, 'ArrowLeft')).toBe(1);
    expect(heatStep(grid, -1, 'End')).toBe(1);
    expect(heatStep(parseHeatmapData([], 'x', 'y', 'v'), -1, 'Home')).toBe(-1);
});
