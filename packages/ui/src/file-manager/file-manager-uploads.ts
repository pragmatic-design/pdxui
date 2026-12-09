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

/** The files chosen in the system's picker; the input is emptied, so the same file chosen again is a change too. */
export function takeFiles(e: Event): File[] {
    const input = e.target as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = '';
    return files;
}

/** The files a drag carries, or none: a drag of text or of a link is not an upload. */
export const carriesFiles = (e: DragEvent): boolean => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');

export interface FileDropHost {
    /** The files' area: anywhere on it takes a drop. */
    area: HTMLElement;
    /** Whether the folder shown takes files now. */
    accepts: () => boolean;
    /** Files are over the area, and the folder takes them; false when they leave or drop. */
    marking: (over: boolean) => void;
    upload: (files: File[]) => void;
}

/** Files dragged from the system onto `host.area` are uploaded; the returned function takes the listeners off. */
export function dropFiles(host: FileDropHost): () => void {
    const { area } = host;
    function onDragOver(e: DragEvent): void {
        if (!carriesFiles(e) || !host.accepts()) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
        host.marking(true);
    }
    function onDragLeave(e: DragEvent): void {
        if (!area.contains(e.relatedTarget as Node | null)) host.marking(false);
    }
    function onDrop(e: DragEvent): void {
        host.marking(false);
        if (!carriesFiles(e) || !host.accepts()) return;
        e.preventDefault();
        host.upload([...(e.dataTransfer?.files ?? [])]);
    }
    area.addEventListener('dragenter', onDragOver);
    area.addEventListener('dragover', onDragOver);
    area.addEventListener('dragleave', onDragLeave);
    area.addEventListener('drop', onDrop);
    return () => {
        area.removeEventListener('dragenter', onDragOver);
        area.removeEventListener('dragover', onDragOver);
        area.removeEventListener('dragleave', onDragLeave);
        area.removeEventListener('drop', onDrop);
    };
}
