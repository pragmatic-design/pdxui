import type { PivotView } from '@pdxui/core';

const minimum = 106;

/** Uniform reports stay constant-space. Build offsets only when the saved
 * widths or the axis changes, never during scrolling or pointer preview. */
export function pivotWidths(view: PivotView, count: number, base: number, widths: Record<string, number>) {
    const custom = Object.keys(widths).length > 0;
    const offsets = custom ? new Float64Array(count + 1) : null;
    let min = base;
    if (offsets) {
        for (let i = 0; i < count; i++) {
            const value = widths[view.columnKey(i)!];
            const size = Number.isFinite(value) ? Math.max(minimum, Math.round(value)) : base;
            min = Math.min(min, size);
            offsets[i + 1] = offsets[i] + size;
        }
    }
    const offset = (index: number) => offsets ? offsets[index] : index * base;
    const size = (index: number) => offset(index + 1) - offset(index);
    return {
        custom, min, offset, size,
        locate(pixel: number) {
            if (!offsets) return Math.floor(pixel / base);
            let low = 0, high = count;
            while (low < high) {
                const mid = (low + high) >>> 1;
                if (offsets[mid + 1] <= pixel) low = mid + 1;
                else high = mid;
            }
            return low;
        },
        pair(index: number, delta: number) {
            const a = size(index), b = size(index + 1);
            const d = Math.max(minimum - a, Math.min(b - minimum, Math.round(delta)));
            return [a + d, b - d];
        },
    };
}

/** The captured pointer previews two CSS tracks. The application sees
 * one change at release, and none on Escape or a cancelled gesture. */
export function dragPivot(event: PointerEvent, index: number, tracks: ReturnType<typeof pivotWidths>,
    commit: (delta: number) => void) {
    const grip = event.target as HTMLElement;
    const box = grip.closest<HTMLElement>('[role=grid]')!;
    const sign = getComputedStyle(box).direction === 'rtl' ? -1 : 1;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const first = '--pivot-col-' + index, second = '--pivot-col-' + (index + 1);
    let frame = 0, delta = 0;
    const cancel = () => {
        if (controller.signal.aborted) return;
        controller.abort();
        cancelAnimationFrame(frame);
        box.style.removeProperty(first);
        box.style.removeProperty(second);
        if (grip.hasPointerCapture(event.pointerId)) grip.releasePointerCapture(event.pointerId);
    };
    grip.setPointerCapture(event.pointerId);
    grip.addEventListener('pointermove', e => {
        if (e.pointerId !== event.pointerId) return;
        delta = (e.clientX - event.clientX) * sign;
        if (!frame) frame = requestAnimationFrame(() => {
            frame = 0;
            const [a, b] = tracks.pair(index, delta);
            box.style.setProperty(first, a + 'px');
            box.style.setProperty(second, b + 'px');
        });
    }, options);
    grip.addEventListener('pointerup', e => {
        if (e.pointerId !== event.pointerId) return;
        cancel();
        commit((e.clientX - event.clientX) * sign);
    }, options);
    grip.addEventListener('lostpointercapture', e => {
        if (e.pointerId === event.pointerId) cancel();
    }, options);
    window.addEventListener('blur', cancel, options);
    grip.ownerDocument.addEventListener('keydown', e => {
        if (e.key === 'Escape') cancel();
    }, options);
    return cancel;
}
