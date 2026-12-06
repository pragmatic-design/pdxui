// The site is generated: `pdx build --ssg` writes a page for every route, with its content, title and
// links in the HTML, and the app takes each one over at boot. The routes without parameters are found
// on their own; the ones with parameters are listed here, from the sources their pages are made of.
//
// Read when the build runs, after scripts/port-demos.mjs has written src/demos/.

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const here = fileURLToPath(new URL('.', import.meta.url));

/** `/docs/:slug`: every page in content/docs. */
const docs = readdirSync(join(here, 'content', 'docs'))
    .filter((f) => f.endsWith('.md'))
    .map((f) => `/docs/${f.slice(0, -'.md'.length)}`);

/** `/components/:tag`: every component the UI manifest declares. */
const manifest = JSON.parse(readFileSync(join(here, '..', 'ui', 'custom-elements.json'), 'utf8')) as {
    modules: { declarations: { tagName?: string }[] }[];
};
const components = manifest.modules
    .flatMap((m) => m.declarations.map((d) => d.tagName))
    .filter((t): t is string => !!t)
    .map((t) => `/components/${t}`);

/** `/design/:topic`: the design pages port-demos wrote. */
const topics = (JSON.parse(readFileSync(join(here, 'src', 'demos', 'design-index.json'), 'utf8')) as string[])
    .map((t) => `/design/${t}`);

/** `/blocks/:category`: the blocks' gallery pages port-demos wrote (#1683). */
const blocks = (JSON.parse(readFileSync(join(here, 'src', 'demos', 'blocks-index.json'), 'utf8')) as { slug: string }[])
    .map((c) => `/blocks/${c.slug}`);

export default {
    // The blocks `pdx add` copies, a component folder besides src/ (#1683): the gallery renders them.
    // vite.config.ts gives pdx() the same folder; `pdx check` and the editor read it from here.
    components: '../blocks',
    ssg: { routes: [...docs, ...components, ...topics, ...blocks] },
};
