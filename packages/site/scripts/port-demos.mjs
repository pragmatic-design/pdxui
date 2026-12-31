// Ports showcase component pages into the site as reusable demo galleries.
// Each packages/compiler/demo/showcase-new/pages/comp-*.pdx becomes src/demos/comp-*.pdx,
// stripped of @page/@title (so it registers as a plain custom element <app-comp-NAME>,
// not a route). The site renders that element inside the component page - full, reactive
// demos with zero re-authoring, always in sync with the showcase content.

import { log } from 'node:console';
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync, unlinkSync, rmSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '../../compiler/demo/showcase-new/pages');
const OUT = join(here, '../src/demos');
// Pages written FOR the site, because the component has no showcase page to port — pdx-calendar,
// pdx-relation-picker. They live in a committed directory of
// their own, not in OUT: a hand-written file inside a generated, uncommitted directory is
// distinguishable only by a banner and is easily lost. The routes read them from it, and this
// script is the ONLY writer of OUT.
const AUTHORED = join(here, '../src/demos-authored');

if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
// Rewritten whole on every run: a section renamed or moved in the showcase leaves no stale copy.
const OUT_SECTIONS = join(OUT, 'sections');
rmSync(OUT_SECTIONS, { recursive: true, force: true });

// Port the component galleries (comp-*), the pure-CSS design pages (design-*) and the blocks' gallery
// (blocks-*, generated from packages/blocks by its gen-gallery.mjs, #1683).
const files = readdirSync(SRC).filter(f => (f.startsWith('comp-') || f.startsWith('infra-') || f.startsWith('design-') || f.startsWith('blocks-')) && f.endsWith('.pdx'));
let ported = 0;
const index = [];
const designIndex = [];
/** Categories and deep links in the same order as the live examples. */
const blocksIndex = [];
const services = [];

