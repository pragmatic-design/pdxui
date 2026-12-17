// pdx-file-upload's checks and how they read, which need nothing of the component but its locale:
// whether a file matches `accept` and its size limit, which files of a selection the list takes, a
// size as the reader reads it, and the drop zone's hint.

import { uiString, format } from '../shared/i18n';
import './file-upload-strings';
import { numberFormat } from '../shared/locale';
import type { Arrival, Picked } from './file-upload-sources';

/**
 * Whether `f` is one of `types`, the `accept` attribute's list: extensions, `type/*` and MIME types.
 * Anything with a name and a type: a `File`, or a file manager's entry (#1710).
 */
export function matchAccept(f: { name: string; type: string }, types: string): boolean {
    if (!types) return true;
    return types.split(',').map(s => s.trim()).some(pattern => {
        if (pattern.startsWith('.')) return f.name.toLowerCase().endsWith(pattern.toLowerCase());
        if (pattern.endsWith('/*')) return f.type.startsWith(pattern.slice(0, -1));
        return f.type === pattern;
    });
}

/**
 * The accepted types as a reader names them. The attribute is for the browser — «.csv,text/csv» —
 * and a MIME type is a machine's name for a format: the reader knows the extension. With extensions
 * in `accept`, the hint lists them in capitals, once each, and leaves the MIME types out; with none,
 * there is nothing better to say, and the attribute is shown as written.
 */
export function acceptHint(types: string): string {
    const extensions = types.split(',').map(s => s.trim()).filter(s => s.startsWith('.') && s.length > 1)
        .map(s => s.slice(1).toUpperCase());
    return extensions.length ? [...new Set(extensions)].join(', ') : types;
}

/**
 * A size with one decimal, in the app's locale (#1524): "1,5 MB" on an Italian page. The caller reads
 * the locale from its host, which a server render has, never from `document`, which it does not.
 */
export function sizeText(bytes: number, locale: string): string {
    if (bytes < 1024) return bytes + ' B';
    const one = numberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    if (bytes < 1024 * 1024) return one.format(bytes / 1024) + ' KB';
    return one.format(bytes / (1024 * 1024)) + ' MB';
}

/** Why `f` is refused — over `max` bytes, or not one of `types` — or null when it is not. */
export function refusalOf(f: File, types: string, max: number, locale: string): string | null {
    if (max > 0 && f.size > max) return format(uiString('file-upload', 'tooLarge'), { size: sizeText(max, locale) });
    if (types && !matchAccept(f, types)) return uiString('file-upload', 'notAccepted');
    return null;
}

/** What admitting a selection's arrivals decided. */
export interface Admission {
    added: Picked[];
    /** Each refusal, as the list shows it (`name`) and as `pdx-error` carries it. */
    refused: { name: string; reason: string; file?: File; files?: File[]; relativePath: string }[];
}

/**
 * `sizeLater`: an image is edited before it enters the list (#1861), and its size is checked on the file
 * the edit returns, so a large photo cropped under the limit is taken.
 */
export interface Limits { accept: string; maxSize: number; maxFiles: number; locale: string; sizeLater?: boolean }

/** Whether `f` goes through the edit step when `edit` is set. */
export const isImage = (f: File): boolean => f.type.startsWith('image/');

/**
 * Which arrived files the list takes, `held` being how many it holds already. A folder over max-files
 * is refused whole (#1704): half a folder is not what was meant. Within a folder, as for loose files,
 * each file is checked on its own; a folder that could not be read is refused with no file.
 */
export function admit(arrivals: Arrival[], held: number, limits: Limits): Admission {
    const { added, refused }: Admission = { added: [], refused: [] };
    const tooMany = () => format(uiString('file-upload', 'tooMany'), { n: limits.maxFiles });
    const full = (more: number) => limits.maxFiles > 0 && held + added.length + more > limits.maxFiles;
    for (const arrival of arrivals) {
        if (arrival.unreadable) {
            refused.push({ name: arrival.folder, reason: uiString('file-upload', 'unreadable'), relativePath: arrival.folder });
            continue;
        }
        if (arrival.folder && full(arrival.items.length)) {
            const files = arrival.items.map((p) => p.file);
            refused.push({ name: arrival.folder, reason: tooMany(), file: files[0], files, relativePath: arrival.folder });
            continue;
        }
        for (const picked of arrival.items) {
            const max = limits.sizeLater && isImage(picked.file) ? 0 : limits.maxSize;
            const reason = full(1) ? tooMany() : refusalOf(picked.file, limits.accept, max, limits.locale);
            if (reason) refused.push({ name: picked.relativePath || picked.file.name, reason, file: picked.file, relativePath: picked.relativePath });
            else added.push(picked);
        }
    }
    return { added, refused };
}

/** The drop zone's hint: the size limit and the accepted types, whichever are set. */
export function hintOf(max: number, types: string, locale: string): string {
    const shown: string[] = [];
    if (max > 0) shown.push(format(uiString('file-upload', 'maxSize'), { size: sizeText(max, locale) }));
    if (types) shown.push(acceptHint(types));
    return shown.join(', ');
}
