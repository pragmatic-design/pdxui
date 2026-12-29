// Grid toolbar — sort recap chips, filter chips, reload, column chooser, custom slots.
// Sits above the header. Orchestrates sort/filter display when showToolbar is active.

import { GLYPH_CLOSE, glyphElement } from '../shared/glyph-data';
import { effect, type FilterDescriptor, type CompositeFilter, type SortDescriptor } from '@pdxui/core';
import { gridSearch } from '../shared/grid-search';
import { createLazy } from '../shared/lazy-tags';
import type { GridContext, AnyColumn } from './grid-context';
import { gridBox, canFilter } from './grid-context';
import { commitBatch, revertBatch, addRow } from './grid-edit';
import { t } from './grid-i18n';
import { isNoValueOp } from '../shared/filter-fields';
import { operatorLabel } from '../shared/filter-strings';
import { filterValueLabel } from './grid-filter-label';
import { i18nMark, applyChromeStrings } from './grid-chrome-strings';
import { gridIcons, gridChip, gridTool, openToolMenu } from './grid-tools';
import { openColumnFilter, openPanel, loadError, startExport, columnMenuPart, filterPopoverPart } from './grid-parts';
import { buildGroupButton, buildGroupChips } from './grid-group-menu';
import { buildHistoryButtons, updateHistoryButtons } from './grid-history';
// The DOM it builds draws with the CSS-only tier's inputs sheet, which base.css does not carry (#1564).
import '@pdxui/design/surfaces/inputs.css';

// ─── Build toolbar ──────────────────────────────────────────

