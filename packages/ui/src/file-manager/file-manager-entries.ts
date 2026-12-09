// pdx-file-manager's reading of the entries (#1710), which needs nothing of the component: which ones
// are shown and in what order, what a user may do to them, the crumbs of a path, the name a new folder
// takes and the icon an entry gets.

import { matchAccept, sizeText } from '../file-upload/file-upload-checks';
import { normalizePath, type FileEntry } from '../shared/file-provider';

/**
 * The entries shown: every folder, the files `filter` admits (an `accept` list: extensions, `type/*`
 * and media types), those whose name holds `search`, case ignored; folders first, then by name in the
 * reader's locale.
 */
export function shownEntries(all: readonly FileEntry[], filter: string, search: string, locale: string): FileEntry[] {
    const needle = search.trim().toLocaleLowerCase(locale);
    const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
    return all
        .filter((e) => e.kind === 'folder' || !filter || matchAccept({ name: e.name, type: e.mime ?? '' }, filter))
        .filter((e) => !needle || e.name.toLocaleLowerCase(locale).includes(needle))
        .sort((a, b) => (a.kind === b.kind ? collator.compare(a.name, b.name) : a.kind === 'folder' ? -1 : 1));
}

/** Whether the user may rename, move or write into `entry`: its permissions, allowed when it has none. */
export const canWrite = (entry: FileEntry | null | undefined): boolean => !!entry && entry.permissions?.write !== false;

/** Whether the user may remove `entry`. */
export const canDelete = (entry: FileEntry | null | undefined): boolean => !!entry && entry.permissions?.delete !== false;

/** A crumb of the breadcrumb: the folder's path is its key. */
export interface FolderCrumb {
    key: string;
    label: string;
}

/** The folders from the root to `path`, the root named `rootLabel`. */
export function crumbsOf(path: string, rootLabel: string): FolderCrumb[] {
    const segments = normalizePath(path).split('/').filter(Boolean);
    return [
        { key: '/', label: rootLabel },
        ...segments.map((name, i) => ({ key: '/' + segments.slice(0, i + 1).join('/'), label: name })),
    ];
}

/** `base`, or `base (2)`, `base (3)`…: the first that no entry of the folder is named. */
export function freeName(base: string, entries: readonly FileEntry[]): string {
    const taken = new Set(entries.map((e) => e.name));
    if (!taken.has(base)) return base;
    for (let n = 2; ; n++) {
        const name = `${base} (${n})`;
        if (!taken.has(name)) return name;
    }
}

/** The entry of `shown` that is tabbed to: `focused` if it is still shown, else the first selected, else the first. */
export function tabStopOf(shown: readonly FileEntry[], focused: string | null, selected: readonly string[]): string | undefined {
    if (focused !== null && shown.some((e) => e.path === focused)) return focused;
    return shown.find((e) => selected.includes(e.path))?.path ?? shown[0]?.path;
}

/** A file's size in the reader's units; a folder, or a file of no known size, has none. */
export const sizeLabel = (entry: FileEntry, locale: string): string =>
    (entry.kind === 'file' && entry.size !== undefined ? sizeText(entry.size, locale) : '');

/** When the entry last changed, as a date and a time in the reader's locale; '' when it is not known. */
export function modifiedLabel(entry: FileEntry, locale: string): string {
    if (!entry.modified) return '';
    const when = new Date(entry.modified);
    return Number.isNaN(when.getTime()) ? '' : new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(when);
}

/** The icon of an entry: a folder, an image, a PDF, or a file. */
export function iconOf(entry: FileEntry): string {
    if (entry.kind === 'folder') return 'folder';
    const mime = entry.mime ?? '';
    if (mime.startsWith('image/')) return 'image';
    if (mime === 'application/pdf' || entry.name.toLowerCase().endsWith('.pdf')) return 'file-text';
    return 'file';
}
