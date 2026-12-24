// "Every row" is said with `all: true` (#1957). A source asked for the lot with `pageSize: 0`, and a
// server that reads 0 as a page of no rows answered an export, a select-all or a set filter with
// nothing.

import { describe, it, expect, vi } from 'vitest';
import { createDataSource } from '../src/data/data-source';
import { arrayTransport } from '../src/data/array-transport';
import type { DataRequest, IDataTransport } from '../src/data/transport';

interface Row extends Record<string, unknown> { id: number; city: string }

const ROWS: Row[] = Array.from({ length: 7 }, (_, i) => ({ id: i + 1, city: i % 2 ? 'Rome' : 'Oslo' }));

function spying(): { transport: IDataTransport<Row>; requests: DataRequest[] } {
    const inner = arrayTransport<Row>({ data: ROWS });
    const requests: DataRequest[] = [];
    return { requests, transport: { read: vi.fn(async (r: DataRequest) => { requests.push(r); return inner.read(r); }) } };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('a DataSource asks for every row with all: true', () => {
    it('getAllRows, getAllIds and distinctValues send all: true', async () => {
        const { transport, requests } = spying();
        const source = createDataSource<Row>({ transport, pageSize: 3 });
        await settle();
        expect(requests[0].all, 'a paged load asked for everything').toBeUndefined();

        expect(await source.getAllRows()).toHaveLength(7);
        expect(requests[1].all).toBe(true);
        expect(await source.getAllIds()).toEqual([1, 2, 3, 4, 5, 6, 7]);
        expect(requests[2].all).toBe(true);
        expect(await source.distinctValues('city')).toEqual(['Oslo', 'Rome']);
        expect(requests[3].all).toBe(true);
        source.dispose();
    });

    it('an unpaged source (pageSize 0) loads with all: true', async () => {
        const { transport, requests } = spying();
        const source = createDataSource<Row>({ transport, pageSize: 0 });
        await settle();
        expect(requests[0].all).toBe(true);
        expect(source.data()).toHaveLength(7);
        source.dispose();
    });
});

describe('arrayTransport', () => {
    it('copies just the requested page and keeps sorted and unpaged responses independent', async () => {
        const copies: number[] = [];
        class Counted extends Array<Row> {
            override slice(start?: number, end?: number): Row[] {
                const out = super.slice(start, end);
                copies.push(out.length);
                return out;
            }
        }
        const t = arrayTransport<Row>({ data: new Counted(...ROWS) });
        copies.length = 0;
        const request: DataRequest = { page: 2, pageSize: 2, filter: [], sort: [] };
        const page = await t.read(request);
        expect(page.data.map(r => r.id)).toEqual([3, 4]);
        expect(copies).toEqual([2]);
        copies.length = 0;
        const sorted = await t.read({ ...request, sort: [{ field: 'id', dir: 'desc' }] });
        expect(sorted.data.map(r => r.id)).toEqual([5, 4]);
        expect(copies).toEqual([7, 2]);
        const all = await t.read({ ...request, all: true });
        all.data.pop();
        expect((await t.read({ ...request, pageSize: 0 })).data).toEqual(ROWS);
    });

    it('does not page a request for all: true, whatever its pageSize', async () => {
        const res = await arrayTransport<Row>({ data: ROWS }).read({ page: 2, pageSize: 3, all: true, sort: [], filter: [] });
        expect(res.data).toHaveLength(7);
        expect(res.total).toBe(7);
    });
});
