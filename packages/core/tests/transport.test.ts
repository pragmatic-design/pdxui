// Coverage (network): restTransport with an injected fetch mock.

import { describe, it, expect, vi } from 'vitest';
import { restTransport } from '../src/data/transport';
import { HttpError } from '../src/http/types';

interface Row extends Record<string, unknown> { id: number; name: string; }

/** A real `Response`, as fetch hands it back: the transport reads its body as text (#1957). */
function res(body: unknown, init: { status?: number; statusText?: string } = {}) {
    return Promise.resolve(new Response(body === null ? null : JSON.stringify(body), {
        status: init.status ?? 200,
        statusText: init.statusText ?? 'OK',
    }));
}

describe('restTransport: every row for all: true (#1957)', () => {
    /** A server of `n` rows that pages with page and pageSize, and says the total when `total`. */
    function server(n: number, total: boolean) {
        const rows = Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `r${i + 1}` }));
        return vi.fn((url: RequestInfo | URL) => {
            const qs = new URL(String(url), 'http://localhost').searchParams;
            const page = Number(qs.get('page')), size = Number(qs.get('pageSize'));
            const data = rows.slice((page - 1) * size, page * size);
            return res(total ? { data, total: n } : data);
        });
    }

    it('pages up to the total the server gives', async () => {
        const fetchFn = server(5, true);
        const t = restTransport<Row>({ baseUrl: '/api/users', fetchFn, allPageSize: 2 });
        const r = await t.read({ page: 1, pageSize: 0, all: true, sort: [], filter: [] });
        expect(r.data.map((x) => x.id)).toEqual([1, 2, 3, 4, 5]);
        expect(r.total).toBe(5);
        expect(fetchFn.mock.calls.map((c) => c[0])).toEqual([
            '/api/users?page=1&pageSize=2', '/api/users?page=2&pageSize=2', '/api/users?page=3&pageSize=2',
        ]);
    });

    it('without a total, stops at the first page shorter than the size', async () => {
        const fetchFn = server(4, false);
        const t = restTransport<Row>({ baseUrl: '/api/users', fetchFn, allPageSize: 2 });
        const r = await t.read({ page: 1, pageSize: 0, all: true, sort: [], filter: [] });
        expect(r.data.map((x) => x.id)).toEqual([1, 2, 3, 4]);
        expect(r.total).toBe(4);
        // The third page answers empty: two full pages do not say the rows have ended.
        expect(fetchFn).toHaveBeenCalledTimes(3);
    });

    it('never sends pageSize=0, which a server reads as no rows', async () => {
        const fetchFn = server(3, true);
        const t = restTransport<Row>({ baseUrl: '/api/users', fetchFn });
        const r = await t.read({ page: 1, pageSize: 0, all: true, sort: [], filter: [] });
        expect(r.data).toHaveLength(3);
        expect(fetchFn.mock.calls.every((c) => !String(c[0]).includes('pageSize=0'))).toBe(true);
    });
});

