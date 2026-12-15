// What the grid's select-scope part says (#1917), and its two actions: a chunk of its own, loaded the
// first time a select-all on a page of a larger source has something to say, so a grid that never
// pages a multiple selection never carries it. `grid-select-scope.ts` records the scope; this says it.

import type { GridContext } from './grid-context';
import type { Scope } from './grid-select-scope';
import { t } from './grid-i18n';
import { uiText, format } from '../shared/i18n';
import { publishSelection, updateSelectionUI, clearSelection } from './grid-selection';

/**
 * Select every row the source matches, not only the page: the ids its `getAllIds()` gives under the
 * current filter, as `DataSource.selectAll()` takes them. The grid holds them as it holds a ticked
 * row, and publishes them into the source the same way.
 */
export async function selectAllMatching(gc: GridContext): Promise<void> {
    const source = gc.grid?.source as { getAllIds?: () => Promise<unknown[]> } | undefined;
    if (!source || typeof source.getAllIds !== 'function') return;
    const ids = await source.getAllIds();
    gc.selectedIds.clear();
    for (const id of ids) gc.selectedIds.add(id);
    updateSelectionUI(gc);
    publishSelection(gc, { kind: 'all' });
}

/** Whether the scope still holds: something is selected, and a page scope is about the page on screen. */
function holds(gc: GridContext, scope: Scope): scope is Exclude<Scope, null> {
    if (!scope || gc.selectedIds.size === 0) return false;
    return scope.kind === 'all' || scope.page === Number(gc.grid?.page.peek() ?? 1);
}

/**
 * Say what `scope` covers in `el`, the part, or empty and hide it when it no longer holds. A focus on
 * the action stays on the new one; when the message goes, it goes to the header checkbox the message
 * was about, not to the page.
 */
export function drawSelectScope(gc: GridContext, el: HTMLElement, scope: Scope): void {
    const live = holds(gc, scope) ? scope : null;
    const hadFocus = el.contains(document.activeElement);
    el.hidden = live === null;
    el.textContent = '';
    if (!live) {
        if (hadFocus) el.parentElement?.querySelector<HTMLElement>('.pdx-dg-header input[type="checkbox"]')?.focus();
        return;
    }
    const text = document.createElement('span');
    text.className = 'pdx-dg-select-scope-text';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pdx-dg-select-scope-action';
    // ICU-aware `format`: a translation may pluralise the counts.
    if (live.kind === 'page') {
        const total = Number(gc.grid?.total.peek() ?? 0);
        uiText(text, () => format(t('selectScope.page'), { count: live.count }));
        uiText(button, () => format(t('selectScope.selectAll'), { total }));
        button.addEventListener('click', () => void selectAllMatching(gc));
    } else {
        const count = gc.selectedIds.size;
        uiText(text, () => format(t('selectScope.all'), { count }));
        uiText(button, () => t('selectScope.clear'));
        button.addEventListener('click', () => clearSelection(gc));
    }
    el.append(text, ' ', button);
    if (hadFocus) button.focus();
}
