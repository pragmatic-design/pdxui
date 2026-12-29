import type { Run, Tokenizer } from '../code-editor/scan';
import type { TextDiff } from './compare';
import { changedParts, createDiffView, type DiffSide, type DiffView } from './view';

export interface DiffFile {
    path: string;
    before: string;
    after: string;
}

export interface DiffLocation {
    side: DiffSide;
    line: number;
}

export interface ReviewLine extends DiffLocation {
    path: string;
    text: string;
}

function content(raw: string) {
    return raw.replace(/(?:\r\n|[\r\n])$/, '');
}
function ending(raw: string) {
    return raw.endsWith('\r\n') ? 'CRLF' : raw.endsWith('\n') ? 'LF' : raw.endsWith('\r') ? 'CR' : 'none';
}

/** Scan a row once before splitting a string or comment across its change highlight. */
export function colorChanges(tokenize: Tokenizer, prefix: string, change: string, suffix: string) {
    const source = prefix + change + suffix;
    const runs = tokenize(source);
    if (runs.length > 2048 || runs.map(run => run.text).join('') !== source) return null;
    const result: Run[][] = [[], [], []];
    let offset = 0;
    const ends = [prefix.length, prefix.length + change.length, source.length];
    for (const run of runs) {
        const end = offset + run.text.length;
        let start = offset;
        for (let i = 0; i < 3 && start < end; i++) {
            const to = Math.min(end, ends[i]);
            if (to <= start) continue;
            result[i].push({ text: source.slice(start, to), token: run.token });
            start = to;
        }
        offset = end;
    }
    return result;
}

/** Only format the visible page. Both layouts use identical inline highlights. */
export function reviewRows(diff: TextDiff, view: DiffView, start: number, count: number, split: boolean, tokenize?: Tokenizer | null) {
    return view.slice(start, count).map((row, i) => {
        const { before, after, key, hidden, paired, kind } = row;
        const old = before ?? (kind === 'add' ? paired : undefined);
        const next = after ?? (kind === 'remove' ? paired : undefined);
        const left = old ? diff.before[old - 1] : '';
        const right = next ? diff.after[next - 1] : '';
        const parts = old && next && kind !== 'same' ? changedParts(content(left), content(right)) : null;
        function cell(side: DiffSide) {
            const original = side === 'before';
            const present = original ? before : after;
            const sign = !present || kind === 'same' ? '' : original ? '−' : '+';
            const raw = original ? left : right;
            const markEnding = parts && ending(left) !== ending(right);
            const prefix = !present ? '' : parts ? parts.prefix : content(raw);
            const highlight = parts?.[side] ?? '';
            const suffix = parts?.suffix ?? '';
            return {
                kind: !present ? 'absent' : !sign ? 'same' : original ? 'remove' : 'add',
                before: split && !original ? undefined : before,
                after: split && original ? undefined : after,
                sign,
                prefix, highlight, suffix,
                colors: present && tokenize ? colorChanges(tokenize, prefix, highlight, suffix) : null,
                ending: present && (markEnding || ending(raw) === 'none') ? ending(raw) : '',
            };
        }
        const cells = hidden ? [] : split ? [cell('before'), cell('after')] : [cell(after ? 'after' : 'before')];
        return { key, hidden, cells, index: start + i };
    });
}

/** Search in unified order, including folded lines. Never build a result per text match. */
export function findLine(diff: TextDiff, term: string, from?: DiffLocation | null, reverse = false): DiffLocation | null {
    if (!term) return null;
    const view = createDiffView(diff, { context: Infinity });
    const origin = from ? view.locate(from.side, from.line) : -1;
    const needle = term.toLocaleLowerCase();
    let remaining = view.length;
    let index = origin < 0 ? (reverse ? remaining - 1 : 0) : origin + (reverse ? -1 : 1);
    while (remaining > 0) {
        if (index < 0) index = view.length - 1;
        if (index >= view.length) index = 0;
        const count = Math.min(256, remaining, reverse ? index + 1 : view.length - index);
        const rows = view.slice(reverse ? index - count + 1 : index, count);
        if (reverse) rows.reverse();
        for (const row of rows) {
            const side = row.after ? 'after' : 'before';
            const line = row[side];
            if (line && diff[side][line - 1].toLocaleLowerCase().includes(needle)) return { side, line };
        }
        index += reverse ? -count : count;
        remaining -= count;
    }
    return null;
}
