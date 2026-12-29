// Grid header — column headers with sort carets, filter icon, resize handles, checkbox.
// Supports column groups (BUG 7): when any visible column belongs to a group (`children`),
// the header renders as a two-row stack (group labels on top, leaf headers below). Columns
// WITHOUT a group render identically to the flat single-row header (feature-detected).

import { generatedId } from '@pdxui/core';
import type { GridContext, AnyColumn } from './grid-context';
import { gridBox, applyColAlign, applyColSize, applyTrackSize, GRID_WIDGET, canFilter, canResize, canReorder } from './grid-context';
import { openGridMenu, closeGridMenu } from './grid-menu';
import { gridIcons } from './grid-tools';
import { isColumnFiltered } from './grid-filter-fields';
import { openColumnFilter } from './grid-parts';
import { t } from './grid-i18n';
import { uiAttr } from '../shared/i18n';

// Kept outside the context exposed to rendering callbacks.
const resizing = new WeakMap<GridContext, () => void>();

export function cancelResize(gc: GridContext): void {
    resizing.get(gc)?.();
    const header = gc.getHeaderEl?.();
    if (header) closeGridMenu(header);
}

/**
 * Leading spacer cells (row-detail chevron + selection checkbox) shared by both header modes.
 *
 * Their names go through `uiAttr`, so a dictionary that arrives after the grid is on screen reaches
 * them. The grid's reactive effect rebuilds this header, which covers most of it — but
 * not every path: a header built in a branch where the effect's frame finds nothing to replace
 * keeps what it was born with, and would keep `Details` on an otherwise translated page.
 * These three are one per GRID rather than one per row, so the registry
 * `uiAttr` keeps stays small, which is why the rest of this component does not use it.
 * They are columnheaders, so the header row has as many cells as a body row and the arrows keep
 * their column moving between them; an empty one is named by what its column holds.
 *
 * A two-row header draws them in both rows: the top ones span the two (aria-rowspan), and the leaf
 * row's are `layoutOnly` spacers — no role, and no second select-all checkbox.
 */
function buildLeadingCells(gc: GridContext, target: HTMLElement, rowSpan = 1, layoutOnly = false): void {
    const asHeader = (cell: HTMLElement) => {
        cell.setAttribute('role', 'columnheader');
        if (rowSpan > 1) cell.setAttribute('aria-rowspan', String(rowSpan));
    };
    // Expand column spacer (for row detail chevrons)
    if (gc.isExpandable()) {
        const expandSpacer = gridBox('th pdx-dg-expand-cell');
        if (!layoutOnly) {
            asHeader(expandSpacer);
            uiAttr(expandSpacer, 'aria-label', () => t('detail.column'));
        }
        target.appendChild(expandSpacer);
    }

    // Selection checkbox header
    if (gc.getSelectionMode() !== 'none') {
        const checkCell = gridBox('th pdx-dg-checkbox');
        if (layoutOnly) {
            target.appendChild(checkCell);
            return;
        }
        asHeader(checkCell);
        if (gc.getSelectionMode() === 'multiple') {
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.setAttribute(GRID_WIDGET, '');
            uiAttr(cb, 'aria-label', () => t('selectAll'));
            cb.addEventListener('change', () => {
                // Inline select-all logic delegated to selection module via callback
                gc.emit('__select-all', {});
            });
            checkCell.appendChild(cb);
        } else {
            uiAttr(checkCell, 'aria-label', () => t('selection.column'));
        }
        target.appendChild(checkCell);
    }
}

/** Read both tracks at pointer-down. Preview and commit use the same clamped
 * displacement. Only the commit changes saved state or notifies the app. */
