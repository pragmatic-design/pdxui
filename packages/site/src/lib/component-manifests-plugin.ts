// Vite plugin: `virtual:pdx-component-manifests` — the Custom Elements Manifest of every component
// package the site depends on, read at build time.
//
// Not just `@pdxui/ui/manifest`: `<pdx-router-outlet>` and `<pdx-link>`, which the compiler and the
// editor know, need a page too. The list comes from the compiler's discovery over the site's
// package.json, the same reading an app's dependencies get.

import type { Plugin } from 'vite';
import { readFileSync } from 'fs';
import { discoverComponentPackages } from '../../../compiler/src/discover-component-packages.mjs';
import { PRAGMATIC_SVGS } from '../../../ui/src/icon/pragmatic-icon-data';
import { ComponentResolver } from '../../../compiler/src/component-resolver';
import { catalogIcon, componentIndex, readDeclarations } from './component-index';
import { galleryAliases, galleryExtensions, galleryPlayground } from '../../../compiler/demo/showcase-new/gallery-aliases';
import topics from '../../../compiler/demo/showcase-new/service-topics.json';

// Resolve both directions at build time. Pages ship only their own ordinary links.
const related: Record<string, string[]> = {
    motion: ['carousel', 'accordion', 'drawer', 'tabs'],
    context: ['provide', 'form', 'overlay-outlet'],
    commands: ['command', 'toolbar', 'toast', 'notification-center'],
    forms: ['form', 'auto-form', 'form-template', 'edit-drawer', 'wizard'],
    network: ['data-source', 'data-grid', 'form', 'chat'],
    transfers: ['file-upload', 'file-manager', 'file-preview'],
    search: ['search', 'autocomplete', 'filter-builder', 'data-grid'],
    access: ['captcha', 'password', 'otp'],
    presentation: ['date-picker', 'localized-input', 'relative-time', 'number-input'],
    tour: ['wizard', 'popover', 'app-shell'],
    assistance: ['chat', 'speech-button', 'rich-text'],
    browser: ['copy-button', 'share', 'code-scanner'],
    overlay: ['dialog', 'drawer', 'bottom-sheet', 'overlay-outlet'],
    positioning: ['popover', 'tooltip', 'context-menu'],
    focus: ['dialog', 'menu', 'tabs'],
    selection: ['listbox', 'data-grid', 'tree'],
    virtualizer: ['infinite-scroll', 'data-grid', 'tree'],
    drag: ['sortable-list', 'kanban', 'scheduler', 'whiteboard'],
    container: ['splitter', 'app-layout', 'chart'],
};

export function relatedExamples(kind: string, name: string, site: boolean): string {
    const service = kind === 'infra';
    const links = service
        ? related[name].map(page => {
            const tag = galleryPlayground(page) || 'pdx-' + page;
            const label = tag.slice(4).split('-').map(word => word[0].toUpperCase() + word.slice(1)).join(' ');
            return { href: '/components/' + (site ? tag : page), label };
        })
        : topics.filter(topic => related[topic.slug].includes(name))
            .map(topic => ({ href: '/infra/' + topic.slug, label: topic.label }));
    if (!links.length) return '';
    const title = service ? 'Related components' : 'Related services';
    return '<nav class="related-examples" aria-label="' + title + '"><strong>' + title + '</strong>'
        + links.map(({ href, label }) => '<a class="pdx-link" href="' + href + '">' + label.replaceAll('&', '&amp;') + '</a>').join('')
        + '</nav>';
}

const DETAIL = 'virtual:pdx-declaration/';
const ICONS = 'virtual:pdx-index-icons';
const LOADERS = 'virtual:pdx-playground-loaders';
const FRAME_LOADERS = 'virtual:pdx-frame-loaders';
const ID = 'virtual:pdx-component-manifests';
const SYMBOLS = 'virtual:pdx-search-symbols';
const COUNT = 'virtual:pdx-ui-count';
const INDEX = 'virtual:pdx-component-index';

