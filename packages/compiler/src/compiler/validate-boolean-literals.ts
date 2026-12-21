// PDX_BOOLEAN_PROP_LITERAL (#1996): a literal that is not a boolean, bound to a prop a component
// declares `boolean`. `:loading="'false'"` is a non-empty string, so it is true: the button showed its
// spinner, and nothing said why.
//
// Part of validate(), beside the enum check, so the Vite plugin, `pdx check` and the editor all see it,
// given the resolver's lookup through `ValidateOptions.booleanPropsOf`. Only a bound literal is read: a
// static attribute is the prop's presence, and an expression's value is not known here.

import type { TemplateNode } from '../parser/template';
import type { ValidationWarning } from './validate';
import type { PropsLookup } from './compile-context';
import { markupOf } from './validate-enums';
import { removeHtmlComments } from '../text-scan';

const kebabToCamel = (s: string): string => s.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

/** A bound literal that is not a boolean: what it is and the value it gives, or null for anything else. */
function nonBoolean(expr: string): { kind: string; text: string; truthy: boolean } | null {
    const v = expr.trim();
    // Match: one quoted string, single, double or backtick, with no interpolation. Groups: [1]=the text.
    const str = /^(?:'([^'\\]*)'|"([^"\\]*)"|`([^`$\\]*)`)$/.exec(v);
    if (str) {
        const text = str[1] ?? str[2] ?? str[3] ?? '';
        return { kind: 'string', text: `'${text}'`, truthy: text !== '' };
    }
    // Match: a plain number literal.
    if (/^-?\d+(?:\.\d+)?$/.test(v)) return { kind: 'number', text: v, truthy: Number(v) !== 0 };
    return null;
}

/** Bound literals that are not booleans, on the boolean props of known components. */
export function checkBooleanLiterals(ast: TemplateNode[], booleanPropsOf: PropsLookup, warnings: ValidationWarning[]): void {
    // A commented-out tag is not rendered.
    const markup = removeHtmlComments(markupOf(ast));
    // Match: an opening custom-element tag, quotes kept whole. Groups: [1]=tag [2]=the attributes.
    for (const tm of markup.matchAll(/<([a-z][\w]*-[\w-]+)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi)) {
        const tag = tm[1].toLowerCase();
        const booleans = booleanPropsOf(tag);
        if (!booleans) continue;
        // Match: `:name="expr"` or `:name='expr'`, not `::name`. Groups: [1]=name [2]/[3]=expression.
        for (const am of tm[2].matchAll(/(?<![:\w-]):([a-zA-Z][\w-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
            const name = am[1];
            if (!booleans.has(name) && !booleans.has(kebabToCamel(name))) continue;
            const literal = nonBoolean(am[2] ?? am[3]);
            if (!literal) continue;
            warnings.push({
                code: 'PDX_BOOLEAN_PROP_LITERAL',
                severity: 'warn',
                message: `<${tag}> :${name} is a boolean prop, bound to the ${literal.kind} ${literal.text}, which is ${literal.truthy ? 'true' : 'false'}.`,
                hint: `Bind true or false, or an expression that gives one (:${name}="saving"). A string is true unless it is empty, 'false' included.`,
            });
        }
    }
}
