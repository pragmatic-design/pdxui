// pdx-pdf-viewer's text layer with a search's matches marked (#1714): the matches are offsets into the
// page's text as `pdfPageText` joins it, and the layer cuts each run where a match begins and ends.
// Where the marks land on the page is measured in a browser, in packages/pdf/tests/viewer.spec.ts.
import { describe, it, expect } from 'vitest';
import { drawTextLayer, markRuns } from '../../src/pdf-viewer/pdf-viewer-text';
import { findPdfText, pdfPageText, type PdfTextRun } from '../../src/shared/pdf-engine';

const run = (text: string, endOfLine = false): PdfTextRun => ({ text, x: 0, y: 0, width: 10, fontSize: 10, angle: 0, endOfLine });

describe('markRuns', () => {
    it('cuts a run around a match inside it', () => {
        expect(markRuns([run('the zephyr blows')], [{ index: 4, length: 6, current: false }])).toEqual([[
            { text: 'the ', mark: null }, { text: 'zephyr', mark: 'match' }, { text: ' blows', mark: null },
        ]]);
    });

    it('a match across two runs is marked in both, and the line break between them counts', () => {
        // "one two\nthree": "two\nth" is one match, offsets 4–10, the break at 7.
        const runs = [run('one two', true), run('three')];
        expect(pdfPageText(runs)).toBe('one two\nthree');
        expect(markRuns(runs, [{ index: 4, length: 6, current: true }])).toEqual([
            [{ text: 'one ', mark: null }, { text: 'two', mark: 'current' }],
            [{ text: 'th', mark: 'current' }, { text: 'ree', mark: null }],
        ]);
    });

    it('the offsets findPdfText gives, accents folded, land on the words', () => {
        const runs = [run('Café crème', true), run('et CAFÉ')];
        const marks = findPdfText(pdfPageText(runs), 'cafe', 1).map((m) => ({ ...m, current: false }));
        const marked = markRuns(runs, marks).flat().filter((p) => p.mark).map((p) => p.text);
        expect(marked).toEqual(['Café', 'CAFÉ']);
    });

    it('without marks a run is one plain piece', () => {
        expect(markRuns([run('plain')], [])).toEqual([[{ text: 'plain', mark: null }]]);
    });
});

describe('drawTextLayer with marks', () => {
    it('a match is a <mark> inside its run\'s span, the current one flagged; the text reads the same', () => {
        const layer = document.createElement('div');
        drawTextLayer(layer, [run('the zephyr blows', true), run('zephyr')], 1, [
            { index: 4, length: 6, current: false }, { index: 17, length: 6, current: true },
        ]);
        const marks = [...layer.querySelectorAll('mark')];
        expect(marks.map((m) => [m.textContent, m.hasAttribute('data-current')])).toEqual([['zephyr', false], ['zephyr', true]]);
        expect(marks.every((m) => m.parentElement!.tagName === 'SPAN')).toBe(true);
        expect([...layer.querySelectorAll('span')].map((s) => s.textContent)).toEqual(['the zephyr blows', 'zephyr']);
    });
});
