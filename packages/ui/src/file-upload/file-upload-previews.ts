// pdx-file-upload's thumbnails: the object URL of each image it lists, by its entry's id, released when
// the entry leaves the list.
//
// The file's own URL (blob:), not a data: URL read from it: the bound-URL check drops
// data:image/svg+xml, so an SVG showed a broken image, and a data: URL copies the whole file into a
// string.

export interface Previews {
    /** The thumbnail URL of an image file, kept under `id`; undefined for any other file. */
    create(id: string, file: File): string | undefined;
    /** Release the URL of every id not in `held`: all of them when it is empty. */
    release(held: Iterable<string>): void;
}

export function createPreviews(): Previews {
    const urls = new Map<string, string>();
    return {
        create(id, file) {
            if (!file.type.startsWith('image/')) return undefined;
            const url = URL.createObjectURL(file);
            urls.set(id, url);
            return url;
        },
        release(held) {
            const live = new Set(held);
            for (const [id, url] of urls) {
                if (live.has(id)) continue;
                URL.revokeObjectURL(url);
                urls.delete(id);
            }
        },
    };
}
