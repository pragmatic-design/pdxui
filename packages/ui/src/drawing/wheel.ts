/** A plain wheel scrolls the page. Trackpad pinches can arrive as tiny Ctrl-wheel deltas. */
export function wheelZoom(target: GlobalEventHandlers, signal: AbortSignal,
    apply: (factor: number, event: WheelEvent) => void, busy?: () => boolean) {
    target.addEventListener('wheel', (event: WheelEvent) => {
        if (event.defaultPrevented || !event.deltaY || !(event.ctrlKey || event.metaKey) || busy?.()) return;
        event.preventDefault();
        const steps = event.deltaMode ? Math.sign(event.deltaY) : Math.max(-1, Math.min(1, event.deltaY / 80));
        apply(1.25 ** -steps, event);
    }, { signal, passive: false });
}
