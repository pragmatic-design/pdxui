// Moving entries by drag in pdx-file-manager (#1710). An entry of the view is dragged — the whole
// selection when it is selected, else it alone — onto a folder of the view or of the tree; the folder
// is marked while the drag is over it and the entries are moved there on the drop. A folder never
// takes itself, what is inside it, or what it already holds, nor anything when it refuses writing.
// Files dragged in from the system are the area's (file-manager-uploads.ts), not this.

import { parentPath } from '../shared/file-provider';

/** The drag's own type: what was dragged, as JSON, for a drop elsewhere on the page. */
export const MOVE_TYPE = 'application/x-pdx-file-paths';

/** A folder the pointer is over: its element and its path, and whether it takes a drop. */
export interface DropFolder {
    el: HTMLElement;
    path: string;
    write: boolean;
}

export interface MoveDragHost {
    /** The component: every drag event of the view and the tree reaches it. */
    root: HTMLElement;
    /** Whether entries may be dragged at all: not in a picker. */
    enabled: () => boolean;
    /** The option of the view `target` is in, and its entry's path. */
    entryAt: (target: EventTarget | null) => { el: HTMLElement; path: string } | null;
    /** The folder `target` is in, of the view or of the tree. */
    folderAt: (target: EventTarget | null) => DropFolder | null;
    selected: () => string[];
    select: (paths: string[]) => void;
    /** Whether the entry at `path` may be moved. */
    movable: (path: string) => boolean;
    move: (paths: string[], to: string) => void;
}

/** The entry of the view `target` is in: its element and its path. */
export function entryAt(target: EventTarget | null): { el: HTMLElement; path: string } | null {
    const el = (target as Element | null)?.closest?.('[data-part="entry"]') as HTMLElement | null;
    return el && el.dataset.path !== undefined ? { el, path: el.dataset.path } : null;
}

/**
 * The folder a target is in, of the view or of `tree()`, and whether it takes a drop: a folder of the
 * view by `entryWritable`, a row of the tree by `treeWritable`.
 */
export function foldersUnder(tree: () => HTMLElement | null, entryWritable: (path: string) => boolean, treeWritable: (path: string) => boolean): (target: EventTarget | null) => DropFolder | null {
    return (target) => {
        const hit = entryAt(target);
        if (hit) return hit.el.dataset.kind === 'folder' ? { ...hit, write: entryWritable(hit.path) } : null;
        const row = treeRowAt(tree(), target);
        return row ? { ...row, write: treeWritable(row.path) } : null;
    };
}

/** The row of `tree` that `target` is in: its element and its folder's path (the node's id). */
export function treeRowAt(tree: HTMLElement | null, target: EventTarget | null): { el: HTMLElement; path: string } | null {
    const el = (target as Element | null)?.closest?.('[role="treeitem"]') as HTMLElement | null;
    return el && tree?.contains(el) && el.dataset.nodeId !== undefined ? { el, path: el.dataset.nodeId } : null;
}

/** Whether `paths` can go into the folder `to`: none is it, holds it, or is in it already. */
export function canMoveInto(paths: readonly string[], to: string): boolean {
    return paths.length > 0 && paths.every((p) => p !== to && parentPath(p) !== to && !to.startsWith(p + '/'));
}

/** The drag listeners on `host.root`; the returned function takes them off. */
export function moveByDrag(host: MoveDragHost): () => void {
    const { root } = host;
    /** What is being dragged, from this view; null when no drag of ours is under way. */
    let dragging: string[] | null = null;
    let marked: HTMLElement | null = null;

    function mark(el: HTMLElement | null): void {
        if (marked === el) return;
        marked?.removeAttribute('data-drop-target');
        marked = el;
        el?.setAttribute('data-drop-target', '');
    }

    /** The folder the event is over when it takes what is dragged; null otherwise. */
    function takerOf(e: DragEvent): DropFolder | null {
        if (!dragging) return null;
        const folder = host.folderAt(e.target);
        return folder && folder.write && canMoveInto(dragging, folder.path) ? folder : null;
    }

    function onDragStart(e: DragEvent): void {
        const hit = host.entryAt(e.target);
        if (!hit || !host.enabled()) return;
        const now = host.selected();
        const paths = now.includes(hit.path) ? now.slice() : [hit.path];
        if (!now.includes(hit.path)) host.select(paths);
        if (!paths.every(host.movable)) { e.preventDefault(); return; }
        dragging = paths;
        const dt = e.dataTransfer;
        if (!dt) return;
        dt.setData(MOVE_TYPE, JSON.stringify(paths));
        dt.setData('text/plain', paths.join('\n'));
        dt.effectAllowed = 'move';
    }

    function onDragOver(e: DragEvent): void {
        if (!dragging) return;
        const taker = takerOf(e);
        mark(taker?.el ?? null);
        if (!taker) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    }

    function onDragLeave(e: DragEvent): void {
        if (marked && !marked.contains(e.relatedTarget as Node | null)) mark(null);
    }

    function onDrop(e: DragEvent): void {
        const taker = takerOf(e);
        const paths = dragging;
        mark(null);
        if (!taker || !paths) return;
        e.preventDefault();
        dragging = null;
        host.move(paths, taker.path);
    }

    function onDragEnd(): void {
        dragging = null;
        mark(null);
    }

    root.addEventListener('dragstart', onDragStart);
    root.addEventListener('dragenter', onDragOver);
    root.addEventListener('dragover', onDragOver);
    root.addEventListener('dragleave', onDragLeave);
    root.addEventListener('drop', onDrop);
    root.addEventListener('dragend', onDragEnd);
    return () => {
        root.removeEventListener('dragstart', onDragStart);
        root.removeEventListener('dragenter', onDragOver);
        root.removeEventListener('dragover', onDragOver);
        root.removeEventListener('dragleave', onDragLeave);
        root.removeEventListener('drop', onDrop);
        root.removeEventListener('dragend', onDragEnd);
        mark(null);
    };
}
