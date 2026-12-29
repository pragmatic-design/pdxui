// pdx-file-manager's reading of the entries (#1710), which needs nothing of the component: which ones
// are shown and in what order, what a user may do to them, the crumbs of a path, the name a new folder
// takes and the icon an entry gets.

import { dateFormat } from '../shared/field-format';
import { matchAccept, sizeText } from '../file-upload/file-upload-checks';
import { normalizePath, type FileEntry } from '../shared/file-provider';
import { format, uiString } from '../shared/i18n';
import './file-manager-strings';

/**
 * The entries shown: every folder, the files `filter` admits (an `accept` list: extensions, `type/*`
 * and media types), those whose name holds `search`, case ignored; folders first, then by `sort` (the
 * name in the reader's locale by default), the name ascending between equals.
 */
export function shownEntries(all: readonly FileEntry[], filter: string, search: string, locale: string, sort: EntrySort = NAME_ASCENDING): FileEntry[] {
    const needle = search.trim().toLocaleLowerCase(locale);
    const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
    const way = sort.descending ? -1 : 1;
    const by = (a: FileEntry, b: FileEntry): number =>
        sort.key === 'size' ? (a.size ?? 0) - (b.size ?? 0)
        : sort.key === 'modified' ? timeOf(a) - timeOf(b)
        : collator.compare(a.name, b.name);
    return all
        .filter((e) => e.kind === 'folder' || !filter || matchAccept({ name: e.name, type: e.mime ?? '' }, filter))
        .filter((e) => !needle || e.name.toLocaleLowerCase(locale).includes(needle))
        .sort((a, b) => (a.kind !== b.kind ? (a.kind === 'folder' ? -1 : 1) : way * by(a, b) || collator.compare(a.name, b.name)));
}

/** The columns the details sort by. */
export type SortKey = 'name' | 'size' | 'modified';
export const SORT_KEYS: readonly SortKey[] = ['name', 'size', 'modified'];

/** The column the entries are sorted by, and which way. */
export interface EntrySort {
    key: SortKey;
    descending: boolean;
}

export const NAME_ASCENDING: EntrySort = { key: 'name', descending: false };

/** A click on `key`'s head: the same column turns the order around, another sorts ascending by it. */
export const nextSort = (now: EntrySort, key: SortKey): EntrySort =>
    now.key === key ? { key, descending: !now.descending } : { key, descending: false };

/** A column head's name: the column, and the order when the details are sorted by it. */
export function sortLabel(now: EntrySort, key: SortKey): string {
    const name = uiString('file-manager', key);
    return now.key !== key ? name : format(uiString('file-manager', now.descending ? 'sortedDescending' : 'sortedAscending'), { column: name });
}

/** When `entry` last changed, in milliseconds; 0 when the provider does not say. */
const timeOf = (entry: FileEntry): number => (entry.modified ? Date.parse(entry.modified) || 0 : 0);

/** Whether the user may rename, move or write into `entry`: its permissions, allowed when it has none. */
export const canWrite = (entry: FileEntry | null | undefined): boolean => !!entry && entry.permissions?.write !== false;

/** Folders can be navigated. Listing a file need not grant access to its contents. */
export const canRead = (entry: FileEntry | undefined): boolean =>
    !!entry && (entry.kind === 'folder' || entry.permissions?.read !== false);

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
export function tabStopOf(shown: readonly FileEntry[], focused: string | null, selected: ReadonlySet<string>): string | undefined {
    if (focused !== null && shown.some((e) => e.path === focused)) return focused;
    return shown.find((e) => selected.has(e.path))?.path ?? shown[0]?.path;
}

/** A file's size in the reader's units; a folder, or a file of no known size, has none. */
export const sizeLabel = (entry: FileEntry, locale: string): string =>
    (entry.kind === 'file' && entry.size !== undefined ? sizeText(entry.size, locale) : '');

/** When the entry last changed, as a date and a time in the reader's locale; '' when it is not known. */
export function modifiedLabel(entry: FileEntry, locale: string): string {
    if (!entry.modified) return '';
    const when = new Date(entry.modified);
    return Number.isNaN(when.getTime()) ? '' : dateFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(when);
}

/** What an entry is to look at: a folder, an image (`image/*`), a PDF, or any other file. */
export function kindOf(entry: FileEntry): 'folder' | 'image' | 'pdf' | 'file' {
    if (entry.kind === 'folder') return 'folder';
    const mime = entry.mime ?? '';
    if (mime.startsWith('image/')) return 'image';
    if (mime === 'application/pdf' || entry.name.toLowerCase().endsWith('.pdf')) return 'pdf';
    return 'file';
}

const ICONS = { folder: 'folder', image: 'image', pdf: 'file-text', file: 'file' } as const;

/** The icon of an entry: a folder, an image, a PDF, or a file. */
export const iconOf = (entry: FileEntry): string => ICONS[kindOf(entry)];
