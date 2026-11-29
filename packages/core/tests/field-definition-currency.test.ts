// A field definition names the currency of a `currency` field (#1524).
//
// No currency is assumed any more: a grid cell of type currency with none named is a number. A grid
// column could say it only through `cell: currency({ currency })`, and one JSON of field definitions —
// the grid, the form and the filter from one list — had no place to say it at all, so its grid lost
// the currency and its form's number input never had one. `currency`, the same name on a field and on
// a column, reaches both.
import { describe, it, expect } from 'vitest';
import { toColumnDefs, toFormFields } from '../src/data/field-definition';

describe('a field definition\'s currency', () => {
    const salary = { field: 'salary', label: 'Salary', type: 'currency' as const, currency: 'EUR' };

    it('is the grid column\'s currency', () => {
        const [col] = toColumnDefs([salary]);
        expect(col.currency).toBe('EUR');
    });

    it('is the form\'s number input currency', () => {
        const [field] = toFormFields([salary]);
        expect(field.type).toBe('number');
        expect(field.props).toEqual({ currency: 'EUR' });
    });

    it('editorProps the field gives keep their own values', () => {
        const [field] = toFormFields([{ ...salary, editorProps: { min: 0, currency: 'USD' } }]);
        expect(field.props).toEqual({ currency: 'USD', min: 0 });
    });

    it('a currency field that names none stays without one', () => {
        const [col] = toColumnDefs([{ field: 'salary', type: 'currency' }]);
        expect(col.currency).toBeUndefined();
        const [field] = toFormFields([{ field: 'salary', type: 'currency' }]);
        expect(field.props).toBeUndefined();
    });
});
