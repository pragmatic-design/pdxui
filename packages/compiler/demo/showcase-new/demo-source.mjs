// The Source under each demo section, generated from the section's own file (#1604).
//
// A section's Source used to be a hand-escaped copy inside its template, which nothing kept equal to
// the demo above it, and 438 of 943 sections had none. Now the build writes it: `demoSourcePlugin()`
// runs before `pdx()` in the showcase's and the site's Vite config, and gives every
// `sections/<page>/demo-*.pdx` one `<details class="source-block">` at the end of its section, holding
// `sectionSource()` of the file — the code a reader copies. The skill catalogue reads the same code
// (marketplace/…/gen-catalog.mjs), in the shape its references take.
//
// What a reader copies is what runs, less what only frames it on the page: the section's wrapper, its
// heading and the description under it. A section is written as one `<section>`; when its template is
// more than one, it is kept whole. The top-level blocks of a section file start at the beginning of a
// line, as every section is written.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

// A demo may share data or a store with another section. A reader needs
// the same files in an empty app, including a store's own local imports.
export function companionFiles(text, id) {
    const files = new Map();
    const base = dirname(id);
    function include(folder, specifier) {
        const path = join(folder, specifier);
        const name = relative(base, path).replaceAll('\\', '/');
        // Stay inside the gallery's sections. Do not copy arbitrary project files.
        if (!/^(?:\.\.\/(?:comp|infra)-[\w-]+\/)?[\w.-]+\.(?:pdx|ts)$/.test(name) || files.has(name)) return;
        if (name.endsWith('.pdx') && existsSync(path + '.ts')) return include(folder, specifier + '.ts');
        if (!existsSync(path)) return;
        const content = readFileSync(path, 'utf8').replace(/\r\n/g, '\n').trimEnd();
        files.set(name, { path, content });
        if (name.endsWith('.ts')) visit(content, dirname(path));
        else visitComponent(content, dirname(path));
    }
    function visit(source, folder) {
        // Local stores omit .ts. A worker can also appear in a URL and as a raw import.
        for (const match of source.matchAll(/\b(?:from\s+|new URL\(\s*)['"](\.(?:\/|\.\/(?:comp|infra)-[\w-]+\/)[\w.-]+\.(?:pdx|ts))(?:\?raw)?['"]/g)) {
            include(folder, match[1]);
        }
    }
    function visitComponent(source, folder) {
        const { markup, script } = sectionParts(source);
        visit(script?.body ?? '', folder);
        for (const match of markup.matchAll(/<app-(demo-[\w-]+)(?=[\s/>])/g)) include(folder, match[1] + '.pdx');
    }
    visitComponent(text, base);
    return files;
}

/** A section's `<template>` body: what lies between its line-start open and close tags. */
function templateBody(text) {
    // Match: `<template …>` at the start of a line.
    const open = /^<template\b[^>]*>/m.exec(text);
    if (!open) return null;
    const start = open.index + open[0].length;
    // Match: `</template>` at the start of a line, after the open tag.
    const close = /^<\/template>/m.exec(text.slice(start));
    if (!close) return null;
    return { start, end: start + close.index };
}

// Match: a Source block — a `details.source-block` whose summary starts with "Source" — with the
// indentation before it and the line break after it; alone, or as the whole of an `@raw { … }`, which
// goes with it. A source block with another summary ("tokens.json", "JSON Schema") is part of the demo,
// not a copy of its code, and stays.
const SOURCE_BLOCK = new RegExp(
    String.raw`^[ \t]*(?:@raw\s*\{\s*<details\s+class="source-block"[^>]*>\s*<summary>\s*Source\b[\s\S]*?<\/details>\s*\}`
    + String.raw`|<details\s+class="source-block"[^>]*>\s*<summary>\s*Source\b[\s\S]*?<\/details>)[ \t]*\n?`,
    'gm',
);

/** `markup` with every Source block removed. */
function withoutSourceBlocks(markup) {
    return markup.replace(SOURCE_BLOCK, '');
}

/**
 * A section file with the Source blocks of its template removed and the rest as it was: what the
 * one-time pass that took the hand-written copies out of the sections wrote (#1604).
 * @param {string} text the section's `.pdx`
 */
export function stripSourceBlocks(text) {
    const range = templateBody(text);
    if (!range) return text;
    return text.slice(0, range.start) + withoutSourceBlocks(text.slice(range.start, range.end)) + text.slice(range.end);
}

/** Outer section boundaries in demo markup. Nested landmarks belong to the same example.
 * @param {string} markup
 */
export function outerSections(markup) {
    const sections = [];
    let depth = 0, start = 0;
    for (const tag of markup.matchAll(/<!--[\s\S]*?-->|<\/?section(?=[\s>])/g)) {
        if (tag[0].startsWith('<!--')) continue;
        if (tag[0][1] !== '/') {
            if (depth++ === 0) start = tag.index;
        } else if (depth && --depth === 0) {
            const end = markup.indexOf('>', tag.index);
            if (end < 0) break;
            sections.push({ start, end: end + 1 });
        }
    }
    return sections;
}

function isOneSection(markup) {
    const [section] = outerSections(markup);
    return section?.start === 0 && section.end === markup.length;
}

/** `text` with its lines moved left by the indentation of its shallowest non-blank line. */
function dedent(text) {
    const lines = text.split('\n');
    const depths = lines.filter((l) => l.trim()).map((l) => /^[ \t]*/.exec(l)[0].length);
    const depth = depths.length ? Math.min(...depths) : 0;
    return lines.map((l) => l.slice(Math.min(depth, /^[ \t]*/.exec(l)[0].length))).join('\n');
}

/** `text` without its blank lines at either end, nor the trailing spaces of each line. */
function tidy(text) {
    return text.split('\n').map((l) => l.trimEnd()).join('\n').replace(/^\n+|\n+$/g, '');
}

/**
 * A section file's parts: the markup a reader copies, the script (its open tag and body), the styles.
 * @param {string} text the section's `.pdx`
 */
export function sectionParts(text) {
    const source = text.replace(/\r\n/g, '\n');
    const range = templateBody(source);
    // Untrimmed: its first line keeps the indentation the others are measured against.
    let markup = range ? withoutSourceBlocks(source.slice(range.start, range.end)) : '';
    if (isOneSection(markup.trim())) {
        markup = markup.trim().replace(/^<section\b[^>]*>/, '').replace(/<\/section>$/, '');
        // Match: the heading the section opens with, an h2 or (on the infra pages) an h3.
        // Groups: [1]=its tag name
        const heading = /^\s*<(h2|h3)\b[^>]*>[\s\S]*?<\/\1>/.exec(markup);
        if (heading) {
            markup = markup.slice(heading[0].length);
            // Match: the description right under it, the muted small paragraph every page writes.
            const description = /^\s*<p\b[^>]*\bpdx-ink-muted\b[^>]*>[\s\S]*?<\/p>/.exec(markup);
            if (description) markup = markup.slice(description[0].length);
        }
    }
    markup = tidy(dedent(markup));
    // Match: the script block at the start of a line. Groups: [1]=its attributes [2]=its body
    const script = /^<script\b([^>]*)>\n?([\s\S]*?)^<\/script>/m.exec(source);
    // Match: each style block at the start of a line.
    const styles = [...source.matchAll(/^<style\b[^>]*>[\s\S]*?^<\/style>/gm)].map((m) => m[0]);
    return {
        markup,
        script: script ? { attributes: script[1], body: tidy(script[2]) } : null,
        styles,
    };
}

/**
 * The code a reader copies for a section: a `.pdx` that compiles — its markup in a `<template>`, then
 * its script, then its styles — or the markup alone when there is nothing else. `{ file: false }`
 * gives the markup followed by the script's body, the shape of the skill catalogue's references.
 * @param {string} text the section's `.pdx`
 * @param {{ file?: boolean }} [options]
 */
export function sectionSource(text, options = {}) {
    const { markup: body, script, styles } = sectionParts(text);
    // The full gallery shares one queue outlet. A section copied on its own
    // needs that outlet too, otherwise its action enqueues an invisible toast.
    const needsOutlet = /from\s+['"]@pdxui\/ui\/toast['"]/.test(script?.body ?? '') && !/<pdx-toast\b/.test(body);
    const markup = needsOutlet ? body + '\n<pdx-toast position="top-right"></pdx-toast>' : body;
    if (options.file === false) {
        // A reference is read, not compiled: `&#9888;` is the ⚠ it writes (#1055).
        // Match: a decimal or hexadecimal numeric character reference. Groups: [1]=decimal [2]=hexadecimal
        const read = markup.replace(/&#(?:(\d+)|x([0-9a-f]+));/gi, (_, dec, hex) => String.fromCodePoint(dec ? Number(dec) : parseInt(hex, 16)));
        return [read, script?.body ?? ''].filter(Boolean).join('\n\n');
    }
    if (!script && styles.length === 0) return markup;
    const parts = [`<template>\n${markup.split('\n').map((l) => (l ? `  ${l}` : l)).join('\n')}\n</template>`];
    if (script) parts.push(`<script${script.attributes}>\n${script.body}\n</script>`);
    parts.push(...styles);
    return parts.join('\n\n');
}

/**
 * `code` as text inside a template: escaped so that neither the HTML parser nor the template
 * compiler reads anything in it — no tag, no `{{ }}`, no `@` directive, no `${}`.
 */
function escapeCode(code) {
    return code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/\{/g, '&#123;').replace(/\}/g, '&#125;').replace(/@/g, '&#64;').replace(/\$/g, '&#36;');
}

/**
 * A section file as the build compiles it: its hand-written source blocks removed, and one block
 * holding its generated Source put at the end of its section — or of its template, when the template
 * is more than one section. `options` are `sectionSource`'s: the catalogue asks for its own shape.
 * @param {string} text the section's `.pdx`
 * @param {{ file?: boolean }} [options]
 */
export function withSource(text, options = {}) {
    const source = text.replace(/\r\n/g, '\n');
    const range = templateBody(source);
    if (!range) return text;
    const snippet = sectionSource(source, options);
    const code = options.complete && snippet && !snippet.startsWith('<template>')
        ? '<template>\n' + snippet + '\n</template>' : snippet;
    const files = [...(options.files ?? [])].map(([name, file]) =>
        '<p>Save beside the example as <strong>' + name + '</strong></p>'
        + '<pre class="pdx-txt-mono"><code data-file="' + name + '">' + escapeCode(file.content) + '</code></pre>'
    ).join('\n');
    let body = withoutSourceBlocks(source.slice(range.start, range.end));
    if (code) {
        const block = (indent) => `${indent}<details class="source-block">\n`
            + `${indent}  <summary>Source</summary>\n`
            + `${indent}  <pre class="pdx-txt-mono"><code>${escapeCode(code)}</code></pre>\n`
            + files
            + `${indent}</details>\n`;
        const close = body.lastIndexOf('</section>');
        if (isOneSection(body.trim()) && close !== -1) {
            const lineStart = body.lastIndexOf('\n', close) + 1;
            const indent = /^[ \t]*/.exec(body.slice(lineStart))[0];
            body = body.slice(0, lineStart) + block(`${indent}  `) + body.slice(lineStart);
        } else {
            body = `${body.replace(/\n*$/, '\n')}${block('  ')}`;
        }
    }
    return source.slice(0, range.start) + body + source.slice(range.end);
}

/** Whether `id` is a demo section: `sections/<page>/demo-*.pdx`, in the showcase or the site's copy. */
function isSection(id) {
    // Match: a file named demo-….pdx inside a page's directory under `sections/`.
    return /\/sections\/[^/]+\/demo-[^/]+\.pdx$/.test(id.split('?')[0].replace(/\\/g, '/'));
}

/**
 * The Vite plugin that gives every demo section its generated Source. Registered before `pdx()`, which
 * compiles what it returns.
 * @returns {import('vite').Plugin}
 */
export function demoSourcePlugin() {
    return {
        name: 'pdx-demo-source',
        enforce: 'pre',
        transform(code, id) {
            if (!isSection(id)) return null;
            // A nested view without a section belongs in its parent's Source.
            const range = templateBody(code);
            if (!range || !outerSections(code.slice(range.start, range.end)).length) return null;
            // The block is added after the section's own code: the lines above it keep their numbers.
            const file = id.split('?')[0];
            const files = this?.addWatchFile ? companionFiles(code, file) : new Map();
            for (const { path } of files.values()) this.addWatchFile(path);
            return { code: withSource(code, { files, complete: true }), map: null };
        },
    };
}