export function buildToolbar(gc: GridContext, clearFilters: () => void) {
    const bar = gridBox('toolbar', 'toolbar');
    bar.dataset.part = 'toolbar';
    i18nMark(bar, 'toolbar.label', 'label');

    // Reload button
    const reloadBtn = gridTool('reload', 'toolbar.reload');
    reloadBtn.addEventListener('click', () => gc.grid?.source.refresh());
    bar.appendChild(reloadBtn);

    // The page's start of the toolbar: the `toolbarStart(grid)` snippet
    const start = gc.customToolbar('start');
    if (start) bar.appendChild(start);

    // Single chips area — sort + filter chips mixed together, inline
    const chipsArea = gridBox('toolbar-chips');
    bar.appendChild(chipsArea);

    // Spacer — pushes right-side buttons to the end
    const spacer = document.createElement('div');
    spacer.style.flex = '1';
    bar.appendChild(spacer);

    // The page's end of the toolbar: the `toolbarEnd(grid)` snippet
    const end = gc.customToolbar('end');
    if (end) bar.appendChild(end);

    // Quick search: one term over the columns marked `searchable`, after a pause — a
    // request per keystroke is a server asked about «v», «vp» and «vpn» when the reader meant one.
    let stopSearch: (() => void) | undefined;
    if (gc.hasSearch()) {
        const grid = gc.grid!;
        const search = document.createElement('input');
        search.type = 'search';
        search.className = 'pdx-input pdx-dg-toolbar-search';
        search.dataset.gridSearch = '';
        i18nMark(search, 'toolbar.search', 'label');
        search.placeholder = t('toolbar.search');
        stopSearch = effect(() => gridSearch(search, grid.source.search(), term => {
            const fields = grid.columns.peek().filter(c => c.def.searchable).map(c => String(c.field));
            grid.source.setSearch(term, fields);
        }));
        bar.appendChild(search);
    }

    // Add filter button
    const addFilterBtn = gridTool('filter', 'filter.addFilter', true);
    addFilterBtn.classList.add('pdx-dg-toolbar-add-filter');
    addFilterBtn.addEventListener('click', () => {
        openAddFilterPopover(gc, addFilterBtn);
    });
    bar.appendChild(addFilterBtn);

    // Clear all filters button — visible only when filters are active (updated in updateToolbar)
    const clearAllBtn = document.createElement('button');
    clearAllBtn.type = 'button';
    clearAllBtn.className = 'pdx-dg-toolbar-btn pdx-dg-toolbar-chip-remove-all';
    // Named by aria-label: a title alone is not a name. Its content is the close glyph, hidden from
    // assistive technology, so the name is all that is read.
    i18nMark(clearAllBtn, 'filter.clearAll', 'label', 'title');
    clearAllBtn.appendChild(glyphElement(GLYPH_CLOSE));
    clearAllBtn.style.display = 'none';
    clearAllBtn.addEventListener('click', clearFilters);
    bar.appendChild(clearAllBtn);

    // Batch mode: Save All / Revert buttons (updated in updateToolbar)
    let batchSave: HTMLElement | undefined;
    let batchRevert: HTMLElement | undefined;
    if (gc.editMode() === 'batch') {
        batchSave = batchButton('save', 'primary', 'edit.saveAll', () => commitBatch(gc));
        batchRevert = batchButton('revert', 'ghost', 'edit.revert', () => revertBatch(gc));
        bar.append(batchSave, batchRevert);
    }

    // Add row button (visible when editable)
    if (gc.editMode() !== 'none') {
        const addBtn = gridTool('add', 'edit.addRow');
        addBtn.addEventListener('click', () => addRow(gc));
        bar.appendChild(addBtn);
        // Undo and Redo (#1706): `grid-history.ts`.
        for (const btn of buildHistoryButtons(gc)) bar.appendChild(btn);
    }

    // «Group by», when a column is groupable: `grid-group-menu.ts`.
    const groupBtn = buildGroupButton(gc);
    if (groupBtn) bar.appendChild(groupBtn);

    // CSV, Excel and the optional PDF adapter share the same selection and column projection.
    const exportBtn = gridTool('export', 'toolbar.export', true);
    exportBtn.dataset.gridExport = '';
    exportBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const item = (format: 'csv' | 'xlsx' | 'pdf', label: string) => ({
            label,
            select: () => { void startExport(gc, format).catch(error => loadError(exportBtn, error)); },
        });
        openToolMenu(exportBtn, [
            item('csv', t('toolbar.exportCsv')), item('xlsx', t('toolbar.exportXlsx')),
            ...(gc.getPdfExport?.() ? [item('pdf', t('toolbar.exportPdf'))] : []),
        ], t('toolbar.exportMenu'));
    });
    bar.appendChild(exportBtn);

    // Column chooser button
    const colBtn = gridTool('columns', 'toolbar.columns');
    colBtn.setAttribute('aria-expanded', 'false');
    colBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        void openPanel(gc, colBtn, columnMenuPart, m => m.openColumnMenu(gc, colBtn));
    });
    bar.appendChild(colBtn);

    // Hold on to the controls this toolbar owns. Refreshing a row must not
    // search the DOM for them or pick up a nested toolbar in a custom slot.
    return { bar, stopSearch, update: updateToolbar };

    function updateToolbar() {
        if (!gc.grid) return;
        applyChromeStrings(bar);
        const allCols = gc.grid.columns.peek() as AnyColumn[];
        const activeFilters = gc.grid.source.filter.peek() as (FilterDescriptor | CompositeFilter)[];
        const quickCols = allCols.filter(c => (c.def as { quickFilter?: boolean }).quickFilter && canFilter(c));
        const quickFields = new Set(quickCols.map(c => String(c.field)));
        // Leave the compact add button connected. Moving it through a detached
        // tree loses keyboard focus on every sort, filter or background refresh.
        const chips = document.createDocumentFragment();

        // Quick filters first, in column order: a chip for each, empty until it is set.
        for (const col of quickCols) {
            const field = String(col.field);
            const active = activeFilters.find(f => targetsField(f, field));
            const chip = active ? buildFilterChip(gc, active, col) : buildEmptyQuickChip(gc, col);
            chip.classList.add('pdx-dg-toolbar-chip-quick');
            chip.dataset.field = field;
            chips.appendChild(chip);
        }

        // Sort chips
        const sorts = gc.grid.sortState.peek() as SortDescriptor[];
        sorts.forEach((s, i) => {
            const col = allCols.find(c => c.field === s.field);
            // `||`, not `??`: a column whose header is '' — the row's actions — sorted by its field would
            // read «↑ ×», a chip naming nothing. The field is at least a name.
            // Numbered when there is more than one level, as the headers are.
            chips.appendChild(buildSortChip(gc, s, col?.header || s.field, sorts.length > 1 ? i + 1 : 0));
        });

        // Group chips, after the sort's.
        for (const chip of buildGroupChips(gc)) chips.appendChild(chip);

        // Quick filters are already in the first group.
        for (const filter of activeFilters) {
            const field = filterField(filter);
            if (field !== undefined && !quickFields.has(field)) {
                chips.appendChild(buildFilterChip(gc, filter, allCols.find(c => c.field === field)));
            }
        }

        // With quick filters, «+ Add filter» is a «+» after the chips, for the other columns; its
        // accessible name is the same words.
        if (quickCols.length > 0) {
            if (addFilterBtn.parentElement !== chipsArea) {
                addFilterBtn.classList.remove('pdx-dg-toolbar-btn-text');
                addFilterBtn.innerHTML = gridIcons.plus;
                i18nMark(addFilterBtn, 'filter.addFilter', 'label', 'title');
                chipsArea.appendChild(addFilterBtn);
            }
            while (chipsArea.firstChild !== addFilterBtn) chipsArea.firstChild!.remove();
            chipsArea.prepend(chips);
        } else chipsArea.replaceChildren(chips);

        // Show/hide clear all button
        clearAllBtn.style.display = activeFilters.length > 0 ? '' : 'none';

        if (batchSave && batchRevert) {
            const hasChanges = gc.batchChanges.size > 0;
            batchSave.style.display = hasChanges ? '' : 'none';
            batchRevert.style.display = hasChanges ? '' : 'none';
            if (hasChanges) {
                const text = batchSave.querySelector('.pdx-dg-toolbar-batch-label');
                if (text) text.textContent = t('edit.saveAll') + ' (' + gc.batchChanges.size + ')';
            }
        }
        updateHistoryButtons(gc, bar);
    }
}

