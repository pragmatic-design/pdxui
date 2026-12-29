/** Follow only the pointer that started the range, even if it ends outside the grid. */
export function trackGridRange(grid: HTMLElement, id: number, over: (event: PointerEvent) => void) {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const stop = (event?: PointerEvent) => {
        if (event && event.pointerId !== id) return;
        grid.removeAttribute('data-ranging');
        controller.abort();
    };
    grid.setAttribute('data-ranging', '');
    grid.addEventListener('pointerover', event => {
        if (event.pointerId === id) over(event);
    }, options);
    grid.ownerDocument.addEventListener('pointerup', stop, options);
    grid.ownerDocument.addEventListener('pointercancel', stop, options);
    return stop;
}
