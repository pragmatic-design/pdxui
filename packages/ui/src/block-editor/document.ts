import { batch, createHistory, signal, type HistoryOptions, type ReadonlySignal, type Signal } from '@pdxui/core';
import { inputEdit } from '../code-editor/window';

export type BlockStyle = 'text' | 'heading' | 'quote' | 'bullet' | 'code' | 'task';
export type BlockContent =
    | { readonly type: Exclude<BlockStyle, 'task'>; readonly text: string }
    | { readonly type: 'task'; readonly text: string; readonly checked: boolean }
    | { readonly type: 'image'; readonly text: string; readonly ref: string };
export type BlockId = string | number;

export interface BlockData {
    readonly version: 2;
    readonly blocks: readonly (BlockContent & { readonly id: BlockId })[];
}

export interface BlockRow {
    readonly id: BlockId;
    readonly content: ReadonlySignal<BlockContent>;
}

export interface BlockCursor {
    readonly index: number;
    readonly start: number;
    readonly end: number;
}

/** All indices are zero-based. Text ranges use UTF-16 offsets, end exclusive. */
export interface BlockDocument {
    readonly rows: ReadonlySignal<readonly BlockRow[]>;
    readonly revision: ReadonlySignal<number>;
    /** Suggested selection following a command or undo, not a live DOM selection. */
    readonly cursor: ReadonlySignal<BlockCursor>;
    readonly canUndo: ReadonlySignal<boolean>;
    readonly canRedo: ReadonlySignal<boolean>;
    snapshot(): BlockData;
    insert(index: number, content: BlockContent): void;
    edit(index: number, text: string, typing?: boolean, caret?: number): void;
    convert(index: number, style: BlockStyle): void;
    toggle(index: number): void;
    split(index: number, start: number, end?: number): void;
    join(index: number): boolean;
    paste(index: number, start: number, end: number, text: string): void;
    duplicate(index: number): void;
    remove(index: number): void;
    move(from: number, to: number): void;
    undo(): boolean;
    redo(): boolean;
}

interface Row extends BlockRow {
    readonly content: Signal<BlockContent>;
}

function record(value: unknown): Record<string, unknown> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('block.object');
    return value as Record<string, unknown>;
}

function fields(data: Record<string, unknown>, names: string[]) {
    if (Object.keys(data).some(key => !names.includes(key))) throw new TypeError('block.field');
}

function parseContent(data: Record<string, unknown>): BlockContent {
    const { type, ref, checked } = data;
    const text = type === 'image' && data.text === undefined ? '' : data.text;
    if (typeof text !== 'string') throw new TypeError('block.text');
    if (type === 'image') {
        fields(data, ['type', 'ref', 'text']);
        if (typeof ref !== 'string' || !ref.trim()) throw new TypeError('block.ref');
        return { type, text, ref };
    }
    if (type === 'task') {
        fields(data, ['type', 'text', 'checked']);
        if (typeof checked !== 'boolean') throw new TypeError('block.checked');
        return { type, text, checked };
    }
    fields(data, ['type', 'text']);
    if (type === 'text' || type === 'heading' || type === 'quote' || type === 'bullet' || type === 'code') {
        return { type, text };
    }
    throw new TypeError('block.type');
}

function cursor(index: number, start = 0, end = start): BlockCursor { return { index, start, end }; }

function valid(index: number, max: number) {
    if (!Number.isInteger(index) || index < 0 || index > max) throw new RangeError('block.range');
}

