// ── An in-memory file provider (#1710) ─────────────────────────────
// For tests, demos and a screen built before its backend: the tree lives in a Map from path to node,
// and every operation checks all it was asked before it changes anything, so a refused request leaves
// the tree as it was. It keeps the permissions an entry was seeded with and refuses what they forbid.

import {
    FileProviderError, assertValidName, baseName, isWithin, joinPath, normalizePath, parentPath,
    type FileEntry, type FileListing, type FilePermissions, type FileProvider, type FileUploadOptions,
} from './file-provider';

/** One entry of the tree it starts with. A path ending with `/` is a folder; the others are files. */
export interface MemoryFileSeed {
    path: string;
    /** A file's content. */
    content?: string | Blob;
    mime?: string;
    /** When it last changed, an ISO string. Default: when the provider was created. */
    modified?: string;
    permissions?: FilePermissions;
}

export interface MemoryFileProviderOptions {
    /** The tree it starts with. The folders a path names are created with it. */
    entries?: MemoryFileSeed[];
}

interface Node {
    kind: 'file' | 'folder';
    blob?: Blob;
    mime?: string;
    modified: string;
    permissions?: FilePermissions;
}

const ROOT = '/';

export function createMemoryFileProvider(options: MemoryFileProviderOptions = {}): FileProvider {
    const created = new Date().toISOString();
    const nodes = new Map<string, Node>([[ROOT, { kind: 'folder', modified: created }]]);

    function ensureFolders(path: string): void {
        for (let p = path; p !== ROOT && !nodes.has(p); p = parentPath(p)) {
            nodes.set(p, { kind: 'folder', modified: created });
        }
    }
    for (const seed of options.entries ?? []) {
        const path = normalizePath(seed.path);
        ensureFolders(parentPath(path));
        const folder = seed.path.endsWith('/');
        // Text content is typed as its entry: a download carries its type, and a picture needs it to be drawn.
        const blob = folder ? undefined : seed.content instanceof Blob ? seed.content : new Blob([seed.content ?? ''], { type: seed.mime ?? '' });
        nodes.set(path, {
            kind: folder ? 'folder' : 'file', blob,
            mime: seed.mime ?? (blob?.type || undefined),
            modified: seed.modified ?? created,
            permissions: seed.permissions,
        });
    }

    const entryOf = (path: string, node: Node): FileEntry => ({
        path, name: baseName(path), kind: node.kind,
        ...(node.kind === 'file' ? { size: node.blob!.size } : {}),
        modified: node.modified,
        ...(node.mime ? { mime: node.mime } : {}),
        ...(node.permissions ? { permissions: { ...node.permissions } } : {}),
    });
    const childrenOf = (folder: string) => [...nodes.keys()].filter((p) => p !== ROOT && parentPath(p) === folder);
    /** `path` and everything under it. */
    const subtree = (path: string) => [...nodes.keys()].filter((p) => p !== ROOT && isWithin(p, path));
    const canWrite = (node: Node) => node.permissions?.write !== false;
    const canDelete = (node: Node) => node.permissions?.delete !== false;

    function get(path: string): Node {
        const node = nodes.get(path);
        if (!node) throw new FileProviderError('not-found', path);
        return node;
    }
    function folder(path: string): Node {
        const node = get(path);
        if (node.kind !== 'folder') throw new FileProviderError('not-found', path, `${path} is not a folder`);
        return node;
    }
    function writableFolder(path: string): void {
        if (!canWrite(folder(path))) throw new FileProviderError('forbidden', path);
    }
    function writableFile(path: string): Node {
        const node = get(path);
        if (node.kind !== 'file') throw new FileProviderError('not-found', path, `${path} is a folder`);
        if (!canWrite(node)) throw new FileProviderError('forbidden', path);
        return node;
    }
    function free(path: string): void {
        if (nodes.has(path)) throw new FileProviderError('conflict', path);
    }

    /** Every path of `from` and under it, re-rooted at `to`, keeping the nodes (cloned when `clone`). */
    function relocate(from: string, to: string, clone: boolean): Array<[string, Node]> {
        return subtree(from).map((p) => {
            const node = nodes.get(p)!;
            return [to + p.slice(from.length), clone ? { ...node, modified: new Date().toISOString() } : node];
        });
    }

    /** Checks a move or copy of each entry into `to`; returns the normalised sources. */
    function checkTransfer(paths: string[], to: string, moving: boolean): string[] {
        writableFolder(to);
        const sources = paths.map(normalizePath);
        const targets = new Set<string>();
        for (const source of sources) {
            const node = get(source);
            if (source === ROOT || isWithin(to, source)) throw new FileProviderError('conflict', source, `${source} cannot go inside itself`);
            if (!moving) {
                const denied = subtree(source).find(path => {
                    const item = nodes.get(path)!;
                    return item.kind === 'file' && item.permissions?.read === false;
                });
                if (denied) throw new FileProviderError('forbidden', denied);
            }
            if (moving && !canWrite(node)) throw new FileProviderError('forbidden', source);
            const target = joinPath(to, baseName(source));
            if ((nodes.has(target) && target !== source) || targets.has(target)) throw new FileProviderError('conflict', target);
            targets.add(target);
        }
        return sources;
    }

    return {
        async list(path: string): Promise<FileListing> {
            const p = normalizePath(path);
            folder(p);
            return { entries: childrenOf(p).map((c) => entryOf(c, nodes.get(c)!)) };
        },

        async stat(path: string): Promise<FileEntry> {
            const p = normalizePath(path);
            return entryOf(p, get(p));
        },

        async createFolder(path: string): Promise<FileEntry> {
            const p = normalizePath(path);
            assertValidName(baseName(p), p);
            writableFolder(parentPath(p));
            free(p);
            const node: Node = { kind: 'folder', modified: new Date().toISOString() };
            nodes.set(p, node);
            return entryOf(p, node);
        },

        async rename(path: string, name: string): Promise<FileEntry> {
            const p = normalizePath(path);
            const node = get(p);
            assertValidName(name, p);
            if (p === ROOT || !canWrite(node)) throw new FileProviderError('forbidden', p);
            const target = joinPath(parentPath(p), name);
            if (target === p) return entryOf(p, node);
            free(target);
            const moved = relocate(p, target, false);
            for (const old of subtree(p)) nodes.delete(old);
            for (const [q, n] of moved) nodes.set(q, n);
            node.modified = new Date().toISOString();
            return entryOf(target, node);
        },

        async move(paths: string[], to: string): Promise<void> {
            const dest = normalizePath(to);
            const sources = checkTransfer(paths, dest, true);
            for (const source of sources) {
                const target = joinPath(dest, baseName(source));
                if (target === source) continue;
                const moved = relocate(source, target, false);
                for (const old of subtree(source)) nodes.delete(old);
                for (const [q, n] of moved) nodes.set(q, n);
            }
        },

        async copy(paths: string[], to: string): Promise<void> {
            const dest = normalizePath(to);
            const sources = checkTransfer(paths, dest, false);
            for (const source of sources) {
                if (joinPath(dest, baseName(source)) === source) throw new FileProviderError('conflict', source);
            }
            for (const source of sources) {
                for (const [q, n] of relocate(source, joinPath(dest, baseName(source)), true)) nodes.set(q, n);
            }
        },

        async remove(paths: string[]): Promise<void> {
            const sources = paths.map(normalizePath);
            for (const source of sources) {
                get(source);
                if (source === ROOT) throw new FileProviderError('forbidden', source);
                const refused = subtree(source).find((q) => !canDelete(nodes.get(q)!));
                if (refused) throw new FileProviderError('forbidden', refused);
            }
            for (const source of sources) for (const q of subtree(source)) nodes.delete(q);
        },

        async upload(path: string, file: File, options: FileUploadOptions = {}): Promise<FileEntry> {
            const dir = normalizePath(path);
            options.signal?.throwIfAborted();
            writableFolder(dir);
            assertValidName(file.name, dir);
            const target = joinPath(dir, file.name);
            free(target);
            // Two steps, as a transfer reports: half, then all of it, so a progress bar has something to show.
            options.onProgress?.({ loaded: Math.floor(file.size / 2), total: file.size });
            await Promise.resolve();
            options.signal?.throwIfAborted();
            options.onProgress?.({ loaded: file.size, total: file.size });
            // Again after the await: another upload of the same name may have written it meanwhile.
            free(target);
            const node: Node = { kind: 'file', blob: file, mime: file.type || undefined, modified: new Date().toISOString() };
            nodes.set(target, node);
            return entryOf(target, node);
        },

        async replace(path: string, file: File, options: FileUploadOptions = {}): Promise<FileEntry> {
            const p = normalizePath(path);
            options.signal?.throwIfAborted();
            writableFile(p);
            options.onProgress?.({ loaded: Math.floor(file.size / 2), total: file.size });
            await Promise.resolve();
            options.signal?.throwIfAborted();
            options.onProgress?.({ loaded: file.size, total: file.size });
            // Read again after the await: the file may have been removed, or replaced by a folder, meanwhile.
            const node = writableFile(p);
            node.blob = file;
            node.mime = file.type || undefined;
            node.modified = new Date().toISOString();
            return entryOf(p, node);
        },

        async download(path, options): Promise<Blob> {
            options?.signal?.throwIfAborted();
            const p = normalizePath(path);
            const node = get(p);
            if (node.kind !== 'file') throw new FileProviderError('not-found', p, `${p} is a folder`);
            if (node.permissions?.read === false) throw new FileProviderError('forbidden', p);
            if (node.blob!.size > (options?.maxBytes ?? Infinity)) throw new RangeError('maxBytes');
            return node.blob!;
        },
    };
}
