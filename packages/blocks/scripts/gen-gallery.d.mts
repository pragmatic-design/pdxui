/** A block's `block.json`, with the text of each of its files. */
export interface GalleryBlock {
    name: string;
    title: string;
    category: string;
    description: string;
    files: string[];
    requires: Record<string, string>;
    components: string[];
    sources: { file: string; text: string }[];
}

/** packages/blocks. */
export const BLOCKS: string;
/** The showcase app the gallery pages are written into. */
export const SHOWCASE: string;

/** Every block's `block.json`, with the text of its files, sorted by category then name. */
export function readBlocks(dir?: string): GalleryBlock[];

/** `Results` → `results`. */
export function categorySlug(category: string): string;

/** Every file the gallery is made of: path → content. */
export function renderGallery(blocks?: GalleryBlock[]): Record<string, string>;
