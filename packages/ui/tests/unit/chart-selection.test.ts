// pdx-chart's point click and selection (#1620). A click on a mark — or Enter on the point the keyboard
// is on — dispatches `pdx-point-click` with the mark's series, index, value and record; with
// `selectable`, it also selects the mark (`single` replaces, `multiple` adds, a selected mark
// deselects), through the `selection` model and its `selection-change`. ←/→ walk a series' points,
// ↑/↓ the series, Space toggles the point's selection; the description says which are selected.
//
// happy-dom has no 2D canvas: the engine is mocked, as in chart-a11y.test. A click on the canvas is
// the engine calling `onPointClick` with what its hit-test found (marks.ts, chart-marks.test); the
// real click is measured in Chromium (responsive, chart-selection.spec).
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';

type Hit = { series: string; index: number; value: unknown; datum: unknown };
const engines: { onPointClick: ((h: Hit) => void) | null; selection: unknown[]; focus: (number | null)[] }[] = [];
vi.mock('../../src/chart/core/engine', () => ({
    ChartEngine: class {
        onPointClick: ((h: Hit) => void) | null = null;
        selection: unknown[] = [];
        focus: (number | null)[] = [];
        private cfg: { yField?: string[]; seriesNames?: string[]; data?: Record<string, unknown>[] } = {};
        constructor() { engines.push(this); }
        update(cfg: { yField?: string[]; seriesNames?: string[]; data?: Record<string, unknown>[] }) { this.cfg = cfg; }
        destroy() {}
        getLegendItems() { return (this.cfg.seriesNames ?? []).map(name => ({ name, color: '#000', visible: true })); }
        setSeriesVisible() {}
        focusPoint(i: number | null) { this.focus.push(i); }
        setSelection(marks: unknown[]) { this.selection = marks; }
        pointInfo(series: string, index: number): Hit | null {
            const fields = this.cfg.yField ?? [];
            const field = fields[(this.cfg.seriesNames ?? []).indexOf(series)];
            const datum = this.cfg.data?.[index];
            return datum && field ? { series, index, value: datum[field], datum } : null;
        }
    },
}));

import '../../src/chart/pdx-chart.pdx';

const DATA = [
    { quarter: 'Q1', desktop: 4500, mobile: 3200 },
    { quarter: 'Q2', desktop: 5200, mobile: 3800 },
    { quarter: 'Q3', desktop: 4800, mobile: 4100 },
    { quarter: 'Q4', desktop: 5900, mobile: 4600 },
];

type Chart = HTMLElement & { selection: { series: string; index: number }[] };

async function mountBar(selectable = ''): Promise<Chart> {
    const el = document.createElement('pdx-chart') as Chart & Record<string, unknown>;
    el.setAttribute('type', 'bar');
    el.setAttribute('x-field', 'quarter');
    el.setAttribute('y-field', 'desktop,mobile');
    el.setAttribute('series-names', 'Desktop,Mobile');
    if (selectable) el.setAttribute('selectable', selectable);
    el.data = DATA;
    document.body.appendChild(el);
    await tick(60);
    return el;
}

const engine = () => engines[engines.length - 1];
/** A click on the canvas, as the engine reports it: the mark its hit-test found. */
const clickMark = (series: string, index: number) => {
    const field = series === 'Desktop' ? 'desktop' : 'mobile';
    engine().onPointClick?.({ series, index, value: DATA[index][field], datum: DATA[index] });
};
const key = (t: HTMLElement, k: string) => t.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const live = (el: HTMLElement) => el.querySelector('[aria-live="polite"]')!.textContent;

beforeEach(() => { cleanup(); engines.length = 0; });

describe('pdx-point-click', () => {
    it('a click on the third bar dispatches its series, index 2, its value and its record', async () => {
        const el = await mountBar();
        const seen: Hit[] = [];
        el.addEventListener('pdx-point-click', (e) => seen.push((e as CustomEvent<Hit>).detail));
        clickMark('Mobile', 2);
        expect(seen).toEqual([{ series: 'Mobile', index: 2, value: 4100, datum: DATA[2] }]);
    });

    it('without selectable, a click selects nothing', async () => {
        const el = await mountBar();
        const changes: unknown[] = [];
        el.addEventListener('selection-change', (e) => changes.push((e as CustomEvent).detail));
        clickMark('Desktop', 0);
        expect(el.selection).toEqual([]);
        expect(changes).toEqual([]);
    });
});

describe('selectable', () => {
    it('single: two clicks leave the second bar selected, with two selection-change', async () => {
        const el = await mountBar('single');
        const changes: unknown[] = [];
        el.addEventListener('selection-change', (e) => changes.push((e as CustomEvent<{ value: unknown }>).detail.value));
        clickMark('Desktop', 0);
        clickMark('Desktop', 2);
        await tick(20);
        expect(el.selection).toEqual([{ series: 'Desktop', index: 2 }]);
        expect(changes).toEqual([[{ series: 'Desktop', index: 0 }], [{ series: 'Desktop', index: 2 }]]);
        expect(engine().selection).toEqual([{ series: 'Desktop', index: 2 }]);
    });

    it('multiple: both are selected; a click on a selected one deselects it', async () => {
        const el = await mountBar('multiple');
        clickMark('Desktop', 0);
        clickMark('Mobile', 3);
        await tick(20);
        expect(el.selection).toEqual([{ series: 'Desktop', index: 0 }, { series: 'Mobile', index: 3 }]);
        clickMark('Desktop', 0);
        await tick(20);
        expect(el.selection).toEqual([{ series: 'Mobile', index: 3 }]);
    });

    it('a selection set from outside is drawn, and said in the data table', async () => {
        const el = await mountBar('multiple');
        el.selection = [{ series: 'Mobile', index: 1 }];
        await tick(40);
        expect(engine().selection).toEqual([{ series: 'Mobile', index: 1 }]);
        const id = el.getAttribute('aria-describedby')!;
        const row = document.getElementById(id)!.querySelectorAll('tbody tr')[1];
        expect(row.querySelectorAll('td')[1].textContent).toMatch(/selected/);
        expect(row.querySelectorAll('td')[0].textContent).not.toMatch(/selected/);
    });
});

