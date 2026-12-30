// Grid header filter popover — delegates to shared filter-popover module.
// Bridges GridContext with the standalone filter popover. A chunk of its own, loaded through
// grid-parts.ts (#1975); what the header and the filter row read about a column's filter is
// grid-filter-fields.ts.

import type { GridContext, AnyColumn } from './grid-context';
import { t } from './grid-i18n';
import '../button/pdx-button.pdx';
import {
    openFilterPopoverFor, closeFilterPopover as closeSharedPopover,
    stateToFilter, makeFilterDialog, createEmptyState,
} from '../shared/filter-popover';
import type { FilterConditionState } from '../shared/filter-popover';
import { colToFieldInfo } from './grid-filter-fields';

// ─── Popover management ─────────────────────────────────────

export function closeFilterPopover(gc?: GridContext): void {
    closeSharedPopover(gc);
}

export async function openFilterPopover(
    gc: GridContext,
    col: AnyColumn,
    anchorEl: HTMLElement,
    current: () => boolean = () => true,
    pointer = false,
): Promise<void> {
    const fieldInfo = colToFieldInfo(col);
    const state = gc.popoverFilters[col.field]?.state ?? createEmptyState(fieldInfo);

    // The page's popover: the `filterPopover(column, apply, clear)` snippet. One that draws nothing
    // for this column leaves it to the grid's own.
    const custom = gc.customFilterPopover(col);
    if (custom && openCustomPopover(gc, col, anchorEl, custom)) return;

    const callbacks = {
        onApply: (s: FilterConditionState) => {
            const filter = stateToFilter(col.field, s, fieldInfo.type);
            if (filter) gc.popoverFilters[col.field] = { state: s, filter };
            else delete gc.popoverFilters[col.field];
            applyPopoverFilters(gc);
        },
        onClear: () => { delete gc.popoverFilters[col.field]; applyPopoverFilters(gc); },
        onClose: () => {},
    };
    // Focus returns to this column's funnel as it is at close: the header is rebuilt — on Apply
    // always, to mark the column filtered — and the anchor may be gone by then.
    const opener = () => funnelOf(gc, col.field) ?? (anchorEl.isConnected ? anchorEl : null);

    return openFilterPopoverFor(fieldInfo, state, anchorEl, callbacks, { opener, current, owner: gc, pointer, source: gc.grid?.source });
}

/** A column's header filter button, as the header is now. */
export function funnelOf(gc: GridContext, field: string): HTMLElement | null {
    return gc.getHeaderEl?.()?.querySelector<HTMLElement>(
        `[role="columnheader"][data-field="${CSS.escape(field)}"] .pdx-dg-filter-icon`) ?? null;
}

// ─── The page's popover (grid-specific) ────────────────────

/** Open the popover the page draws; false, and nothing opened, when it draws nothing for this column. */
function openCustomPopover(
    gc: GridContext,
    col: AnyColumn,
    anchorEl: HTMLElement,
    draw: (apply: () => void, clear: () => void) => Node | null,
): boolean {
    const popover = document.createElement('div');
    popover.className = 'pdx-dg-filter-popover';
    popover.style.position = 'fixed';
    popover.style.zIndex = '1000';

    const title = document.createElement('div');
    title.className = 'pdx-dg-fp-title';
    title.textContent = t('filter.title').replace('{field}', col.header);
    popover.appendChild(title);

    // A dialog like the built-in popover. Apply and Clear close THIS popover, not through
    // closeFilterPopover(), which closes the shared one and would leave a custom popover open after Apply.
    const dialog = makeFilterDialog(popover, () => col.header,
        () => funnelOf(gc, col.field) ?? (anchorEl.isConnected ? anchorEl : null), () => dialog.closing(cleanup));
    const applyFn = () => dialog.closing(() => { applyPopoverFilters(gc); cleanup(); });
    const clearFn = () => dialog.closing(() => { delete gc.popoverFilters[col.field]; applyPopoverFilters(gc); cleanup(); });
    const content = draw(applyFn, clearFn);
    if (!content) return false;
    closeFilterPopover();
    popover.appendChild(content);

    const rect = anchorEl.getBoundingClientRect();
    popover.style.top = `${rect.bottom + 4}px`;
    if (rect.left + 270 > window.innerWidth) {
        popover.style.right = `${window.innerWidth - rect.right}px`;
    } else {
        popover.style.left = `${rect.left}px`;
    }

    document.body.appendChild(popover);

    const cleanup = () => {
        popover.remove();
        document.removeEventListener('pointerdown', onOut, true);
    };
    const onOut = (e: MouseEvent) => {
        if (!popover.contains(e.target as Node) && e.target !== anchorEl) cleanup();
    };
    setTimeout(() => document.addEventListener('pointerdown', onOut, true), 0);
    return true;
}

// ─── Apply popover filters to DataSource ────────────────────

function applyPopoverFilters(gc: GridContext): void {
    if (!gc.grid) return;

    gc.grid.source.setFilter(Object.values(gc.popoverFilters).map(entry => entry.filter));
}
