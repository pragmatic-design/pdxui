// pragmaticTransport (#1881): a DataSource on a paged `[Query]` endpoint and on the app's
// `[Endpoint]` writes, against a route mock that binds the query string the way the backend's
// generated handler does (pragmatic-backend-mock.ts).

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createDataSource, createHttpClient, HttpError } from '@pdxui/core';
import type { DataRequest } from '@pdxui/core';
import { pragmaticHttp } from '../src/http';
import { pragmaticTransport, pragmaticQueryString, type PragmaticTransportOptions } from '../src/transport';
import { getOrders, ORDERS, type Order } from './pragmatic-backend-mock';

interface Sent { method: string; path: string; query: string; body: unknown }

let sent: Sent[] = [];
let rows: Order[] = [];

const BASE = 'https://api.example.test';

beforeEach(() => {
    sent = [];
    rows = ORDERS.map((r) => ({ ...r }));
    vi.stubGlobal('fetch', vi.fn(async (input: string, init: RequestInit) => {
        const url = new URL(input);
        const method = String(init.method);
        const body = typeof init.body === 'string' ? JSON.parse(init.body) as unknown : undefined;
        sent.push({ method, path: url.pathname, query: url.search.slice(1), body });
        if (method === 'GET' && url.pathname === '/v1/orders') return getOrders(url.search.slice(1), rows);
        const id = Number(url.pathname.split('/').pop());
        const json = (status: number, value: unknown) => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
        if (method === 'POST' && url.pathname === '/v1/orders') {
            const created = { ...(body as Order), id: 99 };
            rows.push(created);
            return json(201, created);
        }
        const row = rows.find((r) => r.id === id);
        if (!row) {
            return new Response(JSON.stringify({ title: 'Not Found', status: 404, detail: `Order ${id} does not exist.`, code: 'NOT_FOUND' }),
                { status: 404, headers: { 'content-type': 'application/problem+json' } });
        }
        if (method === 'PATCH') return json(200, Object.assign(row, body));
        if (method === 'PUT') return json(200, Object.assign(row, body));
        if (method === 'DELETE') { rows = rows.filter((r) => r !== row); return new Response(null, { status: 204 }); }
        throw new Error(`no route for ${method} ${url.pathname}`);
    }));
});

afterEach(() => vi.unstubAllGlobals());

const client = () => createHttpClient({ baseUrl: BASE, middleware: pragmaticHttp(), retry: false });

const OPTIONS: PragmaticTransportOptions<Order> = {
    query: '/v1/orders',
    routes: { create: '/v1/orders', update: '/v1/orders/{id}', patch: '/v1/orders/{id}', destroy: '/v1/orders/{id}' },
    filters: { total: { gte: 'minTotal' }, customer: { in: 'customer' } },
    complexFilter: { param: 'where', fields: { number: { contains: 'number' }, city: { eq: 'customer.city' } } },
};

function request(over: Partial<DataRequest> = {}): DataRequest {
    return { page: 1, pageSize: 20, sort: [], filter: [], ...over };
}