describe('restTransport', () => {
    it('read builds query params and parses { data, total }', async () => {
        const fetchFn = vi.fn((_url: RequestInfo | URL, _opts?: RequestInit) => res({ data: [{ id: 1, name: 'a' }], total: 42 }));
        const t = restTransport<Row>({ baseUrl: '/api/users', fetchFn });
        const r = await t.read({ page: 2, pageSize: 25, sort: [{ field: 'name', dir: 'asc' }], filter: [{ field: 'name', operator: 'contains', value: 'a' }] });
        expect(r.data).toEqual([{ id: 1, name: 'a' }]);
        expect(r.total).toBe(42);
        const url = fetchFn.mock.calls[0][0] as string;
        expect(url).toContain('page=2');
        expect(url).toContain('pageSize=25');
        expect(url).toContain('sort=');
        expect(url).toContain('filter=');
    });

    it('read parses a plain array (total -1) and {items}/{count}', async () => {
        const tArr = restTransport<Row>({ baseUrl: '/api', fetchFn: vi.fn((_url: RequestInfo | URL, _opts?: RequestInit) => res([{ id: 1, name: 'a' }])) });
        expect((await tArr.read(req())).total).toBe(-1);
        const tItems = restTransport<Row>({ baseUrl: '/api', fetchFn: vi.fn((_url: RequestInfo | URL, _opts?: RequestInit) => res({ items: [{ id: 1, name: 'a' }], count: 7 })) });
        const r = await tItems.read(req());
        expect(r.data.length).toBe(1);
        expect(r.total).toBe(7);
    });

    it('read throws on non-ok response', async () => {
        const t = restTransport<Row>({ baseUrl: '/api', fetchFn: vi.fn((_url: RequestInfo | URL, _opts?: RequestInit) => res(null, { status: 500, statusText: 'Server Error' })) });
        await expect(t.read(req())).rejects.toThrow('HTTP 500');
    });

    it('create POSTs the item', async () => {
        const fetchFn = vi.fn((_url: RequestInfo | URL, _opts?: RequestInit) => res({ id: 9, name: 'new' }));
        const t = restTransport<Row>({ baseUrl: '/api/users', fetchFn });
        const created = await t.create!({ name: 'new' });
        expect(created).toEqual({ id: 9, name: 'new' });
        const [, opts] = fetchFn.mock.calls[0];
        expect(opts!.method).toBe('POST');
        expect(JSON.parse(opts!.body as string)).toEqual({ name: 'new' });
    });

    it('update PUTs to /:id', async () => {
        const fetchFn = vi.fn((_url: RequestInfo | URL, _opts?: RequestInit) => res({ id: 1, name: 'A' }));
        const t = restTransport<Row>({ baseUrl: '/api/users', fetchFn });
        await t.update!({ id: 1, name: 'A' });
        expect(fetchFn.mock.calls[0][0]).toBe('/api/users/1');
        expect((fetchFn.mock.calls[0][1] as RequestInit).method).toBe('PUT');
    });

    it('patch PATCHes and destroy DELETEs /:id', async () => {
        const fp = vi.fn((_url: RequestInfo | URL, _opts?: RequestInit) => res({ id: 1, name: 'P' }));
        await restTransport<Row>({ baseUrl: '/api/users', fetchFn: fp }).patch!(1, { name: 'P' });
        expect((fp.mock.calls[0][1] as RequestInit).method).toBe('PATCH');

        const fd = vi.fn((_url: RequestInfo | URL, _opts?: RequestInit) => res(null));
        await restTransport<Row>({ baseUrl: '/api/users', fetchFn: fd }).destroy!({ id: 1, name: 'x' });
        expect(fd.mock.calls[0][0]).toBe('/api/users/1');
        expect((fd.mock.calls[0][1] as RequestInit).method).toBe('DELETE');
    });

    it('batch runs added/updated/removed and returns results', async () => {
        const fetchFn = vi.fn((_url: RequestInfo | URL, opts?: RequestInit) => {
            if (opts?.method === 'POST') return res({ id: 99, name: 'c' });
            return res({ id: 1, name: 'u' });
        });
        const t = restTransport<Row>({ baseUrl: '/api/users', fetchFn });
        const out = await t.batch!({ added: [{ name: 'c' } as Row], updated: [{ id: 1, name: 'u' }], removed: [{ id: 2, name: 'd' }] });
        expect(out.added.length).toBe(1);
        expect(out.updated.length).toBe(1);
        expect(out.removed.length).toBe(1);
    });

    it('honors headers (function), custom parameterMap and parseResponse', async () => {
        const fetchFn = vi.fn((_url: RequestInfo | URL, _opts?: RequestInit) => res({ rows: [{ id: 1, name: 'a' }] }));
        const t = restTransport<Row>({
            baseUrl: '/api',
            fetchFn,
            headers: () => ({ Authorization: 'Bearer x' }),
            parameterMap: () => ({ q: 'custom' }),
            parseResponse: (j) => ({ data: (j as { rows: Row[] }).rows, total: 1 }),
        });
        const r = await t.read(req());
        expect(r.total).toBe(1);
        expect(fetchFn.mock.calls[0][0]).toContain('q=custom');
        expect((fetchFn.mock.calls[0][1] as RequestInit).headers).toMatchObject({ Authorization: 'Bearer x' });
    });
});

// #1957: a 204 has no body to read, and a refusal's ProblemDetails is the error's `data`, as
// pragmaticTransport gives it. Real `Response` objects: what a browser's fetch hands back.
describe('restTransport — responses without a body, and refusals', () => {
    const noContent = () => Promise.resolve(new Response(null, { status: 204 }));

    it('a write answered 204 resolves with the row it sent', async () => {
        const t = restTransport<Row>({ baseUrl: '/api/users', fetchFn: vi.fn(noContent) });
        await expect(t.update!({ id: 1, name: 'A' })).resolves.toEqual({ id: 1, name: 'A' });
        await expect(t.patch!(1, { name: 'B' })).resolves.toEqual({ id: 1, name: 'B' });
        await expect(t.create!({ name: 'C' })).resolves.toEqual({ name: 'C' });
    });

    it('a refusal is an HttpError carrying the ProblemDetails', async () => {
        const problem = { type: 'https://example.com/validation', title: 'One or more validation errors occurred.', status: 422, errors: { name: ['Required'] } };
        const fetchFn = vi.fn(() => Promise.resolve(new Response(JSON.stringify(problem), {
            status: 422, statusText: 'Unprocessable Entity', headers: { 'content-type': 'application/problem+json' },
        })));
        const t = restTransport<Row>({ baseUrl: '/api/users', fetchFn });
        const error = await t.update!({ id: 1, name: '' }).catch((e: unknown) => e);
        expect(error).toBeInstanceOf(HttpError);
        expect(error).toMatchObject({ status: 422, url: '/api/users/1', data: problem });
        const readError = await t.read(req()).catch((e: unknown) => e);
        expect(readError).toMatchObject({ status: 422, data: problem });
    });
});

function req(): Parameters<ReturnType<typeof restTransport>['read']>[0] {
    return { page: 1, pageSize: 10, sort: [], filter: [] };
}
