// A paged `[Query]` endpoint as the backend's generated handler binds it, for the transport's tests.
//
// It stands for this query, and binds its parameters the way the generated code does:
//
//   [Query<Order, OrderDto>] [Endpoint(HttpVerb.Get, "/v1/orders")]
//   public partial class GetOrders
//   {
//       public OrderStatus? Status { get; init; }                     // → status, an enum
//       public List<string>? Customer { get; init; }                  // → customer, repeated
//       [Filter(Operator = FilterOperator.GreaterThanOrEqual, MapTo = "Total")]
//       public decimal? MinTotal { get; init; }                       // → minTotal
//       [Sort] public SortDirection? NumberSort { get; init; }        // → numberSort
//       [Sort] public SortDirection? TotalSort { get; init; }         // → totalSort
//       [ComplexFilter] public OrderFilter? Where { get; init; }      // → where, JSON
//   }
//   [FilterDto<Order>] public partial class OrderFilter
//   {
//       [Filter(Operator = FilterOperator.Contains)] public string? Number { get; init; }
//       [FilterGroup(FilterLogic.And)] public CustomerGroup? Customer { get; init; }  // { city }
//   }
//
// - names: the property with its first letter lowered (`GetQueryParameterName`);
// - paging: `page` and `pageSize`, 1 and 20 when absent (QueryHandlerTemplate.cs);
// - an enum: `Enum.TryParse(raw, ignoreCase: true)` and a defined value, else 400
//   (`RequestBinder.TryBindEnum`);
// - a sort: `SortDirection`, the same binder; applied in the order the query declares them;
// - a collection: every value of the repeated key;
// - the answer: the `PagedResult` with the web serializer's camelCase members.
//
// Unlike the backend, it refuses a parameter the query does not declare: the backend ignores one,
// which is the mistake these tests are here to catch.

export interface Order extends Record<string, unknown> {
    id: number;
    number: string;
    status: 'Open' | 'Closed';
    customer: string;
    city: string;
    total: number;
}

export const ORDERS: Order[] = [
    { id: 1, number: 'A-100', status: 'Open', customer: 'ada', city: 'Rome', total: 120 },
    { id: 2, number: 'A-101', status: 'Closed', customer: 'bob', city: 'Milan', total: 80 },
    { id: 3, number: 'B-200', status: 'Open', customer: 'cy', city: 'Rome', total: 300 },
    { id: 4, number: 'B-201', status: 'Open', customer: 'ada', city: 'Turin', total: 45 },
    { id: 5, number: 'C-300', status: 'Closed', customer: 'cy', city: 'Rome', total: 210 },
];

const DECLARED = new Set(['page', 'pageSize', 'status', 'customer', 'minTotal', 'numberSort', 'totalSort', 'where']);
const STATUS = ['Open', 'Closed'];
const DIRECTIONS = ['Ascending', 'Descending'];

class BadRequest extends Error {}

/** `Enum.TryParse(raw, ignoreCase: true)` to a defined member: its name, or undefined when absent. */
function bindEnum(raw: string | null, names: string[], param: string): string | undefined {
    if (raw === null) return undefined;
    const byNumber = /^\d+$/.test(raw) ? names[Number(raw)] : undefined;
    const byName = names.find((n) => n.toLowerCase() === raw.toLowerCase());
    const value = byNumber ?? byName;
    if (!value) throw new BadRequest(`${param}: "${raw}" is not a value of the enum`);
    return value;
}

/** The answer of `GET /v1/orders?…`, as the generated handler gives it. */
export function getOrders(query: string, rows: Order[] = ORDERS): Response {
    try {
        const qs = new URLSearchParams(query);
        for (const key of qs.keys()) if (!DECLARED.has(key)) throw new BadRequest(`the query declares no parameter "${key}"`);
        const page = qs.has('page') ? Number(qs.get('page')) : 1;
        const pageSize = qs.has('pageSize') ? Number(qs.get('pageSize')) : 20;
        const status = bindEnum(qs.get('status'), STATUS, 'status');
        const customers = qs.getAll('customer');
        const minTotal = qs.has('minTotal') ? Number(qs.get('minTotal')) : undefined;
        const where = qs.has('where') ? JSON.parse(qs.get('where')!) as { number?: string; customer?: { city?: string } } : undefined;
        let out = rows.filter((r) =>
            (status === undefined || r.status === status)
            && (customers.length === 0 || customers.includes(r.customer))
            && (minTotal === undefined || r.total >= minTotal)
            && (where?.number === undefined || r.number.includes(where.number))
            && (where?.customer?.city === undefined || r.city === where.customer.city));
        // Declaration order: NumberSort before TotalSort, whatever the request's order.
        for (const [param, key] of [['totalSort', 'total'], ['numberSort', 'number']] as const) {
            const dir = bindEnum(qs.get(param), DIRECTIONS, param);
            if (!dir) continue;
            const sign = dir === 'Descending' ? -1 : 1;
            out = [...out].sort((a, b) => (a[key] < b[key] ? -sign : a[key] > b[key] ? sign : 0));
        }
        const items = out.slice((page - 1) * pageSize, page * pageSize);
        const totalPages = pageSize > 0 ? Math.ceil(out.length / pageSize) : 0;
        return new Response(JSON.stringify({
            items, error: null, totalCount: out.length, page, pageSize, totalPages,
            hasPreviousPage: page > 1, hasNextPage: page < totalPages, skip: (page - 1) * pageSize,
        }), { status: 200, headers: { 'content-type': 'application/json' } });
    } catch (err) {
        if (!(err instanceof BadRequest)) throw err;
        return new Response(JSON.stringify({
            type: 'https://httpstatuses.io/400', title: 'Bad Request', status: 400, detail: err.message, code: 'BINDING_FAILED',
        }), { status: 400, headers: { 'content-type': 'application/problem+json' } });
    }
}
