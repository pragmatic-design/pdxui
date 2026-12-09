// pdx-list's selection (#1705): what a click and the keys do to its options. A chunk of its own, loaded
// once `selection` is set: a list that selects nothing does not ship it.
//
// The state is core's createSelection; the list's `selected` model is what the application reads and
// writes, so before each action the selection is brought to the model, and what the action leaves is
// written back to it.

import { createSelection, focusGroup, type Selection } from '@pdxui/core';
import { rowKey } from './list-rows';

export interface ListSelectionHost {
    /** The `role="listbox"` element, which holds the options. */
    list: HTMLElement;
    mode: 'single' | 'multiple';
    /** Virtual: the runtime of `@virtual` moves the focus between the options; otherwise the list does. */
    virtual: boolean;
    /** The keys of every item, in order: a range is taken from it. */
    keys: () => unknown[];
    /** The model. */
    selected: () => unknown[];
    /** Writes the model, which announces `selected-change`. */
    write: (keys: unknown[]) => void;
}

const sameSet = (a: Set<unknown>, b: unknown[]): boolean => a.size === b.length && b.every(k => a.has(k));

/** Clicks and keys on `host.list`'s options select them; the returned function undoes it. */
export function listSelection(host: ListSelectionHost): () => void {
    const { list, mode } = host;
    let syncing = false;
    const selection: Selection<unknown> = createSelection<unknown>({
        mode,
        behavior: 'toggle',
        defaultSelected: new Set(host.selected()),
        onSelectionChange: (now) => { if (!syncing) host.write([...now]); },
    });

    /** The selection, brought to the model the application may have written since. */
    function current(): Selection<unknown> {
        const model = host.selected();
        if (!sameSet(selection.selected.peek(), model)) {
            syncing = true;
            selection.clear();
            if (mode === 'single') { if (model.length > 0) selection.select(model[0]); } else selection.selectAll(model);
            syncing = false;
        }
        return selection;
    }

    function choose(row: HTMLElement, range: boolean): void {
        const key = rowKey(row);
        if (key === undefined) return;
        const sel = current();
        if (mode === 'single') sel.select(key);
        else if (range) sel.extendTo(key, host.keys());
        else sel.toggle(key);
    }

    const optionOf = (target: EventTarget | null): HTMLElement | null => {
        const row = (target as Element | null)?.closest?.('[role="option"]') as HTMLElement | null;
        return row && list.contains(row) ? row : null;
    };

    function onClick(e: MouseEvent): void {
        const row = optionOf(e.target);
        if (row) choose(row, e.shiftKey);
    }

    function onKeydown(e: KeyboardEvent): void {
        if (e.key === ' ' || e.key === 'Spacebar') {
            const row = optionOf(e.target);
            if (!row) return;
            e.preventDefault(); // Space must not scroll the list
            choose(row, e.shiftKey);
        } else if (mode === 'multiple' && (e.key === 'a' || e.key === 'A') && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            current().selectAll(host.keys());
        }
    }

    list.addEventListener('click', onClick);
    list.addEventListener('keydown', onKeydown);
    // The arrows, Home and End move the focus between the options, one of them in the tab order. Space
    // and Enter are the list's own: Space selects here, with Shift for a range, and Enter is
    // `clickable`'s, so focusGroup's default — clicking the option — would select it a second time.
    const keys = host.virtual ? null : focusGroup(list, { selector: '[role="option"]', orientation: 'vertical', wrap: false, onSelect: () => {} });
    return () => {
        list.removeEventListener('click', onClick);
        list.removeEventListener('keydown', onKeydown);
        keys?.();
        selection.dispose();
    };
}
