// pdx-data-grid tells a failed load from no data (#1916).
//
// A source whose transport rejects sets its `error()`. The grid shows an error state in its place of
// the empty one, a `role="alert"` region with a message and a Retry button. Retry loads the source
// again on the page, sort and filter it holds, and once that load answers the grid draws its rows.

import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import { createDataSource, type DataRequest, type DataResponse } from '@pdxui/core';
import '../../src/data-grid/pdx-data-grid.pdx';

type Grid = HTMLElement & Record<string, unknown>;
type Row = { id: number; name: string };
const COLS = [{ field: 'name', header: 'Name' }];

async function mountGrid(props: Record<string, unknown>): Promise<Grid> {
    const el = document.createElement('pdx-data-grid') as Grid;
    for (const [k, v] of Object.entries(props)) el[k] = v;
    document.body.appendChild(el);
    await tick(40);
    await tick(20);
    return el;
}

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
                return { data: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Grace' }], total: 2 };
            },
        },
    };
}

describe('pdx-data-grid error state', () => {
    beforeEach(cleanup);

    it('a failed load shows an alert with Retry, and not the empty state', async () => {
        const t = flakyTransport();
        const source = createDataSource<Row>({ transport: t.transport, pageSize: 10 });
        const el = await mountGrid({ columns: COLS, source });
        await tick(40);

        const error = el.querySelector<HTMLElement>('[data-part="error"]');
        expect(error, 'no error part after a failed load').not.toBeNull();
        expect(error!.style.display, 'the error part is hidden').not.toBe('none');
        expect(error!.getAttribute('role')).toBe('alert');
        expect(error!.textContent).toContain('The data could not be loaded.');
        const retry = error!.querySelector('button');
        expect(retry?.textContent?.trim()).toBe('Retry');

        const empty = el.querySelector<HTMLElement>('[data-part="empty"]');
        expect(empty === null || empty.style.display === 'none', 'the empty state shows beside the error').toBe(true);
    });

    it('Retry loads again on the same page and sort, and the rows replace the error', async () => {
        const t = flakyTransport();
        const source = createDataSource<Row>({ transport: t.transport, pageSize: 10 });
        source.setSort([{ field: 'name', dir: 'desc' }]);
        const el = await mountGrid({ columns: COLS, source });
        await tick(40);
        const asked = t.requests.length;

        t.recover();
        el.querySelector<HTMLButtonElement>('[data-part="error"] button')!.click();
        await tick(40);
        await tick(20);

        expect(t.requests.length, 'Retry did not load again').toBe(asked + 1);
        expect(t.requests.at(-1)!.sort).toEqual([{ field: 'name', dir: 'desc' }]);
        expect(el.querySelectorAll('.pdx-dg-body [role="row"]').length).toBe(2);
        const error = el.querySelector<HTMLElement>('[data-part="error"]');
        expect(error === null || error.style.display === 'none', 'the error state stays after a successful retry').toBe(true);
    });

    it('a retry that fails again keeps the alert and the focus on Retry', async () => {
        const t = flakyTransport();
        const source = createDataSource<Row>({ transport: t.transport, pageSize: 10 });
        const el = await mountGrid({ columns: COLS, source });
        await tick(40);
        const retry = el.querySelector<HTMLButtonElement>('[data-part="error"] button')!;
        retry.focus();

        retry.click();
        await tick(40);
        await tick(20);

        expect(t.requests.length, 'Retry did not load again').toBe(2);
        expect(el.querySelector('[data-part="error"] button'), 'the Retry button was drawn again').toBe(retry);
        expect(document.activeElement, 'the focus left Retry').toBe(retry);
        expect(el.querySelector<HTMLElement>('[data-part="error"]')!.style.display).toBe('');
    });

    it('a retry that answers moves the focus from Retry into the grid', async () => {
        const t = flakyTransport();
        const source = createDataSource<Row>({ transport: t.transport, pageSize: 10 });
        const el = await mountGrid({ columns: COLS, source });
        await tick(40);
        const retry = el.querySelector<HTMLButtonElement>('[data-part="error"] button')!;
        retry.focus();

        t.recover();
        retry.click();
        await tick(40);
        await tick(20);

        const grid = el.querySelector('[role="grid"]')!;
        expect(grid.contains(document.activeElement), `the focus is on ${document.activeElement?.tagName}, not in the grid`).toBe(true);
    });

    it('an error snippet draws the alert with the error and a retry that loads again', async () => {
        const t = flakyTransport();
        const source = createDataSource<Row>({ transport: t.transport, pageSize: 10 });
        let given: Error | null = null;
        const el = document.createElement('pdx-data-grid') as Grid;
        Object.assign(el, { columns: COLS, source });
        el.error = (err: Error, retry: () => void) => {
            given = err;
            const b = document.createElement('button');
            b.className = 'mine';
            b.textContent = `Failed: ${err.message}`;
            b.addEventListener('click', retry);
            return b;
        };
        document.body.appendChild(el);
        await tick(40);
        await tick(40);

        const alert = el.querySelector('[data-part="error"][role="alert"]');
        expect(alert?.querySelector('.mine')?.textContent).toBe('Failed: 503 Service Unavailable');
        expect(given).toBeInstanceOf(Error);
        expect(alert?.querySelector('.pdx-dg-error-retry'), 'the default Retry is drawn beside the snippet').toBeNull();

        t.recover();
        alert!.querySelector<HTMLButtonElement>('.mine')!.click();
        await tick(40);
        await tick(20);
        expect(el.querySelectorAll('.pdx-dg-body [role="row"]').length).toBe(2);
    });

    it('control: a source that answers with no row shows the empty state and no error', async () => {
        const source = createDataSource<Row>({ transport: { read: async () => ({ data: [], total: 0 }) }, pageSize: 10 });
        const el = await mountGrid({ columns: COLS, source });
        await tick(40);
        const empty = el.querySelector<HTMLElement>('[data-part="empty"]');
        expect(empty?.style.display).toBe('');
        const error = el.querySelector<HTMLElement>('[data-part="error"]');
        expect(error === null || error.style.display === 'none').toBe(true);
    });

    // #1957: the source keeps the rows of its last good load, and the grid drew them under the
    // alert, as if they were the answer to the query that failed.
    it('a reload that fails hides the rows of the load before it, and a good one shows them again', async () => {
        let failing = false;
        const source = createDataSource<Row>({
            transport: {
                read: async (): Promise<DataResponse<Row>> => {
                    if (failing) throw new Error('503 Service Unavailable');
                    return { data: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Grace' }], total: 2 };
                },
            },
            pageSize: 10,
        });
        const el = await mountGrid({ columns: COLS, source });
        const body = el.querySelector<HTMLElement>('[data-part="body"]');
        expect(body?.textContent).toContain('Ada');
        expect(body!.hidden, 'the body is hidden before anything failed').toBe(false);

        failing = true;
        await source.refresh();
        await tick(40);
        const error = el.querySelector<HTMLElement>('[data-part="error"]');
        expect(error?.style.display, 'no alert for the failed reload').not.toBe('none');
        expect(el.querySelector<HTMLElement>('[data-part="body"]')!.hidden, 'the old rows show under the alert').toBe(true);

        failing = false;
        await source.refresh();
        await tick(40);
        const after = el.querySelector<HTMLElement>('[data-part="body"]')!;
        expect(after.hidden).toBe(false);
        expect(after.textContent).toContain('Ada');
    });
});
