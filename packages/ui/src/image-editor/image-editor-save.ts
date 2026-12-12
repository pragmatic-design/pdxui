// ── Export and save (#1713, #1860) ─────────────────────────────────
// What pdx-image-editor's `toBlob()` and `save()` do: the export at full size, and the save. Without a
// provider a save is the export, announced with `pdx-save`. With a `provider` and a `path` the export is
// written back where the file came from, by image-editor-file.ts, a chunk loaded on the first such save:
// an app that saves no file through the editor does not carry it.

import type { FileEntry, FileProvider } from '../shared/file-provider';
import type { ImageEdits, ImageFilterPreset } from './image-editor-edits';
import { exportBlob, outputType, type ImageEditorType } from './image-editor-render';

/** What the editor reads when it has no `src`: the file at `path` from `provider`, or nothing. */
export function fileSource(provider: FileProvider | null, path: string): (() => Promise<Blob | string>) | null {
    return provider && path ? () => provider.download(path) : null;
}

/** What the export reads from the editor, at the moment it is asked. */
export interface ExportSettings {
    type: ImageEditorType | '';
    quality: number;
    maxWidth: number;
    maxHeight: number;
    filters: readonly ImageFilterPreset[];
    redactFill: string;
}

export interface SaverOptions {
    /** The image open, or null. */
    bitmap(): ImageBitmap | null;
    /** The source's type. */
    sourceType(): string;
    edits(): ImageEdits;
    settings(): ExportSettings;
    /** Where a save writes; without a provider and a path, nowhere. */
    file(): { provider: FileProvider | null; path: string };
    disabled(): boolean;
    /** A save succeeded: the history is cleared and `pdx-save` emitted. */
    saved(detail: { blob: Blob; entry?: FileEntry }): void;
    /**
     * The file at `path` was replaced with `blob`: it holds the edits now, so it is the source and the edits
     * start again empty. Else the edits would be applied twice once the file is opened again.
     */
    replaced(blob: Blob): void;
    failed(error: unknown): void;
    /** Says a save through the provider to the user: `saved`, `savedAs` or `saveFailed`. */
    announce(text: string): void;
    said(key: string): string;
    format(template: string, values: Record<string, string>): string;
}

export interface Saver {
    toBlob(options?: { type?: ImageEditorType; quality?: number }): Promise<Blob>;
    save(): Promise<void>;
}

export function createSaver(o: SaverOptions): Saver {
    async function toBlob(options: { type?: ImageEditorType; quality?: number } = {}): Promise<Blob> {
        const b = o.bitmap();
        if (!b) throw new Error('pdx-image-editor: no image is loaded.');
        const s = o.settings();
        const asked = outputType(options.type ?? s.type, o.sourceType());
        return exportBlob(b, o.edits(), { maxWidth: s.maxWidth, maxHeight: s.maxHeight }, asked, options.quality ?? s.quality, s.filters, s.redactFill);
    }
    // One save after the other: two at once would read the folder before either wrote, and name two
    // copies the same.
    let last: Promise<void> = Promise.resolve();
    function save(): Promise<void> {
        last = last.then(saveNow);
        return last;
    }
    async function saveNow(): Promise<void> {
        if (!o.bitmap() || o.disabled()) return;
        const { provider, path } = o.file();
        const to = provider && path ? provider : null;
        try {
            const blob = await toBlob();
            if (!to) { o.saved({ blob }); return; }
            const { saveToProvider } = await import('./image-editor-file');
            const { entry, copy } = await saveToProvider(to, path, blob);
            o.announce(copy ? o.format(o.said('savedAs'), { name: entry.name }) : o.said('saved'));
            if (!copy) o.replaced(blob);
            o.saved({ blob, entry });
        } catch (error) {
            if (to) o.announce(o.said('saveFailed'));
            o.failed(error);
        }
    }
    return { toBlob, save };
}