// Render the example links in the service's own lazy page. Adding the links only
// after hydration pushed every control down by the height of the navigation.
const demoFiles = new Map();
for (const dir of readdirSync(join(SRC, 'sections'), { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const path = join(SRC, 'sections', dir.name);
    for (const file of readdirSync(path)) {
        if (file.startsWith('demo-') && file.endsWith('.pdx')) demoFiles.set(file, join(path, file));
    }
}

function serviceExamples(code, page) {
    const links = [];
    const anchored = code.replace(/<app-demo-([a-z0-9-]+) class="demo-section"/g, (tag, key) => {
        const path = demoFiles.get('demo-' + key + '.pdx');
        const heading = path && /<section\b[^>]*>\s*<h[23]\b[^>]*>([^<{}]+)<\/h[23]>/.exec(readFileSync(path, 'utf8'));
        if (!heading) throw new Error(page + ': missing plain-text heading for ' + key);
        links.push(`<a href="#sec-${key}">${heading[1].trim()}</a>`);
        return tag + ` id="sec-${key}"`;
    });
    if (!links.length) throw new Error(page + ': no service examples');
    // The placeholder owns the same fragment until the viewport loads the example.
    return anchored.replace(/data-example-key="([\w-]+)"/g, 'data-example-key="$1" id="sec-$1"')
        .replace('</h1>', () => '</h1>\n    <nav class="service-examples" aria-label="Examples">' + links.join('') + '</nav>');
}

for (const f of files) {
    let code = readFileSync(join(SRC, f), 'utf8');
    if (f === 'design-feedback.pdx') code = code.replaceAll('href="/design/toast-css"', 'href="/design/toast"');
    if (f.startsWith('infra-')) {
        const title = /^[ \t]*@title\s+'([^']+)';/m.exec(code);
        if (!title) throw new Error(f + ': missing service title');
        if (!/<h1\b/.test(code)) throw new Error(f + ': missing service page heading');
        const problem = /<p [^>]*data-service-problem>([^<]+)<\/p>/.exec(code);
        if (!problem) throw new Error(f + ': missing plain-text service problem');
        code = serviceExamples(code, f);
        const api = [...new Set([...code.matchAll(/data-service-api="([^"]+)"/g)].map(match => match[1]))];
        const examples = [...code.matchAll(/<a href="#sec-[\w-]+">([^<]+)<\/a>/g)].map(match => match[1]);
        services.push({ slug: f.slice(6, -4), title: title[1], problem: problem[1], api, examples });
    }
    if (f.startsWith('blocks-')) {
        // Match: `@title 'Blocks: <category>';`. Groups: [1]=the category
        const title = /^[ \t]*@title\s+'Blocks: (.*)';\s*$/m.exec(code);
        if (!title) throw new Error(`${f}: no @title 'Blocks: …' to name its category`);
        const slug = f.slice('blocks-'.length, -4);
        const items = [];
        code = code.replace(/<app-demo-blocks-([\w-]+) class="demo-section"/g, (tag, key) => {
            if (!key.startsWith(slug + '-')) throw new Error(f + ': unexpected block ' + key);
            const name = key.slice(slug.length + 1);
            const manifest = JSON.parse(readFileSync(join(here, '../../blocks', name, 'block.json'), 'utf8'));
            if (manifest.name !== name || manifest.category !== title[1]) throw new Error(f + ': mismatched block ' + name);
            items.push({ name, title: manifest.title });
            return tag + ' id="block-' + name + '"';
        });
        if (!items.length) throw new Error(f + ': no blocks');
        // The showcase uses short slugs. Site pages live under their public component tags.
        code = code.replaceAll('href="/components/app-shell"', 'href="/components/pdx-app-shell"');
        blocksIndex.push({ slug, title: title[1], items });
    }
    // Strip route metadata so importing the file does NOT register a route.
    code = code.replace(/^[ \t]*@page\b.*$\n?/gm, '');
    code = code.replace(/^[ \t]*@title\b.*$\n?/gm, '');
    // No syntax rewriting here: translating raw `${…}` bindings into `:attr=` / `{{ }}` would let
    // the site compile clean while the showcase pages it ports teach the form the compiler warns
    // against (PDX_RAW_INTERPOLATION). The pages are written in the supported syntax, and
    // compiler/tests/showcase-warnings.test.ts keeps them so.
    // Header note: generated, do not edit by hand.
    const banner = `<!-- GENERATED by scripts/port-demos.mjs from showcase-new/pages/${f}. Do not edit. -->\n`;
    writeFileSync(join(OUT, f), banner + code, 'utf8');
    // The sections the page composes, and the state they share: copied beside it, so the
    // site's resolver finds `app-demo-<page>-<slug>` under src/ as the showcase's finds it under pages/.
    const name = f.replace(/\.pdx$/, '');
    const sections = join(SRC, 'sections', name);
    if (existsSync(sections)) {
        mkdirSync(join(OUT_SECTIONS, name), { recursive: true });
        for (const s of readdirSync(sections).filter((x) => x.endsWith('.pdx') || x.endsWith('.pdx.ts') || x.endsWith('.worker.ts'))) {
            const from = `showcase-new/pages/sections/${name}/${s}`;
            const head = s.endsWith('.ts')
                ? `// GENERATED by scripts/port-demos.mjs from ${from}. Do not edit.\n`
                : `<!-- GENERATED by scripts/port-demos.mjs from ${from}. Do not edit. -->\n`;
            let source = readFileSync(join(sections, s), 'utf8');
            if (name.startsWith('blocks-') && s.endsWith('.pdx')) {
                source = source.replace(/(<pre class="pdx-txt-mono block-add"><code>(npx pdx add [\w-]+)<\/code><\/pre>)/,
                    '<div class="block-command">$1<pdx-copy-button value="$2" size="sm" variant="ghost"></pdx-copy-button></div>');
            }
            writeFileSync(join(OUT_SECTIONS, name, s), head + source, 'utf8');
        }
    }
    if (f.startsWith('design-')) designIndex.push(f.replace(/^design-|\.pdx$/g, ''));
    else if (f.startsWith('comp-')) index.push(f.replace(/^comp-|\.pdx$/g, ''));
    ported++;
}

// NOT copied: the site's routes load them from their own directory. A copy in OUT would put a
// second file claiming `app-comp-calendar` (and the others) under src/, and the component
// resolver would print PDX_TAG_COLLISION_RESOLVER for each at every build. They are listed in the
// index; a stale copy left in OUT is removed.
let authored = 0;
if (existsSync(AUTHORED)) {
    for (const f of readdirSync(AUTHORED).filter(x => x.endsWith('.pdx'))) {
        if (existsSync(join(OUT, f))) unlinkSync(join(OUT, f));
        if (f.startsWith('design-')) designIndex.push(f.replace(/^design-|\.pdx$/g, ''));
        else index.push(f.replace(/^comp-|\.pdx$/g, ''));
        authored++;
    }
}

writeFileSync(join(OUT, 'index.json'), JSON.stringify(index.sort(), null, 0), 'utf8');
writeFileSync(join(OUT, 'design-index.json'), JSON.stringify(designIndex.sort(), null, 0), 'utf8');
const topics = JSON.parse(readFileSync(join(SRC, '../service-topics.json'), 'utf8'));
const ordered = topics.map(({ slug, icon, label }) => {
    const entry = services.find(item => item.slug === slug);
    if (entry) Object.assign(entry, { icon, label });
    return entry;
});
if (ordered.includes(undefined) || new Set(ordered).size !== services.length || ordered.length !== services.length) {
    throw new Error('The service navigation and the infra pages disagree.');
}
writeFileSync(join(OUT, 'infra-index.json'), JSON.stringify(ordered), 'utf8');
blocksIndex.sort((a, b) => a.title.localeCompare(b.title));
writeFileSync(join(OUT, 'blocks-index.json'), JSON.stringify(blocksIndex, null, 0), 'utf8');
log(
    `Ported ${ported} pages -> src/demos/, ${authored} site-authored in src/demos-authored/ `
    + `(${index.length} comp, ${services.length} services, ${designIndex.length} design, ${blocksIndex.length} blocks)`,
);
