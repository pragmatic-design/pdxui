// pdx-file-manager's context menu (#1710): a right click, Shift+F10 or the menu key in the files' area
// opens a pdx-context-menu of what can be done there. On an entry, the entry is selected first unless it
// is already in the selection, and the menu acts on the selection: open, cut, copy, rename, delete. Off
// the entries it acts on the folder shown: new folder, upload, paste. What may not be done is drawn
// disabled; copy is not there at all when the provider does not copy.

import type { MenuItem } from '../menu/menu-types';
import { uiString } from '../shared/i18n';
import './file-manager-strings';
import type { Clipboard } from './file-manager-clipboard';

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
    /** Whether a menu opens: not in a picker, which leaves the browser's own. */
    enabled: () => boolean;
    /** The entry `target` is in, by its path, or null off the entries. */
    entryAt: (target: EventTarget | null) => string | null;
    /** The menu is on the entry at `path`: it is selected, unless it is in the selection already. */
    aim: (path: string) => void;
    /** How many entries are selected. */
    count: () => number;
    canRename: () => boolean;
    canRemove: () => boolean;
    /** The folder shown takes new entries: a folder, an upload, a paste. */
    canCreate: () => boolean;
    /** What cut and copy hold, and where it may be pasted. */
    clipboard: Clipboard;
    /** What the entries' items do: open the one selected, rename it, ask to delete the selection. */
    open: () => void;
    rename: () => void;
    remove: () => void;
    /** What the folder's items do. */
    newFolder: () => void;
    upload: () => void;
    /** Opens the menu with `items` at the point. */
    show: (items: MenuItem[], x: number, y: number) => void;
}

export interface FileMenu {
    /** A right click, Shift+F10 or the menu key in `area` opens the menu; the returned function undoes it. */
    on: (area: HTMLElement) => () => void;
    /** The item `key` was chosen. */
    choose: (key: string) => void;
}

export function createMenu(host: MenuHost): FileMenu {
    const { clipboard } = host;
    function open(x: number, y: number, target: EventTarget | null): void {
        const at = host.entryAt(target);
        if (at !== null) host.aim(at);
        const single = host.count() === 1;
        host.show(at === null
            ? folderMenu({ create: host.canCreate(), paste: clipboard.held() ? clipboard.canPaste() : null })
            : entryMenu({
                single, open: single, rename: host.canRename(), remove: host.canRemove(),
                cut: clipboard.canHold(true), copy: clipboard.copies() ? clipboard.canHold(false) : null,
            }), x, y);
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
    const does: Record<string, () => void> = {
        open: host.open, cut: () => clipboard.hold(true), copy: () => clipboard.hold(false), rename: host.rename,
        delete: host.remove, newFolder: host.newFolder, upload: host.upload, paste: () => { void clipboard.paste(); },
    };
    return {
        on(area) {
            area.addEventListener('contextmenu', onContextMenu);
            area.addEventListener('keydown', onKeydown);
            return () => {
                area.removeEventListener('contextmenu', onContextMenu);
                area.removeEventListener('keydown', onKeydown);
            };
        },
        choose: (key) => does[key]?.(),
    };
}
