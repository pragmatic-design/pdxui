// ── The folder behind pdx-file-manager (#1710) ─────────────────────
// What the view and the toolbar read: the entries of the folder shown, the folder's own entry (its
// permissions), whether it is loading, and the last refusal in words for the user. Every change goes
// to the provider first and the folder is listed again after it, so the view never shows what the
// provider did not do.

import { signal, batch } from '@pdxui/core';
import type { ReadonlySignal } from '@pdxui/core';
import { FileProviderError, normalizePath, type FileEntry, type FileProvider } from '../shared/file-provider';
import { uiString } from '../shared/i18n';
import './file-manager-strings';

export interface FolderStore {
    /** The entries directly inside the folder shown, as the provider listed them. */
    readonly entries: ReadonlySignal<FileEntry[]>;
    /** The folder shown, as `stat` gave it; null before the first answer or when it is not there. */
    readonly folder: ReadonlySignal<FileEntry | null>;
    readonly loading: ReadonlySignal<boolean>;
    /** Why the last operation failed, for the user; '' when it did not. */
    readonly error: ReadonlySignal<string>;
    /** Read from `provider`, or from nothing. What is shown is dropped. */
    connect(provider: FileProvider | null): void;
    /** List the folder at `path`. An answer for a folder asked before is dropped. */
    open(path: string): Promise<void>;
    /** List the folder shown again. */
    refresh(): Promise<void>;
    /**
     * Run `work` against the provider, then list the folder again and tell `changed`. A refusal becomes
     * `error`, in words, and the result is undefined; a success clears it.
     */
    run<T>(work: (provider: FileProvider, signal: AbortSignal) => Promise<T>): Promise<T | undefined>;
    clearError(): void;
}

/** A refusal in words for the user: the FileProviderError's code says which; anything else failed. */
export function messageOf(error: unknown): string {
    if (error instanceof FileProviderError) {
        switch (error.code) {
            case 'not-found': return uiString('file-manager', 'errorNotFound');
            case 'conflict': return uiString('file-manager', 'errorConflict');
            case 'forbidden': return uiString('file-manager', 'errorForbidden');
            case 'invalid': return uiString('file-manager', 'errorInvalid');
        }
    }
    return uiString('file-manager', 'errorFailed');
}

/** `changed` runs after each change, once the folder is listed again: what else shows the folders follows it. */
export function createFolderStore(changed: () => Promise<void> | void = () => {}): FolderStore {
    const entries = signal<FileEntry[]>([]);
    const folder = signal<FileEntry | null>(null);
    const loading = signal(false);
    const error = signal('');
    let provider: FileProvider | null = null;
    let shown = '/';
    /** Bumped by each listing: an answer for an earlier one is dropped. */
    let generation = 0;
    // A provider can be reconnected to the same view. Identity alone cannot tell
    // whether an older write belongs to this session.
    let session: AbortController | undefined;

    async function list(path: string): Promise<void> {
        const from = provider;
        shown = normalizePath(path);
        const mine = ++generation;
        if (!from) {
            batch(() => { entries.set([]); folder.set(null); loading.set(false); });
            return;
        }
        loading.set(true);
        try {
            const [listing, self] = await Promise.all([from.list(shown), from.stat(shown)]);
            if (mine !== generation) return;
            batch(() => { entries.set(listing.entries); folder.set(self); });
        } catch (failure) {
            if (mine !== generation) return;
            batch(() => { entries.set([]); folder.set(null); error.set(messageOf(failure)); });
        } finally {
            if (mine === generation) loading.set(false);
        }
    }

    return {
        entries, folder, loading, error,
        connect(given) {
            generation++;
            session?.abort();
            session = undefined;
            provider = given;
            batch(() => { entries.set([]); folder.set(null); error.set(''); loading.set(false); });
        },
        open: (path) => { error.set(''); return list(path); },
        refresh: () => list(shown),
        async run(work) {
            if (!provider) return undefined;
            const { signal } = session ??= new AbortController();
            let result;
            try {
                result = await work(provider, signal);
                if (!signal.aborted) error.set('');
            } catch (failure) {
                if (!signal.aborted) error.set(messageOf(failure));
            }
            if (!signal.aborted) await list(shown);
            if (!signal.aborted) await changed();
            return signal.aborted ? undefined : result;
        },
        clearError: () => error.set(''),
    };
}
