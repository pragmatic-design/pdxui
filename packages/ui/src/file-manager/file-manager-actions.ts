// pdx-file-manager's changes (#1710): each goes to the provider through the store, which lists the
// folder again and turns a refusal into words, and then says what it left: the entries selected, the
// one focused or renamed, an announcement. The component decides when one may run; this is what it does.

import { joinPath, type FileEntry, type FileProvider } from '../shared/file-provider';
import { format, uiString } from '../shared/i18n';
import './file-manager-strings';
import type { FolderStore } from './file-manager-store';
import { loadBatch } from './file-manager-uploads';
import { freeName } from './file-manager-entries';

export interface ActionsHost {
    store: FolderStore;
    /** The folder shown. */
    folder: () => string;
    /** Writes the selection, and the entry that holds the list's tab stop; `undefined` leaves it. */
    select: (paths: string[], focused?: string | null) => void;
    /** Says `text` to a screen reader. */
    announce: (text: string) => void;
    /** Clears the search, so what a change made shows. */
    clearSearch: () => void;
    concurrency?: () => number;
    /** The upload under way, or null when it ended. */
    sending: (now: { count: number; percent: number } | null) => void;
    /** Puts the entry at `path` in place for renaming, or ends it (`null`). */
    edit: (path: string | null) => void;
    /** Focuses the option of `path`, once the list shows it. */
    focusEntry: (path: string) => void;
}

const said = (key: string, n: number): string => format(uiString('file-manager', key), { n });

export function createActions(host: ActionsHost) {
    const { store } = host;
    /** Runs `work`; true when it did, and then the selection is cleared and `key` said. */
    async function change(work: (p: FileProvider) => Promise<void>, key: string, n: number, clear: boolean): Promise<boolean> {
        const done = await store.run(async (p) => { await work(p); return true; });
        if (!done) return false;
        if (clear) host.select([], null);
        host.announce(said(key, n));
        return true;
    }

    return {
        /** Puts the entry at `path` in place for renaming, its name focused. */
        edit: (path: string) => host.edit(path),
        /** Moves `paths` into `to`; the folder and the tree are listed again. */
        move: (paths: string[], to: string) => change((p) => p.move(paths, to), 'moved', paths.length, true),
        /** Copies `paths` into `to`, with the provider's `copy`. */
        copy: (paths: string[], to: string) => change((p) => p.copy!(paths, to), 'copied', paths.length, false),
        remove: (paths: string[]) => change((p) => p.remove(paths), 'deleted', paths.length, true),

        /** Uploads `files` into the folder shown; what arrived is selected. */
        async upload(files: File[]): Promise<void> {
            const into = host.folder();
            host.sending({ count: files.length, percent: 0 });
            let session: AbortSignal | undefined;
            const made = await store.run(async (p, signal) => {
                session = signal;
                const { uploadAll } = await loadBatch();
                signal.throwIfAborted();
                return uploadAll(p, into, files, percent => host.sending({ count: files.length, percent }), signal, host.concurrency?.());
            });
            if (session?.aborted) return;
            host.sending(null);
            if (!made || into !== host.folder()) return;
            host.clearSearch();
            host.select(made.map((e) => e.path));
            host.announce(said('uploaded', made.length));
        },

        /** A folder under a name nobody has yet, then its name in place for the user to change. */
        async makeFolder(): Promise<void> {
            const name = freeName(uiString('file-manager', 'newFolderName'), store.entries());
            const made = await store.run((p) => p.createFolder(joinPath(host.folder(), name)));
            if (!made) return;
            host.clearSearch();
            host.select([made.path], made.path);
            host.edit(made.path);
        },

        /** Renames `item` to `value`, trimmed; the focus goes back to the entry, under its new name. */
        async rename(item: FileEntry, value: string): Promise<void> {
            host.edit(null);
            const name = value.trim();
            const renamed = name === item.name ? null : await store.run((p) => p.rename(item.path, name));
            if (renamed) host.select([renamed.path], renamed.path);
            host.focusEntry(renamed ? renamed.path : item.path);
        },
    };
}
