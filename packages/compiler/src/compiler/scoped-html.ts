import type { HtmlNode, TemplateNode } from '../parser/template';
import { bindingNames } from './codegen-prefix';

/** Visit live markup with the lexical names visible where each piece is written. */
export function visitScopedHtml(ast: TemplateNode[], visit: (node: HtmlNode, bound: Set<string>) => void): void {
    const walk = (nodes: TemplateNode[] | undefined, outer: Set<string>): void => {
        // A `@let` names its value for the rest of its block.
        const bound = new Set(outer);
        const plus = (...names: (string | undefined)[]): Set<string> => new Set([...bound, ...names.filter((n): n is string => !!n)]);
        for (const node of nodes ?? []) {
            switch (node.type) {
                case 'html': if (!node.raw) visit(node, bound); break;
                case 'let': bound.add(node.name); break;
                case 'for': walk(node.body, plus(...bindingNames(node.item), node.index)); walk(node.emptyBody, bound); break;
                case 'snippet': walk(node.body, plus(...node.params)); break;
                case 'render': walk(node.fallback, bound); break;
                case 'try': walk(node.body, bound); walk(node.catchBody, plus(node.errorVar, node.retryVar)); break;
                case 'await':
                    walk(node.body, plus(node.as)); walk(node.loading, bound);
                    walk(node.errorBody, plus(node.errorVar, node.retryVar ?? 'retry'));
                    break;
                case 'if': case 'require': walk(node.body, bound); walk(node.elseBody, bound); break;
                case 'switch': for (const c of node.cases) walk(c.body, bound); walk(node.defaultBody, bound); break;
                case 'show': case 'portal': case 'hydrate': case 'custom-directive': walk(node.body, bound); break;
                case 'defer':
                    walk(node.body, bound); walk(node.placeholder, bound); walk(node.loading, bound);
                    walk(node.error, plus(node.errorVar || 'err', node.retryVar ?? 'retry'));
                    break;
            }
        }
    };
    walk(ast, new Set());
}
