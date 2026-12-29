import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDataSource } from '@pdxui/core';
import { cleanup } from './helpers';
import { directory, transfer, type OrgPerson } from '../../src/org-chart/org-model';
import '../../src/org-chart/pdx-org-chart.pdx';

const items: OrgPerson[] = [
    { id: 'ops', name: 'Operations', manager: 'lead' },
    { id: 'lead', name: 'Director' },
    { id: 'sales', name: 'Sales', manager: 'lead' },
    { id: 'field', name: 'Field', manager: 'sales' },
];

describe('pdx-org-chart', () => {
    beforeEach(cleanup);

    it('prevents cycles, missing managers and policy violations before writing', () => {
        const tree = directory(items);
        expect(() => transfer(tree, 'lead', 'field')).toThrow(RangeError);
        expect(() => transfer(tree, 'sales', 'sales')).toThrow(RangeError);
        expect(() => transfer(tree, 'field', 'missing')).toThrow(RangeError);
        expect(() => transfer(tree, 'field', 'ops', () => false)).toThrow(RangeError);
        expect(transfer(tree, 'field', 'ops')).toEqual({ ...items[3], manager: 'ops' });
        expect(items[3].manager).toBe('sales');
        expect(transfer(tree, 'field', 'sales')).toBeNull();
    });

    it('edits a shared directory and leaves its history available when removed', async () => {
        const source = createDataSource<OrgPerson>({ data: items, history: true, pageSize: 0 });
        const el = Object.assign(document.createElement('pdx-org-chart'), { source, editable: true });
        document.body.append(el);
        const chart = el as typeof el & { move(id: string, manager: string): void };
        await vi.waitFor(() => expect(el.querySelector('[data-person="sales"]')).toBeTruthy());
        chart.move('lead', 'sales');
        expect(source.hasChanges()).toBe(false);
        chart.move('field', 'ops');
        expect(source.getById('field')?.manager).toBe('ops');
        expect(source.history?.size()).toBe(1);
        el.remove();
        source.history?.undo();
        expect(source.getById('field')?.manager).toBe('sales');
        source.dispose();
    });
});