function divider(gc: GridContext, field: string, peer: string, width: number) {
    const cols = gc.grid?.columns.peek();
    const a = cols?.find(c => c.field === field);
    const b = cols?.find(c => c.field === peer);
    const cell = gc.getHeaderEl?.()?.querySelector<HTMLElement>('[role="columnheader"][data-field="' + CSS.escape(peer) + '"]');
    if (!a || !b || !cell) return null;
    const other = cell.getBoundingClientRect().width;
    // A fitted label is allowed to truncate on a manual resize. Otherwise the
    // first drag cannot grow a neighbour until the fitted column is widened.
    const lo = Math.max((a.resizeMinWidth ?? a.minWidth) - width, other - b.maxWidth);
    const hi = Math.min(a.maxWidth - width, other - (b.resizeMinWidth ?? b.minWidth));
    return (delta: number, commit: boolean) => {
        const d = Math.max(lo, Math.min(hi, delta));
        if (commit) {
            if (d) gc.grid?.resize(field, width + d, { field: peer, width: other - d });
        } else {
            gc.previewWidths?.(new Map([[field, width + d], [peer, other - d]]));
        }
    };
}

/** Build a single leaf column header cell (sort caret, filter icon, resize handle, drag reorder). */
function buildColumnTh(gc: GridContext, col: AnyColumn, root: HTMLElement, next?: AnyColumn): HTMLElement {
    // Drag reorder state (per-th; shared cleanup queries `root`)
    let dragField: string | null = null;

    const th = gridBox('th');
    th.dataset.part = 'column-header';
    if (col.sortable) th.classList.add('pdx-dg-th-sortable');
    applyColAlign(th, col);
    applyColSize(th, col);
    th.setAttribute('role', 'columnheader');
    th.setAttribute('data-field', col.field);

    // Drag reorder (if column is reorderable)
    if (canReorder(col)) {
        th.draggable = true;
        th.addEventListener('dragstart', (e) => {
            dragField = col.field;
            th.classList.add('pdx-dg-th-dragging');
            e.dataTransfer!.effectAllowed = 'copyMove';
            e.dataTransfer!.setData('text/plain', col.field);
        });
        th.addEventListener('dragend', () => {
            dragField = null;
            th.classList.remove('pdx-dg-th-dragging');
            // Remove all drop indicators
            root.querySelectorAll('.pdx-dg-th-drop-target').forEach(el =>
                el.classList.remove('pdx-dg-th-drop-target', 'pdx-dg-th-drop-left', 'pdx-dg-th-drop-right'));
        });
        th.addEventListener('dragover', (e) => {
            if (!dragField || dragField === col.field) return;
            e.preventDefault();
            e.dataTransfer!.dropEffect = 'move';
            // Show drop indicator (left or right half)
            const rect = th.getBoundingClientRect();
            const isLeft = e.clientX < rect.left + rect.width / 2;
            th.classList.add('pdx-dg-th-drop-target');
            th.classList.toggle('pdx-dg-th-drop-left', isLeft);
            th.classList.toggle('pdx-dg-th-drop-right', !isLeft);
        });
        th.addEventListener('dragleave', () => {
            th.classList.remove('pdx-dg-th-drop-target', 'pdx-dg-th-drop-left', 'pdx-dg-th-drop-right');
        });
        th.addEventListener('drop', (e) => {
            e.preventDefault();
            if (!dragField || dragField === col.field) return;
            gc.grid?.reorder(dragField, col.field);
            dragField = null;
        });
    }

    // A sortable header's label and carets are a button: the sort is reachable from the keyboard
    // (Enter/Space are its click, which bubbles to the th's handler) and the columnheader says how
    // the column is sorted. aria-sort goes on the primary sort column only — ARIA asks for one at a
    // time — and every other sortable header is "none".
    let sortBtn: HTMLButtonElement | null = null;
    if (col.sortable) {
        sortBtn = document.createElement('button');
        sortBtn.type = 'button';
        sortBtn.className = 'pdx-dg-sort-btn';
        sortBtn.setAttribute(GRID_WIDGET, '');
        const primary = col.sortIndex <= 0 && !!col.sortDir;
        th.setAttribute('aria-sort', primary ? (col.sortDir === 'asc' ? 'ascending' : 'descending') : 'none');
    }
    const labelHost: HTMLElement = sortBtn ?? th;

    // The label — the default text or a header:{field} slot's content — lives in ONE span, the flex
    // squeeze target that truncates with an ellipsis in a narrow column. It is also the header's
    // name (#263): without aria-labelledby the columnheader is named by everything inside it, the
    // sort button's text and the filter button's label, «Name Filter Name». The two buttons keep
    // their own names for when they are focused.
    const label = document.createElement('span');
    label.className = 'pdx-dg-th-label';
    label.id = generatedId('pdx-dg-th-label');
    const customHeader = gc.customHeader(col);
    if (customHeader) {
        label.appendChild(customHeader);
    } else {
        label.textContent = col.header;
        // Tooltip for truncated text. On a sortable header the button's own title carries the
        // name AND how to add it to the sort; a title here would hide it under the label.
        if (!sortBtn) label.title = col.header;
    }
    labelHost.appendChild(label);
    th.setAttribute('aria-labelledby', label.id);
    if (sortBtn) sortBtn.title = t('sort.hint').replace('{column}', String(col.header ?? col.field));

    // Sort indicator — stacked caret pattern
    if (sortBtn) {
        const sortWrap = document.createElement('span');
        sortWrap.className = 'pdx-dg-sort';
        sortWrap.setAttribute('aria-hidden', 'true');
        if (col.sortDir) sortWrap.dataset.sort = col.sortDir;
        sortBtn.appendChild(sortWrap);
        th.appendChild(sortBtn);

        // Multi-sort position, whenever there is more than one level, with a toolbar or without: the
        // chips recap the sort, but the headers are where the order is read. Said as well as drawn:
        // the columnheader describes its position; the number itself is decoration.
        const levels = gc.grid?.sortState.peek().length ?? 0;
        if (col.sortIndex >= 0 && levels > 1) {
            const badge = document.createElement('span');
            badge.className = 'pdx-dg-sort-badge';
            badge.setAttribute('aria-hidden', 'true');
            badge.textContent = String(col.sortIndex + 1);
            th.appendChild(badge);
            th.setAttribute('aria-description', t('sort.position')
                .replace('{n}', String(col.sortIndex + 1))
                .replace('{total}', String(levels))
                .replace('{dir}', t(col.sortDir === 'desc' ? 'sort.desc' : 'sort.asc')));
        }

        th.addEventListener('click', (e) => {
            gc.grid?.sort(col.field, undefined, e.shiftKey);
        });
        // Shift+Enter / Shift+Space add to the sort, as Shift+click does. A button's keyboard click
        // does not carry the Shift everywhere, so the key is read here and the click never happens.
        sortBtn.addEventListener('keydown', (e) => {
            if (!e.shiftKey || (e.key !== 'Enter' && e.key !== ' ')) return;
            e.preventDefault();
            e.stopPropagation();
            gc.grid?.sort(col.field, undefined, true);
        });
    }

    // Filter icon (funnel) — show unless inline filter row is active (redundant)
    if (canFilter(col) && !gc.hasFilterRow()) {
        const filterBtn = document.createElement('button');
        filterBtn.type = 'button';   // not submit: a grid inside a form would submit it
        filterBtn.className = 'pdx-dg-filter-icon';
        if (isColumnFiltered(gc, col.field)) filterBtn.classList.add('active');
        filterBtn.setAttribute('aria-label', t('filter.forColumn').replace('{column}', String(col.header ?? '')));
        // Inline SVG filter funnel — tiny, no pdx-icon overhead
        filterBtn.innerHTML = gridIcons.funnel;
        filterBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // Don't trigger sort
            // The FUNNEL is the anchor, not the header cell: anchored to the cell, the popover
            // would open at the column's left edge, a column's width away from what was clicked.
            // The column menu passes its own button.
            void openColumnFilter(gc, col, filterBtn, e.detail > 0);
        });
        th.appendChild(filterBtn);
    }

    // Resize handle
    const fit = gc.fitResize?.();
    if (canResize(col) && (!fit || (next && canResize(next)))) {
        const handle = gridBox('resize-handle');
        if (fit) handle.dataset.part = 'divider';
        function measure() {
            const width = th.getBoundingClientRect().width;
            // Read the current bounds once. A previous resize can change the model
            // without replacing the header, so the closure's widths can be stale.
            const pair = fit && next ? divider(gc, col.field, next.field, width) : null;
            if (fit && !pair) return;
            // A sticky track grows towards the scrolling area, regardless of writing direction.
            const frozen = !fit && col.frozen;
            const direction = frozen ? (frozen === 'right' ? -1 : 1) : getComputedStyle(th).direction === 'rtl' ? -1 : 1;
            const surface = root.parentElement;
            const tracks = () => root.querySelectorAll<HTMLElement>('[role="columnheader"][data-field]');
            let growth = Infinity;
            if (frozen && surface) {
                // Count each field once, excluding group labels and layout placeholders.
                // Keep one scrolling column visible, up to a third of the viewport.
                let used = 0;
                let middle = 0;
                for (const cell of tracks()) {
                    if (cell.style.left || cell.style.right) used += cell.getBoundingClientRect().width;
                    else middle ||= cell.offsetWidth;
                }
                const space = surface.clientWidth;
                if (middle) growth = Math.max(0, space - used - Math.min(middle, space / 3));
            }
            return { width, pair, surface, frozen, tracks, direction, growth };
        }
        const target = sortBtn ?? th.querySelector('button') ?? th;
        if (target === th) target.tabIndex = 0;
        target.setAttribute('aria-keyshortcuts', 'Alt+Shift+ArrowLeft Alt+Shift+ArrowRight Shift+F10');
        th.addEventListener('keydown', e => {
            if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey || resizing.has(gc)
                || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
            const metrics = measure();
            if (!metrics) return;
            e.preventDefault();
            e.stopPropagation();
            const delta = metrics.direction * (e.key === 'ArrowRight' ? 10 : -10);
            if (metrics.pair) metrics.pair(delta, true);
            else gc.grid?.resize(col.field, metrics.width + Math.min(delta, metrics.growth));
        });
        handle.addEventListener('pointerdown', (e) => {
            if (resizing.has(gc) || e.button !== 0 || !e.isPrimary) return;
            e.stopPropagation();
            e.preventDefault();
            const metrics = measure();
            if (!metrics) return;
            const { width, pair, surface, frozen, tracks, direction, growth } = metrics;
            const style = document.body.style;
            const { cursor, userSelect } = style;
            handle.classList.add('active');
            style.cursor = 'col-resize';
            style.userSelect = 'none';

            // The header can be replaced during a drag. Capture on the stable
            // scroll container once movement begins, preserving double-click.
            const controller = new AbortController();
            const { signal } = controller;
            let frame = 0;
            let x = e.clientX;
            let preview = false;
            const flush = () => {
                frame = 0;
                const delta = direction * (x - e.clientX);
                if (pair) pair(delta, false);
                else gc.grid?.resize(col.field, width + Math.min(delta, growth));
            };
            const stop = () => {
                controller.abort();
                cancelAnimationFrame(frame);
                if (preview || pair) gc.previewWidths?.(null);
                if (surface?.hasPointerCapture(e.pointerId)) surface.releasePointerCapture(e.pointerId);
                handle.classList.remove('active');
                style.cursor = cursor;
                style.userSelect = userSelect;
                resizing.delete(gc);
            };
            resizing.set(gc, stop);
            document.addEventListener('pointermove', ev => {
                if (ev.pointerId !== e.pointerId || ev.clientX === x) return;
                if (!surface?.hasPointerCapture(e.pointerId)) surface?.setPointerCapture(e.pointerId);
                // Measure only once. Flex siblings before this edge must not absorb
                // the drag until release, or the last edge never moves (#1493).
                if (!pair && !preview && !frozen) {
                    const widths = new Map<string, number>();
                    for (const cell of tracks()) {
                        if (cell === th) break;
                        if (cell.style.flexGrow) widths.set(cell.dataset.field!, cell.getBoundingClientRect().width);
                    }
                    if (widths.size) gc.previewWidths?.(widths);
                    preview = true;
                }
                x = ev.clientX;
                if (!frame) frame = requestAnimationFrame(flush);
            }, { signal });
            const end = (ev: PointerEvent) => {
                if (ev.pointerId !== e.pointerId) return;
                if (ev.type === 'lostpointercapture' && ev.target !== surface && surface?.hasPointerCapture(e.pointerId)) return;
                const commit = ev.type === 'pointerup' && (frame || x !== ev.clientX);
                stop();
                if (pair) {
                    if (ev.type === 'pointerup' && ev.clientX !== e.clientX) pair(direction * (ev.clientX - e.clientX), true);
                } else if (commit) {
                    x = ev.clientX;
                    flush();
                }
            };
            for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
                document.addEventListener(type, end, { signal });
            }
            window.addEventListener('blur', stop, { signal });
        });
        const reset = () => {
            if (fit && next) gc.grid?.resetWidths(col.field, next.field);
            else gc.grid?.resetWidth(col.field);
        };
        handle.title = t('width.hint');
        handle.addEventListener('dblclick', e => {
            e.stopPropagation();
            reset();
        });
        const menu = (e: Event) => {
            e.preventDefault();
            e.stopPropagation();
            cancelResize(gc);
            const anchor = e instanceof KeyboardEvent && e.target instanceof HTMLElement ? e.target : th;
            openGridMenu(anchor, [
                { label: t(fit ? 'width.pair' : 'width.one'), select: reset },
                { label: t('width.all'), select: () => gc.grid?.resetWidths() },
            ], {
                label: t('width.menu'),
                menuClass: 'pdx-dg-col-menu',
                itemClass: 'pdx-dg-col-menu-item',
                place: menu => {
                    const rect = handle.getBoundingClientRect();
                    const x = getComputedStyle(th).direction === 'rtl' ? rect.left - menu.offsetWidth : rect.right;
                    menu.style.left = Math.max(0, Math.min(x, innerWidth - menu.offsetWidth)) + 'px';
                    menu.style.top = Math.max(0, Math.min(rect.bottom, innerHeight - menu.offsetHeight)) + 'px';
                },
            });
        };
        handle.addEventListener('contextmenu', menu);
        handle.addEventListener('click', e => {
            // Neither click of a double-click on the divider should sort the header.
            e.stopPropagation();
            if ('pointerType' in e && e.pointerType === 'touch') menu(e);
        });
        th.addEventListener('keydown', e => {
            if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) menu(e);
        });
        th.appendChild(handle);
    }

    return th;
}

