// What a pointer and the keys do in pdx-file-manager's view (#1710), as a file explorer does it. A
// click selects the entry alone, Ctrl or Cmd adds or removes it, Shift takes the range from the last
// one; a double click or Enter opens it. The arrows, Home, End and a typed name move the focus, and
// the selection follows it (Shift extends it, Ctrl leaves it). Space selects the focused entry,
// Ctrl+A all of them. Backspace and Alt+Up go to the parent folder, F2 renames, Delete deletes; Ctrl+X,
// Ctrl+C and Ctrl+V cut, copy and paste.
//
// The state is core's createSelection; `selected` is the component's model, so before each action the
// selection is brought to the model the application may have written, and what the action leaves is
// written back.

import { createSelection, focusGroup, type Selection } from '@pdxui/core';

export interface ViewKeysHost {
    /** The `role="listbox"`, which holds the entries' options. */
    list: HTMLElement;
    mode: 'single' | 'multiple';
    /** The paths shown, in order: a range is taken from them. */
    paths: () => string[];
    /** The model. */
    selected: () => string[];
    /** Writes the model. */
    write: (paths: string[]) => void;
    /** The option of `path` took the focus. */
    focused: (path: string) => void;
    /** Open the entry: a folder is entered, a file is picked or opened. */
    open: (path: string) => void;
    up: () => void;
    rename: () => void;
    remove: () => void;
    /** Ctrl+X and Ctrl+C hold the selection, cut (`true`) or copied. */
    hold: (cut: boolean) => void;
    /** Ctrl+V puts what is held in the folder shown. */
    paste: () => void;
}

const sameSet = (a: Set<string>, b: string[]): boolean => a.size === b.length && b.every((k) => a.has(k));

/** The option `target` is in, and its entry's path. */
function optionOf(list: HTMLElement, target: EventTarget | null): { row: HTMLElement; path: string } | null {
    const row = (target as Element | null)?.closest?.('[role="option"]') as HTMLElement | null;
    const path = row?.dataset.path;
    return row && path !== undefined && list.contains(row) ? { row, path } : null;
}

/** Focus `root`'s rename field once it is drawn, the name before its extension selected. */
export function focusRenameField(root: HTMLElement): void {
    requestAnimationFrame(() => {
        const input = root.querySelector<HTMLInputElement>('[data-part="renameInput"]');
        if (!input) return;
        input.focus();
        const dot = input.value.lastIndexOf('.');
        input.setSelectionRange(0, dot > 0 ? dot : input.value.length);
    });
}

/** Focus `root`'s option of `path`, once the list shows it. */
export function focusOption(root: HTMLElement, path: string): void {
    requestAnimationFrame(() => {
        [...root.querySelectorAll<HTMLElement>('[role="option"]')].find((r) => r.dataset.path === path)?.focus();
    });
}

/** Clicks and keys on `host.list` select and act on its entries; the returned function undoes it. */
export function viewKeys(host: ViewKeysHost): () => void {
    const { list, mode } = host;
    let syncing = false;
    const selection: Selection<string> = createSelection<string>({
        mode,
        behavior: 'replace',
        defaultSelected: new Set(host.selected()),
        onSelectionChange: (now) => { if (!syncing) host.write([...now]); },
    });

    /** The selection, brought to the model. */
    function current(): Selection<string> {
        const model = host.selected();
        if (!sameSet(selection.selected.peek(), model)) {
            syncing = true;
            selection.clear();
            if (mode === 'single') { if (model.length > 0) selection.select(model[0]); } else selection.selectAll(model);
            syncing = false;
        }
        return selection;
    }

    /** Select `path` as a click with these modifiers does. */
    function choose(path: string, toggle: boolean, range: boolean): void {
        const sel = current();
        if (range && mode === 'multiple') sel.extendTo(path, host.paths());
        else if (toggle) sel.toggle(path);
        else sel.select(path);
    }

    /** The modifiers of the key that moved the focus, read when it lands. */
    let moving: { shift: boolean; ctrl: boolean } | null = null;

    function onClick(e: MouseEvent): void {
        const hit = optionOf(list, e.target);
        if (!hit) return;
        host.focused(hit.path);
        choose(hit.path, e.ctrlKey || e.metaKey, e.shiftKey);
    }

    function onDoubleClick(e: MouseEvent): void {
        const hit = optionOf(list, e.target);
        if (hit) host.open(hit.path);
    }

    function onKeydown(e: KeyboardEvent): void {
        // A key typed in the rename field is the field's.
        if ((e.target as Element | null)?.closest?.('input')) return;
        const hit = optionOf(list, e.target);
        const ctrl = e.ctrlKey || e.metaKey;
        moving = { shift: e.shiftKey, ctrl };
        if (e.key === 'Enter' && hit) {
            e.preventDefault();
            host.open(hit.path);
        } else if ((e.key === ' ' || e.key === 'Spacebar') && hit) {
            e.preventDefault(); // Space must not scroll the list
            choose(hit.path, ctrl, e.shiftKey);
        } else if (mode === 'multiple' && (e.key === 'a' || e.key === 'A') && ctrl) {
            e.preventDefault();
            current().selectAll(host.paths());
        } else if (e.key === 'Backspace' || (e.key === 'ArrowUp' && e.altKey)) {
            e.preventDefault();
            host.up();
        } else if (e.key === 'F2') {
            e.preventDefault();
            host.rename();
        } else if (e.key === 'Delete') {
            e.preventDefault();
            host.remove();
        } else if (ctrl && !e.altKey && /^[xcv]$/i.test(e.key)) {
            e.preventDefault();
            const key = e.key.toLowerCase();
            if (key === 'v') host.paste(); else host.hold(key === 'x');
        }
    }

    // Before focusGroup's listener, so `moving` holds this key's modifiers when the focus lands. Enter
    // and Space are handled above: focusGroup's default, clicking the option, would select it twice.
    list.addEventListener('keydown', onKeydown);
    list.addEventListener('click', onClick);
    list.addEventListener('dblclick', onDoubleClick);
    const keys = focusGroup(list, {
        selector: '[role="option"]',
        orientation: 'both',
        wrap: false,
        typeAhead: true,
        onSelect: () => {},
        onFocus: (row) => {
            const path = row.dataset.path;
            if (path === undefined) return;
            host.focused(path);
            const how = moving;
            moving = null;
            if (how?.ctrl) return;
            choose(path, false, !!how?.shift);
        },
    });
    return () => {
        list.removeEventListener('keydown', onKeydown);
        list.removeEventListener('click', onClick);
        list.removeEventListener('dblclick', onDoubleClick);
        keys();
        selection.dispose();
    };
}
