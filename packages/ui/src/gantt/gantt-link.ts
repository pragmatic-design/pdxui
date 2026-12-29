import { anchor, linkRoute, rowHeight, type GanttRow } from './gantt-model';

export interface Endpoint {
    id: string;
    end: 'S' | 'F';
}

/** The viewport owns capture because scrolling can recycle the source row. */
export function trackLink(
    port: HTMLElement, down: PointerEvent, armed: boolean, source: Endpoint,
    get: (id: string) => GanttRow | undefined, frameTop: () => number, unit: number, dir: number,
    preview: (path: string) => void, finish: (target?: Endpoint) => void,
) {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const root = port.getRootNode();
    const doc = root instanceof ShadowRoot ? root : port.ownerDocument;
    const { pointerId } = down;
    const layer = port.querySelector('[data-part="links"]')!;
    const start = get(source.id)!;
    const x = anchor(start, source.end === 'F', unit);
    let moved = false;
    let hovered: Element | undefined;
    let target: GanttRow | undefined;

    function hit(e: PointerEvent): Endpoint | undefined {
        const node = doc.elementFromPoint(e.clientX, e.clientY)?.closest('[data-end]');
        const button = node && node.closest('[data-part="viewport"]') === port ? node : undefined;
        if (button !== hovered) {
            hovered?.removeAttribute('data-over');
            hovered = button;
            hovered?.setAttribute('data-over', '');
        }
        const id = button?.closest('[data-task]')?.getAttribute('data-task');
        const end = button?.getAttribute('data-end');
        if (id != null && (end === 'S' || end === 'F')) return { id, end };
    }
    function travelling(e: PointerEvent) {
        return moved ||= Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) >= 4;
    }
    function stop() {
        controller.abort();
        hovered?.removeAttribute('data-over');
        if (port.hasPointerCapture(pointerId)) port.releasePointerCapture(pointerId);
    }
    port.addEventListener('pointermove', e => {
        if (pointerId !== e.pointerId || !travelling(e)) return;
        const tip = hit(e);
        if (target?.id !== tip?.id) target = tip && get(tip.id);
        const from = (start.index + 0.5) * rowHeight - frameTop();
        const right = tip?.end === 'F';
        let tx, ty;
        if (target) {
            tx = anchor(target, right, unit);
            ty = from + (target.index - start.index) * rowHeight;
        } else {
            const box = layer.getBoundingClientRect();
            tx = dir === 1 ? e.clientX - box.left : box.right - e.clientX;
            ty = e.clientY - box.top;
        }
        preview(linkRoute(from, ty, source.end === 'F', right)(x, tx));
    }, options);
    port.addEventListener('pointerup', e => {
        if (pointerId !== e.pointerId) return;
        const next = armed || travelling(e);
        const tip = next ? hit(e) : undefined;
        stop();
        if (next) finish(tip);
    }, options);
    function cancel(e: PointerEvent) {
        if (pointerId === e.pointerId) finish();
    }
    port.addEventListener('pointercancel', cancel, options);
    port.addEventListener('lostpointercapture', cancel, options);
    port.setPointerCapture(pointerId);
    return stop;
}
