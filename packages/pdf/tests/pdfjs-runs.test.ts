// pdf.js text items as runs of the contract: the geometry alone, on matrices written by hand. The same
// conversion over a real document is the conformance suite's "text runs" test.
import { describe, it, expect } from 'vitest';
import { pdfjsRun, type PdfjsTextItem } from '../src/pdfjs-runs';

// The viewport of a 595 × 842 pt page at scale 1, rotation 0: y flipped, origin moved to the top left.
const PAGE = [1, 0, 0, -1, 0, 842];
// The same page turned 90° clockwise, as pdf.js builds it: 842 wide, 595 high.
const TURNED = [0, 1, 1, 0, 0, 0];

const item = (over: Partial<PdfjsTextItem>): PdfjsTextItem => ({
    str: 'Hello', transform: [24, 0, 0, 24, 72, 746], width: 60, height: 24, fontName: 'f1', hasEOL: false, ...over,
});

describe('pdfjsRun', () => {
    it('a horizontal run: its box starts at the baseline origin, its top raised by the font\'s ascent', () => {
        const r = pdfjsRun(item({}), { ascent: 0.75, descent: -0.25, vertical: false }, PAGE);
        expect(r).toEqual({ text: 'Hello', x: 72, y: 96 - 18, width: 60, fontSize: 24, angle: 0, endOfLine: false });
    });

    it('without an ascent, the descent gives it, and without either 0.8 of the size, as pdf.js does', () => {
        expect(pdfjsRun(item({}), { ascent: 0, descent: -0.25, vertical: false }, PAGE).y).toBeCloseTo(96 - 18);
        expect(pdfjsRun(item({}), undefined, PAGE).y).toBeCloseTo(96 - 19.2);
    });

    it('on a page turned 90°, the run reads downwards and its box is moved along its normal', () => {
        const r = pdfjsRun(item({}), { ascent: 0.75, descent: -0.25, vertical: false }, TURNED);
        expect(r.angle).toBeCloseTo(90);
        expect(r.fontSize).toBeCloseTo(24);
        // The baseline origin (72, 746) maps to (746, 72); the box's corner sits 18 pt off it, across the line.
        expect(r.x).toBeCloseTo(746 + 18);
        expect(r.y).toBeCloseTo(72);
    });

    it('vertical text turns a quarter more, and its length is the item\'s height', () => {
        const r = pdfjsRun(item({ width: 5, height: 70 }), { ascent: 0.75, descent: -0.25, vertical: true }, PAGE);
        expect(r.angle).toBeCloseTo(90);
        expect(r.width).toBe(70);
    });

    it('carries the end of a line', () => {
        expect(pdfjsRun(item({ hasEOL: true }), undefined, PAGE).endOfLine).toBe(true);
    });
});
