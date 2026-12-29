// pdx-chart says what it shows, and can be driven from the keyboard.
//
// The host is not role="img" named "bar chart, 4 data points": that says no data, and — role="img"
// making its children presentational — nothing inside it could be reached. Legend toggles, tooltips
// and zoom work from the keyboard, not only through the canvas's mousemove and click. A gauge's name
// includes its value.
//
// happy-dom has no 2D canvas, so the engine is mocked (as chart-source.test does): these tests are
// about the accessible layer pdx-chart renders around it.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';

const calls = { visible: [] as [string, boolean][], focus: [] as (number | null)[] };
vi.mock('../../src/chart/core/engine', () => ({
    ChartEngine: class {
        private cfg: { yField?: string[]; seriesNames?: string[] } = {};
        update(cfg: { yField?: string[]; seriesNames?: string[] }) { this.cfg = cfg; }
        destroy() {}
        getLegendItems() {
            const names = this.cfg.seriesNames ?? this.cfg.yField ?? [];
            return names.map((name, i) => ({ name, color: ['#123456', '#654321'][i % 2], visible: true }));
        }
        setSeriesVisible(name: string, visible: boolean) { calls.visible.push([name, visible]); }
        focusPoint(i: number | null) { calls.focus.push(i); }
        // The mark Enter acts on, as the real engine reports it: by series and index.
        pointInfo(series: string, index: number) { return { series, index, value: 0, datum: null }; }
    },
}));

import '../../src/chart/pdx-chart.pdx';

const DATA = [
    { quarter: 'Q1', desktop: 4500, mobile: 3200 },
    { quarter: 'Q2', desktop: 5200, mobile: 3800 },
    { quarter: 'Q3', desktop: 4800, mobile: 4100 },
    { quarter: 'Q4', desktop: 5900, mobile: 4600 },
];

async function mountBar(): Promise<HTMLElement> {
    const el = document.createElement('pdx-chart') as HTMLElement & Record<string, unknown>;
    el.setAttribute('type', 'bar');
    el.setAttribute('x-field', 'quarter');
    el.setAttribute('y-field', 'desktop,mobile');
    el.setAttribute('series-names', 'Desktop,Mobile');
    el.setAttribute('title', 'Traffic by Device');
    el.data = DATA;
    document.body.appendChild(el);
    await waitForTable(el);
    return el;
}

const describedTable = (el: HTMLElement) => {
    const id = el.getAttribute('aria-describedby');
    return id ? document.getElementById(id)?.querySelector('table') ?? document.getElementById(id) as HTMLTableElement | null : null;
};
// Rendering follows the chart module load. Wait for the accessible DOM, even on a busy worker.
const waitForTable = (el: HTMLElement) => vi.waitFor(() => {
    expect(describedTable(el)?.querySelector('tbody tr')).toBeTruthy();
});
const key = (t: HTMLElement, k: string) => t.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

describe('pdx-chart data alternative', () => {
    beforeEach(() => { cleanup(); calls.visible.length = 0; calls.focus.length = 0; });

    it('is a figure described by a table of its data: 4 rows, every value', async () => {
        const el = await mountBar();
        expect(el.getAttribute('role')).toBe('figure');
        const table = describedTable(el)!;
        expect(table?.tagName).toBe('TABLE');
        expect(Array.from(table.querySelectorAll('thead th')).map(th => th.textContent)).toEqual(['Category', 'Desktop', 'Mobile']);
        expect(table.querySelectorAll('tbody tr').length).toBe(4);
        const text = table.textContent!;
        // No lang on the page: the browser's language (resolveLocale) — happy-dom's
        // navigator, not the Node process's default locale.
        for (const v of [4500, 3200, 5200, 3800, 4800, 4100, 5900, 4600]) expect(text).toContain(v.toLocaleString(navigator.language));
        // The canvas carries nothing a screen reader could read: it is hidden from it.
        expect(el.querySelector('.pdx-chart-canvas')?.getAttribute('aria-hidden')).toBe('true');
    });

    it('a gauge is named with its value and range', async () => {
        const el = document.createElement('pdx-chart') as HTMLElement & Record<string, unknown>;
        el.setAttribute('type', 'gauge');
        el.setAttribute('title', 'CPU Usage');
        el.setAttribute('value', '72');
        el.setAttribute('format', '{value}%');
        document.body.appendChild(el);
        await tick(60);
        expect(el.getAttribute('aria-label')).toBe('CPU Usage: 72% of 0–100');
    });
});

describe('pdx-chart legend', () => {
    beforeEach(() => { cleanup(); calls.visible.length = 0; calls.focus.length = 0; });

    it('is one button per series; pressing one hides it from the chart and from the table', async () => {
        const el = await mountBar();
        const buttons = Array.from(el.querySelectorAll<HTMLButtonElement>('.pdx-chart-legend button'));
        expect(buttons.map(b => b.textContent?.trim())).toEqual(['Desktop', 'Mobile']);
        expect(buttons.map(b => b.getAttribute('aria-pressed'))).toEqual(['true', 'true']);
        buttons[1].click();
        await tick(20);
        expect(buttons[1].getAttribute('aria-pressed')).toBe('false');
        expect(calls.visible).toEqual([['Mobile', false]]);
        expect(Array.from(describedTable(el)!.querySelectorAll('thead th')).map(th => th.textContent)).toEqual(['Category', 'Desktop']);
    });
});

