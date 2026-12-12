// pdx-image-editor's pure pieces (#1713): the crop held to a ratio, each tool's step, the view's
// arithmetic and the history keys. No DOM beyond a KeyboardEvent.
import { describe, it, expect } from 'vitest';
import { emptyEdits, type ImageEdits } from '../../src/image-editor/image-editor-edits';
import { aspectRect, clipRect, effectiveCrop, parseAspect, roundCrop } from '../../src/image-editor/image-editor-crop';
import { adjustCleared, adjusted, aspected, resized, straightened, turned } from '../../src/image-editor/image-editor-steps';
import { clampPan, fitScale, layoutView, panAbout, scaleOf, toZoom, MAX_ZOOM } from '../../src/image-editor/image-editor-viewport';
import { historyKey } from '../../src/image-editor/image-editor-history';

const source = { width: 100, height: 50 };
const edits = (patch: Partial<ImageEdits>): ImageEdits => ({ ...emptyEdits(), ...patch });

describe('aspects', () => {
    it('reads w:h, the source\'s own ratio as the turn shows it, and nothing for free', () => {
        expect(parseAspect('16:9', source, 0)).toBeCloseTo(16 / 9);
        expect(parseAspect('original', source, 0)).toBe(2);
        expect(parseAspect('original', source, 90)).toBe(0.5);
        expect(parseAspect('free', source, 0)).toBeNull();
        expect(parseAspect('wide', source, 0)).toBeNull();
        expect(parseAspect('0:1', source, 0)).toBeNull();
    });

    it('the largest rect of a ratio is centred in what holds it', () => {
        expect(aspectRect({ x: 0, y: 0, width: 100, height: 50 }, 1)).toEqual({ x: 25, y: 0, width: 50, height: 50 });
        expect(aspectRect({ x: 0, y: 0, width: 100, height: 50 }, 4)).toEqual({ x: 0, y: 12.5, width: 100, height: 25 });
    });

    it('a locked ratio fits the crop without writing it; a crop of that ratio is left alone', () => {
        expect(effectiveCrop(source, emptyEdits(), 1)).toEqual({ x: 25, y: 0, width: 50, height: 50 });
        const square = { x: 0, y: 0, width: 40, height: 40 };
        expect(effectiveCrop(source, edits({ crop: square }), 1)).toBe(square);
        expect(effectiveCrop(source, emptyEdits(), null)).toBeNull();
        // Turned a quarter, a 1:2 output is a 2:1 crop of the frame: the whole image.
        expect(effectiveCrop(source, edits({ rotation: 90 }), 0.5)).toBeNull();
    });

    it('a straightened image with no crop is cropped to what it still covers', () => {
        const crop = effectiveCrop(source, edits({ straighten: 10 }), null)!;
        expect(crop.width).toBeLessThan(100);
        expect(crop.width / crop.height).toBeCloseTo(2);
    });
});

describe('crops', () => {
    it('are whole pixels inside the source when not straightened, and as given when they are', () => {
        expect(roundCrop({ x: 10.4, y: -0.3, width: 95.6, height: 20.5 }, source, 0)).toEqual({ x: 10, y: 0, width: 90, height: 21 });
        const r = { x: 10.4, y: 3.3, width: 20.1, height: 9.9 };
        expect(roundCrop(r, source, 5)).toBe(r);
    });

    it('are cut to a limit, or gone when nothing of them is inside', () => {
        expect(clipRect({ x: -10, y: 10, width: 50, height: 50 }, { x: 0, y: 0, width: 100, height: 50 })).toEqual({ x: 0, y: 10, width: 40, height: 40 });
        expect(clipRect({ x: 200, y: 0, width: 5, height: 5 }, { x: 0, y: 0, width: 100, height: 50 })).toBeNull();
    });
});

