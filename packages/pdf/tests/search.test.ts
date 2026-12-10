// The search every engine shares: it runs over the text an engine reads, so it is tested on text alone.
// The pdf.js adapter over a real document is engine.spec.ts.

import { describe, it, expect } from 'vitest';
import { findInText, foldText, searchPages } from '../src/index';

describe('foldText', () => {
    it('lowers case and drops accents, one folded character per original where it can', () => {
        expect(foldText('Déjà VU').folded).toBe('deja vu');
    });

    it('keeps, for each folded character, where it came from', () => {
        // "ﬁ" (one character) folds to "fi" (two): both point back at it.
        const { folded, origin } = foldText('aﬁb');
        expect(folded).toBe('afib');
        expect(origin).toEqual([0, 1, 1, 2]);
    });
});

describe('findInText', () => {
    it('finds every occurrence, case and accents ignored, as offsets into the original text', () => {
        const text = 'Café, cafe and CAFÉ';
        const matches = findInText(text, 'cafe', 2);
        expect(matches.map((m) => text.slice(m.index, m.index + m.length))).toEqual(['Café', 'cafe', 'CAFÉ']);
        expect(matches.every((m) => m.page === 2)).toBe(true);
    });

    it('does not count overlapping occurrences twice', () => {
        expect(findInText('aaaa', 'aa', 1).map((m) => m.index)).toEqual([0, 2]);
    });

    it('a match on a folded ligature covers the whole original character', () => {
        expect(findInText('the ﬁle', 'file', 1)).toEqual([{ page: 1, index: 4, length: 3 }]);
    });

    it('an empty or blank query finds nothing, rather than every position', () => {
        expect(findInText('text', '', 1)).toEqual([]);
        expect(findInText('a b', '  ', 1)).toEqual([]);
    });
});

describe('searchPages', () => {
    it('reads the pages in order and reports each match on its page', async () => {
        const pages = ['nothing', 'one here', 'here and here'];
        const read: number[] = [];
        const matches = await searchPages(3, async (n) => { read.push(n); return pages[n - 1]; }, 'here');
        expect(read).toEqual([1, 2, 3]);
        expect(matches).toEqual([
            { page: 2, index: 4, length: 4 },
            { page: 3, index: 0, length: 4 },
            { page: 3, index: 9, length: 4 },
        ]);
    });
});
