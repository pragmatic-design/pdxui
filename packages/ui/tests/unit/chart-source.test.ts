// pdx-chart must read a real DataSource's reactive `data` signal.
// createDataSource exposes `data` (a signal) and has NO `rows` / `subscribe`: a chart that looked
// for those would never receive rows. We mock the canvas engine (happy-dom has no 2D
// context) and assert the chart reads `source.data`.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import { createDataSource } from '@pdxui/core';

// Mock the canvas engine — we only care that the chart pulls rows from the source.
const updateCalls: unknown[] = [];
const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
vi.mock('../../src/chart/core/engine', () => ({
    ChartEngine: class {
        update(cfg: unknown) { updateCalls.push(cfg); }
        destroy() {}
    },
}));

import '../../src/chart/pdx-chart.pdx';

describe('pdx-chart binds to a DataSource `data` signal', () => {
    beforeEach(() => { cleanup(); updateCalls.length = 0; });

    it('coalesces a burst of writes and draws only the last snapshot', async () => {
        const el = Object.assign(document.createElement('pdx-chart'), { xField: 'x', yField: 'y', data: [{ x: 'A', y: 0 }] });
        document.body.append(el);
        await frame();
        updateCalls.length = 0;
        for (let i = 1; i <= 100; i++) el.data = [{ x: 'A', y: i }];
        await frame();
        expect(updateCalls).toHaveLength(1);
        expect(updateCalls[0]).toMatchObject({ data: [{ x: 'A', y: 100 }] });
    });

    it('uses the same source for the plot and accessible table across refresh and removal', async () => {
        const rows = [{ x: 'Q', y: 7 }];
        let refresh: (() => void) | undefined;
        const stop = vi.fn();
        const source = { rows, subscribe(fn: () => void) { refresh = fn; return stop; } };
        const el = Object.assign(document.createElement('pdx-chart'), {
            xField: 'x', yField: 'y', data: [{ x: 'fallback', y: 0 }],
            source: source as typeof source | null,
        });
        document.body.append(el);
        await frame();
        expect(updateCalls.at(-1)).toMatchObject({ data: rows });
        expect(el.querySelector('tbody')?.textContent).toContain('Q');
        rows.push({ x: 'Z', y: 8 });
        refresh!();
        await frame();
        expect(el.querySelectorAll('tbody tr')).toHaveLength(2);
        expect(el.getAttribute('aria-label')).toContain('2');
        el.source = null;
        await frame();
        expect(stop).toHaveBeenCalledOnce();
        refresh!(); // A notification already queued by the previous source.
        await frame();
        expect(updateCalls.at(-1)).toMatchObject({ data: el.data });
        expect(el.querySelector('tbody')?.textContent).toContain('fallback');
    });

    it('a real source follows a sort and detaches on replacement and unmount', async () => {
        const first = createDataSource({ data: [{ id: 1, x: 'A', y: 1 }, { id: 2, x: 'B', y: 2 }], pageSize: 0 });
        const second = createDataSource({ data: [{ id: 3, x: 'C', y: 3 }], pageSize: 0 });
        const chart = Object.assign(document.createElement('pdx-chart'), {
            xField: 'x', yField: 'y', keyField: 'id', source: first, selectable: 'multiple',
            selection: [{ series: 'y', index: 0 }],
        });
        document.body.append(chart);
        await frame();
        expect(first.data()).toHaveLength(2);
        expect(chart.selection).toEqual([{ series: 'y', index: 0 }]);
        await vi.waitFor(() => expect(chart.querySelector('tbody tr')?.textContent).toContain('A'));
        first.setSort([{ field: 'y', dir: 'desc' }]);
        await vi.waitFor(() => expect(chart.querySelector('tbody tr')?.textContent).toContain('B'));
        expect(chart.selection).toEqual([{ series: 'y', index: 1 }]);
        chart.source = second;
        await frame();
        expect(chart.selection).toEqual([]);
        expect(chart.querySelector('tbody tr')?.textContent).toContain('C');
        updateCalls.length = 0;
        first.setSort([]);
        await vi.waitFor(() => expect(first.data()[0].id).toBe(1));
        await frame();
        expect(updateCalls).toHaveLength(0);
        chart.remove();
        second.setSort([{ field: 'x', dir: 'asc' }]);
        await frame();
        expect(updateCalls).toHaveLength(0);
        expect(second.data()[0].x).toBe('C');
    });

    it('reads source.data (the DataSource signal), feeding rows into the engine', async () => {
        const rows = [{ x: 'A', y: 1 }, { x: 'B', y: 2 }];
        const dataFn = vi.fn(() => rows); // stand-in for the DataSource `data` ReadonlySignal

        const el = document.createElement('pdx-chart');
        el.setAttribute('type', 'bar');
        document.body.appendChild(el);
        await tick(50);

        // Attach a DataSource-shaped object (has `data`, no `rows`/`subscribe`).
        (el as any).source = { data: dataFn, setFilter() {} };
        await tick(50);

        // Old code checked src.rows/src.subscribe only → never touched src.data.
        expect(dataFn).toHaveBeenCalled();

        // And the rows reached the engine.
        const cfgWithData = updateCalls.find((c: any) => Array.isArray(c?.data) && c.data.length === 2);
        expect(cfgWithData).toBeTruthy();
    });
});