describe('steps', () => {
    it('a quarter turn goes round, and turns the resize with it', () => {
        expect(turned(edits({ rotation: 270 }), 90).rotation).toBe(0);
        expect(turned(emptyEdits(), -90).rotation).toBe(270);
        expect(turned(edits({ resize: { width: 40, height: 20 } }), 90).resize).toEqual({ width: 20, height: 40 });
    });

    it('a straighten cuts the crop to what the turned image still covers', () => {
        const next = straightened(edits({ crop: { x: 0, y: 0, width: 100, height: 50 } }), source, 20);
        expect(next.straighten).toBe(20);
        expect(next.crop!.x).toBeGreaterThan(0);
        expect(next.crop!.width).toBeLessThan(100);
    });

    it('a preset sets the largest crop of its ratio and drops the resize; free sets none', () => {
        const next = aspected(edits({ resize: { width: 10, height: 10 } }), source, '1:1')!;
        expect(next.crop).toEqual({ x: 25, y: 0, width: 50, height: 50 });
        expect(next.resize).toBeNull();
        expect(aspected(emptyEdits(), source, 'free')).toBeNull();
    });

    it('a width typed with the ratio kept sets the height; the crop\'s own size is no resize', () => {
        expect(resized(emptyEdits(), emptyEdits(), source, 'width', 40, true)!.resize).toEqual({ width: 40, height: 20 });
        expect(resized(emptyEdits(), emptyEdits(), source, 'height', 30, false)!.resize).toEqual({ width: 100, height: 30 });
        expect(resized(emptyEdits(), emptyEdits(), source, 'width', 100, true)!.resize).toBeNull();
        expect(resized(emptyEdits(), emptyEdits(), source, 'width', 0, true)).toBeNull();
    });

    it('an adjustment set to 0 drops its key, and one that changes nothing is no step (#1857)', () => {
        expect(adjusted(emptyEdits(), 'brightness', 20)!.adjust).toEqual({ brightness: 20 });
        expect(adjusted(edits({ adjust: { brightness: 20, hue: 5 } }), 'brightness', 0)!.adjust).toEqual({ hue: 5 });
        expect(adjusted(edits({ adjust: { brightness: 20 } }), 'brightness', 20)).toBeNull();
        expect(adjusted(emptyEdits(), 'blur', 0)).toBeNull();
    });

    it('clearing one adjustment or all of them; nothing to clear is no step (#1857)', () => {
        const e = edits({ adjust: { contrast: -10, gamma: 30 }, filter: 'mono' });
        expect(adjustCleared(e, 'gamma')!.adjust).toEqual({ contrast: -10 });
        expect(adjustCleared(e, null)).toEqual({ ...e, adjust: {} });
        expect(adjustCleared(emptyEdits(), null)).toBeNull();
        expect(adjustCleared(e, 'hue')).toBeNull();
    });
});

describe('the view', () => {
    const box = { width: 432, height: 232 };

    it('fits the image inside the stage less the margin, and reads a zoom attribute', () => {
        expect(fitScale(source, box)).toBe(4);
        expect(toZoom('fit')).toBe('fit');
        expect(toZoom('1.5')).toBe(1.5);
        expect(toZoom('nonsense')).toBe('fit');
        expect(toZoom(0.001)).toBe(0.05);
    });

    it('a zoom stops at MAX_ZOOM, or at four times the fit of an image fitted above it', () => {
        expect(scaleOf(100, { width: 4000, height: 2000 }, box)).toBe(MAX_ZOOM);
        expect(scaleOf(100, source, box)).toBe(16);
        const tiny = { width: 10, height: 5 };
        expect(fitScale(tiny, box)).toBe(40);
        expect(scaleOf(100, tiny, box)).toBe(100);
        expect(scaleOf(1000, tiny, box)).toBe(160);
    });

    it('a zoom about a point keeps that point of the image under it', () => {
        const at = { x: 300, y: 50 };
        const before = layoutView(source, box, 1, { x: 0, y: 0 });
        const pan = panAbout(source, box, 1, 3, { x: 0, y: 0 }, at);
        const after = layoutView(source, box, 3, pan);
        expect((at.x - after.x) / 3).toBeCloseTo((at.x - before.x) / 1);
        expect((at.y - after.y) / 3).toBeCloseTo((at.y - before.y) / 1);
    });

    it('an image smaller than the stage stays centred; a larger one stops at its edge', () => {
        expect(clampPan(source, box, 1, { x: 50, y: -20 })).toEqual({ x: 0, y: 0 });
        const big = clampPan(source, box, 10, { x: 10_000, y: 0 });
        expect(big.x).toBe((1000 - 432) / 2 + 16);
    });
});

describe('history keys', () => {
    const k = (key: string, init: KeyboardEventInit = {}) => historyKey(new KeyboardEvent('keydown', { key, ...init }));

    it('Ctrl+Z undoes, Ctrl+Y and Ctrl+Shift+Z redo, Ctrl+S saves; a bare key is none', () => {
        expect(k('z', { ctrlKey: true })).toBe('undo');
        expect(k('y', { ctrlKey: true })).toBe('redo');
        expect(k('Z', { ctrlKey: true, shiftKey: true })).toBe('redo');
        expect(k('s', { metaKey: true })).toBe('save');
        expect(k('z')).toBeNull();
    });
});
