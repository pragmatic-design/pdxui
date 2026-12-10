import type { PdfMatch } from './engine.js';

/**
 * Folds `text` for matching — lower case, accents dropped — and keeps, for each folded character,
 * the offset of the character it came from, so a match found in the folded text points into the
 * original one.
 */
export function foldText(text: string): { folded: string; origin: number[] } {
    let folded = '';
    const origin: number[] = [];
    for (let i = 0; i < text.length; i++) {
        // NFKD splits off diacritics as combining marks ("è" → "e" + U+0300), dropped here, and opens
        // the compatibility forms a PDF's text is full of: the "ﬁ" ligature becomes "fi".
        const f = text[i].normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
        for (const ch of f) {
            folded += ch;
            origin.push(i);
        }
    }
    return { folded, origin };
}

/** Every occurrence of `query` in `text`, case and accents ignored, as offsets into `text`. */
export function findInText(text: string, query: string, page: number): PdfMatch[] {
    const q = foldText(query).folded;
    if (q.trim() === '') return [];
    const { folded, origin } = foldText(text);
    const out: PdfMatch[] = [];
    for (let at = folded.indexOf(q); at !== -1; at = folded.indexOf(q, at + q.length)) {
        const start = origin[at];
        const end = origin[at + q.length - 1] + 1;
        out.push({ page, index: start, length: end - start });
    }
    return out;
}

/** Searches page after page through `text(n)`: the search of any engine that can read text. */
export async function searchPages(pageCount: number, text: (n: number) => Promise<string>, query: string): Promise<PdfMatch[]> {
    const out: PdfMatch[] = [];
    for (let n = 1; n <= pageCount; n++) out.push(...findInText(await text(n), query, n));
    return out;
}
