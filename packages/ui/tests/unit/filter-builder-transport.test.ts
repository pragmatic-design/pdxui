import { expect, it, vi } from 'vitest';
import { createDataSource, restTransport } from '@pdxui/core';
import '../../src/filter-builder/pdx-filter-builder.pdx';

it('sends one OR group with typed keys, open ranges and unary operators through the REST adapter', async () => {
    const queries: unknown[] = [];
    const source = createDataSource({
        transport: restTransport({
            baseUrl: '/api/invoices',
            fetchFn: async input => {
                const url = new URL(String(input), 'https://example.test');
                const filter = url.searchParams.get('filter');
                if (filter) queries.push(JSON.parse(filter));
                return Response.json({ data: [], total: 0 });
            },
        }),
    });
    const fields = [
        { field: 'paid', type: 'boolean' },
        { field: 'balance', type: 'currency', currency: 'EUR' },
        { field: 'issued', type: 'date' },
        { field: 'client', filterSet: true },
        { field: 'code', type: 'text' },
    ];
    const value = [
        { field: 'paid', operator: 'eq', value: false },
        { field: 'balance', operator: 'between', value: [null, 100] },
        { field: 'issued', operator: 'last7days', value: null },
        { field: 'client', operator: 'in', value: [0, null, 'A|B'] },
        { field: 'code', operator: 'eq', value: '00123' },
    ];
    const el = document.createElement('pdx-filter-builder');
    try {
        Object.assign(el, { fields, value, source, logic: 'or' });
        document.body.appendChild(el);
        await vi.waitFor(() => expect(queries).toEqual([[{ logic: 'or', filters: value }]]));
        await vi.waitFor(() => expect(el.querySelectorAll('[data-part="chip"]')).toHaveLength(5));
        expect(el.textContent).toContain('€');
        expect(el.textContent).not.toContain('__pdx_blank__');
    } finally {
        el.remove();
        source.dispose();
    }
});
