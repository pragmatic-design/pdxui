// pdx-file-manager's folder tree (#1710): the nodes pdx-tree draws, asked of the provider a branch at
// a time, and the walk that opens the branches down to the folder shown. A node's id is the folder's
// path; it carries whether the folder takes a drop (`write`), so a drag over the tree knows without
// asking the provider.

import { normalizePath, type FileProvider } from '../shared/file-provider';
import { canWrite, shownEntries } from './file-manager-entries';

/** A folder as pdx-tree draws it: a lazy branch, its children asked when it opens. */
export interface FolderNode {
    [key: string]: unknown;
    id: string;
    label: string;
    isBranch: true;
    /** The folder takes what is moved or uploaded into it. */
    write: boolean;
}

/** The pdx-tree the folders are drawn in: what the file manager calls on it. */
export type FolderTreeElement = HTMLElement & { expand(id: string): Promise<void>; reload(id?: string): Promise<void> };

/** The folders directly inside `path`, in the order the view shows them. */
export async function folderNodes(provider: FileProvider, path: string, locale: string): Promise<FolderNode[]> {
    const { entries } = await provider.list(normalizePath(path));
    return shownEntries(entries, '', '', locale)
        .filter((e) => e.kind === 'folder')
        .map((e) => ({ id: e.path, label: e.name, isBranch: true, write: canWrite(e) }));
}

/** The folders above `path`, from the root down. */
export function ancestorsOf(path: string): string[] {
    const segments = normalizePath(path).split('/').filter(Boolean);
    return segments.map((_, i) => '/' + segments.slice(0, i).join('/'));
}

export interface FolderTree {
    /** The tree's one root, named `label`: the same array while the name is the same, or the tree is drawn again. */
    roots(label: string): FolderNode[];
    /** pdx-tree's `loadChildren`: the folders of a branch, asked of the provider. */
    load(node: FolderNode): Promise<FolderNode[]>;
    /** Whether the folder `id`, as last asked, takes a drop. */
    writable(id: string): boolean;
    /**
     * Open in `tree` the branches down to `path` and its own, one after the other as each is loaded. A
     * later call stops an earlier walk. It starts a frame later: a ref is given before the tree is
     * mounted and has its methods.
     */
    reveal(tree: FolderTreeElement, path: string): void;
}

export function createFolderTree(provider: () => FileProvider | null, locale: () => string): FolderTree {
    const nodes = new Map<string, FolderNode>();
    let roots: FolderNode[] = [];
    let walk = 0;
    return {
        roots(label) {
            if (roots[0]?.label !== label) {
                roots = [{ id: '/', label, isBranch: true, write: true }];
                nodes.set('/', roots[0]);
            }
            return roots;
        },
        async load(node) {
            const from = provider();
            const folders = from ? await folderNodes(from, node.id, locale()) : [];
            for (const each of folders) nodes.set(each.id, each);
            return folders;
        },
        writable: (id) => nodes.get(id)?.write ?? true,
        reveal(tree, path) {
            const at = normalizePath(path);
            const mine = ++walk;
            requestAnimationFrame(async () => {
                for (const each of [...ancestorsOf(at), at]) {
                    if (mine !== walk) return;
                    await tree.expand(each);
                }
            });
        },
    };
}
