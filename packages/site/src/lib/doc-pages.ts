// A docs page's content, loaded by its route's @loader (routes/docs.pdx).
//
// A doc's rendered HTML is its own chunk, loaded when the doc is opened: imported eagerly, the 848 kB
// of them would be in the site's entry chunk, on every page. Through the loader the page shows a doc
// only once it is in, and `pdx build --ssg` writes each doc into its page, which carries the doc to
// the client so the first visit does not load the chunk again.

import type { DocHeading, DocModule } from './markdown/vite-markdown';

const loaders = import.meta.glob<DocModule>('../../content/docs/**/*.md', { import: 'default' });
const loaderBySlug: Record<string, () => Promise<DocModule>> = {};
for (const key in loaders) loaderBySlug[key.split('/').pop()!.replace(/\.md$/, '')] = loaders[key];

/** The page `/docs` shows with no slug, and the one an unknown slug falls back to. */
export const FIRST_DOC = 'getting-started';

/** What a docs page renders: plain data, since a generated page carries it as JSON. */
export interface DocPage {
    slug: string;
    html: string;
    headings: DocHeading[];
}

/** The doc a route's slug names, or the first one for none and for a slug no doc has. */
export async function loadDocPage(slug: string | undefined): Promise<DocPage> {
    const known = slug && loaderBySlug[slug] ? slug : FIRST_DOC;
    const doc = await loaderBySlug[known]();
    return { slug: known, html: doc.html, headings: doc.headings.map((h) => ({ ...h })) };
}

// Keep the original Markdown out of the rendered page and the initial JS.
// The caller asks for a single source only when the reader chooses Copy.
const sources = import.meta.glob<string>('../../content/docs/**/*.md', { query: '?raw', import: 'default' });

export async function copyDocMarkdown(slug: string): Promise<void> {
    const source = sources['../../content/docs/' + slug + '.md'];
    if (!source) throw new Error('No Markdown source for ' + slug);
    await copyMarkdown(source());
}

export async function copyMarkdown(text: Promise<string>): Promise<void> {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
        // Hand the promise to the clipboard during the user gesture, including in Safari.
        await navigator.clipboard.write([new ClipboardItem({
            'text/plain': text.then(content => new Blob([content], { type: 'text/plain' })),
        })]);
    } else {
        await navigator.clipboard.writeText(await text);
    }
}
