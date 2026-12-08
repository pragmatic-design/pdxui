/** A block's `block.json`, with the text of each of its files. */
export interface GalleryBlock {
    name: string;
    title: string;
    category: string;
    description: string;
    files: string[];
    requires: Record<string, string>;
    components: string[];
    /** `phone`: the block is shown in a phone-sized screen of its own. */
    preview?: 'phone';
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

/** A category's note: what it leaves to a component, with a link to it. */
export interface CategoryNote {
    before: string;
    link: { href: string; text: string };
    after: string;
}

/** The categories' notes, from `category-notes.json`, by category. */
export function readCategoryNotes(): Record<string, CategoryNote>;

/** Every file the gallery is made of: path → content. */
export function renderGallery(blocks?: GalleryBlock[], notes?: Record<string, CategoryNote>): Record<string, string>;
