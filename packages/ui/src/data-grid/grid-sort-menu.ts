// Grid «Sort» — the card layout's way to sort (#1614).
//
// In cards the header row is not drawn, and with it go the carets a reader sorts by. The grid offers
// the same choice as a menu: each sortable column, ascending and descending, the one in force
// checked. It is built only when the grid can turn into cards (`mobile-layout="cards"`), and the
// design CSS shows it only while the grid IS cards, so a wide grid keeps its header and no extra button.

import type { GridContext, AnyColumn } from './grid-context';
import { t } from './grid-i18n';
import { gridTool, openToolMenu } from './grid-tools';

/** The columns a reader may sort by: visible, sortable, not a command column. */
export function sortableColumns(gc: GridContext): AnyColumn[] {
    return (gc.grid?.columns.peek() as AnyColumn[] ?? []).filter(c => c.visible && c.sortable);
}

/** The «Sort» button, or null when no column is sortable. */
export function buildSortMenuButton(gc: GridContext): HTMLButtonElement | null {
    if (sortableColumns(gc).length === 0) return null;
    const btn = gridTool('sort', 'toolbar.sort', true);
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const active = gc.grid?.sortState.peek()[0];
        openToolMenu(btn, sortableColumns(gc).flatMap(col => (['asc', 'desc'] as const).map(dir => ({
            label: t('sort.option')
                .replace('{column}', String(col.header ?? col.field))
                .replace('{dir}', t(dir === 'asc' ? 'sort.asc' : 'sort.desc')),
            checked: active?.field === col.field && active.dir === dir,
            select: () => gc.grid?.sort(String(col.field), dir),
        }))), t('toolbar.sortMenu'), { radio: true, left: true });
    });
    return btn;
}
