// A DataSource transport for a Pragmatic backend: its paged `[Query]` endpoints, and the app's own
// `[Endpoint]` routes for the writes.
//
// What the backend does, read in its source after 1.0.0-alpha.6. Two things differ in alpha.6 itself:
// the page also carries `isSuccess` and `isFailure`, which this transport does not read; and an
// `[OptionSet]` enum binds by name or number like any other enum, not by its key.
// - Paging is `?page=` (1-based, default 1) and `?pageSize=` (default 20) (QueryHandlerTemplate.cs).
// - A query property becomes a query-string parameter named after the property with its first letter
//   lowered (`OrderNumber` → `orderNumber`), unless `[FromQuery(Name = …)]` renames it
//   (`GetQueryParameterName`, EndpointTransform.Helpers.cs). Only the first letter changes:
//   `IATACode` is `iATACode`.
// - A `[Sort] SortDirection? XSort` property is the parameter `xSort`, `Ascending` or `Descending`.
//   The order of several sorts is the one the query declares (`Priority`), not the request's.
// - An enum binds by name or by number, case ignored, and only to a defined value
//   (`RequestBinder.TryBindEnum`); an `[OptionSet]` enum binds by its key, never its name or number.
//   This transport sends a value as it is given: a name, a number or a key, as the field needs.
// - A collection of scalars binds from the parameter repeated (`?status=A&status=B`).
// - A `[ComplexFilter]` property is one parameter, named like any other, that holds its
//   `[FilterDto]` as JSON with camelCase members (`JsonQueryConverter`), at most 16 KB. Each member
//   of the DTO has its operator fixed by its `[Filter]`.
// - The answer is the `PagedResult` itself, serialized with the web defaults: `items`, `totalCount`,
//   `page`, `pageSize`, `totalPages`, `hasPreviousPage`, `hasNextPage`, `skip`, and `error`, null on a
//   success. A failure is not a page but a problem (problem.ts), which `pragmaticHttp` reads.
// - A parameter the query does not declare is ignored, not refused. That is why this transport throws
//   for a filter it has no parameter for, instead of sending something the backend would not read.
// - A patch body follows `Optional<T>`: a member left out is unchanged, a `null` clears it
//   (Pragmatic.Patch, Optional.cs).

import { getDefaultClient, readAllPages } from '@pdxui/core';
import type {
    CompositeFilter, DataRequest, DataResponse, FilterDescriptor, FilterOperator, HttpClient, IDataTransport,
} from '@pdxui/core';

/** For a field, the parameter that each operator is sent as. */
export type PragmaticFieldFilters = Partial<Record<FilterOperator, string>>;

export interface PragmaticTransportOptions<T> {
    /** The paged `[Query]` endpoint's route, relative to the client's `baseUrl` (`/v1/orders`). */
    query: string;
    /**
     * The app's `[Endpoint]` routes for the writes, `{id}` standing for the row's id
     * (`'/v1/orders/{id}'`): `create` is a POST, `update` a PUT, `patch` a PATCH, `destroy` a DELETE.
     * A write with no route is not offered: a grid without `patch` saves an edited row with `update`.
     */
    routes?: { create?: string; update?: string; patch?: string; destroy?: string };
    /** The member that holds a row's id. Default: `id`. */
    idField?: keyof T & string;
    /**
     * The parameters a filter other than `eq` is sent as, by field and operator, for the query's
     * filter properties with an operator of their own:
     * `{ total: { gte: 'minTotal', lte: 'maxTotal' } }` for `[Filter(Operator = …)]` properties
     * `MinTotal` and `MaxTotal`. An `in` filter repeats its parameter once a value.
     * An `eq` filter needs no entry: it is sent as the field (`status=Open`), unless one is given.
     */
    filters?: Record<string, PragmaticFieldFilters>;
    /**
     * The query's `[ComplexFilter]` parameter, and where each filter goes in its JSON: by field and
     * operator, the path of the `[FilterDto]` member that applies it (`'customer.city'` for a
     * `[FilterGroup]` `Customer` holding `City`). A filter the `filters` above do not place goes here.
     */
    complexFilter?: { param: string; fields: Record<string, PragmaticFieldFilters> };
    /** The client to send through. Default: core's default client, read on every call. */
    client?: HttpClient;
    /**
     * The page size a request for `all: true` (an export, a select-all) is read with, page by page
     * up to `totalCount`: the backend has no "all", and `pageSize=0` is `Take(0)`. Default: 1000.
     */
    allPageSize?: number;
}

/** A query-string value as the backend's binders read it. */
function wire(field: string, operator: string, value: unknown): string {
    if (value instanceof Date) return value.toISOString();
    if (value === null || value === undefined || typeof value === 'object') {
        throw new TypeError(`pragmaticTransport: the "${operator}" filter on "${field}" has no value the query string can carry (${value === null ? 'null' : typeof value})`);
    }
    return String(value);
}

/** Names that would reach an object's prototype rather than a member of it; no `[FilterDto]` has one. */
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Sets `path` (`a.b.c`) in `target` to `value`. The objects it makes have no prototype, and a segment
 * that names one is refused: a path is configuration, and one carrying `__proto__` must not reach
 * `Object.prototype`.
 */
