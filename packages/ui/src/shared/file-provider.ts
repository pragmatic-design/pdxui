// ── The file provider (#1710) ──────────────────────────────────────
// What a component that shows files needs from wherever they are kept: pdx-file-manager now, the rich
// text's image manager, the image editor and the PDF viewer later. It is generic and knows no backend:
// the in-memory provider (`memory-file-provider.ts`) is for tests and demos, the HTTP one
// (`http-file-provider.ts`) speaks the small REST contract documented on the site's providers page, and
// a backend's adapter maps its own API onto these shapes.
//
// Paths are absolute and use `/`: the root is `/`, a folder's children are `/<folder>/<name>`. A path
// never ends with `/` except the root.

/** What an entry is. */
export type FileKind = 'file' | 'folder';

/** What the user may do to an entry. Absent permissions allow all operations. */
export interface FilePermissions {
    /** Read a file's contents, including previews and copies. Does not limit folder listing. */
    read?: boolean;
    /** Rename it, move it, and for a folder create or upload inside it. */
    write: boolean;
    /** Remove it. */
    delete: boolean;
}

/** One file or folder, as the provider gives it. */
export interface FileEntry {
    path: string;
    name: string;
    kind: FileKind;
    /** In bytes; a file's only. */
    size?: number;
    /** When it last changed: an ISO string. */
    modified?: string;
    /** A file's media type, as `image/png`. */
    mime?: string;
    permissions?: FilePermissions;
}

/** What a list returns: the entries directly inside a folder. */
export interface FileListing {
    entries: FileEntry[];
}

/** How far an upload has come. `total` is 0 when the size is not known. */
export interface FileProgress {
    loaded: number;
    total: number;
}

export interface FileUploadOptions {
    /** Called as the upload advances. */
    onProgress?: (progress: FileProgress) => void;
    /** Aborts the upload: the promise rejects with the signal's `reason`, an `AbortError` unless the caller gave another. */
    signal?: AbortSignal;
}

/**
 * Why an operation was refused: `not-found` (no such path), `conflict` (the name is taken, or a folder
 * would move inside itself), `forbidden` (the entry's permissions refuse it), `invalid` (a name that is
 * empty or holds a `/`).
 */
export type FileErrorCode = 'not-found' | 'conflict' | 'forbidden' | 'invalid';

/** The error every provider rejects with, so a component can tell the user why. */
export class FileProviderError extends Error {
    override readonly name = 'FileProviderError';
    constructor(readonly code: FileErrorCode, readonly path: string, message?: string) {
        super(message ?? `${code}: ${path}`);
    }
}

/** Optional constraints for a preview. Providers can stop reading before allocating a full Blob. */
export interface FileDownloadOptions {
    signal?: AbortSignal;
    /** Maximum decoded body size in bytes. */
    maxBytes?: number; // Built-in providers reject an oversized file with RangeError('maxBytes').
}

/** What a component that shows files needs from a backend. */
export interface FileProvider {
    /** The entries directly inside the folder at `path`. */
    list(path: string): Promise<FileListing>;
    /** The entry at `path`. */
    stat(path: string): Promise<FileEntry>;
    /** Creates the folder at `path`, whose parent exists. Returns it. */
    createFolder(path: string): Promise<FileEntry>;
    /** Gives the entry at `path` a new name in the same folder. Returns it as it is now. */
    rename(path: string, name: string): Promise<FileEntry>;
    /** Moves each entry into the folder `to`. */
    move(paths: string[], to: string): Promise<void>;
    /** Copies each entry into the folder `to`. Without it the component offers no copy. */
    copy?(paths: string[], to: string): Promise<void>;
    /** Removes each entry, a folder with everything in it. */
    remove(paths: string[]): Promise<void>;
    /** Puts `file` in the folder at `path`, under the file's name. Returns the new entry. */
    upload(path: string, file: File, options?: FileUploadOptions): Promise<FileEntry>;
    /**
     * Gives the file at `path` the content and type of `file`; its path and name stay, its size, type and
     * modified time follow the new content. Returns the entry as it is now. Refuses a missing path or a
     * folder with `not-found`, a file it may not write with `forbidden`; an aborted replace keeps the old
     * content. Without it a component that saves an edited file saves a copy beside it.
     */
    replace?(path: string, file: File, options?: FileUploadOptions): Promise<FileEntry>;
    /** The file's content, or a URL it can be fetched from. */
    download(path: string, options?: FileDownloadOptions): Promise<Blob | string>;
    /** A URL of a picture of the file at about `size` px. Without it the component shows an icon. */
    thumbnail?(path: string, size: number, signal?: AbortSignal): Promise<string | null>;
}

// ── Paths ──────────────────────────────────────────────────────────

/** `path` with one leading `/`, no trailing `/`, no empty or `.` segments; the root is `/`. */
export function normalizePath(path: string): string {
    const segments = path.split('/').filter((s) => s !== '' && s !== '.');
    return '/' + segments.join('/');
}

/** The folder that holds `path`; the root's is the root. */
export function parentPath(path: string): string {
    const p = normalizePath(path);
    const cut = p.lastIndexOf('/');
    return cut <= 0 ? '/' : p.slice(0, cut);
}

/** The last segment of `path`; the root's is ''. */
export function baseName(path: string): string {
    const p = normalizePath(path);
    return p.slice(p.lastIndexOf('/') + 1);
}

/** `name` inside the folder `folder`. */
export function joinPath(folder: string, name: string): string {
    return normalizePath(`${folder}/${name}`);
}

/** Whether `path` is `folder` itself or inside it. */
export function isWithin(path: string, folder: string): boolean {
    const p = normalizePath(path);
    const f = normalizePath(folder);
    return f === '/' || p === f || p.startsWith(f + '/');
}

/** Throws `invalid` unless `name` can name an entry: not empty, not `.` or `..`, no `/`. */
export function assertValidName(name: string, path: string): void {
    if (name.trim() === '' || name === '.' || name === '..' || name.includes('/')) {
        throw new FileProviderError('invalid', path, `"${name}" cannot name a file or folder`);
    }
}
