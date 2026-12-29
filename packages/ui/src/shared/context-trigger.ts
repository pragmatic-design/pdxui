import { onLongpress } from '@pdxui/core';

/** One set of triggers for a delegated area. Nested menus and text editors
 * keep their own commands. A cancelled gesture must never open the panel. */
export function contextTrigger(
    area: HTMLElement,
    enabled: () => boolean,
    open: (x: number, y: number, target: Element, anchor?: DOMRect) => void,
): () => void {
    function target(e: Event) {
        const node = e.target;
        if (e.defaultPrevented || !enabled() || !(node instanceof Element) || !area.contains(node)
            || node.closest('input, textarea, [contenteditable]:not([contenteditable=false])')) return null;
        return node;
    }
    function context(e: MouseEvent) {
        const node = target(e);
        if (!node) return;
        e.preventDefault();
        open(e.clientX, e.clientY, node);
    }
    function keyboard(e: KeyboardEvent) {
        if (e.isComposing || (e.key !== 'ContextMenu' && !(e.key === 'F10' && e.shiftKey))) return;
        const node = target(e);
        if (!node) return;
        e.preventDefault();
        // Focus may still be scrolling smoothly, or have been set with preventScroll.
        // Bring the invoker into view before the panel checks its anchor.
        let box = node.getBoundingClientRect();
        if (box.bottom < 0 || box.top > window.innerHeight || box.right < 0 || box.left > window.innerWidth) {
            node.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
            box = node.getBoundingClientRect();
        }
        open(box.left + Math.min(box.width / 2, 48), box.top + box.height / 2, node, box);
    }
    // A long press opens before the finger lifts. The compatibility mousedown
    // on release would dismiss the panel and click the item underneath.
    function finish(e?: Event) {
        area.removeEventListener('touchend', finish, true);
        area.removeEventListener('touchcancel', finish, true);
        if (e?.type === 'touchend' && e.cancelable) e.preventDefault();
    }
    const release = onLongpress(area, e => {
        if (e.pointerType !== 'touch') return;
        const node = target(e);
        if (!node) return;
        area.addEventListener('touchend', finish, { capture: true, passive: false });
        area.addEventListener('touchcancel', finish, true);
        open(e.clientX, e.clientY, node);
    });
    area.addEventListener('contextmenu', context);
    area.addEventListener('keydown', keyboard);
    return () => {
        release();
        finish();
        area.removeEventListener('contextmenu', context);
        area.removeEventListener('keydown', keyboard);
    };
}
