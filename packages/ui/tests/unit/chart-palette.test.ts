// pdx-chart's series take the categorical palette, not the semantic colours (#1520).
//
// The palette was primary, info, success, warning, danger: the third series of a chart was the
// success green and the fifth the danger red, meanings a series of sales regions does not have. It is
// `--pdx-chart-1` … `--pdx-chart-8` now; a series still takes a semantic colour on purpose, by name
// (`color: 'danger'`), resolved to the theme's token, and any other CSS colour as it is written.
import { describe, it, expect, afterEach } from 'vitest';
import { resolveTheme, seriesColor } from '../../src/chart/core/theme';
import { drawCandlesticks } from '../../src/chart/series/candlestick';
import type { Scale } from '../../src/chart/core/scales';
import type { CanvasRenderer } from '../../src/chart/core/renderer';

const CHART = ['rgb(1, 1, 1)', 'rgb(2, 2, 2)', 'rgb(3, 3, 3)', 'rgb(4, 4, 4)', 'rgb(5, 5, 5)', 'rgb(6, 6, 6)', 'rgb(7, 7, 7)', 'rgb(8, 8, 8)'];
const SUCCESS = 'rgb(0, 128, 0)';
const DANGER = 'rgb(200, 0, 0)';

function host(): HTMLElement {
    const el = document.createElement('div');
    CHART.forEach((c, i) => el.style.setProperty(`--pdx-chart-${i + 1}`, c));
    el.style.setProperty('--pdx-color-primary', 'rgb(10, 10, 10)');
    el.style.setProperty('--pdx-color-success', SUCCESS);
    el.style.setProperty('--pdx-color-danger', DANGER);
    document.body.appendChild(el);
    return el;
}

afterEach(() => { document.body.innerHTML = ''; });

describe('the chart\'s series colours', () => {
    it('resolves contextual colours with at most one probe insertion and removal per theme', () => {
        const el = host();
        for (let i = 1; i <= 8; i++) el.style.setProperty('--pdx-chart-' + i, 'currentColor');
        const changes = new MutationObserver(() => {});
        changes.observe(el, { childList: true });
        try {
            resolveTheme(el);
            expect(el.childElementCount).toBe(0);
            expect(changes.takeRecords().length).toBeLessThanOrEqual(2);
        } finally {
            changes.disconnect();
        }
    });

    it('are the chart palette in order: the third series is --pdx-chart-3, not the success green', () => {
        const theme = resolveTheme(host());
        expect(theme.palette).toEqual(CHART);
        expect(seriesColor(theme, 2)).toBe(CHART[2]);
        expect(seriesColor(theme, 2)).not.toBe(SUCCESS);
        expect(seriesColor(theme, 9)).toBe(CHART[1]);
    });

    it('a series asks for a semantic colour by name, resolved to the theme\'s', () => {
        const theme = resolveTheme(host());
        expect(seriesColor(theme, 0, 'danger')).toBe(DANGER);
        expect(seriesColor(theme, 0, 'success')).toBe(SUCCESS);
    });

    it('any other colour is used as written', () => {
        const theme = resolveTheme(host());
        expect(seriesColor(theme, 0, '#ff8800')).toBe('#ff8800');
    });

    it('a candle that falls is drawn in the theme\'s danger, one that rises in its success', () => {
        // The candles took the palette's third and fourth entries: success and, for a fall, warning.
        const theme = resolveTheme(host());
        const fills: string[] = [];
        const ctx = new Proxy({} as Record<string, unknown>, {
            get: (_t, p) => (p === 'fillStyle' ? fills.at(-1) : () => {}),
            set: (_t, p, v) => { if (p === 'fillStyle') fills.push(v as string); return true; },
        });
        const scale = { map: (v: unknown) => Number(v) } as unknown as Scale;
        const candles = [
            { x: 0, open: 10, high: 12, low: 9, close: 11, index: 0 },
            { x: 1, open: 11, high: 11, low: 8, close: 9, index: 1 },
        ];
        drawCandlesticks({ ctx } as unknown as CanvasRenderer, candles, scale, scale, { x: 0, y: 0, width: 100, height: 100 }, theme);
        expect(fills).toEqual([SUCCESS, DANGER]);
    });
});