describe('pdx-chart keyboard', () => {
    beforeEach(() => { cleanup(); calls.visible.length = 0; calls.focus.length = 0; });

    it('focused, ArrowRight shows each point and announces it; Escape hides it', async () => {
        const el = await mountBar();
        expect(el.tabIndex).toBe(0);
        const live = el.querySelector('[aria-live="polite"]')!;
        el.focus();
        key(el, 'ArrowRight');
        await tick(20);
        expect(calls.focus).toEqual([0]);
        // Two series: ←/→ walk the first one's points, ↑/↓ the series (#1620), and the point is
        // that series' value (chart-selection.test walks them).
        expect(live.textContent).toBe(`Q1: Desktop ${(4500).toLocaleString(navigator.language)}`);
        key(el, 'ArrowRight');
        key(el, 'End');
        await tick(20);
        expect(calls.focus).toEqual([0, 1, 3]);
        expect(live.textContent).toContain('Q4');
        key(el, 'Escape');
        await tick(20);
        expect(calls.focus[calls.focus.length - 1]).toBeNull();
        expect(live.textContent).toBe('');
    });

    it('a sankey (#1674): the table lists its links, the arrows walk its nodes by column with their in and out totals', async () => {
        const el = document.createElement('pdx-chart') as HTMLElement & Record<string, unknown>;
        el.setAttribute('type', 'sankey');
        el.setAttribute('title', 'Budget');
        el.setAttribute('source-field', 'from');
        el.data = [
            { from: 'Salary', target: 'Budget', value: 60 },
            { from: 'Freelance', target: 'Budget', value: 20 },
            { from: 'Budget', target: 'Rent', value: 30 },
        ];
        document.body.appendChild(el);
        await waitForTable(el);
        const rows = [...describedTable(el)!.querySelectorAll('tbody tr')].map(r => r.textContent);
        expect(rows).toEqual(['SalaryBudget60', 'FreelanceBudget20', 'BudgetRent30']);
        const live = el.querySelector('[aria-live="polite"]')!;
        el.focus();
        key(el, 'ArrowRight');
        key(el, 'ArrowRight');
        await tick(20);
        expect(live.textContent).toBe('Freelance: in 0, out 20');
        key(el, 'ArrowRight');
        await tick(20);
        expect(live.textContent).toBe('Budget: in 80, out 30');
        key(el, 'End');
        await tick(20);
        expect(live.textContent).toBe('Rent: in 30, out 0');
        expect(calls.focus).toEqual([0, 1, 2, 3]);
    });

    it('a treemap (#1676): the table lists the level shown; Enter zooms into a parent, the breadcrumb goes back', async () => {
        const el = document.createElement('pdx-chart') as HTMLElement & Record<string, unknown>;
        el.setAttribute('type', 'treemap');
        el.data = [
            { name: 'Europe', children: [{ name: 'Italy', value: 30 }, { name: 'France', value: 20 }] },
            { name: 'Oceania', value: 10 },
        ];
        const drills: string[][] = [];
        el.addEventListener('pdx-drill', (e) => drills.push((e as CustomEvent).detail.path));
        document.body.appendChild(el);
        await waitForTable(el);
        const rows = () => [...describedTable(el)!.querySelectorAll('tbody tr')].map(r => [...r.children].map(c => c.textContent));
        const crumbs = el.querySelector('[data-part="breadcrumb"]') as HTMLElement;
        expect(rows()).toEqual([['Europe', '50', '83%'], ['Oceania', '10', '17%']]);
        expect(crumbs.hidden).toBe(true);

        el.focus();
        key(el, 'ArrowRight');
        key(el, 'Enter');
        await tick(60);
        expect(drills).toEqual([['Europe']]);
        expect(rows()).toEqual([['Italy', '30', '60%'], ['France', '20', '40%']]);
        expect(crumbs.hidden).toBe(false);
        expect([...crumbs.querySelectorAll('[data-part="crumb"]')].map(c => [c.tagName, c.textContent, c.getAttribute('aria-current')]))
            .toEqual([['BUTTON', 'All', null], ['SPAN', 'Europe', 'location']]);

        // A leaf has nothing to zoom into.
        el.focus();
        key(el, 'ArrowRight');
        key(el, 'Enter');
        await tick(60);
        expect(drills).toEqual([['Europe']]);

        (crumbs.querySelector('button') as HTMLButtonElement).click();
        await tick(60);
        expect(drills).toEqual([['Europe'], []]);
        expect(rows()).toEqual([['Europe', '50', '83%'], ['Oceania', '10', '17%']]);
        expect(crumbs.hidden).toBe(true);
    });

    it('a bullet (#1675): the table lists measure, target and band; each bullet reads as a sentence', async () => {
        const el = document.createElement('pdx-chart') as HTMLElement & Record<string, unknown>;
        el.setAttribute('type', 'bullet');
        el.setAttribute('x-field', 'kpi');
        el.setAttribute('y-field', 'value');
        el.setAttribute('ranges-field', 'bands');
        el.data = [
            { kpi: 'Revenue', value: 60, target: 80, bands: [50, 75, 100] },
            { kpi: 'Margin', value: 30, bands: [50, 75, 100] },
        ];
        document.body.appendChild(el);
        await waitForTable(el);
        const head = [...describedTable(el)!.querySelectorAll('thead th')].map(c => c.textContent);
        expect(head).toEqual(['Category', 'value', 'target', 'bands']);
        const rows = [...describedTable(el)!.querySelectorAll('tbody tr')].map(r => [...r.children].map(c => c.textContent));
        expect(rows).toEqual([['Revenue', '60', '80', '50–75'], ['Margin', '30', '', '0–50']]);
        const live = el.querySelector('[aria-live="polite"]')!;
        el.focus();
        key(el, 'ArrowRight');
        await tick(20);
        expect(live.textContent).toBe('Revenue: 60 of target 80, in band 50–75');
        key(el, 'ArrowRight');
        await tick(20);
        expect(live.textContent).toBe('Margin: 30 of target none, in band 0–50');
    });
});
