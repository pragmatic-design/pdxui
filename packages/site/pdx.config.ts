// The site is generated: `pdx build --ssg` writes a page for every route, with its content, title and
// links in the HTML, and the app takes each one over at boot. The routes without parameters are found
// on their own; the ones with parameters are listed here, from the sources their pages are made of.
//
// Read when the build runs, after scripts/port-demos.mjs has written src/demos/.

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { discoverComponentPackages } from '../compiler/src/discover-component-packages.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));

/** `/docs/:slug`: every page in content/docs. */
const docs = readdirSync(join(here, 'content', 'docs'))
    .filter((f) => f.endsWith('.md'))
    .map((f) => `/docs/${f.slice(0, -'.md'.length)}`);

/** Match the packages listed by the catalogue and llms.txt, including the router. */
const components = discoverComponentPackages(here, here)
    .flatMap(({ manifest }) => {
        const { modules } = JSON.parse(readFileSync(manifest, 'utf8')) as {
            modules: { declarations: { tagName?: string }[] }[];
        };
        return modules.map(m => m.declarations[0]?.tagName);
    })
    .filter((t): t is string => !!t)
    .map((t) => `/components/${t}`);

/** `/design/:topic`: the design pages port-demos wrote. */
const topics = (JSON.parse(readFileSync(join(here, 'src', 'demos', 'design-index.json'), 'utf8')) as string[])
    .map((t) => `/design/${t}`);

/** `/blocks/:category`: the blocks' gallery pages port-demos wrote (#1683). */
const blocks = (JSON.parse(readFileSync(join(here, 'src', 'demos', 'blocks-index.json'), 'utf8')) as { slug: string }[])
    .map((c) => `/blocks/${c.slug}`);

const services = (JSON.parse(readFileSync(join(here, 'src', 'demos', 'infra-index.json'), 'utf8')) as { slug: string }[])
    .map(c => '/infra/' + c.slug);

export default {
    ssg: { routes: [...docs, ...components, ...topics, ...blocks, ...services] },
};
