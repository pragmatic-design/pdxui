/** A contiguous replacement. Starts are zero-based, including at the end of a file. */
export interface LineChange {
    readonly beforeStart: number;
    readonly afterStart: number;
    readonly removed: number;
    readonly added: number;
}

export interface TextDiff {
    /** Each line includes its original terminator, if any. */
    readonly before: readonly string[];
    readonly after: readonly string[];
    readonly changes: readonly LineChange[];
    readonly removed: number;
    readonly added: number;
    /** Search reached its work limit. Changes still cover the input but may be non-minimal. */
    readonly coarse: boolean;
}

export interface CompareOptions {
    /** Match lines after trimming and collapsing whitespace. Keep the original display text. */
    ignoreWhitespace?: boolean;
}

function lines(text: string): string[] {
    const result: string[] = [];
    let start = 0;
    for (let i = 0; i < text.length; i++) {
        const c = text.charCodeAt(i);
        if (c !== 10 && c !== 13) continue;
        if (c === 13 && text.charCodeAt(i + 1) === 10) i++;
        result.push(text.slice(start, i + 1));
        start = i + 1;
    }
    if (start < text.length) result.push(text.slice(start));
    return result;
}

function normalize(line: string) {
    return line.trim().replace(/\s+/gu, ' ');
}

// The i-th diagonal at distance d has i deletions and d - i insertions.
// Keep the furthest x reached there. The same choice recovers the path backwards.
function insertion(previous: Int32Array, i: number) {
    return i === 0 || (i < previous.length && previous[i - 1] < previous[i]);
}

function backtrack(trace: Int32Array[], x: number, y: number, left: number, right: number) {
    const reversed: LineChange[] = [];
    for (let d = trace.length; d > 0; d--) {
        const previous = trace[d - 1];
        const i = (d + x - y) / 2;
        const add = insertion(previous, i);
        x = previous[add ? i : i - 1];
        y = x - (2 * (add ? i : i - 1) - (d - 1));
        reversed.push({ beforeStart: left + x, afterStart: right + y, removed: add ? 0 : 1, added: add ? 1 : 0 });
    }
    return reversed.reverse();
}

/** Find lines occurring just once on both sides, then a longest ordered subsequence
 * of those pairs. This also keeps large unrelated regions separate on a rewrite. */
function anchors(a: string[], b: string[], left: number, right: number, endA: number, endB: number) {
    function unique(file: string[], start: number, end: number) {
        const map = new Map<string, number>();
        for (let i = start; i < end; i++) map.set(file[i], map.has(file[i]) ? -1 : i);
        return map;
    }
    const before = unique(a, left, endA);
    const after = unique(b, right, endB);
    type Pair = { x: number; y: number; prev?: Pair };
    const tails: Pair[] = [];
    for (const [line, x] of before) {
        if (x < 0) continue;
        const y = after.get(line);
        if (y === undefined || y < 0) continue;
        let lo = 0, hi = tails.length;
        while (lo < hi) {
            const mid = (lo + hi) >>> 1;
            if (tails[mid].y < y) lo = mid + 1;
            else hi = mid;
        }
        tails[lo] = { x, y, prev: tails[lo - 1] };
    }
    const result: Pair[] = [];
    for (let pair: Pair | undefined = tails.at(-1); pair; pair = pair.prev) result.push(pair);
    return result.reverse();
}

/** Compare lines without allocating a row object for every matching line. */
export function compareText(original: string, updated: string, options: CompareOptions = {}): TextDiff {
    const before = lines(original);
    const after = original === updated ? before : lines(updated);
    const a = options.ignoreWhitespace ? before.map(normalize) : before;
    const b = options.ignoreWhitespace ? after.map(normalize) : after;
    const changes: LineChange[] = [];
    let removed = 0, added = 0, coarse = false;
    // Bound trace storage independently of file length and share the search budget
    // across all gaps. One anchoring pass is enough even on pathological inputs.
    let budget = 2_000_000;
    function append(change: LineChange) {
        removed += change.removed;
        added += change.added;
        const last = changes.at(-1);
        if (last && last.beforeStart + last.removed === change.beforeStart && last.afterStart + last.added === change.afterStart) {
            changes[changes.length - 1] = { ...last, removed: last.removed + change.removed, added: last.added + change.added };
        } else changes.push(change);
    }
    function search(left: number, right: number, width: number, height: number) {
        if (Math.abs(width - height) > 256) return false;
        // Common prefix already consumed by compareRange.
        const trace = [new Int32Array(1)];
        for (let d = 1; d <= Math.min(256, width + height); d++) {
            const previous = trace[d - 1];
            const next = new Int32Array(d + 1);
            for (let i = 0; i <= d; i++) {
                if (--budget < 0) return false;
                let x = insertion(previous, i) ? previous[i] : previous[i - 1] + 1;
                let y = x + d - 2 * i;
                while (x < width && y < height && a[left + x] === b[right + y]) {
                    if (--budget < 0) return false;
                    x++;
                    y++;
                }
                if (x === width && y === height) {
                    for (const step of backtrack(trace, width, height, left, right)) append(step);
                    return true;
                }
                next[i] = x;
            }
            trace.push(next);
        }
        return false;
    }
    function compareRange(left: number, right: number, endA: number, endB: number, canAnchor: boolean) {
        while (left < endA && right < endB && a[left] === b[right]) { left++; right++; }
        while (left < endA && right < endB && a[endA - 1] === b[endB - 1]) { endA--; endB--; }
        if (left === endA && right === endB) return;
        if (left < endA && right < endB) {
            if (budget > 0 && search(left, right, endA - left, endB - right)) return;
            coarse = true;
            if (canAnchor) {
                const matches = anchors(a, b, left, right, endA, endB);
                for (const { x, y } of matches) {
                    compareRange(left, right, x, y, false);
                    left = x + 1;
                    right = y + 1;
                }
                if (matches.length) {
                    compareRange(left, right, endA, endB, false);
                    return;
                }
            }
        }
        append({ beforeStart: left, afterStart: right, removed: endA - left, added: endB - right });
    }
    if (before !== after) compareRange(0, 0, a.length, b.length, true);
    return { before, after, changes, removed, added, coarse };
}
