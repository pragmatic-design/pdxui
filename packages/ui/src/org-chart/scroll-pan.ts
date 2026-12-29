import { wheelZoom } from '../drawing/wheel';

/** Drag a native scroll viewport. Touch keeps the browser's own momentum and pinch gestures. */
export function scrollPan(port: HTMLElement, host: HTMLElement, exit: () => void, tapSpace: () => void,
    zoom: (factor: number, x: number, y: number) => void) {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const doc = port.ownerDocument;
    let drag: { id: number; x: number; y: number } | undefined;
    let space = false;
    let tapped = false;

    function clear() {
        space = false;
        port.removeAttribute('data-space');
    }
    function stop() {
        if (drag && port.hasPointerCapture(drag.id)) port.releasePointerCapture(drag.id);
        drag = undefined;
    }
    function cancel() {
        stop();
        clear();
    }
    function move(e: PointerEvent) {
        if (drag?.id !== e.pointerId) return;
        port.scrollLeft = drag.x - e.clientX;
        port.scrollTop = drag.y - e.clientY;
    }
    // A card can leave the virtual window during the gesture. Capture on the stable viewport.
    port.addEventListener('pointerdown', e => {
        if (drag || e.pointerType === 'touch' || e.button !== 0 || !e.isPrimary) return;
        if (!space && !port.hasAttribute('data-pan')) return;
        e.preventDefault();
        tapped = false;
        port.setPointerCapture(e.pointerId);
        drag = { id: e.pointerId, x: port.scrollLeft + e.clientX, y: port.scrollTop + e.clientY };
    }, options);
    wheelZoom(port, controller.signal, (factor, e) => {
        const box = port.getBoundingClientRect();
        zoom(factor, e.clientX - box.left - port.clientLeft, e.clientY - box.top - port.clientTop);
    }, () => !!drag);
    port.addEventListener('pointermove', move, options);
    port.addEventListener('pointerup', e => {
        if (drag?.id === e.pointerId) { move(e); stop(); }
    }, options);
    port.addEventListener('lostpointercapture', e => {
        if (drag?.id === e.pointerId) drag = undefined;
    }, options);
    doc.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
            if (drag || host.contains(doc.activeElement) || (e.target === doc.body && port.matches(':hover'))) exit();
            cancel();
            return;
        }
        if (e.key !== ' ' || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || drag) return;
        const target = e.target;
        const focused = target instanceof Element && port.contains(target) &&
            (target === port || target.matches('[role="treeitem"]'));
        if (!focused && !(target === doc.body && port.matches(':hover'))) return;
        e.preventDefault();
        if (e.repeat) return;
        tapped = focused;
        space = true;
        port.setAttribute('data-space', '');
    }, options);
    doc.addEventListener('keyup', e => {
        if (e.key !== ' ' || !space) return;
        clear();
        if (tapped && port.contains(doc.activeElement)) tapSpace();
    }, options);
    doc.defaultView?.addEventListener('blur', cancel, options);
    return () => { controller.abort(); cancel(); };
}
