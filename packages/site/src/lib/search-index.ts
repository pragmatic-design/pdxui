import type { DocHeading, DocModule } from './markdown/vite-markdown';
import { componentLabel, lookupKey } from './directory';
import { summaries } from './summaries';
import { galleryAliases } from '../../../compiler/demo/showcase-new/gallery-aliases';
import symbols from 'virtual:pdx-search-symbols';
import design from '../demos/design-index.json';
import services from '../demos/infra-index.json';
import blocks from '../demos/blocks-index.json';

const docs = import.meta.glob<Pick<DocModule, 'frontmatter' | 'slug'>>('../../content/docs/**/*.md',
    { eager: true, query: '?meta', import: 'default' });
const sections = import.meta.glob<DocHeading[]>('../../content/docs/{api-*,diagnostics}.md',
    { eager: true, query: '?symbols', import: 'default' });

function item(label: string, href: string, kind: string, aliases: string[] = [], text = '') {
    const keys = [label, ...aliases].map(lookupKey);
    return { label, href, kind, keys, body: [lookupKey(text), ...keys].join(' ') };
}

const directories = [
    ...Object.values(docs).map(({ slug, frontmatter: f }) =>
        item(String(f.title || slug), '/docs/' + slug, 'doc', [], String(f.description || ''))),
    ...symbols.map(([tag]) => {
        const alias = galleryAliases[tag.slice(4)];
        return item(componentLabel(tag), '/components/' + tag, 'component', alias ? [tag, alias] : [tag], summaries[tag]);
    }),
    ...services.map(t => item(t.title, '/infra/' + t.slug, 'service', [t.label, ...t.api], t.problem)),
    ...blocks.map(b => item(b.title, '/blocks/' + b.slug, 'blocks', [b.slug])),
    ...design.map(t => item(componentLabel('pdx-' + t), '/design/' + t, 'design', [], 'Design CSS ' + t)),
];

// Member and anchor results are only rendered for a query. Avoid thousands of empty search rows.
const entries = [
    ...directories,
    ...blocks.flatMap(b => b.items.map(i => item(i.title, '/blocks/' + b.slug + '#block-' + i.name, 'block', [i.name]))),
    ...Object.entries(sections).flatMap(([path, headings]) => {
        const slug = path.split('/').pop()!.slice(0, -3);
        return headings.filter(h => h.depth === (slug === 'diagnostics' ? 3 : 2))
            .map(h => item(h.text.replaceAll('`', ''), '/docs/' + slug + '#' + h.id, slug === 'diagnostics' ? 'diagnostic' : 'API'));
    }),
    ...symbols.flatMap(([tag, methods, events]) => {
        const name = componentLabel(tag);
        const member = (kind: string, key: string) => item(name + ' · ' + key, '/components/' + tag + '#' + kind + '-' + key, kind, [key]);
        return [...methods.map(m => member('method', m)), ...events.map(e => member('event', e))];
    }),
];

export function search(query: string) {
    const raw = query.trim();
    const key = lookupKey(raw);
    if (!raw) return directories;
    if (!key) return [];
    function rank(entry: typeof entries[number]) {
        if (entry.kind === 'component' && entry.keys[0] === key) return -2;
        if (entry.kind === 'service' && entry.keys.includes(key)) return -1;
        if (entry.label === raw) return 0;
        if (entry.keys[0] === key) return 1;
        if (entry.keys.includes(key)) return 2;
        if (entry.keys.some(alias => alias.startsWith(key))) return 3;
        return 4;
    }
    return entries.filter(entry => entry.body.includes(key)).sort((a, b) => rank(a) - rank(b));
}
