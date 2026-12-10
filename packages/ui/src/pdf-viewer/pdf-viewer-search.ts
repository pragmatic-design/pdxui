// pdx-pdf-viewer's search, the arithmetic of it: which match to start from, and the matches as each
// page's marks. Finding them is `searchPdf` (the contract's), drawing them the text layer's.
import type { PdfMatch } from '../shared/pdf-engine';
import type { PdfMark } from './pdf-viewer-text';

/** The matches grouped by page, the one at `current` (an index into `matches`) flagged. */
export function marksByPage(matches: readonly PdfMatch[], current: number): Map<number, PdfMark[]> {
    const out = new Map<number, PdfMark[]>();
    matches.forEach((m, i) => {
        const marks = out.get(m.page) ?? [];
        marks.push({ index: m.index, length: m.length, current: i === current });
        out.set(m.page, marks);
    });
    return out;
}

/**
 * Where a new search starts: its first match on the page shown or after it, as a reader expects from
 * where they are; the first of all when none follows. -1 without matches.
 */
export function firstMatchFrom(matches: readonly PdfMatch[], page: number): number {
    if (matches.length === 0) return -1;
    const at = matches.findIndex((m) => m.page >= page);
    return at === -1 ? 0 : at;
}

/** The match `step` away from `at`, wrapping round at either end. */
export function stepMatch(count: number, at: number, step: 1 | -1): number {
    if (count === 0) return -1;
    return (at + step + count) % count;
}
