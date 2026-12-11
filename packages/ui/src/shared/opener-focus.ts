// The focus a modal panel takes from the page and gives back: pdx-drawer's, and pdx-sidebar's as a
// drawer (#1773).
//
// When the panel opens, the element that had the focus — a button, a row, a menu item — is its
// opener. When it closes, the focus goes back there if the user was in the panel (Escape, a close
// button, a Cancel inside) or nowhere (a backdrop click, focus on <body>). Focus that has already
// moved on to something else on the page stays there. A focus trap cannot do this part: the panel
// blurs the opener before it opens, so the trap would record <body>.

/** The element focused outside `panel` now, which the panel gives the focus back to; null if none. */
export function takeOpener(panel: Element | null): HTMLElement | null {
    const active = document.activeElement;
    return active instanceof HTMLElement && active !== document.body && !panel?.contains(active) ? active : null;
}

/** Put the focus back on `opener` when it was inside the panel, or nowhere. */
export function giveFocusBack(opener: HTMLElement | null, focusWasInside: boolean): void {
    if (!opener || !opener.isConnected) return;
    const active = document.activeElement;
    if (!focusWasInside && active && active !== document.body) return;
    opener.focus();
}
