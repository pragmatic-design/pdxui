import { autoUpdate, computeFloatingPosition, flip, offset, shift } from '@pdxui/core';

/** Filter dialogs and column menus follow size changes, including an async
 * result page and a handset rotation. Keep the portalled text direction. */
export function followFilter(panel: HTMLElement, anchor: { getBoundingClientRect(): DOMRect }, opener: HTMLElement | null) {
    if (opener) panel.dir = getComputedStyle(opener).direction;
    const middleware = [offset(4), flip(), shift({ padding: 8 })];
    return autoUpdate(anchor, panel, () => {
        const { x, y } = computeFloatingPosition(anchor, panel, {
            strategy: 'fixed', placement: panel.dir === 'rtl' ? 'bottom-start' : 'bottom-end', middleware,
        });
        panel.style.left = x + 'px';
        panel.style.top = y + 'px';
    });
}
