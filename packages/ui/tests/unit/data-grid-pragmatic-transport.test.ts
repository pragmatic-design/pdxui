// A pdx-data-grid on @pdxui/pragmatic's transport (#1881), end to end: the grid's own header, filter
// row and pager drive a DataSource whose transport speaks to a paged `[Query]` endpoint. The endpoint
// is the pragmatic package's route mock, which binds the query string as the backend's generated
// handler does and refuses a parameter the query does not declare: each request it answers is one
// the backend would read the same way.
//
// The transport and the mock are the pragmatic package's source, imported by path as other suites
// import a sibling's source; ui does not depend on the package.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import { createDataSource, createHttpClient } from '@pdxui/core';
import { pragmaticTransport } from '../../../pragmatic/src/transport';
import { getOrders, ORDERS, type Order } from '../../../pragmatic/tests/pragmatic-backend-mock';
import '../../src/data-grid/pdx-data-grid.pdx';

const queries: string[] = [];

beforeEach(() => {
    cleanup();
    queries.length = 0;
    vi.stubGlobal('fetch', vi.fn(async (input: string) => {
        const url = new URL(input);
        queries.push(url.search.slice(1));
        return getOrders(url.search.slice(1), ORDERS);
    }));
});

afterEach(() => vi.unstubAllGlobals());

const COLUMNS = [
    { field: 'number', header: 'Number', sortable: true },
    { field: 'customer', header: 'Customer' },
    { field: 'total', header: 'Total', type: 'number', sortable: true },
];

/** The query string of the last request, and the numbers of the rows the grid shows. */
function last(): string { return queries[queries.length - 1]; }
function shown(el: HTMLElement): string[] {
    return [...el.querySelectorAll('.pdx-dg-body [role="row"]')].map((r) => r.querySelector('[data-field="number"]')?.textContent?.trim() ?? '');
}

async function mountGrid(): Promise<HTMLElement> {
    const source = createDataSource<Order>({
        transport: pragmaticTransport<Order>({
            query: '/v1/orders',
            complexFilter: { param: 'where', fields: { number: { contains: 'number' } } },
            client: createHttpClient({ baseUrl: 'https://api.example.test', retry: false }),
        }),
        pageSize: 2,
    });
    const el = document.createElement('pdx-data-grid') as HTMLElement & Record<string, unknown>;
    el.columns = COLUMNS;
    el.source = source;
    el.filterMode = 'row';
    document.body.appendChild(el);
    await source.refresh();
    await tick(40);
    return el;
}

describe('a pdx-data-grid on pragmaticTransport', () => {
    it('loads its first page with page and pageSize', async () => {
        const el = await mountGrid();
        expect(last()).toBe('page=1&pageSize=2');
        expect(shown(el)).toEqual(['A-100', 'A-101']);
    });

    it('sorts from its header with <field>Sort', async () => {
        const el = await mountGrid();
        const button = el.querySelector<HTMLButtonElement>('[role="columnheader"][data-field="total"] button.pdx-dg-sort-btn');
        expect(button, 'the total column has no sort button').not.toBeNull();
        button!.click();
        await vi.waitFor(() => expect(last()).toBe('page=1&pageSize=2&totalSort=Ascending'));
        await tick(20);
        expect(shown(el)).toEqual(['B-201', 'A-101']);
    });

    it('filters from its filter row into the complex filter', async () => {
        const el = await mountGrid();
        await customElements.whenDefined('pdx-input');
        // The filter control is named after its column, and its inner input is drawn when it upgrades.
        const input = await vi.waitFor(() => {
            const found = el.querySelector<HTMLInputElement>('.pdx-dg-filter-row pdx-input[aria-label="Filter Number"] input');
            expect(found, 'the number column has no filter input').not.toBeNull();
            return found;
        });
        input!.value = 'B-';
        input!.dispatchEvent(new Event('input', { bubbles: true }));
        await vi.waitFor(() => expect(new URLSearchParams(last()).get('where')).toBe('{"number":"B-"}'), { timeout: 2000 });
        await tick(20);
        expect(shown(el)).toEqual(['B-200', 'B-201']);
    });

    it('pages from its pager', async () => {
        const el = await mountGrid();
        await customElements.whenDefined('pdx-pagination');
        await tick(20);
        const next = el.querySelector<HTMLButtonElement>('pdx-pagination [data-part="next"]');
        expect(next, 'the grid shows no next-page button').not.toBeNull();
        next!.click();
        await vi.waitFor(() => expect(last()).toBe('page=2&pageSize=2'));
        await tick(20);
        expect(shown(el)).toEqual(['B-200', 'B-201']);
    });
});
