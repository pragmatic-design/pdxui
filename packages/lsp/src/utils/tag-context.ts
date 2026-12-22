// Tag Context — given a position in the source, works out whether the cursor is inside
// an open tag (<pdx-xxx …>), which tag that is, and whether it sits on an attribute's
// name or inside an attribute's value. Shared by completion/hover/definition.

import type { Position } from 'vscode-languageserver';

export interface TagContext {
    /** The tag's name, 'pdx-button' for one. */
    tag: string;
    /** The offset of the opening '<'. */
    tagStart: number;
    /** The cursor is on the tag's own name. */
    onTagName: boolean;
    /** When the cursor is inside an attribute's quoted value, that attribute's name. */
    inValue: string | null;
    /** The attribute/event token the cursor sits on ("name" position), or null. */
    attrToken: string | null;
    /** The attribute token's prefix before the cursor (to filter the completion). */
    namePrefix: string;
}

const ATTR_CHARS = /[:@\w-]/;

/** Converts an LSP Position into an absolute offset (UTF-16). */
export function positionToOffset(source: string, position: Position): number {
    let line = 0, i = 0;
    while (i < source.length && line < position.line) { if (source[i] === '\n') line++; i++; }
    return Math.min(i + position.character, source.length);
}

/** Extracts the token (of character class `cls`) that spans `offset`. */
function tokenAt(source: string, offset: number, cls: RegExp): string {
    let start = offset, end = offset;
    while (start > 0 && cls.test(source[start - 1])) start--;
    while (end < source.length && cls.test(source[end])) end++;
    return source.slice(start, end);
}

// A document can be edited in place. Reuse the last known text boundary only while
// its prefix is unchanged, so edits before an unfinished tag also invalidate it.
const checkpoints = new WeakMap<object, { source: string; start: number }>();

/** The opening tag at the cursor. Document-backed requests pass their indexed offset. */
export function getTagContext(source: string, position: Position | number, document?: object): TagContext | null {
    const offset = typeof position === 'number' ? position : positionToOffset(source, position);
    const previous = document && checkpoints.get(document);
    // TextDocument returns the same string for requests in one version. Compare
    // the prefix only after an edit, never on every hover of an unchanged file.
    const from = previous && offset >= previous.start && (previous.source === source
        || source.startsWith(previous.source.slice(0, previous.start))) ? previous.start : 0;
    let lt = -1;
    let quote = '';
    let equals = false;
    for (let i = from; i < offset; i++) {
        if (lt < 0) {
            i = source.indexOf('<', i);
            if (i < 0 || i >= offset) break;
        }
        const c = source[i];
        if (quote) {
            if (c === quote) quote = '';
        } else if (c === '<') {
            if (source.startsWith('<!--', i)) {
                const end = source.indexOf('-->', i + 4);
                if (end < 0 || end >= offset) return null;
                i = end + 2;
                lt = -1;
            } else {
                lt = /[a-zA-Z]/.test(source[i + 1] ?? '') ? i : -1;
            }
            equals = false;
        } else if (c === '>') {
            lt = -1;
        } else if (!/\s/.test(c)) {
            // An apostrophe in prose after a comparison is not an attribute delimiter.
            if (equals && (c === '"' || c === "'")) quote = c;
            equals = c === '=';
        }
    }
    if (document && lt >= 0 && (lt !== previous?.start || source !== previous.source)) {
        checkpoints.set(document, { source, start: lt });
    }
    if (lt < 0) return null;
    if (source[lt + 1] === '/' || source[lt + 1] === '!') return null; // a closing tag or a comment

    const nameMatch = /^<([a-zA-Z][\w-]*)/.exec(source.slice(lt));
    if (!nameMatch) return null;
    const tag = nameMatch[1];
    const nameEnd = lt + 1 + tag.length;

    const onTagName = offset <= nameEnd;

    // Scan the attribute area from nameEnd to the cursor, to tell whether we are inside a value.
    let inQuote = false, quoteChar = '', lastName = '', inValue: string | null = null;
    let pendingEquals = false;
    for (let i = nameEnd; i < offset; i++) {
        const c = source[i];
        if (inQuote) {
            if (c === quoteChar) { inQuote = false; inValue = null; }
            continue;
        }
        if (c === '"' || c === "'") {
            inQuote = true; quoteChar = c; if (pendingEquals) { inValue = lastName; pendingEquals = false; }
            continue;
        }
        if (c === '=') { pendingEquals = true; continue; }
        if (ATTR_CHARS.test(c)) {
            // the start or the continuation of an attribute name
            if (pendingEquals) pendingEquals = false; // an unquoted value: ignore it
            // rebuild the current name
            let j = i; while (j < offset && ATTR_CHARS.test(source[j])) j++;
            lastName = source.slice(i, j);
            i = j - 1;
        }
    }

    const namePrefix = inValue ? '' : tokenAtBefore(source, offset, ATTR_CHARS);
    const attrToken = (!inValue && !onTagName) ? (tokenAt(source, offset, ATTR_CHARS) || null) : null;

    return { tag, tagStart: lt, onTagName, inValue, attrToken: attrToken || null, namePrefix };
}

/**
 * The custom element whose content `offset` sits in — the nearest custom-element tag opened before
 * it and not yet closed — or null. What a child's `slot="…"` names a slot of.
 */
export function enclosingCustomElement(source: string, offset: number): string | null {
    const open: string[] = [];
    // Match: an opening or closing tag.  Groups: [1]='/' when closing, [2]=the name, [3]='/' when self-closing
    const re = /<(\/?)([a-zA-Z][\w-]*)\b(?:[^>"']|"[^"]*"|'[^']*')*?(\/?)>/g;
    for (const m of source.slice(0, offset).matchAll(re)) {
        const name = m[2].toLowerCase();
        if (!name.includes('-')) continue;
        if (m[1]) {
            const at = open.lastIndexOf(name);
            if (at >= 0) open.length = at;
        } else if (!m[3]) {
            open.push(name);
        }
    }
    return open.length ? open[open.length - 1] : null;
}

/** The token (of class `cls`) immediately before `offset` (its left part only). */
function tokenAtBefore(source: string, offset: number, cls: RegExp): string {
    let start = offset;
    while (start > 0 && cls.test(source[start - 1])) start--;
    return source.slice(start, offset);
}