export function componentManifestsPlugin(packageRoot?: string): Plugin {
    let root = process.cwd();
    let cache: ReturnType<typeof readDeclarations> | undefined;
    let files: string[] = [];
    function declarations() {
        if (!cache) {
            const packages = discoverComponentPackages(root, root);
            files = packages.map(p => p.manifest);
            cache = readDeclarations(packages.map(p => ({
                package: p.name, manifest: JSON.parse(readFileSync(p.manifest, 'utf-8')),
            })));
        }
        return cache;
    }
    const uiCount = () => declarations().filter(d => d.package === '@pdxui/ui').length;
    return {
        name: 'pdx-component-manifests',
        configResolved(config) { root = packageRoot ?? config.root; },
        // Both apps compile the same gallery template. Keep the panel outside
        // the example so Copy and standalone builds only include the demo.
        transform: {
            order: 'pre',
            handler(code, id) {
                // Match: a showcase page or its port under site/src/demos.
                const page = /\/(?:showcase-new\/pages|src\/demos)\/(comp|infra)-([\w-]+)\.pdx$/.exec(id);
                if (!page) return null;
                const site = id.includes('/src/demos/');
                const links = relatedExamples(page[1], page[2], site);
                const insert = code.indexOf('<app-demo-');
                if (links && insert !== -1) code = code.slice(0, insert) + links + '\n    ' + code.slice(insert);
                const tag = page[1] === 'comp' && galleryPlayground(page[2]);
                const api = (name: string) => site ? '' : '<app-gallery-api tag="' + name + '"></app-gallery-api>';
                if (!tag && (site || page[1] !== 'comp')) return links ? { code, map: null } : null;
                const end = /<\/app-demo-comp-[\w-]+>/.exec(code);
                if (!end) this.error('Missing first demo for ' + tag);
                const at = end.index + end[0].length;
                // Providers have live controls instead of a playground, but still expose an API.
                if (!tag) return { code: code.slice(0, at) + api('pdx-' + page[2]) + code.slice(at), map: null };
                // A shared gallery has two addresses on the site and one in the showcase.
                // The site supplies the requested tag. In the showcase both remain reachable.
                const companion = Object.entries(galleryAliases).find(([key, gallery]) =>
                    !galleryExtensions[key] && gallery === page[2] && 'pdx-' + key !== tag);
                const shared = companion && site;
                const binding = shared ? ':tag="playgroundTag"' : 'tag="' + tag + '"';
                const panel = '<div id="playground"><app-playground-panel ' + binding + '></app-playground-panel>' + api(tag) + '</div>';
                let result = code.slice(0, at) + '\n    ' + panel + code.slice(at);
                const extension = Object.keys(galleryExtensions).find(key => galleryExtensions[key] === page[2]);
                const destination = extension ?? galleryExtensions[page[2]];
                if (destination) {
                    const href = '/components/' + (site ? 'pdx-' : '') + destination;
                    const label = extension ? 'Advanced timeline, sequences and export' : 'Back to Video player';
                    result = result.replace(panel, panel + '\n    <a class="pdx-link" href="' + href + '">' + label + '</a>');
                }
                if (shared) {
                    result = result.replace('<script>', '<script>\n@prop playgroundTag: string = "' + tag + '";');
                } else if (companion) {
                    const last = result.lastIndexOf('</app-demo-comp-');
                    const next = result.indexOf('>', last) + 1;
                    const secondary = 'pdx-' + companion[0];
                    result = result.slice(0, next) + '\n    <div><code>' + secondary + '</code>'
                        + '<app-playground-panel tag="' + secondary + '"></app-playground-panel>' + api(secondary) + '</div>' + result.slice(next);
                }
                return { code: result, map: null };
            },
        },
        watchChange(file) {
            if (cache && file.endsWith('.json')) cache = undefined;
        },
        resolveId(id) {
            return [ID, SYMBOLS, COUNT, INDEX, ICONS, LOADERS, FRAME_LOADERS].includes(id) || id.startsWith(DETAIL) ? '\0' + id : null;
        },
        load(id) {
            const frame = id === '\0' + FRAME_LOADERS;
            if (id === '\0' + ICONS || id === '\0' + LOADERS || frame) {
                const resolver = new ComponentResolver();
                resolver.registerComponentPackages(root);
                // The standalone editor has no app router. Importing it here would
                // pull in the site's route table, including its docs and galleries.
                const tags = frame
                    ? resolver.tags.filter(tag => resolver.resolve(tag)!.importPath.startsWith('@pdxui/ui/'))
                    : resolver.tags;
                if (id === '\0' + ICONS) {
                    const icons = [...new Set([...tags.map(catalogIcon), ...topics.map(topic => topic.icon)])];
                    // Build one shared, lazy palette for the index and menu. Importing each icon
                    // separately here makes opening the dialog fetch over a hundred tiny chunks.
                    const palette = Object.fromEntries(icons.map(name => {
                        const svg = PRAGMATIC_SVGS[name];
                        if (!svg) this.error('Unknown catalog icon ' + name);
                        return [name, svg];
                    }));
                    return 'export default ' + JSON.stringify(palette) + ';';
                }
                // Static template tags are already auto-imported. The playground
                // also constructs elements by name, including aliases and slot children.
                return 'export default {' + tags.map(tag =>
                    JSON.stringify(tag) + ':()=>import(' + JSON.stringify(resolver.resolve(tag)!.importPath) + ')'
                ).join(',') + '};';
            }
            const detail = id.startsWith('\0' + DETAIL);
            if (!detail && id !== '\0' + SYMBOLS && id !== '\0' + ID && id !== '\0' + INDEX && id !== '\0' + COUNT) return null;
            const decls = declarations();
            for (const file of files) this.addWatchFile(file);
            if (id === '\0' + COUNT) return 'export default ' + uiCount() + ';';
            if (id === '\0' + SYMBOLS) {
                const symbols = decls.map(d => [
                    d.tagName,
                    d.members?.filter(m => m.kind === 'method').map(m => m.name) ?? [],
                    d.events?.map(e => e.name) ?? [],
                ]);
                return 'export default ' + JSON.stringify(symbols) + ';';
            }
            if (detail) {
                const tag = id.slice(DETAIL.length + 1);
                const decl = decls.find(d => d.tagName === tag);
                if (!decl) this.error('Unknown component ' + tag);
                return 'export default ' + JSON.stringify(decl) + ';';
            }
            if (id === '\0' + ID) {
                // Both galleries can list components without paying for the API of every tag.
                const names = decls.map(({ tagName, package: pkg, category, order }) => ({ tagName, package: pkg, category, order }));
                const loads = decls.map(d => JSON.stringify(d.tagName) + ':()=>import(' + JSON.stringify(DETAIL + d.tagName) + ')');
                return 'export default ' + JSON.stringify(names) + ';\nexport const details={' + loads.join(',') + '};';
            }
            return 'export default ' + JSON.stringify(componentIndex(decls)) + ';';
        },
    };
}
