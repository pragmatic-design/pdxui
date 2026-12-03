// Grid «Sort» — the card layout's way to sort (#1614).
//
// In cards the header row is not drawn, and with it go the carets a reader sorts by. The grid offers
// the same choice as a menu: each sortable column, ascending and descending, the one in force
// checked. It is built only when the grid can turn into cards (`mobile-layout="cards"`), and the
// design CSS shows it only while the grid IS cards, so a wide grid keeps its header and no extra button.

import type { GridContext, AnyColumn } from './grid-context';
import { openGridMenu } from './grid-menu';
import { t } from './grid-i18n';
import { i18nMark } from './grid-chrome-strings';

/** The columns a reader may sort by: visible, sortable, not a command column. */
export function sortableColumns(gc: GridContext): AnyColumn[] {
    return (gc.grid?.columns.peek() as AnyColumn[] ?? []).filter(c => c.visible && c.sortable);
}

/** The «Sort» button, or null when no column is sortable. */
export function buildSortMenuButton(gc: GridContext): HTMLButtonElement | null {
    if (sortableColumns(gc).length === 0) return null;
    const btn = document.createElement('button');
    btn.type = 'button';   // not submit: a grid inside a form would submit it
    btn.className = 'pdx-dg-toolbar-btn pdx-dg-sort-menu-btn';
    btn.setAttribute('aria-haspopup', 'menu');
    btn.setAttribute('aria-expanded', 'false');   // the menu keeps it in step
    btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/></svg>';
    // A word beside the icon: on a phone the button has the room, and «Sort» is what it does.
    const text = document.createElement('span');
    i18nMark(text, 'toolbar.sort', 'text');
    btn.appendChild(text);
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const active = gc.grid?.sortState.peek()[0];
        openGridMenu(btn, sortableColumns(gc).flatMap(col => (['asc', 'desc'] as const).map(dir => ({
            label: t('sort.option')
                .replace('{column}', String(col.header ?? col.field))
                .replace('{dir}', t(dir === 'asc' ? 'sort.asc' : 'sort.desc')),
            checked: active?.field === col.field && active.dir === dir,
            select: () => gc.grid?.sort(String(col.field), dir),
        }))), {
            label: t('toolbar.sortMenu'),
            radio: true,
            menuClass: 'pdx-dg-col-menu',
            itemClass: 'pdx-dg-col-menu-item',
            place: (menu, rect) => {
                menu.style.top = `${rect.bottom + 4}px`;
                menu.style.left = `${Math.max(0, rect.left)}px`;
            },
        });
    });
    return btn;
}
