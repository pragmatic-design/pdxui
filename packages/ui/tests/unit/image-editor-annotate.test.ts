// pdx-image-editor's annotate tool (#1858) in happy-dom, without pixels: the panel's properties follow
// the kind selected, every item is named and described, Add makes and focuses an item; and the pure
// steps and geometry under them. What is drawn and exported is measured in Chromium, in
// packages/responsive/tests/integration/ui-components/image-editor-annotate.spec.ts.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/image-editor/pdx-image-editor.pdx';
import type { ImageAnnotation, ImageEdits, ImageLineAnnotation } from '../../src/image-editor/image-editor-edits';
import { emptyEdits } from '../../src/image-editor/image-editor-edits';
import { duplicatedAnnotation, reorderedAnnotation, withAngle } from '../../src/image-editor/image-editor-annotation-steps';
import { annotationAngle } from '../../src/image-editor/image-editor-edits';
import { annotationBox, annotationFromBox, HIT_HEIGHT } from '../../src/image-editor/image-editor-annotation-geometry';
import type { Transform } from '../../src/image-editor/image-editor-geometry';

type Editor = HTMLElement & { edits: ImageEdits; tool: string; src: unknown };

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const settle = async () => { await tick(10); await frame(); await frame(); await tick(10); };

beforeEach(() => {
    vi.stubGlobal('createImageBitmap', async () => ({ width: 100, height: 50, close() {} }));
    vi.stubGlobal('ResizeObserver', class {
        constructor(private readonly cb: ResizeObserverCallback) {}
        observe() { queueMicrotask(() => this.cb([], this as unknown as ResizeObserver)); }
        disconnect() {}
        unobserve() {}
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400);
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

const rect: ImageAnnotation = { id: 'r', kind: 'rect', x: 10, y: 10, width: 20, height: 10, rotation: 0, stroke: '#ff0000', strokeWidth: 2, fill: null };
const pen: ImageAnnotation = { id: 'p', kind: 'pen', points: [60, 10, 70, 20, 80, 15], stroke: '#ff0000', strokeWidth: 2 };

async function annotating(annotations: ImageAnnotation[] = []): Promise<Editor> {
    const el = document.createElement('pdx-image-editor') as Editor;
    el.src = new Blob([new Uint8Array(4)], { type: 'image/png' });
    document.body.appendChild(el);
    await settle();
    el.edits = { ...emptyEdits(), annotations };
    el.tool = 'annotate';
    await settle();
    // The tool's items are a chunk loaded when it opens: its layer over the image says it has.
    await vi.waitFor(() => expect(el.querySelector('.pdx-image-editor-annotations')).not.toBeNull(), { timeout: 5000 });
    return el;
}

const part = (el: Element, name: string) => el.querySelector(`[data-part="${name}"]`) as HTMLElement | null;
const item = (el: Element, id: string) => el.querySelector(`[data-part="annotation"][data-id="${id}"]`) as HTMLElement;
const key = (target: Element, k: string) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k, bubbles: true, cancelable: true }));

/** Select an item from the keyboard: the focus, then a move to the right. */
async function select(el: Editor, id: string): Promise<void> {
    item(el, id).focus();
    key(item(el, id), 'ArrowRight');
    await settle();
}

describe('pdx-image-editor: the annotate tool', () => {
    it('offers the angle field for a rectangle and not for a pen', async () => {
        const el = await annotating([rect, pen]);
        await select(el, 'r');
        expect(part(el, 'annotateAngle')).not.toBeNull();
        expect(part(el, 'annotateStrokeWidth')).not.toBeNull();
        expect(part(el, 'annotateFillToggle')).not.toBeNull();
        await select(el, 'p');
        expect(part(el, 'annotateAngle')).toBeNull();
        expect(part(el, 'annotateStrokeWidth')).not.toBeNull();
        expect(part(el, 'annotateFillToggle')).toBeNull();
    });

    it('names and describes every item, and calls it an annotation', async () => {
        const el = await annotating([rect, pen, { id: 't', kind: 'text', x: 5, y: 30, width: 20, height: 10, rotation: 0, text: 'Hi', color: '#000', fontSize: 8, fontFamily: 'sans-serif', bold: false }]);
        const items = [...el.querySelectorAll<HTMLElement>('[data-part="annotation"]')];
        expect(items.map((i) => i.dataset.id)).toEqual(['r', 'p', 't']);
        for (const i of items) {
            expect(i.getAttribute('aria-roledescription')).toBe('annotation');
            expect(i.getAttribute('role')).toBe('img');
            expect(i.tabIndex).toBe(0);
            const described = (i.getAttribute('aria-describedby') ?? '').split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '');
            expect(described.some((text) => /pixels, from/.test(text))).toBe(true);
        }
        expect(items.map((i) => i.getAttribute('aria-label'))).toEqual(['Rectangle', 'Pen', 'Text: Hi']);
    });

    it('Add makes an annotation of the kind chosen, as one step, and focuses it', async () => {
        const el = await annotating();
        const changes: unknown[] = [];
        el.addEventListener('edits-change', (e) => changes.push((e as CustomEvent).detail));
        (el.querySelector('[data-part="annotateKind"][data-kind="ellipse"]') as HTMLButtonElement).click();
        await settle();
        part(el, 'annotateAdd')!.click();
        await settle();
        expect(el.edits.annotations.map((a) => a.kind)).toEqual(['ellipse']);
        expect(changes).toHaveLength(1);
        expect(document.activeElement).toBe(item(el, el.edits.annotations[0].id));
    });

    it('offers no Add for Select or the pen, which only a drag draws', async () => {
        const el = await annotating();
        expect(part(el, 'annotateAdd')).toBeNull();
        (el.querySelector('[data-part="annotateKind"][data-kind="pen"]') as HTMLButtonElement).click();
        await settle();
        expect(part(el, 'annotateAdd')).toBeNull();
    });
});

