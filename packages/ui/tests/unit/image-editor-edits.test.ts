// The edits model of pdx-image-editor (#1852): a public, serializable contract, versioned from the
// start, and the guard that checks an `edits` value set from outside.

import { describe, it, expect } from 'vitest';
import { emptyEdits, isImageEdits } from '../../src/image-editor/image-editor-edits';

describe('the edits contract', () => {
    it('an empty edit survives JSON and passes the guard', () => {
        const edits = emptyEdits();
        const back = JSON.parse(JSON.stringify(edits));
        expect(back).toEqual(edits);
        expect(isImageEdits(back)).toBe(true);
    });

    it('each empty edit is a new object, so one editor cannot change another\'s', () => {
        const a = emptyEdits();
        a.adjust.brightness = 10;
        expect(emptyEdits().adjust).toEqual({});
    });

    it('refuses a version it does not know', () => {
        expect(isImageEdits({ ...emptyEdits(), version: 2 })).toBe(false);
    });

    it('refuses a crop with a negative width', () => {
        expect(isImageEdits({ ...emptyEdits(), crop: { x: 0, y: 0, width: -1, height: 10 } })).toBe(false);
    });

    it('refuses an adjustment out of its range, and one it does not know', () => {
        expect(isImageEdits({ ...emptyEdits(), adjust: { brightness: 101 } })).toBe(false);
        expect(isImageEdits({ ...emptyEdits(), adjust: { hue: -181 } })).toBe(false);
        expect(isImageEdits({ ...emptyEdits(), adjust: { blur: -1 } })).toBe(false);
        expect(isImageEdits({ ...emptyEdits(), adjust: { glow: 10 } })).toBe(false);
        expect(isImageEdits({ ...emptyEdits(), adjust: { hue: 180, blur: 100, gamma: -100 } })).toBe(true);
    });

    it('refuses a number that is not finite, a rotation off the quarter turns, and a straighten past 45°', () => {
        expect(isImageEdits({ ...emptyEdits(), straighten: Number.NaN })).toBe(false);
        expect(isImageEdits({ ...emptyEdits(), straighten: 46 })).toBe(false);
        expect(isImageEdits({ ...emptyEdits(), rotation: 45 })).toBe(false);
        expect(isImageEdits({ ...emptyEdits(), resize: { width: Infinity, height: 10 } })).toBe(false);
    });

    it('checks every annotation by its kind, and refuses a kind it does not know', () => {
        const ok = {
            ...emptyEdits(),
            annotations: [
                { id: 'a', kind: 'rect', x: 1, y: 2, width: 3, height: 4, rotation: 0, stroke: '#000', strokeWidth: 2, fill: null },
                { id: 'b', kind: 'arrow', x1: 0, y1: 0, x2: 10, y2: 10, stroke: 'red', strokeWidth: 3 },
                { id: 'c', kind: 'pen', points: [0, 0, 1, 1, 2, 3], stroke: 'red', strokeWidth: 1 },
                { id: 'd', kind: 'text', x: 0, y: 0, width: 50, height: 20, rotation: 0, text: 'Hi', color: '#111', fontSize: 14, fontFamily: 'serif', bold: true },
                { id: 'e', kind: 'image', x: 0, y: 0, width: 10, height: 10, rotation: 0, src: 'data:image/png;base64,AA==', opacity: 0.5 },
            ],
            redactions: [{ id: 'r', x: 0, y: 0, width: 5, height: 5, mode: 'pixelate' }],
        };
        expect(isImageEdits(ok)).toBe(true);
        expect(isImageEdits({ ...ok, annotations: [{ id: 'x', kind: 'star', x: 0, y: 0 }] })).toBe(false);
        expect(isImageEdits({ ...ok, annotations: [{ id: 'c', kind: 'pen', points: [0, 0, 1], stroke: 'red', strokeWidth: 1 }] }))
            .toBe(false);
        expect(isImageEdits({ ...ok, annotations: [{ ...ok.annotations[4], opacity: 2 }] })).toBe(false);
        expect(isImageEdits({ ...ok, redactions: [{ id: 'r', x: 0, y: 0, width: 5, height: 5, mode: 'blur' }] })).toBe(false);
    });

    it('refuses what is not an edit at all', () => {
        expect(isImageEdits(null)).toBe(false);
        expect(isImageEdits('edits')).toBe(false);
        expect(isImageEdits({ version: 1 })).toBe(false);
    });
});
