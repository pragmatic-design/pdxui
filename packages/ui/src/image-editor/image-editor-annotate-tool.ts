// pdx-image-editor's annotate tool at work (#1858), loaded when the tool first opens: a shape drawn by a
// drag on the image, the panel's actions, a text typed, and the items over the canvas
// (image-editor-annotate.ts) whose gestures become steps. What the editor reads while the tool is
// closed, the annotator's state and what the preview draws, stays in image-editor-annotator.ts.

import type { ImageAnnotation, ImageEdits, ImageTextAnnotation } from './image-editor-edits';
import { applyTransform, invertTransform } from './image-editor-geometry';
import { textSize } from './image-editor-annotation-draw';
import { stageScale } from './image-editor-annotation-geometry';
import { createAnnotateLayer, editText } from './image-editor-annotate';
import {
    createAnnotation, createImageAnnotation, duplicatedAnnotation, removedAnnotations, reorderedAnnotation,
    replacedAnnotations, withAnnotation, withAngle, type AnnotationStyle, type Point,
} from './image-editor-annotation-steps';
import { kindKey, type AnnotateAction, type AnnotatorOptions, type AnnotatorState } from './image-editor-annotator';

/** A drag shorter than this, in stage pixels, is a click: it draws nothing. */
const MIN_DRAG = 3;

