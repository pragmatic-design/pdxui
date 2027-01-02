// the formula guard of the CSV export and a negative NUMBER. A number cannot carry a
// formula; the guard is for text a user or a third party wrote.

import { describe, it, expect } from 'vitest';
import { toCsv, csvCell } from '../src/data/csv';

describe('a negative number in a CSV export', () => {
    it('control: the text -5 and a formula stay guarded', () => {
        expect(csvCell('-5')).toBe(`"'-5"`);
        expect(csvCell('=1+1')).toBe(`"'=1+1"`);
    });

    it('csvCell writes a negative number as the number', () => {
        expect(csvCell(-5)).toBe('-5');
        expect(csvCell(-1234.5)).toBe('-1234.5');
    });

    it('toCsv keeps a column of balances summable', () => {
        const csv = toCsv([{ id: 1, balance: 20 }, { id: 2, balance: -5 }], [{ field: 'id' }, { field: 'balance' }]);
        expect(csv.split('\r\n').slice(1, 3)).toEqual(['1,20', '2,-5']);
    });
});