/** Flat single-row header (original behaviour — every column is top-level). */
function buildFlatHeader(gc: GridContext, cols: AnyColumn[]): HTMLElement {
    const header = gridBox('header', 'row');
    header.dataset.part = 'header';

    buildLeadingCells(gc, header);

    const visible = cols.filter(c => c.visible);
    for (const [i, col] of visible.entries()) {
        header.appendChild(buildColumnTh(gc, col, header, visible[i + 1]));
    }
    return header;
}

/** Group label cell spanning its leaf columns (aria-colspan). Width = Σ leaf widths. */
function buildGroupCell(header: string, leafCols: AnyColumn[]): HTMLElement {
    const cell = gridBox('th pdx-dg-th-group', 'columnheader');
    cell.setAttribute('aria-colspan', String(leafCols.length));

    let flex = 0, width = 0, min = 0;
    for (const col of leafCols) {
        flex += col.flex;
        width += col.width;
        min += col.minWidth;
    }
    applyTrackSize(cell, flex, width, min);

    const label = document.createElement('span');
    label.className = 'pdx-dg-th-label';
    label.textContent = header;
    label.title = header;
    cell.appendChild(label);
    return cell;
}

/** Two-row header: group labels on top, leaf headers below. Top-level columns span both rows. */
function buildGroupedHeader(gc: GridContext, cols: AnyColumn[]): HTMLElement {
    const container = gridBox('header pdx-dg-header-grouped');

    const topRow = gridBox('header-row pdx-dg-header-top', 'row');

    const leafRow = gridBox('header-row pdx-dg-header-leaf', 'row');

    // Leading spacers in BOTH rows → columns stay aligned across the two levels.
    buildLeadingCells(gc, topRow, 2);
    buildLeadingCells(gc, leafRow, 1, true);

    // Partition visible columns into consecutive runs by group (order preserved).
    const visibleCols = cols.filter(c => c.visible);
    const runs: { id: string | null; header: string | null; cols: AnyColumn[] }[] = [];
    for (const col of visibleCols) {
        const gid = col.groupId ?? null;
        const last = runs[runs.length - 1];
        if (last && gid !== null && last.id === gid) last.cols.push(col);
        else runs.push({ id: gid, header: col.group ?? null, cols: [col] });
    }

    let index = 0;
    for (const run of runs) {
        if (run.id === null) {
            // Top-level column: real header cell spans both rows; a placeholder keeps the
            // leaf row aligned to the same column width.
            const col = run.cols[0];
            const th = buildColumnTh(gc, col, container, visibleCols[++index]);
            th.classList.add('pdx-dg-th-span');
            th.setAttribute('aria-rowspan', '2');   // the placeholder below it is layout only
            topRow.appendChild(th);

            const ph = gridBox('th pdx-dg-th-leaf-placeholder');
            applyColSize(ph, col);
            leafRow.appendChild(ph);
        } else {
            topRow.appendChild(buildGroupCell(run.header ?? '', run.cols));
            for (const col of run.cols) {
                leafRow.appendChild(buildColumnTh(gc, col, container, visibleCols[++index]));
            }
        }
    }

    container.appendChild(topRow);
    container.appendChild(leafRow);
    return container;
}

