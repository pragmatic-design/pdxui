import type { CodeDocument, CodeEdit } from './document';

export interface CodeWindow {
    first: number;
    last: number;
    from: number;
    to: number;
    version: number;
}

/** Whole lines around the viewport. Keep a margin on both sides for native cursor movement. */
export function codeWindow(doc: CodeDocument, top: number, rows: number, old?: CodeWindow): CodeWindow {
    const total = doc.lineCount.peek();
    const version = doc.version.peek();
    const start = Math.max(1, Math.min(top, total - rows + 1));
    const end = Math.min(total, start + rows - 1);
    const keep = old && old.last <= total && (old.first === 1 || start >= old.first + 8)
        && (old.last === total || end <= old.last - 8);
    if (keep && old.version === version) return old;
    const margin = Math.max(32, rows);
    const first = keep ? old.first : Math.max(1, start - margin);
    const last = keep ? old.last : Math.min(total, end + margin);
    return {
        version, first, last, from: doc.offset(first),
        to: last === total ? doc.length.peek() : doc.offset(last + 1) - 1,
    };
}

/** A native input reports the new selection, not the replaced range. Trim the unchanged
 * suffix first, up to the caret, so typing into repeated characters changes the right one. */
export function inputEdit(before: string, after: string, caret: number): CodeEdit {
    let end = after.length, to = before.length;
    while (end > caret && to && before.charCodeAt(to - 1) === after.charCodeAt(end - 1)) { to--; end--; }
    let from = 0;
    while (from < to && from < end && before.charCodeAt(from) === after.charCodeAt(from)) from++;
    while (end > from && to > from && before.charCodeAt(to - 1) === after.charCodeAt(end - 1)) { to--; end--; }
    return { from, to, insert: after.slice(from, end) };
}
