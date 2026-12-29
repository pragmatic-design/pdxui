// pdx-dialog with modal=false (#1709): the page behind stays usable, so the dialog does not take
// Escape for itself or hold focus. What it does instead:
//   - it comes to the front when focus or a press goes into it, so open dialogs order by last use;
//   - Escape closes it only when focus is inside it and nothing opened from it is above it;
//   - when it closes with focus inside, focus goes back to where it was when it opened.

import { overlayStack } from '@pdxui/core';

// The production CSS preload keeps its import callback on the stylesheet link.
// Keep that callback outside the opening dialog's scope so it cannot retain the host.
export function loadFloating() {
    return import('./dialog-floating');
}

export interface ModelessOptions {
    panel: HTMLElement;
    backdrop: HTMLElement;
    /** Its entry on the overlay stack. */
    id: string;
    closeOnEscape: () => boolean;
    close: () => void;
}

/** Hold an open non-modal dialog's order, Escape and focus. Returns what lets them go. */
export function holdModeless(o: ModelessOptions): () => void {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const raise = () => {
        if (overlayStack.isTop(o.id)) return;
        overlayStack.pop(o.id);
        o.backdrop.style.zIndex = String(overlayStack.push(o.id, { modal: false }));
    };
    const onKeydown = (e: KeyboardEvent) => {
        if (e.key !== 'Escape' || e.defaultPrevented || !o.closeOnEscape()) return;
        // A menu or a picker opened from inside it is above it on the stack, and takes this Escape.
        if (!overlayStack.isTop(o.id)) return;
        e.preventDefault();
        e.stopPropagation();
        o.close();
    };

    o.panel.addEventListener('focusin', raise);
    o.panel.addEventListener('pointerdown', raise, true);
    o.panel.addEventListener('keydown', onKeydown);
    return () => {
        o.panel.removeEventListener('focusin', raise);
        o.panel.removeEventListener('pointerdown', raise, true);
        o.panel.removeEventListener('keydown', onKeydown);
        if (o.panel.contains(document.activeElement) && previous?.isConnected) previous.focus();
    };
}
