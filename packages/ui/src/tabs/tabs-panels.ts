// The panels' content kept out of the page, for pdx-tabs' `mount="lazy"` and `mount="unmount"` (#1957).
// A panel's content held in a fragment is never connected there: its components are not mounted, or,
// taken out of the page, are destroyed, and mount afresh when it goes back.

/** Whether a mount strategy keeps a panel's content out of the page while its tab is closed. */
export function keepsOut(mode: string): boolean {
    return mode === 'lazy' || mode === 'unmount';
}

export interface PanelParking {
    /** Take `panel`'s content out of the page, unless it is out already. */
    park(panel: HTMLElement): void;
    /** Put back the content of the panel of value `value`, into `panel`. */
    unpark(value: string, panel: HTMLElement | null | undefined): void;
    /** Forget the content of a panel that is gone. */
    drop(value: string): void;
    /** The values whose content is out. */
    values(): string[];
}

export function createPanelParking(): PanelParking {
    const parked = new Map<string, DocumentFragment>();
    return {
        park(panel) {
            const v = panel.getAttribute('data-tab-panel') || '';
            if (parked.has(v) || !panel.firstChild) return;
            const held = document.createDocumentFragment();
            while (panel.firstChild) held.appendChild(panel.firstChild);
            parked.set(v, held);
        },
        unpark(value, panel) {
            const held = parked.get(value);
            if (!held) return;
            parked.delete(value);
            panel?.appendChild(held);
        },
        drop(value) { parked.delete(value); },
        values() { return Array.from(parked.keys()); },
    };
}

/**
 * The panels of one pdx-tabs among its captured children, read in its setup while they are out of the
 * page: an inner pdx-tabs' tabs and panels are under that pdx-tabs, and are not these. Returns the
 * value of the first tab and the panels.
 */
export function capturedPanels(children: readonly Node[]): { firstTab: string; panels: HTMLElement[] } {
    const elements = children.filter((n): n is HTMLElement => n instanceof HTMLElement);
    const mine = (selector: string) => elements
        .flatMap(n => [n, ...Array.from(n.querySelectorAll<HTMLElement>(selector))])
        .filter(n => n.matches(selector) && !n.parentElement?.closest('pdx-tabs'));
    return {
        firstTab: mine('[data-tab]')[0]?.getAttribute('data-tab') || '',
        panels: mine('[data-tab-panel]'),
    };
}
