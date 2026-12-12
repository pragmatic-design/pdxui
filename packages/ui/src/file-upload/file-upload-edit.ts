// pdx-file-upload's edit step (#1861): the images of an arrival go through pdx-image-editor, one after
// the other, before they enter the list. A chunk of its own, loaded the first time an image is edited:
// it loads the dialog and the editor, so a page that never sets `edit` carries neither. The component
// keeps the dialog in its template and tells the step what the user chose; the step keeps the order,
// the naming and the size check that `admit` left to it.

import { isImage, refusalOf } from './file-upload-checks';
import type { Admission } from './file-upload-checks';
import type { Picked } from './file-upload-sources';

/** The dialog the component draws: the image shown in it, and its open state. */
export interface EditView {
    open(file: File): void;
    close(): void;
}

/** The step as the component drives it. */
export interface EditStep {
    /**
     * The edit of the image shown ends: with its export (Apply), or `null` (Cancel, Escape, the dialog
     * closed). An export that fails keeps the image as picked: the editor has said why (`pdx-error`).
     */
    finish(exported: Promise<Blob> | null): void;
    /** Each image of `added` edited in turn, then checked against `maxSize`; other files untouched. */
    run(added: Picked[], maxSize: number, locale: string): Promise<Admission>;
}

/** The dialog and the editor the step shows, loaded once. */
export function loadEditor(): Promise<unknown> {
    return Promise.all([import('../dialog/pdx-dialog.pdx'), import('../image-editor/pdx-image-editor.pdx')]);
}

const EXTENSIONS: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

/**
 * The file the edit gave, under the picked file's name: its extension changes only when the type did
 * (a format a canvas cannot write comes back as PNG).
 */
export function editedFile(picked: File, blob: Blob): File {
    let name = picked.name;
    const extension = EXTENSIONS[blob.type];
    if (blob.type !== picked.type && extension) {
        const dot = name.lastIndexOf('.');
        name = `${dot > 0 ? name.slice(0, dot) : name}.${extension}`;
    }
    return new File([blob], name, { type: blob.type, lastModified: Date.now() });
}

export function createEditStep(view: EditView): EditStep {
    /** What the image shown resolves with; null when no image is shown. */
    let current: ((blob: Blob | null) => void) | null = null;

    async function finish(exported: Promise<Blob> | null): Promise<void> {
        const which = current;
        if (!which) return;
        const blob = exported ? await exported.catch(() => null) : null;
        // Escape while the export ran ended this image already: the late export is dropped.
        if (which !== current) return;
        current = null;
        view.close();
        which(blob);
    }

    async function run(added: Picked[], maxSize: number, locale: string): Promise<Admission> {
        await loadEditor();
        const out: Admission = { added: [], refused: [] };
        for (const picked of added) {
            if (!isImage(picked.file)) { out.added.push(picked); continue; }
            const blob = await new Promise<Blob | null>((resolve) => { current = resolve; view.open(picked.file); });
            const file = blob ? editedFile(picked.file, blob) : picked.file;
            const reason = refusalOf(file, '', maxSize, locale);
            if (reason) out.refused.push({ name: picked.relativePath || file.name, reason, file, relativePath: picked.relativePath });
            else out.added.push({ ...picked, file });
        }
        return out;
    }

    return { finish: (exported) => { void finish(exported); }, run };
}
