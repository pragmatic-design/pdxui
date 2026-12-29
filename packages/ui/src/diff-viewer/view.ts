import type { TextDiff } from './compare';

export type DiffSide = 'before' | 'after';
export type DiffLayout = 'unified' | 'split';
export interface DiffViewOptions {
    layout?: DiffLayout;
    /** Lines retained on either side of a change. Infinity shows the entire file. */
    context?: number;
    /** Keys of previously folded ranges in this comparison. */
    expanded?: ReadonlySet<string>;
}

export interface DiffRow {
    readonly kind: 'add' | 'remove' | 'change' | 'same' | 'fold';
    readonly key: string;
    /** Original one-based line numbers. Absent sides stay empty. */
    readonly before?: number;
    readonly after?: number;
    readonly hidden?: number;
    /** Matching line on the other side for highlighting replacements in unified view. */
    readonly paired?: number;
}

export interface DiffView {
    readonly length: number;
    /** Zero-based first display row of each change. */
    readonly changeRows: readonly number[];
    /** Return the row or its enclosing fold, or -1 if the line does not exist. */
    locate(side: DiffSide, line: number): number;
    slice(start: number, count: number): DiffRow[];
}

interface Span {
    start: number;
    size: number;
    kind: DiffRow['kind'];
    before: number;
    after: number;
    left: number;
    right: number;
    paired: number;
    partner: number;
}

function firstEndingAfter(spans: Span[], row: number) {
    let lo = 0, hi = spans.length;
    while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (spans[mid].start + spans[mid].size <= row) lo = mid + 1;
        else hi = mid;
    }
    return lo;
}

function foldKey(before: number) { return 'fold-' + before; }

/** Index contiguous ranges, not individual rows, so a large insertion can be paged directly. */
export function createDiffView(diff: TextDiff, options: DiffViewOptions = {}): DiffView {
    const context = Math.max(0, Math.floor(options.context ?? 3)) || 0;
    const spans: Span[] = [];
    const changeRows: number[] = [];
    let left = 0, right = 0, length = 0;

    function push(kind: Span['kind'], size: number, a: number, b: number, paired = 0, partner = 0) {
        if (!size) return;
        spans.push({ start: length, size, kind, before: left, after: right, left: a, right: b, paired, partner });
        length += size;
        left += a;
        right += b;
    }
    function unchanged(count: number, last: boolean) {
        const head = left || right || context === Infinity ? Math.min(context, count) : 0;
        const tail = last ? 0 : Math.min(context, count - head);
        const hidden = count - head - tail;
        push('same', head, head, head);
        if (hidden) {
            if (options.expanded?.has(foldKey(left))) push('same', hidden, hidden, hidden);
            else push('fold', 1, hidden, hidden);
        }
        push('same', tail, tail, tail);
    }

    for (const change of diff.changes) {
        unchanged(change.beforeStart - left, false);
        changeRows.push(length);
        const { removed, added } = change;
        const paired = Math.min(removed, added);
        if (options.layout === 'split') {
            push('change', paired, paired, paired);
            push('remove', removed - paired, removed - paired, 0);
            push('add', added - paired, 0, added - paired);
        } else {
            push('remove', removed, removed, 0, paired, change.afterStart);
            push('add', added, 0, added, paired, change.beforeStart);
        }
    }
    unchanged(diff.before.length - left, true);

    function locate(side: DiffSide, line: number) {
        if (!Number.isInteger(line) || line < 1 || line > diff[side].length) return -1;
        let lo = 0, hi = spans.length;
        while (lo < hi) {
            const mid = (lo + hi) >>> 1;
            const span = spans[mid];
            if (span[side] + (side === 'before' ? span.left : span.right) < line) lo = mid + 1;
            else hi = mid;
        }
        const span = spans[lo];
        return span.start + (span.kind === 'fold' ? 0 : line - span[side] - 1);
    }

    function slice(start: number, count: number): DiffRow[] {
        const result: DiffRow[] = [];
        if (!Number.isInteger(start) || start < 0 || count <= 0) return result;
        const end = Math.min(length, start + Math.floor(count));
        for (let i = firstEndingAfter(spans, start); start < end; i++) {
            const span = spans[i];
            const { kind } = span;
            if (kind === 'fold') {
                result.push({ kind, key: foldKey(span.before), hidden: span.left });
                start++;
                continue;
            }
            const stop = Math.min(end, span.start + span.size);
            for (; start < stop; start++) {
                const offset = start - span.start;
                const before = span.left ? span.before + offset + 1 : undefined;
                const after = span.right ? span.after + offset + 1 : undefined;
                result.push({ key: kind + '-' + (before ?? after), kind, before, after,
                    paired: offset < span.paired ? span.partner + offset + 1 : undefined });
            }
        }
        return result;
    }
    return { length, changeRows, locate, slice };
}

/** A single changed run for inline highlighting. Never cut a Unicode surrogate pair. */
export function changedParts(before: string, after: string) {
    const n = Math.min(before.length, after.length);
    let start = 0, end = 0;
    while (start < n && before[start] === after[start]) start++;
    if (start && start < n && /[\uD800-\uDBFF]/.test(before[start - 1])) start--;
    while (end < n - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end++;
    if (end && /[\uDC00-\uDFFF]/.test(before[before.length - end])) end--;
    return {
        prefix: before.slice(0, start),
        before: before.slice(start, before.length - end),
        after: after.slice(start, after.length - end),
        suffix: before.slice(before.length - end),
    };
}
