// ── Saving to a file provider (#1860) ──────────────────────────────
// The part of pdx-image-editor's save that only an editor with a `provider` and a `path` runs: a chunk
// loaded on the first such save (image-editor-save.ts), not part of the editor's entry. Over the file
// when the provider can replace it, the file may be written and the type did not change; otherwise a
// copy beside it, `<name> (edited).<ext>`, then `(edited 2)`… Never a different type under the same
// name: a JPEG exported as PNG is a new file, `photo (edited).png`.

import { parentPath, type FileEntry, type FileProvider } from '../shared/file-provider';

const EXTENSIONS: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

/** `name` without its extension, and the extension; a name with no dot, or only a leading one, has none. */
function splitName(name: string): [stem: string, extension: string] {
    const dot = name.lastIndexOf('.');
    return dot > 0 ? [name.slice(0, dot), name.slice(dot + 1)] : [name, ''];
}

/**
 * The name of an edited copy of `name`: `<stem> (edited).<ext>`, or `(edited 2)`, `(edited 3)`… the first
 * not in `taken`. The extension is the original's when `sameType`, else the one of `type`.
 */
export function editedName(name: string, sameType: boolean, type: string, taken: ReadonlySet<string>): string {
    const [stem, original] = splitName(name);
    const extension = sameType ? original : (EXTENSIONS[type] ?? 'png');
    const suffix = extension ? `.${extension}` : '';
    for (let n = 1; ; n++) {
        const candidate = `${stem} (${n === 1 ? 'edited' : `edited ${n}`})${suffix}`;
        if (!taken.has(candidate)) return candidate;
    }
}

/** Saves `blob`, the edit of the file at `path`: over it when it can, else as a copy beside it. Returns the entry written, and whether it is a copy. */
export async function saveToProvider(provider: FileProvider, path: string, blob: Blob): Promise<{ entry: FileEntry; copy: boolean }> {
    const entry = await provider.stat(path);
    const sameType = !!entry.mime && entry.mime === blob.type;
    if (provider.replace && entry.permissions?.write !== false && sameType) {
        return { entry: await provider.replace(entry.path, new File([blob], entry.name, { type: blob.type })), copy: false };
    }
    const folder = parentPath(entry.path);
    const taken = new Set((await provider.list(folder)).entries.map((e) => e.name));
    const name = editedName(entry.name, sameType, blob.type, taken);
    return { entry: await provider.upload(folder, new File([blob], name, { type: blob.type })), copy: true };
}
