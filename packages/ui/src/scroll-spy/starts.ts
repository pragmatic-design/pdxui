/** Ordered article anchors. A heading can be far above the viewport while
 * its section is still being read. Coalesce layout and scroll changes, then
 * locate the last start above the reading line in logarithmic time. */
export function watchStarts(targets: Element[], root: HTMLElement | null, offset: number, select: (el: Element) => void) {
    const scroller = root ?? window;
    const port = root ?? document.documentElement;
    let frame = 0;
    let current: Element | undefined;

    function update() {
        frame = 0;
        const start = offset + (root ? root.getBoundingClientRect().top + root.clientTop : 0);
        const remaining = Math.max(0, port.scrollHeight - port.clientHeight - port.scrollTop);
        // Near the end some headings can never reach the offset. Move the
        // reading line towards the final heading, giving each a scroll interval.
        let line = start;
        if (port.scrollTop > 0 && remaining < port.clientHeight) {
            line = Math.max(start, targets[targets.length - 1].getBoundingClientRect().top - 2 * remaining);
        }
        let low = 0;
        let high = targets.length;
        while (low < high) {
            const mid = (low + high) >>> 1;
            if (targets[mid].getBoundingClientRect().top <= line + 1) low = mid + 1;
            else high = mid;
        }
        // Several anchors may land on the same last pixel. Honour the chosen
        // fragment there, even when changing it did not cause a scroll event.
        const linked = !root && remaining <= 1 && location.hash ? document.getElementById(location.hash.slice(1)) : null;
        const next = linked && targets.includes(linked) && linked.getBoundingClientRect().top >= start - 1
            ? linked : targets[Math.max(0, low - 1)];
        if (next === current) return;
        current = next;
        select(next);
    }
    function queue() {
        if (!frame) frame = requestAnimationFrame(update);
    }
    const size = new ResizeObserver(queue);
    size.observe(port);
    for (const target of targets) {
        size.observe(target);
        if (target.parentElement) size.observe(target.parentElement);
    }
    scroller.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    if (!root) window.addEventListener('hashchange', queue);
    update();
    return () => {
        cancelAnimationFrame(frame);
        size.disconnect();
        scroller.removeEventListener('scroll', queue);
        window.removeEventListener('resize', queue);
        if (!root) window.removeEventListener('hashchange', queue);
    };
}
