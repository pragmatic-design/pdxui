// A blocks category's page, loaded by its route's @loader (routes/blocks.pdx, #1683).
//
// Each category is a ported gallery page, `<app-blocks-SLUG>`, generated in the showcase from
// packages/blocks and copied here by scripts/port-demos.mjs, in a chunk of its own. The loader imports
// it before the page shows, so the route renders it in its template and `pdx build --ssg` writes it.

const modules = import.meta.glob('../demos/blocks-*.pdx');

/** What a blocks page renders: the category whose gallery is now defined, or null for the index. */
export interface BlocksPage {
    category: string | null;
}

/** Import the category's gallery, so its tag is defined when the route renders; null for none or an unknown one. */
export async function loadBlocksPage(category: string | undefined): Promise<BlocksPage> {
    const load = category ? modules[`../demos/blocks-${category}.pdx`] : undefined;
    if (!load) return { category: null };
    await load();
    return { category: category! };
}