export function buildHeader(gc: GridContext, cols: AnyColumn[]): HTMLElement {
    // Feature-detect column groups: only pay the two-row cost when a visible column has a group.
    const hasGroups = cols.some(c => c.visible && (c.groupId ?? null) !== null);
    return hasGroups ? buildGroupedHeader(gc, cols) : buildFlatHeader(gc, cols);
}

/**
 * Put `next` in place of the header `current`, keeping the focus on the control that had it (#1494).
 *
 * The header is rebuilt after every change of rows — an Apply in a column's filter marks the column
 * filtered — and the focused control went with it: focus fell to the grid's tab stop, the column's
 * sort button, with a ring round its label, after the popover had given it back to the funnel. The
 * control is found again in the new header by its column and its class.
 */
export function replaceHeader(current: HTMLElement, next: HTMLElement): void {
    closeGridMenu(current);
    const parent = current.parentElement;
    if (!parent) return;
    const active = document.activeElement as HTMLElement | null;
    let field: string | null = null;
    let cls: string | null = null;
    if (active && active !== current && current.contains(active)) {
        field = active.closest('[role="columnheader"]')?.getAttribute('data-field') ?? null;
        cls = active.classList[0] ?? null;
    }
    parent.replaceChild(next, current);
    if (field === null || cls === null) return;
    const cell = next.querySelector<HTMLElement>(`[role="columnheader"][data-field="${CSS.escape(field)}"]`);
    cell?.querySelector<HTMLElement>(`.${CSS.escape(cls)}`)?.focus({ preventScroll: true });
}
