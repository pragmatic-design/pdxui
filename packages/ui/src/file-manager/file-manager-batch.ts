// pdx-file-manager's uploads (#1710): the files chosen with Upload or dropped on the files' area go
// into the folder shown, through the provider, in bounded parallel batches. Their progress is one figure, the bytes
// sent over the bytes to send; each file goes on whether the others fail, and the first refusal is
// what the user is told once all have finished.

import { uploadLimit } from '../shared/upload-limit';
import type { FileEntry, FileProvider } from '../shared/file-provider';

/**
 * Upload `files` into `into` through `provider`. `onProgress` gets the whole batch's percent, 0–100.
 * Resolves with the entries made when every file arrived; rejects with the first failure, once the
 * rest have finished, so a folder listed afterwards shows what did arrive.
 */
export async function uploadAll(provider: FileProvider, into: string, files: readonly File[], onProgress: (percent: number) => void, signal?: AbortSignal, concurrency = 3): Promise<FileEntry[]> {
    const total = files.reduce((sum, f) => sum + f.size, 0);
    let bytes = 0;
    let percent = 0;
    // Only the file emitting progress has changed. Avoid rescanning every file
    // and publishing a new UI state for every transport callback.
    async function send(file: File) {
        let previous = 0;
        function advance(loaded: number) {
            if (signal?.aborted || !file.size || !(loaded > previous)) return;
            const now = Math.min(file.size, loaded);
            bytes += now - previous;
            previous = now;
            const next = Math.round(bytes / total * 100);
            if (next > percent) { percent = next; onProgress(next); }
        }
        const entry = await provider.upload(into, file, { signal, onProgress: p => advance(p.loaded) });
        advance(file.size);
        return entry;
    }
    const results: FileEntry[] = [];
    let failure: { index: number; reason: unknown } | undefined;
    let cursor = 0;
    async function worker() {
        while (!signal?.aborted && cursor < files.length) {
            const index = cursor++;
            try {
                results[index] = await send(files[index]);
            } catch (reason) {
                if (!failure || index < failure.index) failure = { index, reason };
            }
        }
    }
    await Promise.all(Array.from({ length: Math.min(files.length, uploadLimit(concurrency)) }, worker));
    signal?.throwIfAborted();
    if (failure) throw failure.reason;
    if (!total && files.length) onProgress(100);
    return results;
}
