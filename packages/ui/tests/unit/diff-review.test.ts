import { describe, expect, it } from 'vitest';
import { compareText, createDiffView } from '../../src/diff-viewer/model';
import { reviewRows, findLine } from '../../src/diff-viewer/review';

describe('reviewing lines', () => {
    it('uses markers and old/new line numbers including unchanged context', () => {
        const d = compareText('title\nold\n', 'title\nnew\nmore\n');
        const unified = reviewRows(d, createDiffView(d), 0, 100, false);
        expect(unified.map(row => row.cells.map(cell => [cell.before, cell.after, cell.sign]))).toEqual([
            [[1, 1, '']], [[2, undefined, '−']], [[undefined, 2, '+']], [[undefined, 3, '+']],
        ]);
        const split = reviewRows(d, createDiffView(d, { layout: 'split' }), 0, 100, true);
        expect(split[1].cells.map(cell => cell.sign)).toEqual(['−', '+']);
        expect(split[2].cells[0].kind).toBe('absent');
        expect(split[2].cells[1].after).toBe(3);
    });

    it('keeps content plain and distinguishes the original line ending from a missing one', () => {
        const d = compareText('const t = "<old>";\r\n', 'const t = "<new>";');
        const rows = reviewRows(d, createDiffView(d), 0, 8, false);
        expect(rows[0].cells[0]).toMatchObject({ prefix: 'const t = "<', highlight: 'old', suffix: '>";', ending: 'CRLF' });
        expect(rows[1].cells[0]).toMatchObject({ highlight: 'new', ending: 'none' });
    });

    it('finds deleted and added text in review order, skips duplicate context and wraps', () => {
        const d = compareText('a\nNeedle old\nlast needle\n', 'a\nNeedle new\nlast needle\n');
        const first = findLine(d, 'needle');
        expect(first).toEqual({ side: 'before', line: 2 });
        const second = findLine(d, 'needle', first);
        expect(second).toEqual({ side: 'after', line: 2 });
        const last = findLine(d, 'needle', second);
        expect(last).toEqual({ side: 'after', line: 3 });
        expect(findLine(d, 'needle', last)).toEqual(first);
        expect(findLine(d, 'needle', first, true)).toEqual(last);
        expect(findLine(d, 'missing')).toBeNull();
    });
});