function setPath(target: Record<string, unknown>, path: string, value: unknown): void {
    const keys = path.split('.');
    for (const key of keys) {
        if (UNSAFE_KEYS.has(key)) throw new TypeError(`pragmaticTransport: "${path}" is not a member path of a filter`);
    }
    let node = target;
    for (const key of keys.slice(0, -1)) {
        const next = Object.prototype.hasOwnProperty.call(node, key) ? node[key] : undefined;
        if (next !== null && typeof next === 'object') {
            node = next as Record<string, unknown>;
        } else {
            const child: Record<string, unknown> = Object.create(null);
            node[key] = child;
            node = child;
        }
    }
    node[keys[keys.length - 1]] = value;
}

/** The leaf filters of `filter`, which must all hold: an `or` cannot travel as separate parameters. */
function leaves(filter: (FilterDescriptor | CompositeFilter)[], out: FilterDescriptor[] = []): FilterDescriptor[] {
    for (const f of filter) {
        if ('filters' in f) {
            if (f.logic !== 'and') {
                throw new TypeError(`pragmaticTransport: an "${f.logic}" of filters cannot be sent as query parameters, which all hold at once`);
            }
            leaves(f.filters, out);
        } else {
            out.push(f);
        }
    }
    return out;
}

/** The query string of `request` for the backend's paged query. */
export function pragmaticQueryString<T>(request: DataRequest, options: PragmaticTransportOptions<T>): string {
    const qs = new URLSearchParams();
    qs.set('page', String(request.page));
    qs.set('pageSize', String(request.pageSize));
    for (const s of request.sort) qs.append(`${s.field}Sort`, s.dir === 'desc' ? 'Descending' : 'Ascending');
    let complex: Record<string, unknown> | undefined;
    for (const f of leaves(request.filter)) {
        // A parameter named for it, then a member of the complex filter, and only then, for an `eq`,
        // the parameter named like the field: an `eq` the complex filter takes is not a parameter.
        const path = options.complexFilter?.fields[f.field]?.[f.operator];
        const param = options.filters?.[f.field]?.[f.operator] ?? (f.operator === 'eq' && path === undefined ? f.field : undefined);
        if (param !== undefined) {
            if (f.operator === 'in' || f.operator === 'notin') {
                if (!Array.isArray(f.value)) throw new TypeError(`pragmaticTransport: the "${f.operator}" filter on "${f.field}" needs a list of values`);
                for (const v of f.value) qs.append(param, wire(f.field, f.operator, v));
            } else {
                qs.append(param, wire(f.field, f.operator, f.value));
            }
            continue;
        }
        if (path === undefined) {
            throw new TypeError(`pragmaticTransport: no query parameter takes the "${f.operator}" filter on "${f.field}"; declare it in \`filters\` or \`complexFilter\``);
        }
        setPath((complex ??= Object.create(null) as Record<string, unknown>), path, f.value instanceof Date ? f.value.toISOString() : f.value);
    }
    if (complex) qs.set(options.complexFilter!.param, JSON.stringify(complex));
    for (const [k, v] of Object.entries(request.params ?? {})) {
        if (v !== undefined && v !== null) qs.set(k, wire(k, 'param', v));
    }
    return qs.toString();
}

/** `route` with `{id}` replaced by the encoded id. */
function at(route: string, id: unknown): string {
    return route.replace('{id}', encodeURIComponent(String(id)));
}

/**
 * The transport of a grid, a `pdx-data-source` or `createDataSource` on a Pragmatic backend:
 *
 * ```ts
 * const orders = createDataSource<Order>({
 *     transport: pragmaticTransport({
 *         query: '/v1/orders',
 *         routes: { create: '/v1/orders', patch: '/v1/orders/{id}', destroy: '/v1/orders/{id}' },
 *         filters: { total: { gte: 'minTotal' } },
 *     }),
 *     pageSize: 20,
 * });
 * ```
 *
 * It sends through core's HTTP client, so the client's `pragmaticHttp()` middleware applies: a
 * rejected read or write is an `HttpError` whose `data` is the backend's problem.
 *
 * A filter the query has no parameter for throws a `TypeError` that names its field and operator.
 * The backend ignores a parameter it does not declare, so sending it would show every row and look
 * filtered.
 */
export function pragmaticTransport<T extends Record<string, unknown>>(options: PragmaticTransportOptions<T>): IDataTransport<T> {
    const client = () => options.client ?? getDefaultClient();
    const idField = options.idField ?? ('id' as keyof T & string);
    const routes = options.routes ?? {};

    async function readPage(request: DataRequest, signal?: AbortSignal): Promise<DataResponse<T>> {
        signal?.throwIfAborted();
        const query = pragmaticQueryString(request, options);
        const page = await client().get<{ items?: T[]; totalCount?: number }>(`${options.query}${options.query.includes('?') ? '&' : '?'}${query}`, { signal });
        return { data: page.items ?? [], total: typeof page.totalCount === 'number' ? page.totalCount : -1 };
    }

    const transport: IDataTransport<T> = {
        read: (request, signal) => request.all
            ? readAllPages(page => readPage(page, signal), request, options.allPageSize)
            : readPage(request, signal),
    };
    const { create, update, patch, destroy } = routes;
    if (create) transport.create = (item) => client().post<T>(create, item);
    if (update) transport.update = (item) => client().put<T>(at(update, item[idField]), item);
    // Only the members the DataSource passes, its diff of the row: what is left out stays as it is.
    if (patch) transport.patch = (id, partial) => client().patch<T>(at(patch, id), partial);
    if (destroy) transport.destroy = async (item) => { await client().delete(at(destroy, item[idField])); };
    return transport;
}
