// The blocks' gallery in the showcase, generated from the registry (#1683): one page per category,
// `pages/blocks-<category>.pdx`, composing a section per block (`pages/sections/blocks-<category>/`,
// #1690), each block rendered live with its `pdx add` line and its source, and
// the sidebar's "Blocks" group, `blocks-nav.generated.ts`. Nothing in them is written by hand: a block
// added to packages/blocks appears here when this runs, and the site ports the pages as it ports the
// component pages (packages/site/scripts/port-demos.mjs).
//
//   node packages/blocks/scripts/gen-gallery.mjs
//
// packages/cli/tests/blocks-registry.test.ts fails when the files on disk differ from what this writes.

import { readdirSync, readFileSync, writeFileSync, existsSync, unlinkSync, mkdirSync, rmdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const BLOCKS = join(here, '..');
export const SHOWCASE = join(here, '..', '..', 'compiler', 'demo', 'showcase-new');

/** Every block's `block.json`, with the text of its files, sorted by category then name. */
export function readBlocks(dir = BLOCKS) {
    const blocks = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const meta = join(dir, entry.name, 'block.json');
        if (!entry.isDirectory() || !existsSync(meta)) continue;
        const block = JSON.parse(readFileSync(meta, 'utf8'));
        block.sources = block.files.map((file) => ({
            file,
            // LF: the page shows the same text on every checkout.
            text: readFileSync(join(dir, entry.name, file), 'utf8').replace(/\r\n/g, '\n'),
        }));
        blocks.push(block);
    }
    return blocks.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}

/** `Results` → `results`, `Sign in & up` → `sign-in-up`. */
export function categorySlug(category) {
    return category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Text put inside the template as literal markup: the characters the template would read. */
function escapeText(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/\{/g, '&#123;').replace(/\}/g, '&#125;').replace(/@/g, '&#64;').replace(/\$/g, '&#36;');
}

/**
 * A category's note under its intro, from `category-notes.json`: what the category leaves to a
 * component, with a link to it (#1690). Beside this script, so the CLI's registry does not ship it.
 */
export function readCategoryNotes() {
    return JSON.parse(readFileSync(join(here, 'category-notes.json'), 'utf8'));
}

/** The note's paragraph, or nothing for a category without one. */
function renderNote(note) {
    if (!note) return '';
    return `
    <p class="pdx-txt-body pdx-ink-muted category-note">
      ${escapeText(note.before)}<a href="${note.link.href}">${escapeText(note.link.text)}</a>${escapeText(note.after)}
    </p>`;
}

/** `<category>`'s page name, `blocks-<slug>`, and the folder of its sections. */
function pageName(category) {
    return `blocks-${categorySlug(category)}`;
}

/**
 * The tag of a block's own file, by the compiler's rule (`deriveTag`): `sidebar-search.pdx` is
 * `<app-sidebar-search>`, and a file already named with the prefix keeps its name, `app-frame.pdx`
 * `<app-frame>`.
 */
function tagOf(block) {
    return block.name.startsWith('app-') ? block.name : `app-${block.name}`;
}

/**
 * The block as the gallery shows it: once, at the page's width or in a phone's screen; or, when its
 * block.json lists `examples`, once per example, each with its title, what it shows, the attributes it
 * is rendered with, and its frame's size. A block whose value is its configuration shows it so.
 */
function renderPreviews(block) {
    if (!block.examples) {
        return `
    <div class="${block.preview === 'phone' ? 'block-frame block-frame-phone' : 'block-frame'}">
      <${tagOf(block)}></${tagOf(block)}>
    </div>`;
    }
    return block.examples.map((example) => {
        const size = [
            example.width ? `inline-size: ${example.width}px; max-inline-size: 100%` : '',
            example.height ? `block-size: ${example.height}px` : '',
        ].filter(Boolean).join('; ');
        return `
    <h3 class="pdx-txt-subheading block-example-title">${escapeText(example.title)}</h3>
    <p class="pdx-txt-small pdx-ink-muted">${escapeText(example.description)}</p>
    <div class="block-frame${example.height ? ' block-frame-example' : ''}"${size ? ` style="${size}"` : ''}>
      <${tagOf(block)} ${example.attributes}></${tagOf(block)}>
    </div>`;
    }).join('');
}

/**
 * One block's entry, a section component of its page (`pages/sections/blocks-<category>/`): the page
 * composes them, as every showcase page composes its sections (CD-B2, PDX_ROUTE_RENDERS).
 */