/** Load v1 lines or a v2 document. Media references are opaque IDs owned by the application. */
export function createBlockDocument(data: unknown = { version: 2, blocks: [] }, options?: HistoryOptions): BlockDocument {
    const history = createHistory(options);
    const revision = signal(0);
    const selection = signal(cursor(0));
    const input = record(data);
    let next = 0;
    function row(content: BlockContent, id: BlockId = next++): Row {
        return { id, content: signal(Object.freeze(content)) };
    }
    function paragraph(text = '') { return row({ type: 'text', text }); }
    function read(): Row[] {
        if (input.version === 1 && Array.isArray(input.lines)) {
            fields(input, ['version', 'lines']);
            return Array.from(input.lines, text => {
                if (typeof text !== 'string') throw new TypeError('block.line');
                return paragraph(text);
            });
        }
        if (input.version !== 2 || !Array.isArray(input.blocks)) throw new TypeError('block.version');
        fields(input, ['version', 'blocks']);
        const ids = new Set<string>();
        const list = Array.from(input.blocks, item => {
            const { id, ...content } = record(item);
            if (!(typeof id === 'string' && id.trim() || typeof id === 'number' && Number.isSafeInteger(id)) ||
                ids.has(String(id))) throw new TypeError('block.id');
            ids.add(String(id));
            return row(parseContent(content), id);
        });
        // Skip imported IDs without retaining media or used rows in an ever-growing registry.
        while (ids.has(String(next))) next++;
        reserved = ids;
        return list;
    }
    let reserved: Set<string> | undefined;
    const initial = read();
    const rows = signal<readonly Row[]>(initial.length ? initial : [paragraph()]);
    function fresh(content: BlockContent) {
        while (reserved?.has(String(next))) next++;
        return row(content);
    }
    function at(index: number) {
        const list = rows.peek();
        valid(index, list.length - 1);
        return list[index];
    }
    function range(index: number, start: number, end: number) {
        const value = at(index).content.peek();
        valid(end, value.text.length);
        valid(start, end);
        return value;
    }
    function mark(pos: BlockCursor) {
        selection.set(pos);
        revision.set(v => v + 1);
    }
    let typing: { row: Row; value: BlockContent; end: number; time: number } | undefined;

    function command(forward: () => void, backward: () => void, before: BlockCursor, after: BlockCursor) {
        typing = undefined;
        function redo() { forward(); mark(after); }
        batch(() => {
            history.push({ undo() { backward(); mark(before); }, redo });
            redo();
        });
    }
    function change(index: number, value: BlockContent) {
        const item = at(index);
        const old = item.content.peek();
        const pos = cursor(index, value.text.length);
        command(() => item.content.set(Object.freeze(value)), () => item.content.set(old), pos, pos);
    }
    // Only structural edits copy the ordered row references. The history retains
    // just the changed range, including the original IDs and their signals.
    function splice(index: number, count: number, added: Row[], before: BlockCursor, after: BlockCursor) {
        const removed = rows.peek().slice(index, index + count);
        function replace(n: number, items: Row[]) {
            const list = rows.peek();
            rows.set([...list.slice(0, index), ...items, ...list.slice(index + n)]);
        }
        command(() => replace(count, added), () => replace(added.length, removed), before, after);
    }
    function edit(index: number, text: string, merge = false, caret = text.length) {
        const item = at(index);
        const old = item.content.peek();
        if (typeof text !== 'string') throw new TypeError('block.text');
        valid(caret, text.length);
        if (old.text === text) return;
        const { from, to, insert } = inputEdit(old.text, text, caret);
        const value = Object.freeze({ ...old, text });
        const now = Date.now();
        const adjacent = merge && from === to && !insert.includes('\n') && caret === from + insert.length;
        batch(() => {
            if (adjacent && typing?.row === item && typing.end === from && now - typing.time < 750) {
                typing.value = value;
                typing.end = caret;
                typing.time = now;
            } else {
                const step = { row: item, value, end: caret, time: now };
                typing = adjacent ? step : undefined;
                history.push({
                    undo() { item.content.set(old); mark(cursor(index, from, to)); },
                    redo() { item.content.set(step.value); mark(cursor(index, step.end)); },
                });
            }
            item.content.set(value);
            mark(cursor(index, caret));
        });
    }
    function paste(index: number, start: number, end: number, text: string) {
        const value = range(index, start, end);
        const left = value.text.slice(0, start), right = value.text.slice(end);
        const clean = text.replace(/\r\n?/g, '\n');
        if (value.type === 'code' || value.type === 'image' || !clean.includes('\n')) {
            edit(index, left + clean + right, false, start + clean.length);
            return;
        }
        const lines = clean.split('\n');
        const last = lines.length - 1;
        const pos = cursor(index + last, lines[last].length);
        lines[last] += right;
        const blocks = lines.map((line, i) => {
            if (!i) return row({ ...value, text: left + line }, at(index).id);
            if (value.type === 'task') return fresh({ type: 'task', checked: false, text: line });
            return fresh({ type: value.type === 'bullet' ? 'bullet' : 'text', text: line });
        });
        splice(index, 1, blocks, cursor(index, start, end), pos);
    }
    function convert(index: number, style: BlockStyle) {
        const { type, text } = at(index).content.peek();
        if (type === 'image') throw new TypeError('block.media');
        if (type === style) return;
        change(index, parseContent(style === 'task' ? { type: style, text, checked: false } : { type: style, text }));
    }
    function insert(index: number, content: BlockContent) {
        const end = rows.peek().length;
        valid(index, end);
        const block = fresh(parseContent(record(content)));
        splice(index, 0, [block], cursor(Math.min(index, end - 1)), cursor(index));
    }
    function move(from: number, to: number) {
        at(from);
        at(to);
        if (from === to) return;
        function reorder(a: number, b: number) {
            const list = rows.peek().slice();
            list.splice(b, 0, list.splice(a, 1)[0]);
            rows.set(list);
        }
        command(() => reorder(from, to), () => reorder(to, from), cursor(from), cursor(to));
    }
    return {
        rows, revision, cursor: selection, canUndo: history.canUndo, canRedo: history.canRedo,
        snapshot() { return { version: 2, blocks: rows().map(item => ({ id: item.id, ...item.content() })) }; },
        move, edit, insert, convert, paste,
        toggle(index) {
            const value = at(index).content.peek();
            if (value.type !== 'task') throw new TypeError('block.task');
            change(index, { ...value, checked: !value.checked });
        },
        split(index, start, end = start) {
            const { type, text } = range(index, start, end);
            if (type === 'image') insert(index + 1, { type: 'text', text: '' });
            else if (!text && (type === 'task' || type === 'bullet' || type === 'quote')) convert(index, 'text');
            else paste(index, start, end, '\n');
        },
        join(index) {
            const item = at(index).content.peek();
            if (!index || item.type === 'image') return false;
            const prev = at(index - 1);
            const first = prev.content.peek();
            if (first.type === 'image') return false;
            const combined = row({ ...first, text: first.text + item.text }, prev.id);
            splice(index - 1, 2, [combined], cursor(index), cursor(index - 1, first.text.length));
            return true;
        },
        duplicate(index) { insert(index + 1, at(index).content.peek()); },
        remove(index) {
            at(index);
            const length = rows.peek().length;
            const replacement = length === 1 ? [fresh({ type: 'text', text: '' })] : [];
            splice(index, 1, replacement, cursor(index), cursor(Math.max(0, Math.min(index, length - 2))));
        },
        undo() { typing = undefined; return history.undo(); },
        redo() { typing = undefined; return history.redo(); },
    };
}
