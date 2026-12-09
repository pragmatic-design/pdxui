// pdx-file-manager's context menu (#1710): a right click, Shift+F10 or the menu key in the files' area
// opens a pdx-context-menu of what can be done there. On an entry, the entry is selected first unless it
// is already in the selection, and the menu acts on the selection: open, cut, copy, rename, delete. Off
// the entries it acts on the folder shown: new folder, upload, paste. What may not be done is drawn
// disabled; copy is not there at all when the provider does not copy.

import type { MenuItem } from '../menu/menu-types';
import { uiString } from '../shared/i18n';

/** What the menu may offer, read when it opens. */
export interface MenuOffer {
    /** One entry is selected: it can be opened and renamed. */
    single: boolean;
    open: boolean;
    cut: boolean;
    /** null: the provider does not copy, and copy is left out. */
    copy: boolean | null;
    rename: boolean;
    remove: boolean;
}

/** The folder's menu: what may be done in the folder shown. */
export interface FolderOffer {
    create: boolean;
    /** null: nothing is held, and paste is left out. */
    paste: boolean | null;
}

const item = (key: string, label: string, enabled: boolean, danger = false): MenuItem =>
    ({ key, label: uiString('file-manager', label), disabled: !enabled, ...(danger ? { danger } : {}) });

/** The items of the menu on the selection. */
export function entryMenu(offer: MenuOffer): MenuItem[] {
    return [
        ...(offer.single ? [item('open', 'open', offer.open)] : []),
        item('cut', 'cut', offer.cut),
        ...(offer.copy === null ? [] : [item('copy', 'copy', offer.copy)]),
        ...(offer.single ? [item('rename', 'rename', offer.rename)] : []),
        { key: 'sep', label: '', type: 'separator' as const },
        item('delete', 'delete', offer.remove, true),
    ];
}

/** The items of the menu off the entries. */
export function folderMenu(offer: FolderOffer): MenuItem[] {
    return [
        item('newFolder', 'newFolder', offer.create),
        item('upload', 'upload', offer.create),
        ...(offer.paste === null ? [] : [item('paste', 'paste', offer.paste)]),
    ];
}

export interface MenuHost {
    /** The files' area: its right click and its menu keys open the menu. */
    area: HTMLElement;
    /** Whether a menu opens: not in a picker, which leaves the browser's own. */
    enabled: () => boolean;
    /** The entry `target` is in, by its path, or null off the entries. */
    entryAt: (target: EventTarget | null) => string | null;
    /** The menu is on the entry at `path`: it is selected, unless it is in the selection already. */
    aim: (path: string) => void;
    /** What the menu offers on the selection. */
    onSelection: () => MenuOffer;
    /** What the menu offers on the folder shown. */
    onFolder: () => FolderOffer;
    /** Opens the menu with `items` at the point. */
    show: (items: MenuItem[], x: number, y: number) => void;
}

/** A right click, Shift+F10 or the menu key in `host.area` opens the menu; the returned function undoes it. */
export function menuOn(host: MenuHost): () => void {
    function open(x: number, y: number, target: EventTarget | null): void {
        const at = host.entryAt(target);
        if (at !== null) host.aim(at);
        host.show(at === null ? folderMenu(host.onFolder()) : entryMenu(host.onSelection()), x, y);
    }
    function onContextMenu(e: MouseEvent): void {
        if (!host.enabled()) return;
        e.preventDefault();
        open(e.clientX, e.clientY, e.target);
    }
    function onKeydown(e: KeyboardEvent): void {
        if (!host.enabled() || !((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu')) return;
        // A key typed in the rename field is the field's.
        if ((e.target as Element | null)?.closest?.('input')) return;
        e.preventDefault();
        const box = (e.target as HTMLElement).getBoundingClientRect();
        open(box.left + Math.min(box.width / 2, 48), box.top + box.height / 2, e.target);
    }
    host.area.addEventListener('contextmenu', onContextMenu);
    host.area.addEventListener('keydown', onKeydown);
    return () => {
        host.area.removeEventListener('contextmenu', onContextMenu);
        host.area.removeEventListener('keydown', onKeydown);
    };
}