function renderSection(block) {
    const sources = block.sources.map((s, i) => `
    <details class="source-block">
      <summary>${escapeText(`${block.name}/${s.file}`)}</summary>
      <pre class="pdx-txt-mono"><code>{{ sources[${i}] }}</code></pre>
    </details>`).join('');
    return `<!-- GENERATED by packages/blocks/scripts/gen-gallery.mjs from packages/blocks. Do not edit. -->
<template>
  <section class="block-entry" data-block="${block.name}">
    <h2 class="pdx-txt-heading section-heading">${escapeText(block.title)}</h2>
    <p class="pdx-txt-small pdx-ink-muted">${escapeText(block.description)}</p>${renderPreviews(block)}
    <pre class="pdx-txt-mono block-add"><code>npx pdx add ${block.name}</code></pre>${sources}
  </section>
</template>

<script>
// <${tagOf(block)}> is the block's own file, resolved as a component of the showcase and of the site:
// both list packages/blocks among their component folders, pdx({ components }).

/**
 * The block's files, in the order its block.json lists them, shown as the reader copies them. A \`<\`
 * is written as a unicode escape: the closing script tag of a block's own file would otherwise close
 * this script.
 */
const sources: string[] = ${JSON.stringify(block.sources.map((s) => s.text), null, 2).replace(/</g, '\\u003c')};
</script>

<style scoped>
  .block-frame { border: 1px solid var(--pdx-color-border); border-radius: var(--pdx-radius-md); overflow: hidden; margin-block: var(--pdx-space-md); }${block.preview === 'phone' ? `
  /* A phone's screen (block.json "preview": "phone"): layout containment makes it the box a fixed bar
     of the block is pinned to, as it would be to the screen. */
  .block-frame-phone { inline-size: 390px; max-inline-size: 100%; block-size: 640px; contain: layout; }` : ''}${block.examples ? `
  /* An example's frame (block.json "examples"): its own size, and the box a fixed part of the block (a
     catalogue, a drawer) is pinned to, as a screen would be. */
  /* Its height is the shell's: a shell is a window tall by default (100dvh), and in a frame it is the
     frame's, read where the rail uses it, against this size container. */
  /* An example drawn for a wide screen (a bar whose preferences never fold) is wider than a phone:
     it scrolls sideways there, as a code block does, instead of losing its end past the edge. */
  .block-frame-example { contain: layout; container-type: size; --pdx-app-shell-height: 100cqb; overflow-x: auto; overflow-y: hidden; }
  .block-example-title { margin-block-start: var(--pdx-space-lg); }` : ''}
  .block-add { margin: 0 0 var(--pdx-space-md); }
</style>
`;
}

/** The showcase page of one category: its title, its intro and note, and its blocks' sections. */
function renderPage(category, blocks, note) {
    // The category is written into a single-quoted `@title`, which the compiler takes as written,
    // escapes and all (#1745): a quote or a backslash would reach the page's title.
    if (/['"\\]/.test(category)) {
        throw new Error(`category "${category}": a quote or a backslash cannot be in a category name`);
    }
    const page = pageName(category);
    const sections = blocks
        .map((b) => `    <app-demo-${page}-${b.name} class="demo-section"></app-demo-${page}-${b.name}>`)
        .join('\n');

    return `<!-- GENERATED by packages/blocks/scripts/gen-gallery.mjs from packages/blocks. Do not edit. -->
<template>
  <div class="page">
    <h1 class="pdx-txt-title">Blocks: ${escapeText(category)}</h1>
    <p class="pdx-txt-body pdx-ink-muted intro">
      Ready compositions of components, copied into an app as source with <code>pdx add</code>: once
      copied, the files are the app's to change.
    </p>${renderNote(note)}
${sections}
  </div>
</template>

<script>
@page '/blocks/${categorySlug(category)}';
@title 'Blocks: ${category}';
// Each block is a section of its own, in sections/${page}/: the page composes them.
</script>
${note ? `
<style scoped>
  .category-note { margin-block-end: var(--pdx-space-lg); }
</style>
` : ''}`;
}

/** The sidebar's "Blocks" group: a link per category. */
function renderNav(categories) {
    const children = categories
        .map((c) => `    { key: '/blocks/${categorySlug(c)}', label: ${JSON.stringify(c)}, icon: '${c === 'Legal' ? 'shield-check' : 'layout-dashboard'}' },`)
        .join('\n');
    return `// GENERATED by packages/blocks/scripts/gen-gallery.mjs from packages/blocks. Do not edit.
import type { NavItem } from './nav-items';

/** The blocks' gallery: a page per category of the registry \`pdx add\` copies from. */
export const blocksNav: NavItem[] = [
  { key: 'blocks', label: 'Blocks', icon: 'boxes', expanded: true, children: [
${children}
  ] },
];
`;
}

/** Every file the gallery is made of: path → content. */
export function renderGallery(blocks = readBlocks(), notes = readCategoryNotes()) {
    const byCategory = new Map();
    for (const b of blocks) byCategory.set(b.category, [...(byCategory.get(b.category) ?? []), b]);
    // A note for a category no block has is a stale note, or a misspelled one.
    for (const category of Object.keys(notes)) {
        if (!byCategory.has(category)) throw new Error(`category-notes.json: no block is in the category "${category}"`);
    }
    const files = {};
    for (const [category, list] of byCategory) {
        const page = pageName(category);
        files[join(SHOWCASE, 'pages', `${page}.pdx`)] = renderPage(category, list, notes[category]);
        for (const block of list) {
            files[join(SHOWCASE, 'pages', 'sections', page, `demo-${page}-${block.name}.pdx`)] = renderSection(block);
        }
    }
    files[join(SHOWCASE, 'blocks-nav.generated.ts')] = renderNav([...byCategory.keys()]);
    return files;
}

// Run as a script: write the files, and remove the page, or the section, of what no longer has a block.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
    const files = renderGallery();
    const pages = join(SHOWCASE, 'pages');
    const sections = join(pages, 'sections');
    for (const f of readdirSync(pages).filter((x) => /^blocks-.*\.pdx$/.test(x))) {
        if (!(join(pages, f) in files)) unlinkSync(join(pages, f));
    }
    for (const dir of readdirSync(sections).filter((x) => x.startsWith('blocks-'))) {
        for (const f of readdirSync(join(sections, dir))) {
            if (!(join(sections, dir, f) in files)) unlinkSync(join(sections, dir, f));
        }
        if (readdirSync(join(sections, dir)).length === 0) rmdirSync(join(sections, dir));
    }
    for (const [path, content] of Object.entries(files)) {
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, content, 'utf8');
    }
    console.log(`Wrote ${Object.keys(files).length} gallery files from ${readBlocks().length} blocks.`);
}
