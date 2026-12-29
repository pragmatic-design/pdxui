// Grid select-all scope (#1917) — what the header checkbox selected, said inside the grid.
//
// The header checkbox selects the rows on screen. On a paginated source that is one page, and a user
// who believes every row is selected runs a bulk action on a page of them. So after it the grid says
// "2 selected on this page. Select all 5", in a polite status; the action selects every row the source
// matches, `getAllIds()` under the current filter, and the message becomes "All 5 selected. Clear
// selection". Any other change to the selection makes the message untrue, and drops it.
//
// This module records the scope. Saying it, and its two actions, are `grid-select-scope-view.ts`, a
// chunk loaded the first time there is something to say: a grid that never pages a multiple selection
// never carries it. The part is built with the grid, empty, so the status is in the page before its
// text changes.

import { gridBox } from './grid-context';
import type { GridContext } from './grid-context';
import type * as SelectScopeView from './grid-select-scope-view';

/** What the last select-all covered: a page (which one, how many), every row, or nothing to say. */
export type Scope = { kind: 'page'; page: number; count: number; pending?: { current(): boolean; controller: AbortController }; failed?: boolean }
    | { kind: 'all' } | null;

const scopes = new WeakMap<GridContext, Scope>();
const parts = new WeakMap<GridContext, HTMLElement>();
let view: Promise<typeof SelectScopeView> | null = null;

/** Every selection change replaces this object, even a new selection on the same page. */
export function isCurrentScope(gc: GridContext, scope: Scope): boolean {
    return scopes.get(gc) === scope;
}

/**
 * The message's part, built with the grid, above its scroll area: what it says is about the rows
 * below. Hidden until a select-all has something to say.
 */
export function buildSelectScope(gc: GridContext): HTMLElement {
    const el = gridBox('select-scope', 'status');
    el.dataset.part = 'select-scope';
    el.hidden = true;
    parts.set(gc, el);
    return el;
}

/** The source can outlive a grid, so the grid cancels only its own read. */
export function cancelScope(gc: GridContext): void {
    const scope = scopes.get(gc);
    if (scope?.kind === 'page') scope.pending?.controller.abort();
}

/** Record what a select-all covered, and say it. */
export function setSelectScope(gc: GridContext, scope: Scope): void {
    cancelScope(gc);
    scopes.set(gc, scope);
    renderSelectScope(gc);
}

/**
 * The scope after the header checkbox: the page, when the source holds more rows than the page shows;
 * otherwise every row is already selected, and there is nothing to add.
 */
export function pageScope(gc: GridContext, onPage: number): Scope {
    const total = Number(gc.grid?.total.peek() ?? 0);
    if (onPage === 0 || total <= onPage) return null;
    return { kind: 'page', page: Number(gc.grid?.page.peek() ?? 1), count: onPage };
}

/** Say what the scope covers now: called on a change to the scope, the selection or the page. */
export function renderSelectScope(gc: GridContext): void {
    const el = parts.get(gc);
    // No scope and nothing said: the common case, which loads nothing.
    if (!el || (!scopes.get(gc) && el.hidden)) return;
    view ??= import('./grid-select-scope-view');
    // The scope read when the chunk is there: it may have changed while it loaded.
    void view.then(({ drawSelectScope }) => drawSelectScope(gc, el, scopes.get(gc) ?? null));
}
