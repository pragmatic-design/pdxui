// pdx-file-manager's uploads (#1710): the files chosen with Upload or dropped on the files' area go
// into the folder shown, through the provider, all at once. Their progress is one figure, the bytes
// sent over the bytes to send; each file goes on whether the others fail, and the first refusal is
// what the user is told once all have finished.

import type { FileEntry, FileProvider } from '../shared/file-provider';

/**
 * Upload `files` into `into` through `provider`. `onProgress` gets the whole batch's percent, 0–100.
 * Resolves with the entries made when every file arrived; rejects with the first failure, once the
 * rest have finished, so a folder listed afterwards shows what did arrive.
 */
export async function uploadAll(provider: FileProvider, into: string, files: readonly File[], onProgress: (percent: number) => void): Promise<FileEntry[]> {
    const loaded = files.map(() => 0);
    const total = files.reduce((sum, f) => sum + f.size, 0);
    const report = () => onProgress(total > 0 ? Math.round((loaded.reduce((a, b) => a + b, 0) / total) * 100) : 0);
    const results = await Promise.allSettled(files.map((file, i) => provider.upload(into, file, {
        onProgress: (p) => { loaded[i] = Math.min(p.loaded, file.size); report(); },
    }).then((entry) => { loaded[i] = file.size; report(); return entry; })));
    const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (failed) throw failed.reason;
    return results.map((r) => (r as PromiseFulfilledResult<FileEntry>).value);
}

/** The files a drag carries, or none: a drag of text or of a link is not an upload. */
export const carriesFiles = (e: DragEvent): boolean => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');
