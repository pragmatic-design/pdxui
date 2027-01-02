// A backend that gives no total and caps the page size below the one asked. A request for
// `all: true` (an export, a select-all) must still come back with every row that exists.

import { describe, it, expect, vi } from 'vitest';
import { restTransport } from '../src/data/transport';

interface Row extends Record<string, unknown> { id: number; name: string; }

const SERVER_MAX = 100;

/** A server of `n` rows that answers a bare array and never more than `SERVER_MAX` rows a page. */
function cappedServer(n: number) {
    const rows = Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `r${i + 1}` }));
    return vi.fn((url: RequestInfo | URL) => {
        const qs = new URL(String(url), 'http://localhost').searchParams;
        const page = Number(qs.get('page'));
        const size = Math.min(Number(qs.get('pageSize')), SERVER_MAX);
        const data = rows.slice((page - 1) * size, page * size);
        return Promise.resolve(new Response(JSON.stringify(data), { status: 200, statusText: 'OK' }));
    });
}

describe('all: true against a backend that caps the page and says no total', () => {
    it('reads every id that exists, not the first capped page', async () => {
        const fetchFn = cappedServer(250);
        const t = restTransport<Row>({ baseUrl: '/api/users', fetchFn });
        const r = await t.read({ page: 1, pageSize: 0, all: true, sort: [], filter: [] });
        const existing = Array.from({ length: 250 }, (_, i) => i + 1);
        expect(r.data.map(x => x.id)).toEqual(existing);
        expect(r.total).toBe(250);
    });

    it('a result shorter than one page costs one more request, which comes back empty', async () => {
        const fetchFn = cappedServer(37);
        const t = restTransport<Row>({ baseUrl: '/api/users', fetchFn });
        const r = await t.read({ page: 1, pageSize: 0, all: true, sort: [], filter: [] });
        expect(r.data).toHaveLength(37);
        expect(fetchFn).toHaveBeenCalledTimes(2);
    });

    it('a backend that does not page at all is read once, not for ever', async () => {
        const rows = Array.from({ length: 37 }, (_, i) => ({ id: i + 1, name: 'r' + (i + 1) }));
        const fetchFn = vi.fn(() => Promise.resolve(new Response(JSON.stringify(rows), { status: 200, statusText: 'OK' })));
        const t = restTransport<Row>({ baseUrl: '/api/users', fetchFn });
        const r = await t.read({ page: 1, pageSize: 0, all: true, sort: [], filter: [] });
        expect(r.data.map(x => x.id)).toEqual(rows.map(x => x.id));
        expect(fetchFn).toHaveBeenCalledTimes(2);
    });
});
