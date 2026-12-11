// Zoom and pan of pdx-image-editor (#1713): where the image sits on the stage, and the gestures that
// move it. The arithmetic is pure; `attachViewport` listens on the stage.
//
// A view is the image's top-left corner on the stage, in CSS pixels, and its scale: one output pixel
// is `scale` CSS pixels. The image is centred, then moved by `pan`. Zoom `'fit'` is the scale that
// shows it whole inside the stage, less a margin.

import { onPinch, signal, type Dispose, type ReadonlySignal } from '@pdxui/core';
import type { Size } from './image-editor-geometry';

export type ImageEditorZoom = number | 'fit';

export const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 8;
/** One press of zoom in or out. */
export const ZOOM_STEP = 1.25;
/** Around the fitted image, in CSS pixels. */
export const FIT_MARGIN = 16;

export interface Point { x: number; y: number }

export interface View {
    x: number;
    y: number;
    scale: number;
}

/** The most a zoom may be: MAX_ZOOM, or four times the fit for an image so small it is fitted above it. */
export const zoomLimit = (content: Size, box: Size): number => Math.max(MAX_ZOOM, 4 * fitScale(content, box));

/** A zoom read from an attribute or a property: a number, a numeric string, or `'fit'`. */
export function toZoom(value: unknown): ImageEditorZoom {
    if (value === 'fit' || value === '' || value === null || value === undefined) return 'fit';
    const n = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(n) && n > 0 ? Math.max(MIN_ZOOM, n) : 'fit';
}

/** The scale that shows `content` whole inside `box`, with the margin all round. */
export function fitScale(content: Size, box: Size, margin = FIT_MARGIN): number {
    const w = Math.max(1, box.width - 2 * margin);
    const h = Math.max(1, box.height - 2 * margin);
    return Math.max(MIN_ZOOM, Math.min(w / content.width, h / content.height));
}

export const scaleOf = (zoom: ImageEditorZoom, content: Size, box: Size): number =>
    zoom === 'fit' ? fitScale(content, box) : Math.min(zoom, zoomLimit(content, box));

/**
 * The pan held so that the image cannot be pushed off the stage: along an axis where it is smaller
 * than the stage it stays centred, and where it is larger its edge stops at the stage's edge.
 */
export function clampPan(content: Size, box: Size, scale: number, pan: Point): Point {
    const room = (size: number, space: number) => Math.max(0, (size * scale - space) / 2 + FIT_MARGIN);
    const limit = (v: number, r: number) => (r === 0 ? 0 : Math.min(r, Math.max(-r, v)));
    const rx = content.width * scale > box.width ? room(content.width, box.width) : 0;
    const ry = content.height * scale > box.height ? room(content.height, box.height) : 0;
    return { x: limit(pan.x, rx), y: limit(pan.y, ry) };
}

/** Where the image is drawn on the stage. */
export function layoutView(content: Size, box: Size, scale: number, pan: Point): View {
    return {
        x: (box.width - content.width * scale) / 2 + pan.x,
        y: (box.height - content.height * scale) / 2 + pan.y,
        scale,
    };
}

/**
 * The pan that keeps the image point under `at` (a stage point) where it is, as the scale moves
 * from `from` to `to`: a zoom about the pointer.
 */
export function panAbout(content: Size, box: Size, from: number, to: number, pan: Point, at: Point): Point {
    const view = layoutView(content, box, from, pan);
    const ux = (at.x - view.x) / from;
    const uy = (at.y - view.y) / from;
    return {
        x: at.x - ux * to - (box.width - content.width * to) / 2,
        y: at.y - uy * to - (box.height - content.height * to) / 2,
    };
}

export interface ViewportOptions {
    /** The size of what is shown, in output pixels. */
    content(): Size;
    /** The `zoom` model, and writing it. */
    zoom(): unknown;
    setZoom(zoom: ImageEditorZoom): void;
}

export interface Viewport {
    /** The stage's size, as `observe` last measured it. */
    box: ReadonlySignal<Size>;
    /** Measure the stage as it resizes. */
    observe(stage: HTMLElement): Dispose;
    /** The scale shown now. */
    scale(): number;
    /** Where the image is drawn now. */
    view(): View;
    /** Zoom to `scale`, keeping the stage point `at` (the centre by default) where it is. */
    zoomTo(scale: number, at?: Point): void;
    fit(): void;
    panBy(dx: number, dy: number): void;
    /** Back to the centre, as a tool opens or an image is read. */
    centre(): void;
    /** A key on the image: `+`, `-` and `0` zoom and fit, the arrows pan. True when it was one. */
    key(e: KeyboardEvent): boolean;
}

