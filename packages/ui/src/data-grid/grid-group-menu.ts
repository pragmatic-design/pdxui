// Grid «Group by» — the toolbar's menu of groupable columns, and the chip of the grouping.
//
// Without it, the only ways a reader could ask the grid to group would be a drag onto the group bar
// and the `groupBy` prop: a gesture no keyboard and no finger makes, and an author's choice. A column
// opts in with `groupable`; this is the menu that offers them and the chip that shows the choice.

import type { GroupDescriptor } from '@pdxui/core';
import type { GridContext, AnyColumn } from './grid-context';
import { t } from './grid-i18n';
import { gridChip, gridTool, openToolMenu } from './grid-tools';

/** The columns a reader may group by. */
export function groupableColumns(gc: GridContext): AnyColumn[] {
    return (gc.grid?.columns.peek() as AnyColumn[] ?? []).filter(c => (c.def as { groupable?: boolean }).groupable === true);
}

/** The grouping in force, as descriptors. */
function currentGroup(gc: GridContext): GroupDescriptor[] {
    const g = gc.grid?.source.group;
    const value = typeof g === 'function' ? g() : [];
    return Array.isArray(value) ? value : [];
}

/**
 * The toolbar's «Group by» button, or null when no column is groupable. One level: a reader who
 * picks a second column replaces the first, which is what a menu of radios says it does.
 */
export function buildGroupButton(gc: GridContext): HTMLButtonElement | null {
    if (groupableColumns(gc).length === 0) return null;
    const btn = gridTool('group', 'group.by', true);
    btn.dataset.gridGroup = '';
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const active = currentGroup(gc)[0]?.field;
        openToolMenu(btn, [
            { label: t('group.none'), checked: !active, select: () => gc.grid?.source.setGroup([]) },
            ...groupableColumns(gc).map(col => ({
                label: String(col.header ?? col.field),
                checked: active === col.field,
                select: () => gc.grid?.source.setGroup([{ field: String(col.field) }]),
            })),
        ], t('group.by'), { radio: true });
    });
    return btn;
}

/** The chip of each grouping level, beside the sort's, with the ✕ that takes it away. */
export function buildGroupChips(gc: GridContext): HTMLElement[] {
    const cols = gc.grid?.columns.peek() as AnyColumn[] ?? [];
    return currentGroup(gc).map(desc => {
        const header = String(cols.find(c => c.field === desc.field)?.header || desc.field);
        return gridChip('group', t('group.chip').replace('{column}', header), t('group.remove').replace('{column}', header), () => {
            gc.grid?.source.setGroup(currentGroup(gc).filter(g => g.field !== desc.field));
        });
    });
}