/** The tool open on `stage`: its items laid over the image, and what turns each gesture into a step. */
export function createAnnotateTool(s: AnnotatorState, o: AnnotatorOptions, stage: HTMLElement) {
    let stopTyping: (() => void) | null = null;
    /** An annotation just made: selected and focused once it is an item. */
    let focusNext: string | null = null;

    const selected = (list: readonly ImageAnnotation[]): ImageAnnotation | null => {
        const ids = s.selectedIds.peek();
        return ids.length === 1 ? list.find((a) => a.id === ids[0]) ?? null : null;
    };

    /** The theme's colour and font as they are now: a new annotation keeps them, whatever the theme becomes. */
    function style(): AnnotationStyle {
        const host = o.host();
        const probe = document.createElement('span');
        probe.style.color = 'var(--pdx-color-danger)';
        host.appendChild(probe);
        const stroke = getComputedStyle(probe).color;
        probe.remove();
        const size = o.source();
        return {
            stroke: stroke || getComputedStyle(host).color,
            fontFamily: getComputedStyle(host).fontFamily || 'sans-serif',
            fontSize: size ? Math.max(12, Math.round(Math.min(size.width, size.height) / 16)) : 16,
        };
    }

    /** The middle of the view in the edit frame, and a quarter of the view's shorter side there. */
    function viewCentre(): { at: Point; side: number } {
        const t = o.toStage();
        const [x, y] = applyTransform(invertTransform(t), stage.clientWidth / 2, stage.clientHeight / 2);
        return { at: { x, y }, side: Math.min(stage.clientWidth, stage.clientHeight) / 4 / stageScale(t) };
    }

    function made(next: ImageEdits, id: string, name: string): void {
        focusNext = id;
        o.step(next, name);
    }

    /** A text with its words, sized to them. */
    const worded = (a: ImageTextAnnotation, text: string): ImageTextAnnotation => ({ ...a, text, ...textSize({ ...a, text }) });

    /** Type into text `a`: a new one is added when it gets words, one that loses them is deleted. */
    function type(a: ImageTextAnnotation, isNew: boolean): void {
        if (isNew) s.draft.set(a); else s.editing.set(a.id);
        stopTyping = editText(stage, a, o.toStage(), o.said('annotationText'), (text) => {
            stopTyping = null;
            s.draft.set(null);
            s.editing.set(null);
            const e = o.edits();
            if (isNew) {
                if (text.trim()) made(withAnnotation(e, worded(a, text)), a.id, 'addAnnotation');
            } else if (!text.trim()) {
                o.step(removedAnnotations(e, [a.id]), 'deleteAnnotation');
            } else {
                focusNext = a.id;
                o.step(replacedAnnotations(e, [worded(a, text)]), 'editAnnotation');
                if (text === a.text) layer.select(a.id);
            }
        });
    }

    function add(): void {
        const m = s.mode.peek();
        if (m === 'select' || m === 'pen') return;
        const { at, side } = viewCentre();
        if (m === 'text') {
            const a = createAnnotation('text', at, at, style()) as ImageTextAnnotation;
            const size = textSize({ ...a, text: '' });
            type({ ...a, x: at.x - size.width / 2, y: at.y - size.height / 2, ...size }, true);
            return;
        }
        const half = { x: side * 0.75, y: m === 'line' || m === 'arrow' ? 0 : side / 2 };
        const a = createAnnotation(m, { x: at.x - half.x, y: at.y - half.y }, { x: at.x + half.x, y: at.y + half.y }, style());
        made(withAnnotation(o.edits(), a), a.id, 'addAnnotation');
    }

    async function addImage(src: string): Promise<void> {
        const img = new Image();
        img.src = src;
        await img.decode();
        const { at, side } = viewCentre();
        const k = (side * 2) / Math.max(img.naturalWidth, img.naturalHeight, 1);
        const width = img.naturalWidth * k, height = img.naturalHeight * k;
        const a = createImageAnnotation(src, { x: at.x - width / 2, y: at.y - height / 2, width, height });
        made(withAnnotation(o.edits(), a), a.id, 'addAnnotation');
    }

    /** One of the panel's actions; choosing what to draw is the annotator's, as it needs no tool. */
    function act(d: Exclude<AnnotateAction, { action: 'mode' }>): void {
        const e = o.edits();
        switch (d.action) {
            case 'layer': {
                const item = e.annotations.find(a => a.id === d.id);
                if (!item) return;
                if (d.key === 'select') {
                    if (!item.hidden && !item.locked) layer.select(item.id);
                } else {
                    o.step(replacedAnnotations(e, [{ ...item, [d.key]: !item[d.key] }]), 'editAnnotation');
                }
                return;
            }
            case 'add': add(); return;
            case 'image': addImage(d.src).catch(o.failed); return;
        }
        const one = selected(e.annotations);
        if (!one || one.locked || one.hidden) return;
        switch (d.action) {
            case 'set': {
                const next = { ...one, ...d.patch } as ImageAnnotation;
                o.step(replacedAnnotations(e, [next.kind === 'text' ? worded(next, next.text) : next]), 'editAnnotation');
                return;
            }
            case 'angle': o.step(replacedAnnotations(e, [withAngle(one, d.degrees)]), 'turnAnnotation'); return;
            case 'delete': o.step(removedAnnotations(e, s.selectedIds.peek()), 'deleteAnnotation'); return;
            case 'duplicate': {
                const copy = duplicatedAnnotation(e, one.id);
                if (copy) made(copy.edits, copy.id, 'duplicate');
                return;
            }
            case 'forward': o.step(reorderedAnnotation(e, one.id, 1), 'bringForward'); return;
            case 'backward': o.step(reorderedAnnotation(e, one.id, -1), 'sendBackward');
        }
    }

    /**
     * A press on the image with a shape chosen draws it: the editor takes the press before the items'
     * lasso and the pan. A text drawn so is typed into at once.
     */
    function canvasDown(e: PointerEvent): void {
        const m = s.mode.peek();
        const canvas = e.currentTarget as HTMLCanvasElement;
        if (m === 'select' || e.button !== 0 || !o.source()) return;
        e.preventDefault();
        e.stopPropagation();
        const back = invertTransform(o.toStage());
        const box = canvas.getBoundingClientRect();
        const at = (ev: PointerEvent): Point => {
            const [x, y] = applyTransform(back, ev.clientX - box.left, ev.clientY - box.top);
            return { x, y };
        };
        const from = at(e);
        const look = style();
        const first = createAnnotation(m, from, from, look);
        let far = false;
        canvas.setPointerCapture(e.pointerId);
        s.draft.set(m === 'pen' ? { ...first, points: [from.x, from.y] } as ImageAnnotation : null);
        const move = (ev: PointerEvent) => {
            far ||= Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) >= MIN_DRAG;
            const p = at(ev);
            const now = s.draft.peek();
            if (m === 'pen' && now?.kind === 'pen') s.draft.set({ ...now, points: [...now.points, p.x, p.y] });
            else if (far) s.draft.set({ ...createAnnotation(m, from, p, look), id: first.id });
        };
        const end = (ev: PointerEvent) => {
            canvas.removeEventListener('pointermove', move);
            canvas.removeEventListener('pointerup', end);
            canvas.removeEventListener('pointercancel', end);
            const a = s.draft.peek();
            s.draft.set(null);
            if (ev.type === 'pointercancel' || !a || (!far && m !== 'pen')) return;
            if (a.kind === 'text') type(a, true);
            else made(withAnnotation(o.edits(), a), a.id, 'addAnnotation');
        };
        canvas.addEventListener('pointermove', move);
        canvas.addEventListener('pointerup', end);
        canvas.addEventListener('pointercancel', end);
    }

    const layer = createAnnotateLayer({
        stage,
        toStage: o.toStage,
        onLive(list) {
            const edits = o.edits();
            s.live.set(list && edits.annotations.some(a => a.locked)
                ? replacedAnnotations(edits, list)?.annotations ?? edits.annotations : list);
        },
        onCommit: (list, how) => o.step(replacedAnnotations(o.edits(), list), `${how}Annotation`),
        onRemove: (ids) => o.step(removedAnnotations(o.edits(), ids), 'deleteAnnotation'),
        onEditText: (id) => {
            const a = o.edits().annotations.find((x) => x.id === id);
            if (a?.kind === 'text') type(a, false);
        },
        onSelect: (ids) => s.selectedIds.set(ids),
        name: (a) => (a.kind === 'text' && a.text ? `${o.said('text')}: ${a.text}` : o.said(kindKey(a.kind))),
        describe: (r) => o.format(o.said('cropSize'), { width: Math.round(r.width), height: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) }),
        roleDescription: o.said('annotation'),
        instructions: o.said('annotationInstructions'),
    });

    return {
        act,
        canvasDown,
        /** The annotations now, as an undo, a step or the view moved them. */
        sync(list: readonly ImageAnnotation[]): void {
            layer.sync(list.filter(item => !item.hidden && !item.locked));
            const id = focusNext;
            if (id && list.some((a) => a.id === id)) {
                focusNext = null;
                layer.select(id);
            }
        },
        close(): void {
            stopTyping?.();
            layer.destroy();
        },
    };
}

export type AnnotateTool = ReturnType<typeof createAnnotateTool>;
