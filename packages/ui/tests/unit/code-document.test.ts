import { describe, expect, it } from 'vitest';
import { effect } from '@pdxui/core';
import { createCodeDocument } from '../../src/code-editor/document';

describe('code document', () => {
    it('uses textarea offsets, one-based lines and columns, and preserves the file newline on export', () => {
        const doc = createCodeDocument('first\r\n🙂\r\n');
        expect(doc.length()).toBe(9);
        expect(doc.lineCount()).toBe(3);
        expect(doc.position(8)).toEqual({ line: 2, column: 3 });
        expect(doc.offset(2, 99)).toBe(8);
        expect(doc.offset(3)).toBe(9);
        expect(doc.slice(5, 9)).toBe('\n🙂\n');
        expect(doc.serialize()).toBe('first\r\n🙂\r\n');
        doc.replace(6, 8, 'two\rthree');
        expect(doc.serialize()).toBe('first\r\ntwo\r\nthree\r\n');
    });

    it('changes the last line of a large file and restores a backwards selection on undo', () => {
        const rows = Array.from({ length: 50000 }, (_, i) => 'const row' + i + ' = ' + i + ';');
        const text = rows.join('\n');
        const doc = createCodeDocument(text);
        const from = doc.offset(50000), to = doc.length();
        expect(doc.slice(from)).toBe(rows[49999]);
        doc.select(to, from);
        doc.replace(from, to, 'return 1;\n');
        expect(doc.selection()).toEqual({ anchor: from + 10, head: from + 10 });
        expect(doc.lastEdit()).toEqual({ from, to, insert: 'return 1;\n' });
        expect(doc.lineCount()).toBe(50001);
        expect(doc.undo()).toBe(true);
        expect(doc.selection()).toEqual({ anchor: to, head: from });
        expect(doc.lastEdit()).toEqual({ from, to: from + 10, insert: rows[49999] });
        expect(doc.slice()).toBe(text);
        expect(doc.redo()).toBe(true);
        expect(doc.slice(from)).toBe('return 1;\n');
        expect(doc.version()).toBe(3);
    });

    it('groups contiguous typed text, separates navigation, and breaks redo after a new edit', () => {
        const doc = createCodeDocument();
        doc.replace(0, 0, 'a', { typing: true });
        doc.replace(1, 1, 'b', { typing: true });
        doc.select(0);
        doc.select(2);
        doc.replace(2, 2, 'c', { typing: true });
        expect(doc.undo()).toBe(true);
        expect(doc.slice()).toBe('ab');
        expect(doc.undo()).toBe(true);
        expect(doc.slice()).toBe('');
        expect(doc.redo()).toBe(true);
        doc.replace(0, 0, 'x');
        expect(doc.redo()).toBe(false);
        expect(doc.slice()).toBe('xab');
    });

    it('publishes the revision, line count, selection and history together and ignores identical writes', () => {
        const doc = createCodeDocument('a');
        const seen: unknown[] = [];
        const stop = effect(() => { seen.push([doc.version(), doc.lineCount(), doc.selection().head, doc.canUndo(), doc.canRedo()]); });
        doc.replace(0, 1, 'a');
        doc.replace(1, 1, '\nb');
        doc.undo();
        doc.redo();
        stop();
        expect(seen).toEqual([[0, 1, 0, false, false], [1, 2, 3, true, false], [2, 1, 0, false, true], [3, 2, 3, true, false]]);
    });

    it('rejects invalid changes before mutating data or history', () => {
        const doc = createCodeDocument('abc');
        for (const [from, to] of [[-1, 0], [1, 4], [2, 1], [1.1, 2], [0, NaN]]) {
            expect(() => doc.replace(from, to, 'x')).toThrow(RangeError);
        }
        expect(() => doc.select(4)).toThrow(RangeError);
        expect(() => doc.replace(0, 1, '', { selection: { anchor: 3, head: 3 } })).toThrow(RangeError);
        expect(doc.canUndo()).toBe(false);
        expect(doc.version()).toBe(0);
        expect(doc.slice()).toBe('abc');
    });

    it('keeps exact offsets through edits across chunk boundaries, a huge line and a final empty line', () => {
        let text = 'p\n'.repeat(25000) + 'z'.repeat(65000) + '\nend\n';
        const doc = createCodeDocument(text);
        let seed = 391;
        const random = (n: number) => (seed = Math.imul(48271, seed) >>> 0) % n;
        for (let i = 0; i < 250; i++) {
            const from = random(text.length + 1);
            const to = Math.min(text.length, from + random(560));
            const insert = ['a', '\n', 'q\nq', '', 'd'.repeat(500), '\n'.repeat(64)][random(6)];
            doc.replace(from, to, insert);
            text = text.slice(0, from) + insert + text.slice(to);
            const point = random(text.length + 1);
            const head = text.slice(0, point);
            const line = head.split('\n').length;
            const column = point - head.lastIndexOf('\n');
            expect(doc.position(point)).toEqual({ line, column });
            expect(doc.offset(line, column)).toBe(point);
            expect(doc.lineCount()).toBe(text.split('\n').length);
            expect(doc.length()).toBe(text.length);
            expect(doc.slice(from, from + insert.length)).toBe(insert);
        }
        expect(doc.slice()).toBe(text);
        doc.replace(0, text.length, '');
        expect(doc.position(0)).toEqual({ line: 1, column: 1 });
        doc.undo();
        expect(doc.slice()).toBe(text);
    });
});
