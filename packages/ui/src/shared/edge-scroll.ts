/** Scroll a horizontal drag surface near its physical edges. The caller owns the
 * gesture and can exclude a pinned rail by supplying a narrower client rectangle. */
export function horizontalDragScroll(root: HTMLElement, bounds?: { left: number; right: number }, zone = 36) {
    let speed = 0;
    let frame = 0;
    function scroll() {
        frame = 0;
        if (!speed) return;
        const before = root.scrollLeft;
        root.scrollLeft += speed;
        if (root.scrollLeft !== before) frame = requestAnimationFrame(scroll);
    }
    function track(event: PointerEvent) {
        const { left, right } = bounds ?? root.getBoundingClientRect();
        const edge = Math.min(zone, (right - left) / 4);
        speed = event.clientX < left + edge ? -10 : event.clientX > right - edge ? 10 : 0;
        if (speed && !frame) frame = requestAnimationFrame(scroll);
    }
    return { track, stop: () => cancelAnimationFrame(frame) };
}