describe('a read is the query string the generated handler binds', () => {
    it('passes cancellation to the client and stops reading further pages', async () => {
        const signals: (AbortSignal | undefined)[] = [];
        const http = createHttpClient({ baseUrl: BASE, onRequest: req => { signals.push(req.signal); } });
        const source = createDataSource({
            autoLoad: false, pageSize: 0,
            transport: pragmaticTransport({ ...OPTIONS, client: http, allPageSize: 1 }),
        });
        const read = source.refresh();
        source.dispose();
        await read;
        expect(signals).toHaveLength(1);
        expect(signals[0]?.aborted).toBe(true);
    });

    it('pages with page and pageSize, and reads items and totalCount', async () => {
        const t = pragmaticTransport<Order>({ ...OPTIONS, client: client() });
        const res = await t.read(request({ page: 2, pageSize: 2 }));
        expect(sent[0].query).toBe('page=2&pageSize=2');
        expect(res.data.map((r) => r.id)).toEqual([3, 4]);
        expect(res.total).toBe(5);
    });

    // #1957: `pageSize=0` is `Take(0)` on the backend, no row at all. `all` pages to the total.
    it('reads every row for all: true, page by page up to the total', async () => {
        const t = pragmaticTransport<Order>({ ...OPTIONS, client: client(), allPageSize: 2 });
        const res = await t.read(request({ all: true, pageSize: 0, sort: [{ field: 'number', dir: 'asc' }] }));
        expect(sent.map((s) => s.query)).toEqual([
            'page=1&pageSize=2&numberSort=Ascending',
            'page=2&pageSize=2&numberSort=Ascending',
            'page=3&pageSize=2&numberSort=Ascending',
        ]);
        expect(res.data.map((r) => r.id)).toEqual([1, 2, 3, 4, 5]);
        expect(res.total).toBe(5);
    });

    it('an export of a DataSource on it has every row the filter selects', async () => {
        const source = createDataSource<Order>({ transport: pragmaticTransport<Order>({ ...OPTIONS, client: client() }), pageSize: 2 });
        const rows = await source.getAllRows();
        expect(rows.map((r) => r.id)).toEqual([1, 2, 3, 4, 5]);
        source.dispose();
    });

    it('sorts with <field>Sort=Ascending|Descending', async () => {
        const t = pragmaticTransport<Order>({ ...OPTIONS, client: client() });
        const res = await t.read(request({ sort: [{ field: 'total', dir: 'desc' }] }));
        expect(sent[0].query).toBe('page=1&pageSize=20&totalSort=Descending');
        expect(res.data.map((r) => r.total)).toEqual([300, 210, 120, 80, 45]);
    });

    it('sends an eq filter as the field, an enum by its name', async () => {
        const t = pragmaticTransport<Order>({ ...OPTIONS, client: client() });
        const res = await t.read(request({ filter: [{ field: 'status', operator: 'eq', value: 'Closed' }] }));
        expect(sent[0].query).toBe('page=1&pageSize=20&status=Closed');
        expect(res.data.map((r) => r.id)).toEqual([2, 5]);
    });

    it('sends a mapped operator as its parameter, and an in as the parameter repeated', async () => {
        const t = pragmaticTransport<Order>({ ...OPTIONS, client: client() });
        const res = await t.read(request({ filter: [
            { field: 'total', operator: 'gte', value: 100 },
            { field: 'customer', operator: 'in', value: ['ada', 'cy'] },
        ] }));
        expect(sent[0].query).toBe('page=1&pageSize=20&minTotal=100&customer=ada&customer=cy');
        expect(res.data.map((r) => r.id)).toEqual([1, 3, 5]);
    });

    it('puts the rest in the complex filter as its FilterDto JSON, a group as a nested member', async () => {
        const t = pragmaticTransport<Order>({ ...OPTIONS, client: client() });
        const res = await t.read(request({ filter: [
            { field: 'number', operator: 'contains', value: '-2' },
            { field: 'city', operator: 'eq', value: 'Rome' },
        ] }));
        expect(new URLSearchParams(sent[0].query).get('where')).toBe('{"number":"-2","customer":{"city":"Rome"}}');
        expect(res.data.map((r) => r.id)).toEqual([3]);
    });

    it('flattens an and of filters', () => {
        expect(pragmaticQueryString(request({ filter: [{ logic: 'and', filters: [
            { field: 'status', operator: 'eq', value: 'Open' },
            { field: 'total', operator: 'gte', value: 50 },
        ] }] }), OPTIONS)).toBe('page=1&pageSize=20&status=Open&minTotal=50');
    });
});

