import { expect, it, vi } from 'vitest';
import { clientGroup } from '../src/data/data-utils';
import { arrayTransport } from '../src/data/array-transport';

it('counts rows without reading a column that may be computed', () => {
    const read = vi.fn(() => 123);
    const rows = [{ client: 'A', get amount() { return read(); } }];
    const result = clientGroup(rows, [{ field: 'client', aggregates: [{ field: 'amount', aggregate: 'count' }] }]);
    expect(result[0].aggregates).toEqual({ amount_count: 1 });
    expect(read).not.toHaveBeenCalled();
});

it('aggregates the full filtered group across pages, ignoring nulls only for numeric operations', async () => {
    const data = [1, null, 5, 0, 100].map((amount, id) => ({ id, amount, client: 'A', paid: id === 4 }));
    const response = await arrayTransport({ data }).read({
        pageSize: 1, page: 2, sort: [], filter: [{ field: 'paid', operator: 'eq', value: false }],
        group: [{ field: 'client', aggregates: (['sum', 'average', 'min', 'max', 'count'] as const)
            .map(aggregate => ({ field: 'amount', aggregate })) }],
    });
    expect(response.data).toEqual([data[1]]);
    expect(response.groups?.[0].aggregates).toEqual({
        amount_count: 4, amount_sum: 6, amount_average: 2, amount_min: 0, amount_max: 5,
    });
});
