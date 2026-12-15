// The DOM writes of pdx-tabs that need nothing of its state: linking tabs to panels, showing the
// active one, scrolling the strip to a tab, and placing the indicator under one.

/**
 * Every tab and panel as a tab and a tabpanel, linked to each other by `aria-controls` and
 * `aria-labelledby`. An id the author wrote stays, and the links use it; the rest are generated from
 * `uid`, per instance: as `pdx-tab-${value}`, two tabs on a page with a shared value would repeat
 * them, and one's tabs would control the other's panels.
 */
export function linkTabs(tabs: readonly HTMLElement[], panels: readonly HTMLElement[], uid: string): void {
    const tabIds = new Map<string, string>();
    const panelIds = new Map<string, string>();
    for (const t of tabs) {
        const v = t.getAttribute('data-tab') || '';
        if (!t.id) t.id = `${uid}-tab-${v}`;
        tabIds.set(v, t.id);
    }
    for (const p of panels) {
        const v = p.getAttribute('data-tab-panel') || '';
        if (!p.id) p.id = `${uid}-panel-${v}`;
        panelIds.set(v, p.id);
    }
    for (const t of tabs) {
        t.setAttribute('role', 'tab');
        const panelId = panelIds.get(t.getAttribute('data-tab') || '');
        if (panelId) t.setAttribute('aria-controls', panelId);
    }
    for (const p of panels) {
        p.setAttribute('role', 'tabpanel');
        const tabId = tabIds.get(p.getAttribute('data-tab-panel') || '');
        if (tabId) p.setAttribute('aria-labelledby', tabId);
    }
}

/** What a tab is called in a menu and in an announcement: its name, without its close mark. */
export function tabName(tab: HTMLElement): string {
    const named = tab.getAttribute('aria-label');
    if (named) return named;
    let text = '';
    for (const n of Array.from(tab.childNodes)) {
        if (!(n instanceof Element && n.matches('[data-tab-close]'))) text += n.textContent ?? '';
    }
    return text.trim();
}

/** The tab's close mark, if it can be closed. */
export function closeMark(tab: HTMLElement): HTMLElement | null {
    return tab.querySelector<HTMLElement>('[data-tab-close]');
}

/**
 * A closable tab (#1931): its close mark a target for the pointer and nothing else — hidden from the
 * tree, no role, no tab stop, no name of its own. A control inside a tab is nested-interactive, and a
 * named button beside it is a child a tablist may not own; as the APG tabs pattern has it, the keyboard
 * closes a tab with Delete or from its context menu, and the tab says both.
 */
export function markClosable(tabs: readonly HTMLElement[]): void {
    for (const t of tabs) {
        const mark = closeMark(t);
        if (!mark) {
            t.removeAttribute('aria-keyshortcuts');
            t.removeAttribute('aria-haspopup');
            continue;
        }
        mark.setAttribute('aria-hidden', 'true');
        mark.removeAttribute('role');
        mark.removeAttribute('tabindex');
        mark.removeAttribute('aria-label');
        t.setAttribute('aria-keyshortcuts', 'Delete Shift+F10');
        t.setAttribute('aria-haspopup', 'menu');
    }
}

/** Scroll the strip, and only the strip, so `tab` is in view. */
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * The tabs' selection and the panels' visibility for the active value, by the mount strategy:
 * `eager` and `unmount` show only the active panel; `lazy` keeps every panel ever shown
 * (`mounted`) displayed, and hides the others.
 */
export function showActive(
    tabs: readonly HTMLElement[], panels: readonly HTMLElement[], target: string, mountMode: string,
    mounted: ReadonlySet<string>,
): void {
    for (const t of tabs) {
        const isActive = t.getAttribute('data-tab') === target;
        t.setAttribute('data-part', 'tab');
        t.setAttribute('aria-selected', String(isActive));
        t.setAttribute('tabindex', isActive ? '0' : '-1');
    }
    for (const p of panels) {
        const v = p.getAttribute('data-tab-panel') || '';
        const isActive = v === target;
        p.setAttribute('data-part', 'panel');
        // The active panel is a tab stop when nothing inside it takes focus (APG): otherwise Tab from
        // the tablist would skip it and go on down the page.
        if (isActive && !p.querySelector(FOCUSABLE)) p.setAttribute('tabindex', '0');
        else p.removeAttribute('tabindex');
        if (mountMode === 'lazy') {
            p.style.display = (isActive || mounted.has(v)) ? '' : 'none';
            if (!isActive) p.setAttribute('hidden', '');
            else p.removeAttribute('hidden');
        } else {
            p.style.display = isActive ? '' : 'none';
        }
    }
}

export function revealTab(strip: HTMLElement, tab: HTMLElement): void {
    // offsetLeft is from the strip's padding edge: the strip is position: relative (tabs.css).
    const start = tab.offsetLeft;
    const end = start + tab.offsetWidth;
    if (start < strip.scrollLeft) strip.scrollLeft = start;
    else if (end > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = end - strip.clientWidth;
}

/**
 * Put the indicator under (or, vertical, beside) `tab`. Through CSS custom properties rather than
 * inline geometry, so the vertical tabs' CSS can override them without !important.
 */
export function placeIndicator(indicator: HTMLElement, strip: HTMLElement, tab: HTMLElement, vertical: boolean): void {
    const listRect = strip.getBoundingClientRect();
    const tabRect = tab.getBoundingClientRect();
    const s = indicator.style;
    if (vertical) {
        s.setProperty('--_tab-top', (tabRect.top - listRect.top) + 'px');
        s.setProperty('--_tab-height', tabRect.height + 'px');
        s.removeProperty('--_tab-left');
        s.removeProperty('--_tab-width');
    } else {
        s.setProperty('--_tab-left', (tabRect.left - listRect.left + strip.scrollLeft) + 'px');
        s.setProperty('--_tab-width', tabRect.width + 'px');
        s.removeProperty('--_tab-top');
        s.removeProperty('--_tab-height');
    }
}
