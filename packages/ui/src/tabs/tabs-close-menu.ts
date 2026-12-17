// The context menu of a closable tab (#1931), opened with Shift+F10, the context-menu key or a right
// click. It is how the keyboard and a screen reader reach "Close" by name: the close mark inside the
// tab is hidden from the tree, as the APG tabs pattern allows ("the delete function is available in a
// context menu"). The menu is the library's small menu (grid-menu.ts, as the rich text's toolbar uses
// it); pdx-tabs imports this module the first time a menu opens, so a strip that never opens one does
// not carry it or its stylesheet.

import '@pdxui/design/components/menu.css';
import { openGridMenu } from '../data-grid/grid-menu';
import { uiString } from '../shared/i18n';
import './tabs-strings';
import { tabName } from './tabs-dom';

export interface CloseMenuActions {
    /** How many closable tabs "Close other tabs" and "Close tabs after this one" would close. */
    others: number;
    after: number;
    close(): void;
    closeOthers(): void;
    closeAfter(): void;
}

const MARGIN = 8;

/** Under the tab, kept inside the viewport. */
function placeUnder(menu: HTMLElement, rect: DOMRect): void {
    menu.style.top = `${rect.bottom + 4}px`;
    menu.style.left = `${Math.max(MARGIN, Math.min(rect.left, window.innerWidth - menu.offsetWidth - MARGIN))}px`;
}

/** Open the close menu of `tab`; an entry with nothing to close is there, and unavailable. */
export function openCloseMenu(tab: HTMLElement, a: CloseMenuActions): void {
    openGridMenu(tab, [
        { label: uiString('tabs', 'close'), select: a.close },
        { label: uiString('tabs', 'closeOthers'), disabled: a.others === 0, select: a.closeOthers },
        { label: uiString('tabs', 'closeAfter'), disabled: a.after === 0, select: a.closeAfter },
    ], {
        label: tabName(tab),
        menuClass: 'pdx-menu',
        itemClass: 'pdx-menu-item',
        place: placeUnder,
    });
}
