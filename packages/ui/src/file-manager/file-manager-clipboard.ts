// pdx-file-manager's cut, copy and paste (#1710): Ctrl+X or Ctrl+C holds the selection, Ctrl+V puts
// it in the folder shown. What was cut moves there, and stays marked until it does; what was copied is
// copied, and can be pasted again. The clipboard is the component's own, not the system's: what it
// holds are paths of the provider, which no other application could read.

import { signal, type Signal } from '@pdxui/core';
import { canMoveInto } from './file-manager-drag';

/** What the clipboard holds: the paths, and whether they were cut or copied. */
export interface Held {
    paths: string[];
    cut: boolean;
}

export interface ClipboardHost {
    /** The model's selection. */
    selected: () => string[];
    /** Whether the entry at `path` may leave its folder. */
    movable: (path: string) => boolean;
    readable: (path: string) => boolean;
    /** Whether the provider copies: without its `copy` nothing is copied. */
    copies: () => boolean;
    /** The folder shown, where a paste goes. */
    folder: () => string;
    /** Whether that folder takes what is put in it. */
    writable: () => boolean;
    /** Moves `paths` into `to`; true when it did. */
    move: (paths: string[], to: string) => Promise<boolean>;
    /** Copies `paths` into `to`; true when it did. */
    copy: (paths: string[], to: string) => Promise<boolean>;
}

export interface Clipboard {
    held: Signal<Held | null>;
    /** Whether the provider copies: without it the menu offers no copy. */
    copies: () => boolean;
    /** Whether the entry at `path` is held to be moved: it is drawn faded until it is. */
    isCut: (path: string) => boolean;
    /** Whether the selection can be cut (`cut`) or copied. */
    canHold: (cut: boolean) => boolean;
    /** Hold the selection, cut or copied; nothing when it cannot be. */
    hold: (cut: boolean) => void;
    /** Whether what is held can go in the folder shown. */
    canPaste: () => boolean;
    paste: () => Promise<void>;
}

export function createClipboard(host: ClipboardHost): Clipboard {
    const held = signal<Held | null>(null);

    const canHold = (cut: boolean): boolean => {
        const paths = host.selected();
        return paths.length > 0 && (cut ? paths.every(host.movable) : host.copies() && paths.every(host.readable));
    };

    const canPaste = (): boolean => {
        const now = held();
        // A cut entry put back into the folder it is in would not move.
        return !!now && host.writable() && (now.cut ? canMoveInto(now.paths, host.folder()) : host.copies());
    };

    return {
        held,
        copies: host.copies,
        isCut: (path) => { const now = held(); return !!now && now.cut && now.paths.includes(path); },
        canHold,
        hold(cut) {
            if (canHold(cut)) held.set({ paths: host.selected().slice(), cut });
        },
        canPaste,
        async paste() {
            const now = held.peek();
            if (!now || !canPaste()) return;
            const to = host.folder();
            if (now.cut) {
                // What was cut is pasted once: it is no longer where it was cut from.
                if (await host.move(now.paths, to)) held.set(null);
            } else await host.copy(now.paths, to);
        },
    };
}
