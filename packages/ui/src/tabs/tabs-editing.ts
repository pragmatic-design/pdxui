// pdx-tabs' editing features (#1702): the "+" button of `addable`, reordering (`reorderable`), and the
// "More tabs" menu of `overflow="menu"`. The component keeps its declarations and hands this
// controller the few things it needs of it, and imports it only once one of the three is set. The
// arithmetic is in tabs-edit.ts, the pointer drag in tabs-drag.ts, loaded only by a reorderable strip.
//
// The add button and the menu sit in a bar right after the strip, OUTSIDE the tablist: a tablist owns
// tabs and nothing else (ARIA 1.2), and a reader counting "tab 3 of 4" would count a button among
// them. As the strip's next sibling the bar shares its row (tabs.css lays the host out as a grid) and
// comes right after the tabs in the Tab order, where it is seen.
//
// On a horizontal strip the bar is laid over the strip's end rather than beside it, and the strip
// keeps that much room free at its end (reserve()). The strip's line, band or track is the theme's —
// a theme removes the line, thickens it, or draws a pill track — so the bar draws none of it and the
// strip's own runs on under the bar, in every theme.

import { uiAttr, uiString, format } from '../shared/i18n';
import { menuSplit, reorderStep, placeAt, placeDropped } from './tabs-edit';

/** pdx-dropdown-menu as the bar uses it: the entries it lists. */
interface MoreMenu extends HTMLElement {
    items: Array<{ key: string; label: string }>;
}

/** What the controller needs of the component. */
export interface TabsEditingHost {
    el: HTMLElement;
    /** This instance's tabs, in document order. */
    tabs(): HTMLElement[];
    strip(): HTMLElement | null;
    /** The active tab's value. */
    active(): string;
    activate(value: string): void;
    /** Measure the strip again: scrolled, or split between the strip and the menu. */
    fit(): void;
    vertical(): boolean;
    reorderable(): boolean;
    onAdd(): void;
    onReorder(detail: { from: number; to: number; value: string }): void;
}

export interface TabsEditing {
    /** Keeps the end of a horizontal strip free for the bar laid over it: its own padding, plus the bar. */
    reserve(): void;
    /** Splits the tabs between the strip and the menu; true when some are in the menu. */
    fitMenu(strip: HTMLElement): boolean;
    /** Builds or removes the bar's controls and the drag for these props; true while the bar is there. */
    sync(props: { add: boolean; menu: boolean; drag: boolean }): boolean;
    dispose(): void;
}

function icon(name: string): HTMLElement {
    if (!customElements.get('pdx-icon')) void import('../icon/pdx-icon.pdx');
    const i = document.createElement('pdx-icon');
    i.setAttribute('name', name);
    i.setAttribute('aria-hidden', 'true');
    return i;
}

/** What a tab is called in the menu and in an announcement: its name, without its close button. */
function tabLabel(tab: HTMLElement): string {
    const named = tab.getAttribute('aria-label');
    if (named) return named;
    let text = '';
    for (const n of Array.from(tab.childNodes)) {
        if (!(n instanceof Element && n.matches('[data-tab-close]'))) text += n.textContent ?? '';
    }
    return text.trim();
}

/** Says `text` in the host's polite live region, built the first time it is needed. */
function announce(host: HTMLElement, text: string): void {
    let live = host.querySelector<HTMLElement>(':scope > .pdx-tabs-live');
    if (!live) {
        live = document.createElement('span');
        live.className = 'pdx-sr-only pdx-tabs-live';
        live.setAttribute('aria-live', 'polite');
        host.appendChild(live);
    }
    live.textContent = text;
}