describe('a filter the query cannot take throws, and is never dropped', () => {
    it('an operator with no parameter names its field and operator, and sends nothing', async () => {
        const t = pragmaticTransport<Order>({ ...OPTIONS, client: client() });
        const err = await t.read(request({ filter: [{ field: 'total', operator: 'lt', value: 10 }] })).then(() => null, (e: unknown) => e);
        expect(err).toBeInstanceOf(TypeError);
        expect((err as Error).message).toContain('"lt" filter on "total"');
        expect(sent).toHaveLength(0);
    });

    it('without a complex filter, an operator other than eq has no place to go', () => {
        expect(() => pragmaticQueryString(request({ filter: [{ field: 'number', operator: 'contains', value: 'A' }] }), { query: '/v1/orders' }))
            .toThrow(/"contains" filter on "number"/);
    });

    it('a complex filter path through __proto__ is refused, and Object.prototype is untouched', () => {
        const options: PragmaticTransportOptions<Order> = {
            query: '/v1/orders',
            complexFilter: { param: 'where', fields: { number: { contains: '__proto__.polluted' } } },
        };
        expect(() => pragmaticQueryString(request({ filter: [{ field: 'number', operator: 'contains', value: 'yes' }] }), options))
            .toThrow(/"__proto__.polluted" is not a member path/);
        expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    });

    it('an or of filters cannot be separate parameters', () => {
        expect(() => pragmaticQueryString(request({ filter: [{ logic: 'or', filters: [
            { field: 'status', operator: 'eq', value: 'Open' },
            { field: 'status', operator: 'eq', value: 'Closed' },
        ] }] }), OPTIONS)).toThrow(/"or" of filters/);
    });

    it('a null eq value is not sent as the text "null"', () => {
        expect(() => pragmaticQueryString(request({ filter: [{ field: 'status', operator: 'eq', value: null }] }), OPTIONS))
            .toThrow(/"eq" filter on "status"/);
    });

    it('the mock refuses what the backend would ignore: the control for the tests above', () => {
        expect(getOrders('page=1&statusEq=Open').status).toBe(400);
    });
});

describe('the writes go to the app\'s [Endpoint] routes', () => {
    it('create posts the row', async () => {
        const t = pragmaticTransport<Order>({ ...OPTIONS, client: client() });
        const created = await t.create!({ number: 'D-1', status: 'Open', customer: 'ed', city: 'Pisa', total: 5 });
        expect(sent[0]).toMatchObject({ method: 'POST', path: '/v1/orders' });
        expect(created.id).toBe(99);
    });

    it('a DataSource edit patches only the changed fields, a cleared one as null', async () => {
        const source = createDataSource<Order>({ transport: pragmaticTransport<Order>({ ...OPTIONS, client: client() }), pageSize: 20 });
        await source.refresh();
        const row = source.data().find((r) => r.id === 2)!;
        source.update({ ...row, total: 95, city: null as unknown as string });
        await source.sync();
        const patch = sent.find((s) => s.method === 'PATCH');
        expect(patch?.path).toBe('/v1/orders/2');
        expect(patch?.body).toEqual({ total: 95, city: null });
        expect(sent.some((s) => s.method === 'PUT'), 'the row was sent whole').toBe(false);
    });

    it('update puts the whole row, destroy deletes it, each at {id}', async () => {
        const t = pragmaticTransport<Order>({ ...OPTIONS, client: client() });
        await t.update!({ ...ORDERS[0], total: 1 });
        await t.destroy!(ORDERS[1]);
        expect(sent.map((s) => `${s.method} ${s.path}`)).toEqual(['PUT /v1/orders/1', 'DELETE /v1/orders/2']);
    });

    it('a write with no route is not offered', () => {
        const t = pragmaticTransport<Order>({ query: '/v1/orders', routes: { update: '/v1/orders/{id}' } });
        expect([t.create, t.patch, t.destroy]).toEqual([undefined, undefined, undefined]);
        expect(typeof t.update).toBe('function');
    });

    it('an error is the backend\'s problem, read by pragmaticHttp', async () => {
        const t = pragmaticTransport<Order>({ ...OPTIONS, client: client() });
        const err = await t.patch!(42, { total: 1 }).then(() => null, (e: unknown) => e);
        expect(err).toBeInstanceOf(HttpError);
        expect((err as HttpError).status).toBe(404);
        expect((err as HttpError).data).toMatchObject({ code: 'NOT_FOUND', detail: 'Order 42 does not exist.' });
    });
});
