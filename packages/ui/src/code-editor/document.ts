import { batch, createHistory, signal, type HistoryOptions, type ReadonlySignal } from '@pdxui/core';

export type { CodeHint, CodeCompletion, CodeContext } from './suggest';
export type { CodeAnalyzer, CodeIssue, CodeSnapshot } from './analysis';

/** Offsets use UTF-16 code units and LF, as in a native textarea. */
export interface CodeSelection {
    readonly anchor: number;
    readonly head: number;
}

export interface CodeEdit {
    readonly from: number;
    readonly to: number;
    readonly insert: string;
}

export interface CodeEditOptions {
    /** Select a range in the resulting text. Defaults to the end of the insertion. */
    selection?: CodeSelection;
    /** Merge adjacent typed characters into a single undo step. */
    typing?: boolean;
}

export interface CodeDocument {
    readonly version: ReadonlySignal<number>;
    readonly length: ReadonlySignal<number>;
    readonly lineCount: ReadonlySignal<number>;
    readonly selection: ReadonlySignal<CodeSelection>;
    /** Patch from version n-1 to n, including undo and redo. */
    readonly lastEdit: ReadonlySignal<CodeEdit | null>;
    readonly canUndo: ReadonlySignal<boolean>;
    readonly canRedo: ReadonlySignal<boolean>;
    /** Read a range, or the complete text on explicit request. */
    slice(from?: number, to?: number): string;
    /** Restore the file's first line-ending convention on save. */
    serialize(): string;
    /** Convert an offset to a one-based line and column. */
    position(offset: number): { line: number; column: number };
    /** One-based line and column. A column beyond the end of a line lands at its end. */
    offset(line: number, column?: number): number;
    select(anchor: number, head?: number): void;
    replace(from: number, to: number, insert: string, options?: CodeEditOptions): void;
    undo(): boolean;
    redo(): boolean;
}

// Index newlines within short pieces. An insertion near the start of a large file
// shifts one prefix per following piece, not an offset for every following line.
interface Piece {
    text: string;
    breaks: number[];
    start: number;
    before: number;
}

const size = 4096;

function split(text: string): Piece[] {
    const pieces: Piece[] = [];
    // A one-character insertion in a full piece must not leave a tiny tail
    // on every keystroke. Split evenly, with headroom in each half.
    const stride = Math.ceil(text.length / Math.ceil(text.length / size)) || 1;
    for (let start = 0; start < text.length || !pieces.length; start += stride) {
        const part = text.slice(start, start + stride);
        const breaks = [];
        for (let i = part.indexOf('\n'); i >= 0; i = part.indexOf('\n', i + 1)) breaks.push(i);
        pieces.push({ text: part, breaks, start, before: 0 });
    }
    return pieces;
}

function check(offset: number, max: number) {
    if (!Number.isInteger(offset) || offset < 0 || offset > max) throw new RangeError('code.offset');
}

function range(anchor: number, head: number, length: number) {
    check(anchor, length);
    check(head, length);
    return { anchor, head };
}

function normalize(text: string) {
    return text.replace(/\r\n?/g, '\n');
}

