// Where pdx-file-upload's files come from, beyond a loose drop or pick (#1704): the clipboard, a picked
// folder and a dropped one. Each source hands back the files that arrived together — a folder, or the
// loose files — so the component applies its limits to what the user meant as one thing.

/** A file and its path in the folder it came in; '' for a loose file. */
export interface Picked { file: File; relativePath: string }

/**
 * The files that arrived together: one folder (`folder` its name), or loose files (`folder` '').
 * `unreadable`: a dropped folder the browser would not list or read, which brings no file.
 */
export interface Arrival { folder: string; items: Picked[]; unreadable?: boolean }

// ─── The clipboard ──────────────────────────────────────────────────────────────────────────

/**
 * A pasted image's name when the clipboard gave it none, or only the browser's own: Chromium and
 * Firefox name every bitmap on the clipboard `image.png`, so two pasted screenshots would share it.
 * ASSUMPTION: a file named `image.<ext>` with an image type is such a bitmap, not a file the user named.
 */
const UNNAMED = /^(image\.[a-z0-9]+)?$/i;

const EXTENSION: Record<string, string> = { 'image/jpeg': 'jpg', 'image/svg+xml': 'svg', 'image/x-icon': 'ico' };

/** `pasted-<yyyyMMdd>-<HHmmss>.<ext>`, in the local time the user pasted at. */
export function pastedName(type: string, at: Date): string {
    const two = (n: number) => String(n).padStart(2, '0');
    const date = `${at.getFullYear()}${two(at.getMonth() + 1)}${two(at.getDate())}`;
    const time = `${two(at.getHours())}${two(at.getMinutes())}${two(at.getSeconds())}`;
    const ext = EXTENSION[type] ?? (type.split('/')[1] || 'bin');
    return `pasted-${date}-${time}.${ext}`;
}

/** The files of a paste, an image the clipboard did not name given a name of its own. */
export function pastedFiles(data: Pick<DataTransfer, 'files'> | null | undefined, at = new Date()): File[] {
    return Array.from(data?.files ?? []).map((f) =>
        f.type.startsWith('image/') && UNNAMED.test(f.name)
            ? new File([f], pastedName(f.type, at), { type: f.type, lastModified: f.lastModified })
            : f);
}

// ─── A pick ─────────────────────────────────────────────────────────────────────────────────

/**
 * Picked files as arrivals: a folder picked with `webkitdirectory` gives each file its path in it,
 * and the files of one top folder arrived together. Files with no path are one loose arrival.
 */
export function pickedArrivals(files: FileList | readonly File[]): Arrival[] {
    const loose: Picked[] = [];
    const folders = new Map<string, Picked[]>();
    for (const file of Array.from(files)) {
        const relativePath = (file as File & { webkitRelativePath?: string }).webkitRelativePath ?? '';
        if (!relativePath) { loose.push({ file, relativePath }); continue; }
        const top = relativePath.split('/')[0];
        if (!folders.has(top)) folders.set(top, []);
        folders.get(top)!.push({ file, relativePath });
    }
    const arrivals: Arrival[] = [...folders].map(([folder, items]) => ({ folder, items }));
    if (loose.length) arrivals.unshift({ folder: '', items: loose });
    return arrivals;
}

// ─── A drop ─────────────────────────────────────────────────────────────────────────────────

/** A drop as taken from its event: the folders dropped, to read, and the loose files. */
export interface TakenDrop { folders: FileSystemDirectoryEntry[]; loose: Picked[] }

/**
 * Take what a drop holds, now: a drop's data is gone once the event's handler returns, so the
 * folders' entries and the loose files are taken before anything is awaited. Reading the folders is
 * file-upload-folders.ts, loaded only when a folder was dropped. Null when no folder was dropped:
 * then the drop is the files the browser hands over, as a drop always gave them.
 */
export function takeDrop(transfer: Pick<DataTransfer, 'items'>): TakenDrop | null {
    const taken: TakenDrop = { folders: [], loose: [] };
    for (const item of Array.from(transfer.items ?? [])) {
        if (item.kind !== 'file') continue;
        const entry = item.webkitGetAsEntry?.();
        if (entry?.isDirectory) { taken.folders.push(entry as FileSystemDirectoryEntry); continue; }
        const file = item.getAsFile?.();
        if (file) taken.loose.push({ file, relativePath: '' });
    }
    return taken.folders.length ? taken : null;
}