describe('the annotations as steps', () => {
    const e: ImageEdits = { ...emptyEdits(), annotations: [rect, pen] };

    it('brings forward and sends backward, and does nothing past an end', () => {
        expect(reorderedAnnotation(e, 'r', 1)!.annotations.map((a) => a.id)).toEqual(['p', 'r']);
        expect(reorderedAnnotation(e, 'r', -1)).toBeNull();
        expect(reorderedAnnotation(e, 'p', 1)).toBeNull();
    });

    it('duplicates 10 px down and right with an id of its own, just above the original', () => {
        const copy = duplicatedAnnotation(e, 'p')!;
        expect(copy.id).not.toBe('p');
        expect(copy.edits.annotations.map((a) => a.id)).toEqual(['r', 'p', copy.id]);
        expect((copy.edits.annotations[2] as typeof pen).points).toEqual([70, 20, 80, 30, 90, 25]);
    });

    it('turns a line about its middle and reads its angle back', () => {
        const line: ImageAnnotation = { id: 'l', kind: 'line', x1: 0, y1: 10, x2: 20, y2: 10, stroke: '#000', strokeWidth: 1 };
        const turned = withAngle(line, 90) as ImageLineAnnotation;
        expect(turned.x1).toBeCloseTo(10);
        expect(turned.x2).toBeCloseTo(10);
        expect(turned.y2 - turned.y1).toBeCloseTo(20);
        expect(annotationAngle(turned)).toBe(90);
    });
});

describe('an annotation as an item', () => {
    // A zoom of 4, panned by (100, 50), a quarter turn of a 100-pixel-wide frame: what the stage does.
    const t: Transform = [0, 4, -4, 0, 300, 50];

    it('gives a line a box as long as it, of the hit height, turned to its angle, and takes its ends back', () => {
        const line: ImageAnnotation = { id: 'l', kind: 'arrow', x1: 10, y1: 20, x2: 40, y2: 20, stroke: '#000', strokeWidth: 1 };
        const box = annotationBox(line, t);
        expect(box.width).toBeCloseTo(120);
        expect(box.height).toBe(HIT_HEIGHT);
        expect(box.rotation).toBe(90);
        expect(annotationFromBox(line, box, t)).toEqual(line);
        // A south handle dragged 24 px: the far edge stays, the centre moves 12 px along the turned
        // height's axis, (-1, 0) at 90°. The line stays on its own line.
        expect(annotationFromBox(line, { ...box, x: box.x - 12, y: box.y - 12, height: HIT_HEIGHT + 24 }, t)).toEqual(line);
    });

    it('takes a rectangle through the stage and back unchanged', () => {
        const turned = { ...rect, rotation: 30 } as ImageAnnotation;
        expect(annotationFromBox(turned, annotationBox(turned, t), t)).toEqual(turned);
    });

    it('carries a pen\'s points with its box', () => {
        const box = annotationBox(pen, [1, 0, 0, 1, 0, 0]);
        expect(box).toEqual({ x: 60, y: 10, width: 20, height: 10, rotation: 0 });
        const moved = annotationFromBox(pen, { ...box, x: 0, y: 0, width: 40 }, [1, 0, 0, 1, 0, 0]) as typeof pen;
        expect(moved.points).toEqual([0, 0, 20, 10, 40, 5]);
    });
});
