// PDX_CONTENT_NOT_RENDERED (#1996): content written inside a component that has no slot. The component
// draws what its props say and has nowhere to put the content, which stays in the host beside what the
// component draws, unstyled: `<pdx-badge>3</pdx-badge>` showed a bare "3" next to an empty badge.
//
// Run by compile() for every file, a template-only one included, given the resolver's set of slotless
// components (`slotlessTags`). Whitespace and comments are not content; a `@snippet` written inside a tag
// is a prop of the component, not content, and is left out.

import type { TemplateNode } from '../parser/template';
import type { ValidationWarning } from './validate';
import type { PropsLookup } from './compile-context';
import { removeHtmlComments } from '../text-scan';

// What stands for a piece of the template that is not markup: an interpolation, a block, a render.
// A character no markup holds, so it is never taken for a tag.
const CONTENT = '\u0001';

/** The template as markup, every interpolation and block a CONTENT mark, every snippet left out. */
function serialize(nodes: TemplateNode[] | undefined): string {
    let out = '';
    for (const node of nodes ?? []) {
        switch (node.type) {
            case 'html': out += node.content; break;
            case 'snippet': break;
            case 'interpolation': case 'render': case 'let': case 'removed-slot': out += CONTENT; break;
            case 'if': out += CONTENT + serialize(node.body) + serialize(node.elseBody); break;
            case 'for': out += CONTENT + serialize(node.body) + serialize(node.emptyBody); break;
            case 'switch': out += CONTENT; for (const c of node.cases) out += serialize(c.body); out += serialize(node.defaultBody); break;
            case 'require': out += CONTENT + serialize(node.body) + serialize(node.elseBody); break;
            case 'show': case 'portal': case 'hydrate': case 'custom-directive': out += CONTENT + serialize(node.body); break;
            case 'defer': out += CONTENT + serialize(node.body) + serialize(node.placeholder) + serialize(node.loading) + serialize(node.error); break;
            case 'try': out += CONTENT + serialize(node.body) + serialize(node.catchBody); break;
            case 'await': out += CONTENT + serialize(node.body) + serialize(node.loading) + serialize(node.errorBody); break;
        }
    }
    return out;
}

/** What is between an opening tag ending at `from` and its matching closing tag, or null if it has none. */
function innerOf(markup: string, tag: string, from: number): string | null {
    // Match: an opening or closing tag of the same name. Groups: [1]=the slash of a closing tag.
    const re = new RegExp(`<(/?)${tag}\\b(?:[^>"']|"[^"]*"|'[^']*')*>`, 'gi');
    re.lastIndex = from;
    let depth = 1;
    for (let m = re.exec(markup); m; m = re.exec(markup)) {
        if (m[1]) depth--;
        else if (!m[0].endsWith('/>')) depth++;
        if (depth === 0) return markup.slice(from, m.index);
    }
    return null;
}

/** The props that carry what such a component shows, to name in the hint. */
const TEXT_PROPS = ['value', 'label', 'text'];

/** Content written inside the components in `slotless`, which none of them renders. */
export function checkSlotlessContent(ast: TemplateNode[], slotless: ReadonlySet<string>, propsOf: PropsLookup | undefined,
    warnings: ValidationWarning[]): void {
    if (!slotless.size) return;
    // A commented-out tag is not rendered, and a comment inside one is not content.
    const markup = removeHtmlComments(serialize(ast));
    const said = new Set<string>();
    // Match: an opening custom-element tag, quotes kept whole. Groups: [1]=tag.
    for (const tm of markup.matchAll(/<([a-z][\w]*-[\w-]+)\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
        const tag = tm[1].toLowerCase();
        if (!slotless.has(tag) || tm[0].endsWith('/>') || said.has(tag)) continue;
        const inner = innerOf(markup, tag, tm.index + tm[0].length);
        if (inner === null || inner.trim() === '') continue;
        said.add(tag);
        const props = propsOf?.(tag);
        const named = TEXT_PROPS.filter((p) => props?.has(p));
        warnings.push({
            code: 'PDX_CONTENT_NOT_RENDERED',
            severity: 'warn',
            message: `<${tag}> has no slot: the content written inside it is not rendered in it.`,
            hint: named.length
                ? `Give it through ${named.map((p) => `\`${p}\``).join(' or ')}: <${tag} :${named[0]}="…"></${tag}>.`
                : `Give it through the component's props; it draws nothing written inside it.`,
        });
    }
}
