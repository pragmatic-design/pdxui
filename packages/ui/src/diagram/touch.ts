import type { DiagramView } from './view';
import type { DiagramTool } from './interaction';

/** Pan and zoom with two fingers. Leave single touches to scrolling or editing. */
export function attachDiagramTouch(view: Pick<DiagramView, 'svg' | 'viewport'>): () => void {
    const { svg } = view;
    let finish: (() => void) | undefined;
    function midpoint(a: Touch, b: Touch, inverse: DOMMatrix) {
        const x = (a.clientX + b.clientX) / 2, y = (a.clientY + b.clientY) / 2;
        return new DOMPoint(x, y).matrixTransform(inverse);
    }
    function distance(a: Touch, b: Touch) {
        return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    }
    // A touch on another diagram must not claim this one. Changing touch-action
    // after a gesture begins cannot reliably prevent the page from zooming.
    function start(event: TouchEvent) {
        if (finish || event.touches.length !== 2 || !event.cancelable) return;
        const [a, b] = event.touches;
        if (!svg.contains(a.target as Node) || !svg.contains(b.target as Node)) return;
        const inverse = svg.getScreenCTM()?.inverse();
        const span = distance(a, b);
        if (!inverse || !Number.isFinite(inverse.a) || !span) return;
        event.preventDefault();
        const origin = midpoint(a, b, inverse);
        const box = view.viewport;
        const controller = new AbortController();
        const listen = { signal: controller.signal };
        const win = svg.ownerDocument.defaultView ?? window;
        const end = () => {
            controller.abort();
            finish = undefined;
        };
        const cancel = () => {
            end();
            view.viewport = box;
        };
        finish = end;
        svg.addEventListener('touchmove', e => {
            if (e.cancelable) e.preventDefault();
            if (e.touches.length !== 2) return;
            // Resolve both contacts against the initial CTM. One write per
            // sample, no layout reads or accumulated rounding error.
            const [first, second] = e.touches;
            const point = midpoint(first, second, inverse);
            const scale = Math.max(0.125, Math.min(8, distance(first, second) / span));
            view.viewport = {
                x: origin.x + (box.x - point.x) / scale,
                y: origin.y + (box.y - point.y) / scale,
                width: box.width / scale, height: box.height / scale,
            };
        }, { ...listen, passive: false });
        svg.addEventListener('touchend', end, listen);
        svg.addEventListener('touchcancel', cancel, listen);
        win.addEventListener('blur', cancel, listen);
        win.addEventListener('keydown', e => {
            if (e.key === 'Escape') {
                e.preventDefault();
                cancel();
            }
        }, { ...listen, capture: true });
    }
    svg.addEventListener('touchstart', start, { passive: false });
    return () => {
        finish?.();
        svg.removeEventListener('touchstart', start);
    };
}

/** Install two-finger navigation for the lifetime of each editor scene. */
export function diagramTouch(): DiagramTool {
    return ({ view }) => attachDiagramTouch(view);
}
