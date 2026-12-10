// pdx-pdf-viewer's arithmetic (#1714): the scale a zoom asks for, the steps, the rotations, which page
// is current, and the text layer's placement. Numbers in, numbers out; the drawing itself is measured
// in a browser (packages/pdf/tests/viewer.spec.ts).
import { describe, it, expect } from 'vitest';
import {
    clampZoom, pageAt, rotatedSize, scaleFor, stepZoom, toRotation, turn, zoomFromKey, zoomKey, MAX_ZOOM, MIN_ZOOM,
} from '../../src/pdf-viewer/pdf-viewer-zoom';
import { drawTextLayer, layerTransform } from '../../src/pdf-viewer/pdf-viewer-text';

const A4 = { width: 595, height: 842 };

describe('scaleFor', () => {
    it('fit-width fills the viewport\'s width less the inset on both sides', () => {
        expect(scaleFor('fit-width', A4, { width: 635, height: 400 }, 20)).toBeCloseTo(1);
    });

    it('fit-page is the smaller of the width\'s and the height\'s fit', () => {
        expect(scaleFor('fit-page', A4, { width: 1230, height: 862 }, 10)).toBeCloseTo(1);
        expect(scaleFor('fit-page', A4, { width: 615, height: 2000 }, 10)).toBeCloseTo(1);
    });

    it('a factor is used as it is, within the steps\' range', () => {
        expect(scaleFor(1.5, A4, { width: 10, height: 10 }, 0)).toBe(1.5);
        expect(scaleFor(9, A4, { width: 10, height: 10 }, 0)).toBe(MAX_ZOOM);
        expect(scaleFor('fit-width', A4, { width: 10, height: 10 }, 0)).toBe(MIN_ZOOM);
    });

    it('a rotated page fits by its turned sides', () => {
        expect(scaleFor('fit-width', rotatedSize(A4, 90), { width: 842, height: 100 }, 0)).toBeCloseTo(1);
    });
});

describe('the zoom steps', () => {
    it('step to the next step above or below, and stop at the ends', () => {
        expect(stepZoom(1, 1)).toBe(1.25);
        expect(stepZoom(1, -1)).toBe(0.75);
        expect(stepZoom(1.1, 1)).toBe(1.25);
        expect(stepZoom(1.1, -1)).toBe(1);
        expect(stepZoom(MAX_ZOOM, 1)).toBe(MAX_ZOOM);
        expect(stepZoom(MIN_ZOOM, -1)).toBe(MIN_ZOOM);
    });

    it('a fit a hair under a step counts as that step', () => {
        expect(stepZoom(0.99999, 1)).toBe(1.25);
    });

    it('a zoom goes to the select and back', () => {
        for (const z of ['fit-width', 'fit-page', 0.5, 2] as const) expect(zoomFromKey(zoomKey(z))).toBe(z);
        expect(zoomFromKey('nonsense')).toBe('fit-width');
        expect(zoomFromKey('-1')).toBe('fit-width');
        expect(clampZoom(Number.NaN)).toBe(1);
    });
});

describe('rotation', () => {
    it('turns by quarters both ways, and reads only multiples of 90', () => {
        expect(turn(0, 1)).toBe(90);
        expect(turn(270, 1)).toBe(0);
        expect(turn(0, -1)).toBe(270);
        expect(toRotation('450')).toBe(90);
        expect(toRotation(-90)).toBe(270);
        expect(toRotation(45)).toBe(0);
        expect(rotatedSize(A4, 270)).toEqual({ width: 842, height: 595 });
        expect(rotatedSize(A4, 180)).toEqual(A4);
    });
});

describe('pageAt', () => {
    it('is the page under a line a third of the way down the viewport', () => {
        const tops = [0, 1000, 2000];
        expect(pageAt(tops, 0, 900)).toBe(1);
        expect(pageAt(tops, 700, 900)).toBe(2);
        expect(pageAt(tops, 690, 900)).toBe(1);
        expect(pageAt(tops, 5000, 900)).toBe(3);
    });
});

describe('the text layer', () => {
    it('places each run at its points times the scale, and breaks after a run that ends a line', () => {
        const layer = document.createElement('div');
        drawTextLayer(layer, [
            { text: 'Dear', x: 72, y: 80, width: 40, fontSize: 12, angle: 0, endOfLine: false },
            { text: 'Ada', x: 120, y: 80, width: 30, fontSize: 12, angle: 0, endOfLine: true },
            { text: 'down', x: 10, y: 10, width: 30, fontSize: 10, angle: 90, endOfLine: false },
        ], 2);
        const spans = [...layer.querySelectorAll('span')];
        expect(spans.map((s) => s.textContent)).toEqual(['Dear', 'Ada', 'down']);
        expect([spans[0].style.left, spans[0].style.top, spans[0].style.fontSize]).toEqual(['144px', '160px', '24px']);
        expect(layer.children[2].tagName).toBe('BR');
        expect(spans[2].style.transform).toContain('rotate(90deg)');
    });

    it('drawing again replaces the runs drawn before', () => {
        const layer = document.createElement('div');
        drawTextLayer(layer, [{ text: 'one', x: 0, y: 0, width: 1, fontSize: 1, angle: 0, endOfLine: false }], 1);
        drawTextLayer(layer, [{ text: 'two', x: 0, y: 0, width: 1, fontSize: 1, angle: 0, endOfLine: false }], 1);
        expect(layer.textContent).toBe('two');
    });

    it('turns the layer about its top left, then back into the turned page\'s box', () => {
        expect(layerTransform(0, 100, 200)).toBe('');
        expect(layerTransform(90, 100, 200)).toBe('rotate(90deg) translateY(-200px)');
        expect(layerTransform(180, 100, 200)).toBe('rotate(180deg) translate(-100px, -200px)');
        expect(layerTransform(270, 100, 200)).toBe('rotate(270deg) translateX(-100px)');
    });
});