export function createTabsEditing(h: TabsEditingHost): TabsEditing {
    let bar: HTMLElement | null = null;
    let add: HTMLButtonElement | null = null;
    let more: MoreMenu | null = null;
    let dragDispose: (() => void) | null = null;
    let alive = true;

    const stripTabs = () => h.tabs().filter(t => !t.hasAttribute('data-tab-overflow'));

    // The strip's end padding is the theme's plus the bar's width. Cleared first, so the theme's own
    // padding is read and kept rather than replaced; inline, because a variant or a theme that sets
    // the strip's padding would otherwise win over a stylesheet rule.
    function reserve(): void {
        const strip = h.strip();
        if (!strip) return;
        strip.style.removeProperty('padding-inline-end');
        if (!bar || h.vertical()) return;
        const own = parseFloat(getComputedStyle(strip).paddingInlineEnd) || 0;
        strip.style.paddingInlineEnd = `${own + bar.getBoundingClientRect().width}px`;
    }

    function buildAdd(): HTMLButtonElement {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pdx-tabs-add';
        b.setAttribute('data-part', 'add');
        uiAttr(b, 'aria-label', () => uiString('tabs', 'add'));
        b.appendChild(icon('plus'));
        b.addEventListener('click', () => h.onAdd());
        return b;
    }

    function buildMore(): MoreMenu {
        if (!customElements.get('pdx-dropdown-menu')) void import('../dropdown-menu/pdx-dropdown-menu.pdx');
        const m = document.createElement('pdx-dropdown-menu') as MoreMenu;
        m.setAttribute('data-part', 'more');
        m.setAttribute('placement', 'bottom-end');
        m.hidden = true;
        m.items = [];
        // The dropdown's trigger slot, not its built-in button: an icon button, named, as "+" is.
        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.slot = 'trigger';
        trigger.className = 'pdx-tabs-more';
        uiAttr(trigger, 'aria-label', () => uiString('tabs', 'more'));
        trigger.appendChild(icon('more-horizontal'));
        m.appendChild(trigger);
        // Chosen: active, back on the strip, and focused once the menu has closed and put the focus
        // back on its button.
        m.addEventListener('pdx-select', (e) => {
            const v = (e as CustomEvent<{ key: string }>).detail?.key;
            if (!v) return;
            h.activate(v);
            requestAnimationFrame(() => {
                if (alive) h.tabs().find(t => t.getAttribute('data-tab') === v)?.focus();
            });
        });
        return m;
    }

    /** After `tab` moved from `from`: its focus kept, its new place said, and the move reported. */
    function moved(tab: HTMLElement, from: number, focused: boolean): void {
        const tabs = h.tabs();
        const to = tabs.indexOf(tab);
        // Moving a node in the document takes its focus away.
        if (focused && document.activeElement !== tab) tab.focus();
        if (to === from || to < 0) return;
        announce(h.el, format(uiString('tabs', 'moved'), { label: tabLabel(tab), position: to + 1, total: tabs.length }));
        h.fit();
        h.onReorder({ from, to, value: tab.getAttribute('data-tab') || '' });
        // An application that renders its tabs from an array writes the new order in answer, and its
        // keyed list moves the node again, which drops the focus once more. Given back a frame on,
        // unless the focus has gone somewhere else meanwhile.
        if (!focused) return;
        requestAnimationFrame(() => {
            const now = document.activeElement;
            const elsewhere = now && now !== document.body && now !== tab;
            if (alive && !elsewhere && tab.isConnected) tab.focus();
        });
    }

    /** A drop: `to` is the tab's index among the strip's tabs once it is there. */
    function onDrop(tab: HTMLElement, to: number): void {
        const from = h.tabs().indexOf(tab);
        placeDropped(tab, stripTabs(), to);
        moved(tab, from, false);
    }

    // Ctrl+Shift and the strip's arrow: the focused tab one place on or back. On the strip, so it runs
    // before the focus group's arrows on the host.
    function onKeydown(e: KeyboardEvent): void {
        if (!h.reorderable()) return;
        const tab = (e.target as HTMLElement).closest?.('[data-tab]') as HTMLElement | null;
        if (!tab || tab.closest('pdx-tabs') !== h.el) return;
        const step = reorderStep(e, h.vertical(), getComputedStyle(h.el).direction === 'rtl');
        if (step === 0) return;
        // The arrow is the move's, not the focus group's, which would also go to the next tab.
        e.preventDefault();
        e.stopPropagation();
        const tabs = h.tabs();
        const from = tabs.indexOf(tab);
        const to = from + step;
        if (to < 0 || to >= tabs.length) return;
        const focused = document.activeElement === tab;
        placeAt(tab, tabs.filter(t => t !== tab), to);
        moved(tab, from, focused);
    }
    const keyStrip = h.strip();
    keyStrip?.addEventListener('keydown', onKeydown);

    return {
        reserve,

        fitMenu(strip) {
            const tabs = h.tabs();
            for (const t of tabs) t.removeAttribute('data-tab-overflow');
            if (more) more.hidden = true;
            reserve();
            const style = getComputedStyle(strip);
            const gap = parseFloat(style.columnGap) || 0;
            const pad = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
            const widths = tabs.map(t => t.getBoundingClientRect().width);
            const active = tabs.findIndex(t => t.getAttribute('data-tab') === h.active());
            const split = (room: number) => menuSplit(widths, gap, room, active);
            // The menu's button takes room of its own: a strip that overflows is measured again with
            // it showing, and the bar's reserve grown by it.
            let hidden = split(strip.clientWidth - pad);
            if (hidden.size > 0 && more) {
                const before = bar?.getBoundingClientRect().width ?? 0;
                more.hidden = false;
                reserve();
                const grown = (bar?.getBoundingClientRect().width ?? 0) - before;
                hidden = split(strip.clientWidth - pad - grown);
            }
            tabs.forEach((t, i) => { if (hidden.has(i)) t.setAttribute('data-tab-overflow', ''); });
            if (more) {
                more.items = tabs.filter((_, i) => hidden.has(i))
                    .map(t => ({ key: t.getAttribute('data-tab') || '', label: tabLabel(t) }));
            }
            return hidden.size > 0;
        },

        sync({ add: wantAdd, menu: wantMenu, drag }) {
            const strip = h.strip();
            if (!strip) return false;
            if ((wantAdd || wantMenu) && !bar) {
                bar = document.createElement('div');
                bar.className = 'pdx-tabs-actions';
                bar.setAttribute('data-part', 'actions');
                strip.after(bar);
            }
            if (wantAdd && !add && bar) bar.prepend(add = buildAdd());
            if (!wantAdd && add) { add.remove(); add = null; }
            // After the add button: "+" follows the last tab, and the menu ends the row.
            if (wantMenu && !more && bar) bar.appendChild(more = buildMore());
            if (!wantMenu && more) {
                more.remove();
                more = null;
                for (const t of h.tabs()) t.removeAttribute('data-tab-overflow');
            }
            if (!wantAdd && !wantMenu && bar) { bar.remove(); bar = null; }
            reserve();
            if (drag && !dragDispose) {
                void import('./tabs-drag').then(({ dragTabs }) => {
                    if (!alive || dragDispose) return;
                    dragDispose = dragTabs(strip, {
                        tabs: stripTabs,
                        vertical: h.vertical(),
                        enabled: () => h.reorderable(),
                        onDrop,
                    });
                });
            }
            return !!bar;
        },

        dispose() {
            alive = false;
            keyStrip?.removeEventListener('keydown', onKeydown);
            dragDispose?.();
            dragDispose = null;
        },
    };
}