/** The view of the image: the zoom (the model's) and the pan (its own), read by the drawing. */
export function createViewport(o: ViewportOptions): Viewport {
    const pan = signal<Point>({ x: 0, y: 0 });
    const box = signal<Size>({ width: 0, height: 0 });
    const scale = () => scaleOf(toZoom(o.zoom()), o.content(), box());

    function zoomTo(to: number, at?: Point): void {
        const c = o.content();
        const b = box.peek();
        const from = scale();
        const next = Math.min(zoomLimit(c, b), Math.max(MIN_ZOOM, to));
        const held = clampPan(c, b, from, pan.peek());
        pan.set(clampPan(c, b, next, panAbout(c, b, from, next, held, at ?? { x: b.width / 2, y: b.height / 2 })));
        o.setZoom(next);
    }
    function panBy(dx: number, dy: number): void {
        const p = pan.peek();
        pan.set(clampPan(o.content(), box.peek(), scale(), { x: p.x + dx, y: p.y + dy }));
    }
    function fit(): void {
        pan.set({ x: 0, y: 0 });
        o.setZoom('fit');
    }

    return {
        box,
        observe(stage) {
            const watch = new ResizeObserver(() => box.set({ width: stage.clientWidth, height: stage.clientHeight }));
            watch.observe(stage);
            return () => watch.disconnect();
        },
        scale,
        view() {
            const c = o.content();
            const s = scale();
            return layoutView(c, box(), s, clampPan(c, box(), s, pan()));
        },
        zoomTo,
        fit,
        panBy,
        centre: () => pan.set({ x: 0, y: 0 }),
        key(e) {
            const action = viewportKey(e);
            if (!action) return false;
            e.preventDefault();
            if ('zoom' in action) zoomTo(scale() * action.zoom);
            else if ('fit' in action) fit();
            else panBy(action.pan.x, action.pan.y);
            return true;
        },
    };
}

export interface ViewportHandlers {
    /** The scale shown now. */
    scale(): number;
    /** Zoom to `scale`, keeping the stage point `at` where it is. */
    zoomTo(scale: number, at: Point): void;
    panBy(dx: number, dy: number): void;
    /** Whether a press on `target` pans: on the image, not on the crop box or its handles. */
    pans(target: Element): boolean;
    /** Off while the editor is disabled. */
    enabled(): boolean;
}

/**
 * Listen on the stage: Ctrl+wheel (a trackpad pinch comes as one) zooms about the pointer, a plain
 * wheel is the page's; a press on the image drags it; two fingers pinch, through core's `onPinch`,
 * and end the drag the first one began.
 */
export function attachViewport(stage: HTMLElement, h: ViewportHandlers): Dispose {
    const local = (clientX: number, clientY: number): Point => {
        const r = stage.getBoundingClientRect();
        return { x: clientX - r.left, y: clientY - r.top };
    };

    function onWheel(e: WheelEvent): void {
        if (!e.ctrlKey || !h.enabled()) return;
        e.preventDefault();
        // A notch of a mouse wheel is about 100 pixels, a trackpad's pinch a few: the same curve.
        const factor = Math.exp(-e.deltaY / 300);
        h.zoomTo(h.scale() * factor, local(e.clientX, e.clientY));
    }

    const down = new Set<number>();
    let drag: { id: number; x: number; y: number } | null = null;
    let pinchFrom = 0;

    function onDown(e: PointerEvent): void {
        down.add(e.pointerId);
        if (down.size === 2) {
            drag = null;
            pinchFrom = h.scale();
            return;
        }
        if (down.size > 2 || e.button !== 0 || !h.enabled() || !h.pans(e.target as Element)) return;
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
        stage.setPointerCapture?.(e.pointerId);
        e.preventDefault();
    }

    function onMove(e: PointerEvent): void {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x;
        const dy = e.clientY - drag.y;
        drag.x = e.clientX;
        drag.y = e.clientY;
        if (dx || dy) h.panBy(dx, dy);
    }

    function onUp(e: PointerEvent): void {
        down.delete(e.pointerId);
        if (drag?.id === e.pointerId) drag = null;
        if (down.size < 2) pinchFrom = 0;
    }

    const stopPinch = onPinch(stage, (p) => {
        if (!pinchFrom || !h.enabled()) return;
        h.zoomTo(pinchFrom * p.scale, local(p.center.x, p.center.y));
    });

    stage.addEventListener('wheel', onWheel, { passive: false });
    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);
    return () => {
        stopPinch();
        stage.removeEventListener('wheel', onWheel);
        stage.removeEventListener('pointerdown', onDown);
        stage.removeEventListener('pointermove', onMove);
        stage.removeEventListener('pointerup', onUp);
        stage.removeEventListener('pointercancel', onUp);
    };
}

/** What a key on the image does to the view: `+` and `-` zoom, `0` fits, the arrows pan. */
export function viewportKey(e: KeyboardEvent): { zoom: number } | { fit: true } | { pan: Point } | null {
    if (e.ctrlKey || e.metaKey || e.altKey) return null;
    const step = e.shiftKey ? 80 : 20;
    switch (e.key) {
        case '+': case '=': return { zoom: ZOOM_STEP };
        case '-': case '_': return { zoom: 1 / ZOOM_STEP };
        case '0': return { fit: true };
        case 'ArrowLeft': return { pan: { x: step, y: 0 } };
        case 'ArrowRight': return { pan: { x: -step, y: 0 } };
        case 'ArrowUp': return { pan: { x: 0, y: step } };
        case 'ArrowDown': return { pan: { x: 0, y: -step } };
        default: return null;
    }
}
