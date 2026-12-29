import { describe, expect, it } from 'vitest';
import { compareText, type TextDiff } from '../../src/diff-viewer/compare';

function replay(diff: TextDiff) {
    const { before, after, changes } = diff;
    let left = 0, right = 0;
    const output: string[] = [];
    for (const change of changes) {
        const { beforeStart, afterStart, removed, added } = change;
        const gap = beforeStart - left;
        if (gap < 0 || gap !== afterStart - right || removed + added <= 0 ||
            beforeStart + removed > before.length || afterStart + added > after.length) throw Error('Invalid span');
        output.push(before.slice(left, beforeStart).join(''), after.slice(afterStart, afterStart + added).join(''));
        left = beforeStart + removed;
        right = afterStart + added;
    }
    output.push(before.slice(left).join(''));
    return output.join('');
}

// Small, independent insertion/deletion distance oracle, including duplicate lines.
function distance(a: string[], b: string[]) {
    let row = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 0; i < a.length; i++) {
        const next = [i + 1];
        for (let j = 0; j < b.length; j++) {
            next.push(a[i] === b[j] ? row[j] : Math.min(row[j + 1], next[j]) + 1);
        }
        row = next;
    }
    return row[b.length];
}

describe('compareText', () => {
    it('aligns consecutive insertions and deletions instead of replacing the remaining lines', () => {
        const result = compareText('a\nb\nc\nd\ne\nf\n', 'a\nx\ny\nb\nc\nf\n');
        expect(result.changes).toEqual([
            { beforeStart: 1, afterStart: 1, removed: 0, added: 2 },
            { beforeStart: 3, afterStart: 5, removed: 2, added: 0 },
        ]);
        expect(result.added).toBe(2);
        expect(result.removed).toBe(2);
        expect(result.coarse).toBe(false);
    });

    it('keeps terminators, empty lines and a missing final newline unambiguous', () => {
        expect(compareText('', '').before).toEqual([]);
        expect(compareText('', '\n').after).toEqual(['\n']);
        const prev = 'a\r\n\r\nb\rc\n';
        const next = 'a\r\n\r\nb\rc';
        const result = compareText(prev, next);
        expect(result.before).toEqual(['a\r\n', '\r\n', 'b\r', 'c\n']);
        expect(result.changes).toEqual([{ beforeStart: 3, afterStart: 3, removed: 1, added: 1 }]);
        expect(replay(result)).toBe(next);
        expect(compareText(prev, prev).changes).toHaveLength(0);
    });

    it('can ignore whitespace and line endings for matching without rewriting source text', () => {
        const left = '  name\t=   value\r\n<pre> x\n';
        const right = 'name = value\n<pre> y\n';
        const result = compareText(left, right, { ignoreWhitespace: true });
        expect(result.before.join('')).toBe(left);
        expect(result.after.join('')).toBe(right);
        expect(result.changes).toEqual([{ beforeStart: 1, afterStart: 1, removed: 1, added: 1 }]);
        expect(compareText('a b', 'ab', { ignoreWhitespace: true }).changes).toHaveLength(1);
    });

    it('finds minimal edits and reconstructs 1000 pairs of short documents', () => {
        let seed = 71;
        function random(max: number) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed % max;
        }
        const file = () => Array.from({ length: random(25) }, () => ['λ\n', 'b\n', '\n', '<svg>\n', '😀\n'][random(5)]);
        for (let i = 0; i < 1000; i++) {
            const a = file(), b = file();
            const result = compareText(a.join(''), b.join(''));
            expect(result.removed + result.added).toBe(distance(a, b));
            expect(result.added - result.removed).toBe(b.length - a.length);
            expect(replay(result)).toBe(b.join(''));
        }
    });

    it('keeps sparse edits in a large repeated document separate', () => {
        const before = 'x\n'.repeat(50000);
        const after = 'one\ntwo\n' + 'x\n'.repeat(30000) + 'middle\n' + 'x\n'.repeat(20000) + 'last\n';
        const diff = compareText(before, after);
        expect(diff.coarse).toBe(false);
        expect(diff.changes).toHaveLength(3);
        expect(diff.added).toBe(4);
        expect(diff.removed).toBe(0);
        expect(replay(diff)).toBe(after);
    });

    it('bounds the search for unrelated documents while retaining a shared island', () => {
        const before = 'old\n'.repeat(24000) + 'anchor\n' + 'was\n'.repeat(24000);
        const after = 'new\n'.repeat(20000) + 'anchor\n' + 'now\n'.repeat(20000);
        const result = compareText(before, after);
        expect(result.changes).toHaveLength(2);
        expect(result.coarse).toBe(true);
        expect(result.removed).toBe(48000);
        expect(result.added).toBe(40000);
        expect(replay(result)).toBe(after);
    });
});
