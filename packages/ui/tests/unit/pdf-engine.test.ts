// The PDF engine contract's own functions (#1714): a page's text joined from its runs, and the search
// the viewer runs over it when the engine has none. They work on data, so they are tested on data; an
// engine over a real document is packages/pdf's conformance suite.
import { describe, it, expect } from 'vitest';
import {
    findPdfText, foldPdfText, pdfPageText, searchPdf, type PdfDocument, type PdfMatch, type PdfTextRun,
} from '../../src/shared/pdf-engine';

const run = (text: string, endOfLine = false): PdfTextRun => ({ text, x: 0, y: 0, width: 10, fontSize: 10, angle: 0, endOfLine });

/** A document of the given pages' runs, with or without a search of its own. */
function doc(pages: PdfTextRun[][], search?: (q: string) => Promise<PdfMatch[]>): PdfDocument {
    return {
        pageCount: pages.length,
        pageSize: async () => ({ width: 100, height: 100 }),
        render: async () => undefined,
        textRuns: async (n) => pages[n - 1],
        ...(search ? { search } : {}),
        destroy: async () => undefined,
    };
}

describe('pdfPageText', () => {
    it('joins the runs, with a line break after a run that ends a line', () => {
        expect(pdfPageText([run('Dear'), run(' Ada,', true), run('thanks')])).toBe('Dear Ada,\nthanks');
    });
});

describe('foldPdfText', () => {
    it('lowers case and drops accents', () => {
        expect(foldPdfText('Déjà VU').folded).toBe('deja vu');
    });

    it('keeps, for each folded character, where it came from', () => {
        // "ﬁ" (one character) folds to "fi" (two): both point back at it.
        const { folded, origin } = foldPdfText('aﬁb');
        expect(folded).toBe('afib');
        expect(origin).toEqual([0, 1, 1, 2]);
    });
});

describe('findPdfText', () => {
    it('finds every occurrence, case and accents ignored, as offsets into the original text', () => {
        const text = 'Café, cafe and CAFÉ';
        const matches = findPdfText(text, 'cafe', 2);
        expect(matches.map((m) => text.slice(m.index, m.index + m.length))).toEqual(['Café', 'cafe', 'CAFÉ']);
        expect(matches.every((m) => m.page === 2)).toBe(true);
    });

    it('does not count overlapping occurrences twice', () => {
        expect(findPdfText('aaaa', 'aa', 1).map((m) => m.index)).toEqual([0, 2]);
    });

    it('a match on a folded ligature covers the whole original character', () => {
        expect(findPdfText('the ﬁle', 'file', 1)).toEqual([{ page: 1, index: 4, length: 3 }]);
    });

    it('an empty or blank query finds nothing, rather than every position', () => {
        expect(findPdfText('text', '', 1)).toEqual([]);
        expect(findPdfText('a b', '  ', 1)).toEqual([]);
    });
});

describe('searchPdf', () => {
    it('without a search of the engine\'s own, reads every page\'s runs in order and reports each match on its page', async () => {
        const read: number[] = [];
        const d = doc([[run('nothing')], [run('one here')], [run('here and here')]]);
        const runs = d.textRuns!;
        d.textRuns = (n) => { read.push(n); return runs(n); };
        expect(await searchPdf(d, 'here')).toEqual([
            { page: 2, index: 4, length: 4 },
            { page: 3, index: 0, length: 4 },
            { page: 3, index: 9, length: 4 },
        ]);
        expect(read).toEqual([1, 2, 3]);
    });

    it('uses the engine\'s own search when it has one', async () => {
        const own: PdfMatch[] = [{ page: 1, index: 0, length: 3 }];
        expect(await searchPdf(doc([[run('xyz')]], async () => own), 'q')).toBe(own);
    });

    it('a document that reads no text finds nothing', async () => {
        const d = doc([[run('here')]]);
        delete d.textRuns;
        expect(await searchPdf(d, 'here')).toEqual([]);
    });
});
