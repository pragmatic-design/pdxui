// Numbers on one page are in one locale: the app's (#1524).
//
// The statistic grouped by hand with a comma and a point whatever the language, the grid and the
// chart used the browser's locale, and a currency column with no currency was euros. An app set to
// German showed "1,234,567.89" in a statistic above a grid in its browser's language, and a
// `setLocale` at run time changed neither. Each formats in the locale its `locale` prop names, else
// the app's (`initI18n` / `setLocale`), else the page's `lang`, else the browser's, and follows a
// locale switch.
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import { initI18n, setLocale, currency } from '@pdxui/core';
import { renderCellNode } from '../../src/data-grid/grid-cell';
import '../../src/statistic/pdx-statistic.pdx';
import '../../src/chart/pdx-chart.pdx';
import '../../src/inline-edit/pdx-inline-edit.pdx';
import '../../src/data-grid/pdx-data-grid.pdx';
import '../../src/number-input/pdx-number-input.pdx';

const frame = () => new Promise((r) => requestAnimationFrame(() => r(undefined)));
const settle = async () => { await tick(20); await frame(); await frame(); await tick(20); };

/** A currency column's cell, as the grid renders it. */
const currencyCell = (value: number, code?: string) =>
    (renderCellNode(value, { def: { field: 'salary', cell: currency(code ? { currency: code } : {}) }, field: 'salary', type: 'string' } as never, {}) as Node).textContent;

// happy-dom has no 2D canvas: a context that draws nothing, as the chart engine's own tests stub it.
let restoreCanvas: (() => void) | null = null;
beforeAll(() => {
    const proto = HTMLCanvasElement.prototype as unknown as { getContext: unknown };
    const original = proto.getContext;
    proto.getContext = function (this: HTMLCanvasElement) {
        const canvas = this;
        return new Proxy({}, {
            get: (_t, prop) => {
                if (prop === 'canvas') return canvas;
                if (prop === 'measureText') return (s: string) => ({ width: String(s).length * 6, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 });
                if (prop === 'getLineDash') return () => [];
                if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop: () => {} });
                return () => {};
            },
            set: () => true,
        });
    };
    restoreCanvas = () => { proto.getContext = original; };
});
afterAll(() => restoreCanvas?.());

beforeEach(() => {
    cleanup();
    initI18n({ locales: ['de-DE', 'en-US'], default: 'en-US', detect: false });
    setLocale('de-DE');
});
afterEach(() => { setLocale('en-US'); vi.restoreAllMocks(); });

describe('the app\'s locale, for every number a component prints', () => {
    it('pdx-statistic formats with the locale, not a hand-made comma and point', async () => {
        const el = document.createElement('pdx-statistic') as HTMLElement & Record<string, unknown>;
        el.value = '1234567.89';
        el.precision = 2;
        document.body.appendChild(el);
        await settle();
        const value = () => el.querySelector('[data-part="value"]')?.textContent;
        expect(value()).toBe('1.234.567,89');
        setLocale('en-US');
        await settle();
        expect(value(), 'a locale switch re-renders the value').toBe('1,234,567.89');
    });

    it('a grid currency cell names its currency, in the app\'s locale', () => {
        expect(currencyCell(1234.5, 'USD')).toBe('1.234,50 $');
        setLocale('en-US');
        expect(currencyCell(1234.5, 'USD')).toBe('$1,234.50');
    });

    it('a currency column with no currency is no currency: a number with two decimals, and a dev warning', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        expect(currencyCell(1234.5)).toBe('1.234,50');
        expect(warn.mock.calls.map((c) => c.join(' ')).join('\n')).toContain('no currency');
    });

    it('a column of type currency names its currency with `currency`, as a field definition does', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const col = { def: { field: 'salary', type: 'currency', currency: 'USD' }, field: 'salary', type: 'currency' };
        expect((renderCellNode(1234.5, col as never, {}) as Node).textContent).toBe(currencyCell(1234.5, 'USD'));
        expect(currencyCell(1234.5, 'USD')).toMatch(/^1\.234,50\s\$$/);
        expect(warn).not.toHaveBeenCalled();
    });

    it('a grid on screen draws its numbers again when the app switches locale', async () => {
        const el = document.createElement('pdx-data-grid') as HTMLElement & Record<string, unknown>;
        el.columns = [{ field: 'n', header: 'N', type: 'number' }];
        el.data = [{ id: 1, n: 1234567.5 }];
        document.body.appendChild(el);
        await settle();
        const cell = () => el.querySelector('[role="gridcell"][data-field="n"]')?.textContent;
        expect(cell()).toBe('1.234.567,5');
        setLocale('en-US');
        await settle();
        expect(cell(), 'the switch reached a grid already on screen').toBe('1,234,567.5');
    });

    it('pdx-chart prints its numbers in the app\'s locale, and follows a switch', async () => {
        const el = document.createElement('pdx-chart') as HTMLElement & Record<string, unknown>;
        el.type = 'bar';
        el.xField = 'm';
        el.yField = 'v';
        el.data = [{ m: 'Jan', v: 10000 }, { m: 'Feb', v: 2500 }];
        document.body.appendChild(el);
        await settle();
        const cells = () => [...el.querySelectorAll('.pdx-chart-data td')].map((c) => c.textContent);
        expect(cells()).toContain('10.000');
        setLocale('en-US');
        await settle();
        expect(cells(), 'a locale switch re-renders the chart').toContain('10,000');
    });

    it('pdx-number-input groups as the app\'s locale does, as the grid beside it', async () => {
        const el = document.createElement('pdx-number-input') as HTMLElement & Record<string, unknown>;
        el.value = 95000;
        document.body.appendChild(el);
        await settle();
        expect(el.querySelector('input')?.value).toBe('95.000');
    });

    it('pdx-inline-edit shows a number in the app\'s locale, and assumes no currency', async () => {
        const el = document.createElement('pdx-inline-edit') as HTMLElement & Record<string, unknown>;
        el.type = 'currency';
        el.value = 50000;
        document.body.appendChild(el);
        await settle();
        const shown = el.textContent ?? '';
        expect(shown).toContain('50.000,00');
        expect(shown, 'a currency with none named was euros').not.toContain('€');
    });
});
