import { svgPoint } from './svg-point';
import type { HistoryEntry } from '@pdxui/core';
import type { Point, Rect } from './geometry';
import type { DrawingMove, DrawingScene } from './scene';

export interface DrawingDragOptions {
    /** Use this to drag a selection together. Return an empty list to lock a node. */
    group?(id: string, event: PointerEvent | KeyboardEvent): readonly string[];
    /** Released without leaving the initial snapped position. Never fires on cancellation or a drag back to the start. */
    tap?(): void;
    /** Quantise movement in document units. Omit for free movement. */
    step?: number;
    /** Optional document bounds. Existing overflow may shrink but never grow during a move. */
    bounds?: Rect;
    /** One applied entry per completed move. Pass it to createHistory().push. */
    commit?(entry: HistoryEntry): void;
}

export { svgPoint };

export function checkStep(step?: number) {
    if (step !== undefined && (!Number.isFinite(step) || step <= 0)) throw new RangeError('step');
}

export function svgNode(el: EventTarget | null, root?: Element) {
    return el instanceof Element && (!root || root.contains(el)) ? el.closest<SVGGElement>('g[data-node]')?.dataset.node : undefined;
}

/** Add drag, Escape and arrow keys to an SVG scene. Dispose on unmount or before replacing the scene. */
export function attachDrawingDrag(root: SVGGraphicsElement, scene: DrawingScene, options: DrawingDragOptions = {}): () => void {
    return gestures(root, scene, options, e => svgPoint(root, e), e => svgNode(e.target));
}

export interface CanvasDragOptions extends DrawingDragOptions {
    /** The keyboard target. Keep this in sync with a list or another accessible control. */
    focused(): string | undefined;
    /** Notify the same control when a user picks a node with a pointer. */
    select(id: string): void;
}

/** Add dragging and keyboard movement to a focusable canvas with no padding or border. */
export function attachCanvasDrag(ctx: CanvasRenderingContext2D, scene: DrawingScene, options: CanvasDragOptions): () => void {
    const canvas = ctx.canvas;
    function point(e: PointerEvent): Point | undefined {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = (e.clientX - rect.left) * canvas.width / rect.width;
        const y = (e.clientY - rect.top) * canvas.height / rect.height;
        const p = new DOMPoint(x, y).matrixTransform(ctx.getTransform().inverse());
        if (Number.isFinite(p.x) && Number.isFinite(p.y)) return p;
    }
    return gestures(canvas, scene, options, point, (_, at) => {
        if (!at) return options.focused();
        const id = scene.hit(at)?.id;
        if (id) options.select(id);
        return id;
    });
}

// Use the typed event map common to HTML and SVG. Their overload union otherwise falls back to Event.
interface DrawingTarget extends Pick<Element, 'ownerDocument' | 'hasPointerCapture' | 'setPointerCapture' | 'releasePointerCapture'> {
    addEventListener<K extends keyof GlobalEventHandlersEventMap>(
        type: K,
        listener: (event: GlobalEventHandlersEventMap[K]) => void,
        options: AddEventListenerOptions,
    ): void;
}

function gestures(
    root: DrawingTarget,
    scene: DrawingScene,
    options: DrawingDragOptions,
    point: (e: PointerEvent) => Point | undefined,
    target: (e: KeyboardEvent | PointerEvent, at?: Point) => string | undefined | null,
): () => void {
    const step = options.step;
    checkStep(step);
    const controller = new AbortController();
    const listen = { signal: controller.signal };
    // An attachment can run inside a template fragment, before its adoption by the page.
    const win = root.ownerDocument.defaultView ?? window;
    let active: { move: DrawingMove; id: number; start: Point; tap?: () => void } | undefined;

    function targets(e: PointerEvent | KeyboardEvent, at?: Point): readonly string[] {
        const id = target(e, at);
        return id ? options.group?.(id, e) ?? [id] : [];
    }
    function commit(move: DrawingMove, tap?: () => void) {
        const entry = move.commit();
        if (entry) options.commit?.(entry);
        else tap?.();
    }
    function finish(save: boolean): void {
        const drag = active;
        if (!drag) return;
        active = undefined;
        if (root.hasPointerCapture(drag.id)) root.releasePointerCapture(drag.id);
        if (!save) return drag.move.cancel();
        commit(drag.move, drag.tap);
    }
    const cancel = () => finish(false);
    const snap = (v: number) => step ? Math.round(v / step) * step : v;
    function preview(e: PointerEvent): void {
        if (active?.id !== e.pointerId) return;
        const p = point(e);
        if (!p) return cancel();
        const dx = snap(p.x - active.start.x), dy = snap(p.y - active.start.y);
        if (dx || dy) active.tap = undefined;
        active.move.preview(dx, dy);
    }
    root.addEventListener('pointerdown', e => {
        // Yield an uncommitted move to a two-finger gesture on this surface.
        if (!e.isPrimary && e.pointerType === 'touch') return cancel();
        if (active || e.button !== 0 || !e.isPrimary) return;
        const start = point(e);
        if (!start) return;
        const ids = targets(e, start);
        if (!ids.length) return;
        const move = scene.begin(ids, options.bounds);
        root.setPointerCapture(e.pointerId);
        active = { move, start, id: e.pointerId, tap: options.tap };
    }, listen);
    root.addEventListener('pointermove', preview, listen);
    root.addEventListener('pointerup', e => {
        if (active?.id === e.pointerId) {
            preview(e);
            finish(true);
        }
    }, listen);
    for (const name of ['pointercancel', 'lostpointercapture'] as const) {
        root.addEventListener(name, e => {
            if (active?.id === e.pointerId) cancel();
        }, listen);
    }
    win.addEventListener('blur', cancel, listen);
    // Consume Escape before a containing editor interprets it as clearing the selection.
    win.addEventListener('keydown', e => {
        if (active && e.key === 'Escape') {
            e.preventDefault();
            cancel();
        }
    }, { ...listen, capture: true });
    root.addEventListener('keydown', e => {
        if (active || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
        const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
        const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp');
        if (!dx && !dy) return;
        const ids = targets(e);
        if (!ids.length) return;
        e.preventDefault();
        const move = scene.begin(ids, options.bounds);
        const unit = (step ?? 1) * (e.shiftKey ? 10 : 1);
        move.preview(dx * unit, dy * unit);
        commit(move);
    }, listen);
    return () => {
        controller.abort();
        cancel();
    };
}