/**
 * The text of a batch button, in a span of its own: text written on the pdx-button host once it has
 * rendered replaces the <button> it drew, and the toolbar was left with two bare words (#1805).
 */
function batchButton(action: string, variant: string, key: string, run: () => void): HTMLElement {
    const button = createLazy('pdx-button');
    button.className = 'pdx-dg-toolbar-batch-' + action;
    button.setAttribute('size', 'xs');
    button.setAttribute('variant', variant);
    button.style.display = 'none';
    button.addEventListener('click', run);
    const span = document.createElement('span');
    span.className = 'pdx-dg-toolbar-batch-label';
    i18nMark(span, key, 'text');
    button.appendChild(span);
    return button;
}

// ─── Quick filter chip, not set yet ─────────────────────────

/** The column's name, muted, and a click that opens the column's own filter popover. */
function buildEmptyQuickChip(gc: GridContext, col: AnyColumn): HTMLElement {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'pdx-dg-toolbar-chip';
    chip.dataset.empty = '';
    chip.setAttribute('aria-haspopup', 'dialog');
    chip.textContent = String(col.header ?? col.field);
    chip.addEventListener('click', (e) => {
        e.stopPropagation();
        void openColumnFilter(gc, col, chip, e.detail > 0);
    });
    return chip;
}

// ─── Sort chip ──────────────────────────────────────────────

