import { rowHeight, type GanttRow, type Outline } from './gantt-model';

export type RowDrop = { target: string; place: 'before' | 'after'; line: number; title: string };

// The hierarchy is stationary during a drag. A branch occupies the interval
// up to the next sibling, even if its children are outside the virtual window.
export function rowInsertion(outline: Outline, row: GanttRow) {
    const group = outline.siblings(row.id);
    const end = outline.past(group[group.length - 1].index);
    const from = group.findIndex(r => r.id === row.id);
    return (at: number): RowDrop | null => {
        if (at < group[0].index || at >= end) return null;
        let lo = 0, hi = group.length;
        while (lo + 1 < hi) {
            const mid = (lo + hi) >>> 1;
            if (at < group[mid].index) hi = mid;
            else lo = mid;
        }
        const target = group[lo];
        const after = at >= target.index + 0.5;
        const slot = lo + Number(after);
        if (slot === from || slot === from + 1) return null;
        return { target: target.id, place: after ? 'after' : 'before',
            line: group[slot]?.index ?? end, title: row.task.title };
    };
}

export function trackRow(port: HTMLElement, down: PointerEvent, outline: Outline, row: GanttRow,
    preview: (drop: RowDrop | null) => void, finish: (drop: RowDrop | null, tap: boolean) => void) {
    const choose = rowInsertion(outline, row);
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const { pointerId } = down;
    const rect = port.getBoundingClientRect();
    const head = port.querySelector('.pdx-gantt-head')!.getBoundingClientRect();
    const bottom = rect.top + port.clientTop + port.clientHeight;
    let frame = 0;
    let moved = false;
    let cursor = down;
    function destination() {
        const { clientX: x, clientY: y } = cursor;
        if (x < rect.left || x > rect.right || y < head.bottom || y >= bottom) return null;
        return choose((y - head.bottom + port.scrollTop) / rowHeight);
    }
    function track() {
        frame = 0;
        const { clientY: y } = cursor;
        const speed = y < head.bottom + 18 ? -10 : y > bottom - 18 ? 10 : 0;
        if (speed && y >= head.top && y <= rect.bottom) {
            const before = port.scrollTop;
            port.scrollTop += speed;
            if (before !== port.scrollTop) frame = requestAnimationFrame(track);
        }
        preview(destination());
    }
    function stop() {
        controller.abort();
        cancelAnimationFrame(frame);
        if (port.hasPointerCapture(pointerId)) port.releasePointerCapture(pointerId);
    }
    function cancel() {
        stop();
        finish(null, false);
    }
    function travel(e: PointerEvent) {
        cursor = e;
        return moved ||= Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) >= 4;
    }
    port.addEventListener('pointermove', e => {
        if (e.pointerId === pointerId && travel(e) && !frame) track();
    }, options);
    port.addEventListener('pointerup', e => {
        if (e.pointerId !== pointerId) return;
        const drop = travel(e) ? destination() : null;
        stop();
        finish(drop, !moved);
    }, options);
    function lost(e: PointerEvent) { if (e.pointerId === pointerId) cancel(); }
    port.addEventListener('lostpointercapture', lost, options);
    port.addEventListener('pointercancel', lost, options);
    port.ownerDocument.addEventListener('keydown', e => { if (e.key === 'Escape') cancel(); }, options);
    port.ownerDocument.defaultView?.addEventListener('blur', cancel, options);
    port.setPointerCapture(pointerId);
    return stop;
}
