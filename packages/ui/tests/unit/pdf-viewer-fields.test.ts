// pdx-pdf-viewer's signature fields (#1714): a field's rect between PDF points and the page box on
// screen, at every zoom and turn, and the order a signer is taken through them.
import { describe, it, expect } from 'vitest';
import { fieldToScreen, screenToField, signingOrder, newFieldRect, type PdfField } from '../../src/pdf-viewer/pdf-viewer-fields';
import type { PdfRotation } from '../../src/shared/pdf-engine';

const PAGE = { width: 612, height: 792 };
const RECT = { x: 72, y: 600, width: 180, height: 48 };

describe('a field between PDF points and the screen', () => {
    it('goes to the screen and back within 0.5 pt at three zoom levels and every turn', () => {
        for (const scale of [0.5, 1, 1.75]) {
            for (const rotation of [0, 90, 180, 270] as PdfRotation[]) {
                const back = screenToField(fieldToScreen(RECT, PAGE, scale, rotation), PAGE, scale, rotation);
                for (const k of ['x', 'y', 'width', 'height'] as const) {
                    expect(Math.abs(back[k] - RECT[k]), `${k} at ${scale}× turned ${rotation}`).toBeLessThanOrEqual(0.5);
                }
            }
        }
    });

    it('lies where the page puts it: unturned it is the rect scaled', () => {
        expect(fieldToScreen(RECT, PAGE, 2, 0)).toEqual({ x: 144, y: 1200, width: 360, height: 96 });
    });

    it('turned a quarter clockwise, the page\'s left edge is the top and its bottom the left', () => {
        // The rect is 72 pt from the left: 72 px from the top. Its bottom is 144 pt above the page's
        // bottom (792 - 648): 144 px from the left. Width and height trade places.
        expect(fieldToScreen(RECT, PAGE, 1, 90)).toEqual({ x: 144, y: 72, width: 48, height: 180 });
    });

    it('turned half, the corners trade places', () => {
        expect(fieldToScreen(RECT, PAGE, 1, 180)).toEqual({ x: 612 - 252, y: 792 - 648, width: 180, height: 48 });
    });

    it('turned three quarters, the page\'s top is the left and its right edge the top', () => {
        expect(fieldToScreen(RECT, PAGE, 1, 270)).toEqual({ x: 600, y: 612 - 252, width: 48, height: 180 });
    });
});

describe('the order a signer is taken through the fields', () => {
    const field = (id: string, page: number, y: number, x: number, required: boolean): PdfField =>
        ({ id, page, rect: { x, y, width: 100, height: 30 }, kind: 'signature', required });

    it('visits the required fields first, then the others, each in reading order', () => {
        const fields = [
            field('optional-p1', 1, 100, 50, false),
            field('required-p2', 2, 50, 50, true),
            field('required-p1-low', 1, 500, 50, true),
            field('required-p1-high', 1, 100, 300, true),
            field('required-p1-high-left', 1, 100, 40, true),
        ];
        expect(signingOrder(fields).map((f) => f.id)).toEqual([
            'required-p1-high-left', 'required-p1-high', 'required-p1-low', 'required-p2', 'optional-p1',
        ]);
    });
});

describe('a new field', () => {
    it('has the size of its kind, in the middle of the page, inside it', () => {
        const r = newFieldRect('signature', PAGE);
        expect(r.x + r.width / 2).toBeCloseTo(PAGE.width / 2);
        expect(r.y + r.height / 2).toBeCloseTo(PAGE.height / 2);
        expect(newFieldRect('initials', PAGE).width).toBeLessThan(r.width);
    });

    it('fits a page smaller than its kind', () => {
        const small = { width: 100, height: 20 };
        const r = newFieldRect('signature', small);
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.y).toBeGreaterThanOrEqual(0);
        expect(r.x + r.width).toBeLessThanOrEqual(small.width);
        expect(r.y + r.height).toBeLessThanOrEqual(small.height);
    });
});
