// pdx-chart tells a failed load from no data (#1916).
//
// A source whose transport rejects sets its `error()`. The chart shows the shared error state in the
// plot's place: a `role="alert"` with a message and a Retry button that refreshes the source; once that
// load answers, the plot comes back. A chart has no empty state of its own, so the alert replaces the
// legend and the plot, which would otherwise draw empty axes as if there were no data.

import { describe, it, expect, beforeEach, beforeAll, afterAll, vi } from 'vitest';
import { createDataSource, type DataRequest, type DataResponse } from '@pdxui/core';
import { cleanup, tick } from './helpers';
import { stubCanvas } from './strings-follow-locale-helpers';
import '../../src/chart/pdx-chart.pdx';

// happy-dom has no 2D context: the engine draws into a stub.
let restoreCanvas: (() => void) | null = null;
beforeAll(() => { restoreCanvas = stubCanvas(); });
afterAll(() => restoreCanvas?.());

type Row = { month: string; sales: number };
type Chart = HTMLElement & Record<string, unknown>;

/** A transport that fails until told to answer, recording what it was asked. */
function flakyTransport() {
    const requests: DataRequest[] = [];
    let failing = true;
    return {
        requests,
        recover() { failing = false; },
        transport: {
            read: async (req: DataRequest): Promise<DataResponse<Row>> => {
                requests.push(req);
                if (failing) throw new Error('503 Service Unavailable');
                return { data: [{ month: 'Jan', sales: 10 }, { month: 'Feb', sales: 20 }], total: 2 };
            },
        },
    };
}

/** Mount, and unless `answers`, wait for the alert: a chunk loaded on the first error, not a fixed time. */
async function mount(props: Record<string, unknown>, give?: (el: Chart) => void, answers = false): Promise<Chart> {
    const el = document.createElement('pdx-chart') as Chart;
    Object.assign(el, { type: 'bar', xField: 'month', yField: 'sales', ...props });
    give?.(el);
    document.body.appendChild(el);
    await tick(100);
    if (!answers) await vi.waitFor(() => { if (!errorPart(el)?.hasChildNodes()) throw new Error('the alert is not built yet'); });
    return el;
}

const errorPart = (el: Element) => el.querySelector<HTMLElement>('[data-part="error"]');
const hidden = (part: HTMLElement | null) => part === null || part.style.display === 'none';
const body = (el: Element) => el.querySelector<HTMLElement>('[data-part="body"]');

describe('pdx-chart error state', () => {
    beforeEach(cleanup);

    it('a failed load shows an alert with Retry in the plot\'s place', async () => {
        const t = flakyTransport();
        const el = await mount({ source: createDataSource<Row>({ transport: t.transport, pageSize: 10 }) });

        const error = errorPart(el);
        expect(error, 'no error part after a failed load').not.toBeNull();
        expect(hidden(error), 'the error part is hidden').toBe(false);
        expect(error!.getAttribute('role')).toBe('alert');
        expect(error!.textContent).toContain('The data could not be loaded.');
        expect(error!.querySelector('button')?.textContent?.trim()).toBe('Retry');
        expect(hidden(body(el)), 'the plot shows beside the error').toBe(true);
        // The host's `error` state is measured in Chromium by the chart-error certification scenario:
        // happy-dom has no ElementInternals to carry it.
    });

    it('Retry loads again, and the plot replaces the alert', async () => {
        const t = flakyTransport();
        const el = await mount({ source: createDataSource<Row>({ transport: t.transport, pageSize: 10 }) });
        const asked = t.requests.length;

        t.recover();
        errorPart(el)!.querySelector('button')!.click();
        await tick(100);

        expect(t.requests.length, 'Retry did not load again').toBe(asked + 1);
        expect(hidden(errorPart(el)), 'the alert stays after a successful retry').toBe(true);
        expect(hidden(body(el)), 'the plot did not come back').toBe(false);
    });

    it('a retry that fails again keeps the alert and the focus on Retry', async () => {
        const t = flakyTransport();
        const el = await mount({ source: createDataSource<Row>({ transport: t.transport, pageSize: 10 }) });
        const retry = errorPart(el)!.querySelector('button')!;
        retry.focus();

        retry.click();
        await tick(100);

        expect(t.requests.length, 'Retry did not load again').toBe(2);
        expect(errorPart(el)!.querySelector('button'), 'the Retry button was drawn again').toBe(retry);
        expect(document.activeElement, 'the focus left Retry').toBe(retry);
    });

    it('a retry that answers moves the focus from Retry to the chart', async () => {
        const t = flakyTransport();
        const el = await mount({ source: createDataSource<Row>({ transport: t.transport, pageSize: 10 }) });
        const retry = errorPart(el)!.querySelector('button')!;
        retry.focus();

        t.recover();
        retry.click();
        await tick(100);

        expect(document.activeElement, `the focus is on ${document.activeElement?.tagName}, not on the chart`).toBe(el);
    });

    it('an error snippet draws the alert with the error and a retry that loads again', async () => {
        const t = flakyTransport();
        let given: Error | null = null;
        const el = await mount({ source: createDataSource<Row>({ transport: t.transport, pageSize: 10 }) }, (c) => {
            c.error = (err: Error, retry: () => void) => {
                given = err;
                const b = document.createElement('button');
                b.className = 'mine';
                b.textContent = `Failed: ${err.message}`;
                b.addEventListener('click', retry);
                return b;
            };
        });

        expect(errorPart(el)?.querySelector('.mine')?.textContent).toBe('Failed: 503 Service Unavailable');
        expect(given).toBeInstanceOf(Error);
        expect(errorPart(el)?.querySelector('.pdx-data-error-retry'), 'the default Retry is drawn beside the snippet').toBeNull();

        t.recover();
        errorPart(el)!.querySelector<HTMLButtonElement>('.mine')!.click();
        await tick(100);
        expect(hidden(body(el))).toBe(false);
    });

    it('control: a source that answers shows the plot and no error', async () => {
        const t = flakyTransport();
        t.recover();
        const el = await mount({ source: createDataSource<Row>({ transport: t.transport, pageSize: 10 }) }, undefined, true);
        expect(hidden(body(el))).toBe(false);
        expect(hidden(errorPart(el))).toBe(true);
    });
});
