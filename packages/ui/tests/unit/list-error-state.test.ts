// pdx-list tells a failed load from no items (#1916).
//
// A source whose transport rejects sets its `error()`. The list shows the shared error state in the
// place of its empty one: a `role="alert"` with a message and a Retry button that refreshes the
// source, which keeps its page, sort and filter; once that load answers, the list draws its items.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createDataSource, type DataRequest, type DataResponse } from '@pdxui/core';
import { cleanup, tick } from './helpers';
import '../../src/list/pdx-list.pdx';

type Row = { id: number; label: string };
type List = HTMLElement & Record<string, unknown>;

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
                return { data: [{ id: 1, label: 'One' }, { id: 2, label: 'Two' }], total: 2 };
            },
        },
    };
}

/** Mount, and unless `answers`, wait for the alert: a chunk loaded on the first error, not a fixed time. */
async function mount(props: Record<string, unknown>, give?: (el: List) => void, answers = false): Promise<List> {
    const el = document.createElement('pdx-list') as List;
    Object.assign(el, props);
    give?.(el);
    document.body.appendChild(el);
    await tick(100);
    if (!answers) await vi.waitFor(() => { if (!errorPart(el)?.hasChildNodes()) throw new Error('the alert is not built yet'); });
    return el;
}

const errorPart = (el: Element) => el.querySelector<HTMLElement>('[data-part="error"]');
const hidden = (part: HTMLElement | null) => part === null || part.style.display === 'none';
const items = (el: Element) => el.querySelectorAll('[data-part="item"]').length;

describe('pdx-list error state', () => {
    beforeEach(cleanup);

    it('a failed load shows an alert with Retry, and not the empty state', async () => {
        const t = flakyTransport();
        const el = await mount({ source: createDataSource<Row>({ transport: t.transport, pageSize: 10 }) });

        const error = errorPart(el);
        expect(error, 'no error part after a failed load').not.toBeNull();
        expect(hidden(error), 'the error part is hidden').toBe(false);
        expect(error!.getAttribute('role')).toBe('alert');
        expect(error!.textContent).toContain('The data could not be loaded.');
        expect(error!.querySelector('button')?.textContent?.trim()).toBe('Retry');
        expect(hidden(el.querySelector('[data-part="empty"]')), 'the empty state shows beside the error').toBe(true);
        // The host's `error` state, and that `empty` is not set beside it, are measured in Chromium by the
        // list-error certification scenario: happy-dom has no ElementInternals to carry them.
    });

    it('Retry loads again on the same sort, and the items replace the alert', async () => {
        const t = flakyTransport();
        const source = createDataSource<Row>({ transport: t.transport, pageSize: 10 });
        source.setSort([{ field: 'label', dir: 'desc' }]);
        const el = await mount({ source });
        const asked = t.requests.length;

        t.recover();
        errorPart(el)!.querySelector('button')!.click();
        await tick(100);

        expect(t.requests.length, 'Retry did not load again').toBe(asked + 1);
        expect(t.requests.at(-1)!.sort).toEqual([{ field: 'label', dir: 'desc' }]);
        expect(items(el)).toBe(2);
        expect(hidden(errorPart(el)), 'the alert stays after a successful retry').toBe(true);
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

    it('a retry that answers moves the focus from Retry to the first item', async () => {
        const t = flakyTransport();
        const el = await mount({ source: createDataSource<Row>({ transport: t.transport, pageSize: 10 }), clickable: true });
        const retry = errorPart(el)!.querySelector('button')!;
        retry.focus();

        t.recover();
        retry.click();
        await tick(100);

        const list = el.querySelector('[data-part="list"]')!;
        expect(list.contains(document.activeElement), `the focus is on ${document.activeElement?.tagName}, not in the list`).toBe(true);
    });

    it('an error snippet draws the alert with the error and a retry that loads again', async () => {
        const t = flakyTransport();
        let given: Error | null = null;
        const el = await mount({ source: createDataSource<Row>({ transport: t.transport, pageSize: 10 }) }, (l) => {
            l.error = (err: Error, retry: () => void) => {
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
        expect(items(el)).toBe(2);
    });

    it('control: a source that answers with no item shows the empty state and no error', async () => {
        const el = await mount({ source: createDataSource<Row>({ transport: { read: async () => ({ data: [], total: 0 }) }, pageSize: 10 }) }, undefined, true);
        expect(hidden(el.querySelector('[data-part="empty"]'))).toBe(false);
        expect(hidden(errorPart(el))).toBe(true);
    });
});