/** `position` is the level's number, 1-based, or 0 when the sort has one level and needs none. */
function buildSortChip(gc: GridContext, sort: SortDescriptor, headerText: string, position = 0): HTMLElement {
    const chip = gridChip('sort', headerText, t('sort.remove').replace('{column}', headerText), () => {
        const grid = gc.grid;
        if (grid) grid.source.setSort(grid.sortState.peek().filter(s => s.field !== sort.field));
    }, sort.dir);

    if (position > 0) {
        const order = document.createElement('span');
        order.className = 'pdx-dg-sort-badge';
        order.textContent = String(position);
        chip.prepend(order);
    }

    // Click chip to toggle direction
    chip.addEventListener('click', () => {
        gc.grid?.sort(sort.field, sort.dir === 'asc' ? 'desc' : 'asc', true);
    });

    return chip;
}

// ─── Filter chip ────────────────────────────────────────────

type Condition = FilterDescriptor | CompositeFilter;

function targetsField(filter: Condition, field: string): boolean {
    return 'field' in filter ? filter.field === field
        : filter.filters.some(f => 'field' in f && f.field === field);
}

function filterField(filter: Condition): string | undefined {
    return 'field' in filter ? filter.field : filter.filters.find(f => 'field' in f)?.field;
}

/** Keep all labels available to assistive technology. CSS elides the visible
 * text when space runs out, without splitting a translated word or a surrogate. */
function buildFilterChip(gc: GridContext, filter: Condition, col?: AnyColumn): HTMLElement {
    const field = col?.field ?? filterField(filter)!;
    const header = col?.header ?? field;
    const describe = (f: FilterDescriptor) => {
        const op = operatorLabel(f.operator, col?.type);
        return isNoValueOp(f.operator) ? op : op + ' "' + filterValueLabel(f.value, col, gc.popoverFilters[field]?.state.selected, f.operator === 'between') + '"';
    };
    const label = 'field' in filter ? header + ' ' + describe(filter)
        : header + ': ' + filter.filters.filter(f => 'field' in f).map(describe).join(' ' + filter.logic.toUpperCase() + ' ');
    const chip = gridChip('filter', label, t('filter.remove').replace('{column}', header),
        () => removeFilter(gc, field), 'chip');
    chip.addEventListener('click', (e) => {
        if (col) void openColumnFilter(gc, col, chip, e.detail > 0);
    });
    return chip;
}

// ─── Add filter popover (column picker) ─────────────────────

export function openAddFilterPopover(gc: GridContext, anchorEl: HTMLElement): void {
    if (!gc.grid) return;
    filterPopoverPart.loaded?.closeFilterPopover();

    const cols = gc.grid.columns.peek() as AnyColumn[];
    // Exclude fields that already have an active filter
    const activeFields = new Set<string>();
    function collect(filter: Condition): void {
        if ('field' in filter) activeFields.add(filter.field);
        else filter.filters.forEach(collect);
    }
    gc.grid.source.filter.peek().forEach(collect);
    const filterableCols = cols.filter(c => c.visible && canFilter(c) && !activeFields.has(c.field));

    if (filterableCols.length === 0) return; // All columns already filtered

    const title = gridBox('col-menu-title');
    title.textContent = t('filter.addFilter');

    openToolMenu(anchorEl, filterableCols.map(col => ({
        label: col.header,
        // Open filter popover anchored to the "+" button
        select: pointer => void openColumnFilter(gc, col, anchorEl, pointer),
    })), t('filter.addFilterMenu'), { title, left: 'auto' });
}

// ─── Helpers ────────────────────────────────────────────────

function removeFilter(gc: GridContext, field: string): void {
    if (!gc.grid) return;
    // Clear popover state for this field
    delete gc.popoverFilters[field];
    // Remove from DataSource filters
    const current = gc.grid.source.filter.peek() as (FilterDescriptor | CompositeFilter)[];
    gc.grid.source.setFilter(current.filter(f => !targetsField(f, field)));
}
