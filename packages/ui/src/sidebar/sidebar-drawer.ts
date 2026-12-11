// pdx-sidebar as an open drawer (#1773): modal, with pdx-drawer's pieces — the overlay stack's place
// and Escape, a focus trap, and the focus taken from its opener and given back (shared/opener-focus.ts).
//
// Its own module, loaded the first time a sidebar becomes a drawer: a sidebar beside the page, which
// is every sidebar without `drawerBelow`, ships none of it (#1246).
import { focusTrap, generatedId, overlayStack } from '@pdxui/core';
import type { Dispose } from '@pdxui/core';
import { takeOpener, giveFocusBack } from '../shared/opener-focus';

/** Make `el` a modal drawer until the returned dispose; `close` is what Escape and the backdrop call. */
export function openSidebarDrawer(el: HTMLElement, close: () => void): Dispose {
    const opener = takeOpener(el);
    const id = generatedId('pdx-sidebar');
    el.style.zIndex = String(overlayStack.push(id, { modal: true }));
    const undismiss = overlayStack.onDismiss(id, close);
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('tabindex', '-1');
    const untrap = focusTrap(el, { restoreFocus: false, escapeDeactivates: false });
    // The backdrop is the sidebar's own ::before, so a click on it is a click on the host outside its
    // box; a click on the panel itself is inside it.
    const onClick = (e: MouseEvent) => {
        if (e.target !== el) return;
        const box = el.getBoundingClientRect();
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) close();
    };
    el.addEventListener('click', onClick);
    // Once it is drawn on the page: hidden, it cannot take the focus.
    const frame = requestAnimationFrame(() => el.focus());
    return () => {
        cancelAnimationFrame(frame);
        el.removeEventListener('click', onClick);
        const focusWasInside = el.contains(document.activeElement);
        untrap();
        undismiss();
        overlayStack.pop(id);
        el.style.zIndex = '';
        el.setAttribute('role', 'complementary');
        el.removeAttribute('aria-modal');
        el.removeAttribute('tabindex');
        giveFocusBack(opener, focusWasInside);
    };
}
