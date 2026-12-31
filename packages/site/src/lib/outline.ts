/** Only move the index, never the reader or keyboard focus. */
export function followOutline(event: Event) {
    const spy = event.currentTarget as HTMLElement;
    const rail = spy.parentElement;
    const active = spy.querySelector('a[aria-current="location"]');
    if (!rail || !active || rail.scrollHeight <= rail.clientHeight) return;
    const box = rail.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    if (item.top < box.top) rail.scrollTop += item.top - box.top;
    else if (item.bottom > box.bottom) rail.scrollTop += item.bottom - box.bottom;
}

/** Keep a shared example aligned through late layout changes until the reader takes over. */
export function followFragment(root: Element, hash: string, find: () => Element | null) {
    const controller = new AbortController();
    const observer = new ResizeObserver(align);
    let position: number | undefined;
    function stop() {
        observer.disconnect();
        controller.abort();
    }
    function align() {
        if (!root.isConnected || location.hash !== hash) return stop();
        const target = find();
        if (!target || !target.getClientRects().length) return;
        const top = Math.round(target.getBoundingClientRect().top + window.scrollY);
        if (top === position) return;
        position = top;
        target.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'hashchange']) {
        window.addEventListener(type, stop, { capture: true, passive: true, signal: controller.signal });
    }
    observer.observe(root);
    return stop;
}
