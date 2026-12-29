import { describe, expect, it } from 'vitest';
import { compareText } from '../../src/diff-viewer/compare';
import { createDiffView, changedParts } from '../../src/diff-viewer/view';

const diff = compareText('a\nb\nc\nd\ne\nf\ng\nh\ni\n', 'a\nb\nC\nD\nextra\ne\nf\ng\nh\ni\n');

describe('diff review views', () => {
    it('can show the entire file even when there are no changes to anchor the context', () => {
        const same = compareText('a\nb\nc', 'a\nb\nc');
        const view = createDiffView(same, { context: Infinity });
        expect(view.length).toBe(3);
        expect(view.locate('after', 3)).toBe(2);
        expect(view.slice(1, 1)[0]).toMatchObject({ kind: 'same', before: 2, after: 2 });
    });

    it('aligns the unchanged tail, leaving the missing side empty', () => {
        const view = createDiffView(diff, { layout: 'split', context: 1 });
        expect(view.slice(0, view.length).map(row => [row.kind, row.before, row.after])).toEqual([
            ['fold', undefined, undefined], ['same', 2, 2],
            ['change', 3, 3], ['change', 4, 4], ['add', undefined, 5],
            ['same', 5, 6], ['fold', undefined, undefined],
        ]);
        expect(view.changeRows).toEqual([2]);
        expect(view.locate('after', 5)).toBe(4);
        expect(view.locate('before', 5)).toBe(5);
        expect(view.locate('after', 11)).toBe(-1);
        expect(view.locate('after', 0)).toBe(-1);
    });

    it('uses the original line numbers for review comments after switching layout', () => {
        const view = createDiffView(diff, { layout: 'unified', context: 1 });
        expect(view.slice(2, 5).map(row => [row.kind, row.before, row.after])).toEqual([
            ['remove', 3, undefined], ['remove', 4, undefined],
            ['add', undefined, 3], ['add', undefined, 4], ['add', undefined, 5],
        ]);
        expect(view.locate('before', 4)).toBe(3);
        expect(view.locate('after', 4)).toBe(5);
        expect(view.slice(2, 5).map(row => row.paired)).toEqual([3, 4, 3, 4, undefined]);
        const row = view.locate('after', 9);
        const fold = view.slice(row, 1)[0];
        expect(fold).toMatchObject({ kind: 'fold', hidden: 4 });
        const expanded = createDiffView(diff, { layout: 'unified', context: 1, expanded: new Set([fold.key]) });
        expect(expanded.length).toBe(view.length + 3);
        expect(expanded.slice(expanded.locate('after', 9), 1)[0]).toMatchObject({ before: 8, after: 9 });
    });

    it('does not duplicate overlapping context and bounds large reads', () => {
        const sparse = compareText('a\nb\nc\nd\ne\n', 'A\nb\nc\nD\ne\n');
        const view = createDiffView(sparse, { context: 2, layout: 'split' });
        expect(view.length).toBe(5);
        expect(view.changeRows).toEqual([0, 3]);
        const large = createDiffView(compareText('', 'abc\n'.repeat(50000)));
        expect(large.length).toBe(50000);
        expect(large.slice(49998, 50).map(r => r.after)).toEqual([49999, 50000]);
        expect(large.locate('before', 1)).toBe(-1);
        expect(large.slice(-2, 1)).toEqual([]);
    });

    it('finds every original line exactly once across layouts and collapsed ranges', () => {
        const content = compareText('a\nb\nc\nd\ne\nf\ng\nh\ni\n', 'x\ny\nb\nc\nd\nE\nf\ng\nI\nJ\n');
        for (const layout of ['split', 'unified'] as const) {
            for (const context of [0, 1, 3, Infinity]) {
                const view = createDiffView(content, { context, layout });
                const rows = view.slice(0, view.length);
                expect(new Set(rows.map(row => row.key)).size).toBe(view.length);
                expect(rows.flatMap((_, i) => view.slice(i, 1))).toEqual(rows);
                for (const side of ['before', 'after'] as const) {
                    let line = 0;
                    for (const [i, row] of rows.entries()) {
                        if (row[side]) expect(row[side]).toBe(line + 1);
                        const count = row.hidden ?? (row[side] ? 1 : 0);
                        for (let j = 0; j < count; j++) expect(view.locate(side, ++line)).toBe(i);
                    }
                    expect(line).toBe(content[side].length);
                }
            }
        }
    });

    it('distinguishes final line breaks and keeps surrogate pairs intact in a changed word', () => {
        expect(changedParts('x😀!', 'x😁!')).toEqual({ prefix: 'x', before: '😀', after: '😁', suffix: '!' });
        expect(changedParts('x\r\n', 'x\n')).toEqual({ prefix: 'x', before: '\r', after: '', suffix: '\n' });
        expect(changedParts('identical', 'identical')).toEqual({ prefix: 'identical', before: '', after: '', suffix: '' });
    });
});
