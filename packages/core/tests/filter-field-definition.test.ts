import { describe, expect, it } from 'vitest';
import { toColumnDefs, toFilterFields, type FieldDefinition } from '../src/data/field-definition';

describe('the grid and filter builder use one field declaration', () => {
    it('keeps the set source, formatting and custom operators on the filter field', () => {
        const fields: FieldDefinition[] = [
            { field: 'hidden', filterable: false },
            { field: 'cost', type: 'currency', currency: 'EUR', format: 'price', filterSet: true, filterOperators: ['notin'] },
        ];
        const column = toColumnDefs(fields)[1];
        expect(toFilterFields(fields)).toEqual([expect.objectContaining({
            field: 'cost', type: column.type, label: column.header, setFilter: column.filterSet,
            currency: column.currency, format: column.format, operators: column.filterOperators,
        })]);
    });
});
