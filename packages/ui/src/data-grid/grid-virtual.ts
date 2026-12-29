// Grid virtual scroll — simple scroll-based rendering for large datasets.
// Renders only visible rows + overscan based on scrollTop and fixed row height.
// No external virtualizer dependency — direct DOM manipulation.

import { gridBox } from './grid-context';
import type { WindowedGrid, AnyColumn } from './grid-context';
import { collectDisposers } from '@pdxui/core';
import { renderRow } from './grid-body';
import { retainRow } from './grid-delegate';
import { fixedWindow } from '../shared/fixed-window';

export interface VirtualScrollState {
    update: () => void;
    dispose: () => void;
}

export function setupVirtualScroll(
    gc: WindowedGrid,
    bodyEl: HTMLElement,
    requestedRowHeight: number,
    maxHeight: number,
    getRows: () => Record<string, unknown>[],
    getCols: () => AnyColumn[],
    fill = false,
): VirtualScrollState & { updateRows(): void } {
    // A row is a touch target: CSS gives .pdx-dg-row min-block-size: var(--pdx-target-min), which
    // is 44px under a coarse pointer. Rows are placed here by number, so they use the same one, or a
    // 44px row would sit under the next one placed 42px further down.
    const targetMin = parseFloat(getComputedStyle(bodyEl).getPropertyValue('--pdx-target-min')) || 0;
    const rowHeight = Math.max(requestedRowHeight, targetMin);

    // Body = scroll container. In fill mode the height comes from the flex layout
    // (CSS .pdx-dg-fill → body flex:1) and the visible range is computed from the
    // real clientHeight; otherwise a fixed max-height bounds the scroll area.
    if (!fill) bodyEl.style.maxHeight = `${maxHeight}px`;
    // In fill mode the X axis is handled by the outer scroller (.pdx-dg-scroll, header+filters+body together):
    // the body must scroll ONLY vertically, otherwise a second horizontal scrollbar appears.
    if (fill) {
        bodyEl.style.overflowY = 'auto';
        bodyEl.style.overflowX = 'hidden';
    } else {
        bodyEl.style.overflow = 'auto';
    }
    bodyEl.style.position = 'relative';

    // Spacer for total height
    const spacer = gridBox('virtual-spacer');
    spacer.style.pointerEvents = 'none';
    bodyEl.appendChild(spacer);

    // Row container (positioned absolute inside body)
    const rowContainer = document.createElement('div');
    rowContainer.style.position = 'absolute';
    rowContainer.style.top = '0';
    rowContainer.style.left = '0';
    rowContainer.style.right = '0';
    bodyEl.appendChild(rowContainer);

    let lastStart = -1;
    let lastEnd = -1;
    // The rows of the last rendered range by index, each with the disposer of the effects its cell
    // slots created: a row that leaves the range is disposed with it, or its bindings would leak.
    const live = new Map<number, { el: HTMLElement; dispose: () => void }>();
    // What the live rows were built from: other rows or other columns, or an explicit update, build
    // them all again.
    let builtRows: unknown = null;
    let builtCols: unknown = null;

    function clearRows(): void {
        for (const r of live.values()) r.dispose();
        live.clear();
        rowContainer.innerHTML = '';
    }

    function render(reuse = false): void {
        const rows = getRows();
        const cols = getCols();
        const totalRows = rows.length;

        // Update spacer height
        spacer.style.height = `${totalRows * rowHeight}px`;

        if (totalRows === 0) {
            clearRows();
            builtRows = null;
            lastStart = -1;
            lastEnd = -1;
            return;
        }

        // Calculate visible range (use maxHeight as fallback before layout)
        const scrollTop = bodyEl.scrollTop;
        const viewHeight = bodyEl.clientHeight || maxHeight;
        const [startIdx, endIdx] = fixedWindow(totalRows, rowHeight, scrollTop, viewHeight);

        // Skip if range hasn't changed
        if (startIdx === lastStart && endIdx === lastEnd) return;
        lastStart = startIdx;
        lastEnd = endIdx;

        // A row is built once while it stays in the range (#902): one that leaves it is disposed and
        // removed, and only the ones that enter are built, each in its own ownership scope.
        const idFieldName = gc.getIdField();
        const visibleCols = cols.filter(c => c.visible);
        if (!reuse && (rows !== builtRows || cols !== builtCols)) {
            clearRows();
        } else {
            for (const [i, r] of live) {
                if (i >= startIdx && i < endIdx && (!reuse || retainRow(r.el, rows, i, idFieldName, visibleCols))) continue;
                r.dispose();
                r.el.remove();
                live.delete(i);
            }
        }
        builtRows = rows;
        builtCols = cols;
        rowContainer.style.transform = `translateY(${startIdx * rowHeight}px)`;

        let cursor = reuse ? rowContainer.firstElementChild : null;

        // The kept rows are one run of indices: a row that enters above it goes before it, the
        // others after it.
        const keptMin = live.size ? Math.min(...live.keys()) : Infinity;
        const above = document.createDocumentFragment();
        const below = document.createDocumentFragment();
        for (let i = startIdx; i < endIdx; i++) {
            const row = rows[i];
            if (!row) continue;
            if (live.has(i)) {
                if (cursor) cursor = cursor.nextElementSibling;
                continue;
            }
            const [built, dispose] = collectDisposers(() => renderRow(gc, rows, i, row[idFieldName], visibleCols, true));
            built.style.height = `${rowHeight}px`;
            live.set(i, { el: built, dispose });
            if (reuse) rowContainer.insertBefore(built, cursor);
            else (i < keptMin ? above : below).appendChild(built);
        }
        rowContainer.insertBefore(above, rowContainer.firstChild);
        rowContainer.appendChild(below);
        // A new window: its rows need their indices and the tab stop.
        gc.afterRender?.();
    }

    gc.revealRow = (where, id) => {
        const index = where === 'parent' ? getRows().findIndex(r => r[gc.getIdField()] === id) : 0;
        if (index < 0) return;
        bodyEl.scrollTop = where === 'End' ? bodyEl.scrollHeight : index * rowHeight;
        render();
    };

    // Initial render
    render();

    // Scroll listener: one frame for every scroll event that arrives before it runs.
    let frame = 0;
    const onScroll = () => {
        if (frame) return;
        frame = requestAnimationFrame(() => {
            frame = 0;
            render();
        });
    };
    bodyEl.addEventListener('scroll', onScroll, { passive: true });

    /** Force re-render (invalidate range cache — used by column toggle, etc). */
    function forceRender(reuse = false): void {
        lastStart = -1;
        lastEnd = -1;
        builtRows = null;
        render(reuse);
    }

    // In fill mode the available height is layout-driven and can change (window resize,
    // sidebar collapse, drawer open). Recompute the visible range whenever the body resizes.
    let resizeObs: ResizeObserver | null = null;
    if (fill && typeof ResizeObserver !== 'undefined') {
        resizeObs = new ResizeObserver(() => forceRender());
        resizeObs.observe(bodyEl);
    }

    return {
        update: () => forceRender(),
        updateRows: () => forceRender(true),
        dispose: () => {
            gc.revealRow = undefined;
            bodyEl.removeEventListener('scroll', onScroll);
            if (frame) cancelAnimationFrame(frame);
            frame = 0;
            resizeObs?.disconnect();
            for (const r of live.values()) r.dispose();
            live.clear();
        },
    };
}

