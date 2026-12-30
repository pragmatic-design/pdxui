// Generates public/llms.txt (the index) and public/llms-full.txt (the full dump) from:
//   - the Custom Elements Manifest of every component package (@pdxui/ui, @pdxui/router), found by
//     the compiler's own discovery: a package the compiler and the editor know is listed
//   - the markdown in content/docs
// The llmstxt.org standard: it makes the site agent-native. Run before the build.

import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { discoverComponentPackages } from '../../compiler/src/discover-component-packages.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SITE = join(__dirname, '..');
const DOCS = join(SITE, 'content', 'docs');
const PUBLIC = join(SITE, 'public');

const INSTRUCTIONS = [
    'Use `:attr=` to bind an attribute, NEVER `${}` (the PDX_RAW_INTERPOLATION warning).',
    'Declare reactive state with `$signal` / `$derived`; props with `@prop`, events with `@event`.',
    'The compiler auto-imports `<pdx-*>` tags in templates from installed component packages, including `@pdxui/ui` and `@pdxui/router`.',
    'Interpolate text in the template with `{{ ... }}`; events with `@event="handler"`.',
];

function frontmatter(src) {
    const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(src);
    const data = {};
    if (m) for (const line of m[1].split(/\r?\n/)) {
        const i = line.indexOf(':'); if (i === -1) continue;
        data[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^['"]|['"]$/g, '');
    }
    return { data, body: m ? src.slice(m[0].length) : src };
}

const docFiles = readdirSync(DOCS).filter(f => f.endsWith('.md'));
const docs = docFiles.map(f => {
    const { data, body } = frontmatter(readFileSync(join(DOCS, f), 'utf-8'));
    return { slug: f.replace(/\.md$/, ''), title: data.title || f, description: data.description || '', body, order: Number(data.order || 999) };
}).sort((a, b) => a.order - b.order);

const packages = discoverComponentPackages(SITE, SITE);
const comps = packages.flatMap(pkg => {
    const version = JSON.parse(readFileSync(join(dirname(pkg.manifest), 'package.json'), 'utf8')).version;
    return JSON.parse(readFileSync(pkg.manifest, 'utf8')).modules.flatMap(m => m.declarations || [])
        .filter(c => c.tagName).map(c => ({ ...c, pkg: pkg.name, version }));
}).sort((a, b) => a.order - b.order);
const uiCount = comps.filter(c => c.pkg === '@pdxui/ui').length;
const routerCount = comps.filter(c => c.pkg === '@pdxui/router').length;
const showcase = join(SITE, '../compiler/demo/showcase-new');
const services = JSON.parse(readFileSync(join(showcase, 'service-topics.json'), 'utf8'));
const reference = join(PUBLIC, 'reference');
mkdirSync(reference, { recursive: true });

function componentCard(c) {
    const tag = c.tagName;
    const subpath = tag === 'pdx-router-outlet' ? 'outlet' : tag === 'pdx-icon' ? 'icon/pdx-icon' : tag.slice(4);
    const specifier = c.pkg + '/' + subpath;
    const lines = [
        '# ' + tag, '', c.summary || c.description || '', '',
        '[Examples and API](https://pdxui.com/components/' + tag + ')',
        '', 'Package: `' + c.pkg + '@' + c.version + '`. Explicit import: `import \''
            + specifier + '\';`.', '',
        'The compiler imports template tags automatically. This ref example shows the binding. Supply the data and slots your use case needs.', '',
        '```pdx', '<template>', '  <' + tag + ' :ref="control"></' + tag + '>', '</template>', '<script>',
        ...(c.pkg === '@pdxui/ui' ? ["import type {} from '" + specifier + "';",
            "type Control = HTMLElementTagNameMap['" + tag + "'];"] : ['type Control = HTMLElement;']),
        'let control = $signal<Control | null>(null);', '</script>', '```', '',
    ];
    const api = (c.members || []).filter(m => m.kind === 'method' || (m.kind === 'field' && m.readonly));
    function section(title, members, format) {
        if (!members?.length) return;
        lines.push('## ' + title, '', ...members.map(m => '- `' + format(m) + '`' + (m.description ? ' — ' + m.description : '')), '');
    }
    const fields = (c.members || []).filter(m => m.kind === 'field' && !m.readonly);
    const carried = new Set(fields.map(m => m.attribute));
    const props = [...fields, ...(c.attributes || []).filter(a => !carried.has(a.name))];
    section('Props', props, a => a.name + (a.attribute && a.attribute !== a.name ? ' (' + a.attribute + ')' : '') + ': ' + (a.type?.text || 'unknown') + (a.default === undefined ? '' : ' = ' + a.default));
    if (api.some(m => m.name === 'click')) {
        lines.push('## Native DOM events', '', 'Bind `@click` in PDX, or use `onclick` or `addEventListener("click", handler)` in JavaScript. Choose one. Use `focusin` and `focusout` for focus changes.', '');
    }
    section('Events', c.events, e => e.name + ': ' + (e.detail ? 'CustomEvent<' + e.detail + '>' : e.type?.text || 'CustomEvent'));
    section('Slots', c.slots, s => s.name || '(default)');
    section('API (via a ref)', api, m => {
        if (m.kind === 'field') return m.name + ': ' + (m.type?.text || 'unknown') + ' (read-only)';
        const params = m.parameters?.map(p => p.name + (p.optional ? '?' : '') + ': ' + (p.type?.text || 'unknown')).join(', ');
        const result = m.return?.type?.text || (c.pkg === '@pdxui/ui' ? "ReturnType<Control['" + m.name + "']>" : 'unknown');
        return m.name + '(' + (params ?? '...args') + '): ' + result;
    });
    return lines.join('\n');
}

// ── llms.txt (index) ──
let idx = `# PDX UI\n\n`;
idx += `> Solving the frontend for the age of agents. A full framework (compiler, signal runtime, router, ${comps.length} components including ${uiCount} UI components and ${routerCount} router elements, 13 themes, CLI, language server, agent skills) whose compiler turns declarative .pdx files into standard Web Components. Agent-native: one way to write each thing, a JSON manifest for every component, structured diagnostics.\n\n`;
idx += `## Instructions\n${INSTRUCTIONS.map(i => `- ${i}`).join('\n')}\n\n`;
idx += `## Docs\n${docs.map(d => `- [${d.title}](/docs/${d.slug}): ${d.description}`).join('\n')}\n\n`;
idx += '## Services\n' + services.map(({ label, slug }) => {
    const source = readFileSync(join(showcase, 'pages/infra-' + slug + '.pdx'), 'utf8');
    const api = [...source.matchAll(/data-service-api="([^"]+)"/g)].map(m => m[1]);
    return '- [' + label + '](/infra/' + slug + ')' + (api.length ? ' — ' + api.join(', ') : '');
}).join('\n') + '\n\n';
idx += `## Components\n${comps.map(c => {
    const props = (c.attributes || []).map(a => a.name).join(', ');
    // One line per component: the description is JSDoc prose and wraps, and copied as it is it
    // would split the entry, leaving the rest of the sentence on a line of its own.
    const said = (c.summary || c.description || c.category).replace(/\s*\n\s*/g, ' ');
    return `- [${c.tagName}](/components/${c.tagName}): ${said} [Markdown](/reference/${c.tagName}.md)${props ? ` — props: ${props}` : ''}`;
}).join('\n')}\n`;

// ── llms-full.txt (the complete dump) ──
// The headings ship to readers, so they are English like everything else published — and a string
// literal in code is not a comment, so no language detector looks at one.
let full = idx + `\n---\n\n# Documentation (complete)\n\n`;
for (const d of docs) full += `## ${d.title}\n\n${d.body.trim()}\n\n`;
full += `\n---\n\n# Component API\n\n`;
for (const c of comps) {
    const card = componentCard(c);
    writeFileSync(join(reference, c.tagName + '.md'), card);
    full += card.replace(/^#/gm, '##') + '\n';
}

/**
 * Written with a UTF-8 BOM, and that is not decoration.
 *
 * Both files are full of em-dashes — every description separator is one — and they are served as
 * `text/plain`. A server that does not add `charset=utf-8` to that leaves the consumer guessing, and
 * a browser guesses windows-1252: measured on the built site, `— Current step` arrives as
 * `â€” Current step`. The bytes were always valid UTF-8; nothing said so.
 *
 * The charset belongs in the header, and this file cannot set one: the host is outside this
 * repository. A BOM is the one signal that travels IN the file, and it overrides the default for
 * text/plain in every browser. The cost is three bytes at the start that a naive reader may keep —
 * acceptable for prose, and it would not be for JSON.
 */
const BOM = '﻿';
mkdirSync(PUBLIC, { recursive: true });
writeFileSync(join(PUBLIC, 'llms.txt'), BOM + idx);
writeFileSync(join(PUBLIC, 'llms-full.txt'), BOM + full);
console.log(`[gen-llms] llms.txt (${docs.length} docs, ${comps.length} components) + llms-full.txt → public/`);