/** A local, editable source file. Reads are reactive and require no DOM or language service. */
export function createCodeDocument(input = '', options?: HistoryOptions): CodeDocument {
    const eol = input.match(/\r\n?|\n/)?.[0] ?? '\n';
    const pieces = split(normalize(input));
    const history = createHistory(options);
    const selection = signal<CodeSelection>({ anchor: 0, head: 0 });
    const length = signal(0);
    const lineCount = signal(1);
    const version = signal(0);
    const lastEdit = signal<CodeEdit | null>(null);
    let typing: { text: string; after: CodeSelection; time: number } | undefined;

    function index(first: number) {
        const prev = pieces[first - 1];
        let start = prev ? prev.start + prev.text.length : 0;
        let before = prev ? prev.before + prev.breaks.length : 0;
        for (let i = first; i < pieces.length; i++) {
            const p = pieces[i];
            p.start = start;
            p.before = before;
            start += p.text.length;
            before += p.breaks.length;
        }
        length.set(start);
        lineCount.set(before + 1);
    }
    index(0);

    function locate(key: 'start' | 'before', value: number) {
        let low = 0, high = pieces.length;
        while (high - low > 1) {
            const mid = (high + low) >>> 1;
            if (pieces[mid][key] <= value) low = mid;
            else high = mid;
        }
        return low;
    }

    function lineStart(line: number) {
        if (line === 1) return 0;
        const p = pieces[locate('before', line - 2)];
        return p.start + p.breaks[line - 2 - p.before] + 1;
    }

    function offset(line: number, column = 1) {
        version();
        check(line - 1, lineCount.peek() - 1);
        check(column - 1, Number.MAX_SAFE_INTEGER);
        const start = lineStart(line);
        if (column === 1) return start;
        return Math.min(start + column - 1, line === lineCount.peek() ? length.peek() : lineStart(line + 1) - 1);
    }

    function position(at: number) {
        version();
        check(at, length.peek());
        const p = pieces[locate('start', at)];
        let low = 0, high = p.breaks.length;
        while (low < high) {
            const mid = (high + low) >>> 1;
            if (p.start + p.breaks[mid] < at) low = mid + 1;
            else high = mid;
        }
        const line = p.before + low + 1;
        return { line, column: at - lineStart(line) + 1 };
    }

    function read(from: number, to: number) {
        check(to, length.peek());
        check(from, to);
        let text = '';
        for (let i = locate('start', from); i < pieces.length && pieces[i].start < to; i++) {
            const p = pieces[i];
            text += p.text.slice(Math.max(0, from - p.start), to - p.start);
        }
        return text;
    }

    function slice(from = 0, to = length.peek()) {
        version();
        return read(from, to);
    }

    function apply(from: number, to: number, insert: string, next: CodeSelection) {
        let first = locate('start', from);
        let last = locate('start', to);
        const a = pieces[first], b = pieces[last];
        let text = a.text.slice(0, from - a.start) + insert + b.text.slice(to - b.start);
        if (text.length < size / 2) {
            if (last + 1 < pieces.length) text += pieces[++last].text;
            else if (first) text = pieces[--first].text + text;
        }
        pieces.splice(first, last - first + 1, ...split(text));
        index(first);
        selection.set(next);
        lastEdit.set({ from, to, insert });
        version.set(v => v + 1);
    }

    function replace(from: number, to: number, text: string, options?: CodeEditOptions) {
        const removed = read(from, to);
        const insert = normalize(text);
        const end = from + insert.length;
        const next = options?.selection;
        const after = range(next?.anchor ?? end, next?.head ?? end, length.peek() + insert.length - removed.length);
        if (removed === insert) {
            if (next) select(after.anchor, after.head);
            return;
        }
        const before = selection.peek();
        const now = Date.now();
        const merge = options?.typing && !removed && !next && !insert.includes('\n');
        batch(() => {
            if (merge && typing && typing.after.head === from && now - typing.time < 750) {
                typing.text += insert;
                typing.after = after;
                typing.time = now;
            } else {
                const step = { text: insert, after, time: now };
                typing = merge ? step : undefined;
                history.push({
                    undo: () => apply(from, from + step.text.length, removed, before),
                    redo: () => apply(from, to, step.text, step.after),
                });
            }
            apply(from, to, insert, after);
        });
    }

    function select(anchor: number, head = anchor) {
        const old = selection.peek();
        if (anchor === old.anchor && head === old.head) return;
        const next = range(anchor, head, length.peek());
        typing = undefined;
        selection.set(next);
    }

    return {
        version, length, lineCount, selection, lastEdit, slice, position, offset, replace, select,
        serialize() {
            const text = slice();
            return eol === '\n' ? text : text.replace(/\n/g, eol);
        },
        canUndo: history.canUndo, canRedo: history.canRedo,
        undo() { typing = undefined; return history.undo(); },
        redo() { typing = undefined; return history.redo(); },
    };
}