describe('the keyboard', () => {
    it('←/→ walk the points of one series, ↑/↓ the series', async () => {
        const el = await mountBar();
        el.focus();
        key(el, 'ArrowRight');
        await tick(10);
        expect(live(el)).toBe(`Q1: Desktop ${(4500).toLocaleString(navigator.language)}`);
        key(el, 'ArrowRight');
        key(el, 'ArrowDown');
        await tick(10);
        expect(live(el)).toBe(`Q2: Mobile ${(3800).toLocaleString(navigator.language)}`);
        key(el, 'ArrowUp');
        await tick(10);
        expect(live(el)).toBe(`Q2: Desktop ${(5200).toLocaleString(navigator.language)}`);
    });

    it('Enter on a point dispatches pdx-point-click for it', async () => {
        const el = await mountBar();
        const seen: Hit[] = [];
        el.addEventListener('pdx-point-click', (e) => seen.push((e as CustomEvent<Hit>).detail));
        el.focus();
        key(el, 'ArrowRight');
        key(el, 'ArrowDown');
        key(el, 'Enter');
        expect(seen).toEqual([{ series: 'Mobile', index: 0, value: 3200, datum: DATA[0] }]);
    });

    it('Space toggles the point\'s selection, and says so', async () => {
        const el = await mountBar('multiple');
        el.focus();
        key(el, 'ArrowRight');
        key(el, 'ArrowRight');
        key(el, ' ');
        await tick(20);
        expect(el.selection).toEqual([{ series: 'Desktop', index: 1 }]);
        expect(live(el)).toMatch(/Q2: Desktop .*selected/);
        key(el, ' ');
        await tick(20);
        expect(el.selection).toEqual([]);
    });

    it('Space on a chart that is not selectable does nothing, and leaves the page to scroll', async () => {
        const el = await mountBar();
        el.focus();
        key(el, 'ArrowRight');
        const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
        el.dispatchEvent(space);
        expect(space.defaultPrevented).toBe(false);
        expect(el.selection).toEqual([]);
    });
});

it('keeps keyed selections on sort, drops absent keys and accepts a fresh external selection', async () => {
    const el = await mountBar('multiple') as Chart & { data: typeof DATA };
    el.setAttribute('key-field', 'quarter');
    await tick(40);
    clickMark('Desktop', 2);
    el.data = [...DATA].reverse().map(row => ({ ...row }));
    await tick(50);
    expect(el.selection).toEqual([{ series: 'Desktop', index: 1 }]);
    el.data = DATA.slice(0, 2);
    await tick(50);
    expect(el.selection).toEqual([]);
    el.data = DATA;
    el.selection = [{ series: 'Mobile', index: 3 }];
    await tick(50);
    expect(el.selection).toEqual([{ series: 'Mobile', index: 3 }]);
});

it('offers keyboard focus, a cancellable point action, legend and keyboard context', async () => {
    const el = await mountBar('single');
    const seen: string[] = [];
    for (const event of ['pdx-point-focus', 'before-selection', 'before-legend', 'pdx-point-context']) {
        el.addEventListener(event, e => { seen.push(event); e.preventDefault(); });
    }
    key(el, 'ArrowRight');
    key(el, ' ');
    expect(el.selection).toEqual([]);
    expect(key(el, 'ContextMenu')).toBe(false);
    const legend = el.querySelector<HTMLButtonElement>('.pdx-chart-legend button')!;
    legend.click();
    expect(legend.getAttribute('aria-pressed')).toBe('true');
    expect(seen).toEqual(['pdx-point-focus', 'before-selection', 'pdx-point-context', 'before-legend']);
});

it('follows keys across in-place source notifications and forgets a removed record', async () => {
    const rows = [...DATA];
    let notify!: () => void;
    const source = { rows, subscribe(fn: () => void) { notify = fn; return vi.fn(); } };
    const el = Object.assign(await mountBar('multiple'), { keyField: 'quarter', source });
    const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    await frame();
    clickMark('Desktop', 2);
    rows.reverse();
    notify();
    await frame();
    expect(el.selection).toEqual([{ series: 'Desktop', index: 1 }]);
    expect(el.querySelectorAll('tbody tr')[1].textContent).toContain('selected');
    rows.splice(1, 1);
    notify();
    await frame();
    expect(el.selection).toEqual([]);
});

it('a selection change does not read and format every source record again', async () => {
    const read = vi.fn(() => 123);
    const data = Array.from({ length: 10_000 }, (_, i) => ({ quarter: String(i), get desktop() { return read(); } }));
    const el = Object.assign(await mountBar('multiple'), { data });
    const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    await frame();
    expect(read).toHaveBeenCalled();
    read.mockClear();
    el.selection = [{ series: 'Desktop', index: 42 }];
    await frame();
    expect(read).not.toHaveBeenCalled();
});
