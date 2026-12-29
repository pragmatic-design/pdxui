import { describe, expect, it } from 'vitest';
import { createCodeDocument } from '../../src/code-editor/document';
import { codeWindow, inputEdit } from '../../src/code-editor/window';

describe('continuous code viewport', () => {
    it('reuses the current band on small scrolls, covers both ends and does not invent an extra line', () => {
        const doc = createCodeDocument('code\n'.repeat(49999) + 'last');
        const first = codeWindow(doc, 1, 21);
        expect(first.from).toBe(0);
        expect(first.last).toBeLessThan(200);
        expect(doc.slice(first.from, first.to).split('\n')).toHaveLength(first.last);
        expect(codeWindow(doc, 6, 21, first)).toBe(first);
        const end = codeWindow(doc, 49980, 21, first);
        expect(end.first).toBeGreaterThan(49800);
        expect(end.to).toBe(doc.length());
        expect(doc.slice(end.from, end.to)).toMatch(/code\nlast$/);
        doc.replace(0, end.to, 'a\n');
        const small = codeWindow(doc, 49980, 21, end);
        expect(small).toMatchObject({ first: 1, last: 2, from: 0, to: 2 });
    });

    it('reports the actual typed and deleted location even when all adjacent characters match', () => {
        expect(inputEdit('aaa', 'aaaa', 1)).toEqual({ from: 0, to: 0, insert: 'a' });
        expect(inputEdit('aaaa', 'aaa', 1)).toEqual({ from: 1, to: 2, insert: '' });
        expect(inputEdit('word', 'world', 4)).toEqual({ from: 3, to: 3, insert: 'l' });
        expect(inputEdit('one\ntwo', 'one\nthree', 9)).toEqual({ from: 5, to: 7, insert: 'hree' });
    });

    it('replays edits including composition replacements whose cursor finishes inside the new text', () => {
        for (const [before, after] of [['', 'x'], ['aあa', 'a明日a'], ['line\nend', 'line'], ['xyz', ''], ['🙂', '🙃']]) {
            for (let cursor = 0; cursor <= after.length; cursor++) {
                const { from, to, insert } = inputEdit(before, after, cursor);
                expect(before.slice(0, from) + insert + before.slice(to)).toBe(after);
            }
        }
    });
});
