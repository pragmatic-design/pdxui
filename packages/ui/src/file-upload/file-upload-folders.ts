// pdx-file-upload's dropped folders (#1704), read through the File and Directory Entries API. Loaded
// only when a folder is dropped on an upload with `directory`: an app that never drops one does not
// carry it.

import type { Arrival, Picked, TakenDrop } from './file-upload-sources';

type Entry = FileSystemEntry;

function fileOf(entry: FileSystemFileEntry): Promise<File> {
    return new Promise((resolve, reject) => entry.file(resolve, reject));
}

/** Every entry of a folder: a reader hands them in batches, and an empty batch is the end. */
async function childrenOf(dir: FileSystemDirectoryEntry): Promise<Entry[]> {
    const reader = dir.createReader();
    const all: Entry[] = [];
    for (;;) {
        const batch = await new Promise<Entry[]>((resolve, reject) => reader.readEntries(resolve, reject));
        if (batch.length === 0) return all;
        all.push(...batch);
    }
}

/** The files under a folder, depth first in the order the browser lists them, with their paths. */
async function filesUnder(dir: FileSystemDirectoryEntry): Promise<Picked[]> {
    const picked: Picked[] = [];
    for (const entry of await childrenOf(dir)) {
        if (entry.isDirectory) picked.push(...await filesUnder(entry as FileSystemDirectoryEntry));
        else if (entry.isFile) picked.push({ file: await fileOf(entry as FileSystemFileEntry), relativePath: entry.fullPath.replace(/^\//, '') });
    }
    return picked;
}

/**
 * The arrivals of a drop that held folders: the loose files together, then each folder with every file
 * under it, recursively. A folder the browser will not list or read is an `unreadable` arrival, and
 * the others still come.
 */
export async function readDrop({ folders, loose }: TakenDrop): Promise<Arrival[]> {
    const arrivals: Arrival[] = loose.length ? [{ folder: '', items: loose }] : [];
    for (const dir of folders) {
        arrivals.push(await filesUnder(dir).then(
            (items): Arrival => ({ folder: dir.name, items }),
            // The refusal is the arrival's: the component shows it under the zone.
            (): Arrival => ({ folder: dir.name, items: [], unreadable: true }),
        ));
    }
    return arrivals;
}
