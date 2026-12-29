// A form renders its controls imperatively. Keep their imports static, in the
// same graph as the form, but omit the long tail for closed, local schemas.
// All uses of a tag in a component must agree, including uses in @defer.
import ts from 'typescript';
import { openingTagTexts, removeHtmlComments } from '../text-scan';
import { parseTs } from './parse-ts';
import type { TemplateNode } from '../parser/template';
import { visitScopedHtml } from './scoped-html';

const forms = /<(pdx-(?:auto-form|form-template|edit-drawer))(?=[\s/>])/gi;

function property(obj: ts.Expression, key: string, only = false): ts.Expression | undefined {
    if (!ts.isObjectLiteralExpression(obj)) return;
    let value: ts.Expression | undefined;
    for (const prop of obj.properties) {
        if (!ts.isPropertyAssignment(prop) || !(ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name))) return;
        const name = prop.name.text;
        if (name === key) {
            if (value) return;
            value = prop.initializer;
        } else if (only || name === '__proto__') return;
    }
    return value;
}

function flatSchema(expr: ts.Expression): boolean {
    const fields = property(expr, 'fields', true);
    return !!fields && ts.isArrayLiteralExpression(fields) && fields.elements.every(field => {
        const type = property(field, 'type');
        return !!type && ts.isStringLiteral(type) && (type.text === 'text' || type.text === 'select');
    });
}

// A factory must return a fresh literal on its only path. Allow local
// calculations for translated options, never branches, aliases or mutations.
function factoryResult(fn: ts.FunctionDeclaration): ts.Expression | undefined {
    if (!fn.body || fn.asteriskToken || fn.modifiers?.length) return;
    const statements = fn.body.statements;
    const last = statements.at(-1);
    if (!last || !ts.isReturnStatement(last)) return;
    if (!statements.slice(0, -1).every(s => ts.isVariableStatement(s) && (s.declarationList.flags & ts.NodeFlags.Const))) return;
    return last.expression;
}

function fixedInput(tag: string, inline: boolean): string | undefined {
    // Refuse spreads, shorthand, a second schema and the alternative fields
    // input (which takes precedence on auto-form). Never scan inside a value.
    const attr = /\s+([:@\w.-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/y;
    attr.lastIndex = tag.search(/[\s/>]/);
    let name: string | undefined;
    while (attr.lastIndex < tag.length) {
        const at = attr.lastIndex;
        const match = attr.exec(tag);
        if (!match) return /^\s*\/?>$/.test(tag.slice(at)) ? name : undefined;
        const key = match[1].toLowerCase();
        if (inline && /^(?:[:.]+type|:?ref)\b/.test(key)) return;
        if (key === (inline ? 'type' : ':schema')) {
            if (name) return;
            const value = match[2] ?? match[3] ?? '';
            name = inline ? value : value.trim();
            if (inline ? name !== 'text' : !/^[a-zA-Z_]\w*$/.test(name)) return;
        } else if (/^(?:[:.]+)?(?:fields|schema|layout|bind|spread)\b/.test(key) || key.startsWith('.')) return;
    }
}

/** Escaped examples in a code block can spell both the binding and its declaration.
 * Drop only text between complete tags in one parsed HTML node. A directive or interpolation
 * splits that node, and a nested tag (including its bindings) ends the text. */
function withoutCodeSamples(markup: string, ast: TemplateNode[]): string {
    if (!markup.includes('<code')) return markup;
    let start = 0;
    const parts: string[] = [];
    visitScopedHtml(ast, node => {
        const offset = node.loc?.offset;
        if (offset == null || node.shifts?.length || !node.content.includes('<code')) return;
        const html = node.content;
        let cursor = 0;
        for (const tag of openingTagTexts(html)) {
            cursor = html.indexOf(tag, cursor) + tag.length;
            if (!/^<code[\s>]/.test(tag)) continue;
            const end = html.indexOf('<', cursor);
            if (end < 0 || !html.startsWith('</code>', end)) continue;
            if (offset + cursor < start || !markup.startsWith(html.slice(cursor, end), offset + cursor)) continue;
            parts.push(markup.slice(start, offset + cursor));
            start = offset + end;
        }
    });
    return parts.length ? parts.join(' ') + markup.slice(start) : markup;
}

export function basicFormTags(markup: string, script: string, ast: TemplateNode[]): Set<string> | undefined {
    if (!/<pdx-(?:auto-form|form-template|edit-drawer|inline-edit)\b/i.test(markup)) return;
    const template = removeHtmlComments(withoutCodeSamples(markup, ast));
    const tags = openingTagTexts(template);
    const found = schemaTags(template, tags, script) ?? new Set<string>();
    const inline = tags.filter(t => /^<pdx-inline-edit(?=[\s/>])/.test(t));
    if (inline.length && inline.length === template.match(/<pdx-inline-edit(?=[\s/>])/gi)?.length
        && inline.every(t => fixedInput(t, true))) found.add('pdx-inline-edit');
    return found.size ? found : undefined;
}

function schemaTags(template: string, tags: string[], script: string): Set<string> | undefined {
    const uses = new Map<string, string[]>();
    for (const tag of tags) {
        const kind = /^<(pdx-(?:auto-form|form-template|edit-drawer))(?=[\s/>])/.exec(tag)?.[1];
        if (!kind) continue;
        const name = fixedInput(tag, false);
        if (!name) return;
        const names = uses.get(kind) ?? [];
        names.push(name);
        uses.set(kind, names);
    }
    const names = [...uses.values()].flat();
    if (!names.length || names.length !== template.match(forms)?.length) return;
    // A reference elsewhere can shadow, mutate or pass the schema to unknown
    // code. Count all bindings, even those nested in handlers or other blocks.
    let consumed = 0;
    const remaining = template.replace(/:schema\s*=\s*(?:"\s*\w+\s*"|'\s*\w+\s*')/g, () => { consumed++; return ' '; });
    if (consumed !== names.length) return;
    const words = new Set(remaining.match(/[\w$]+/g));
    const sf = parseTs(script);
    const locals = new Map<string, ts.Expression>();
    const factories = new Map<string, ts.Expression>();
    for (const s of sf.statements) {
        if (ts.isFunctionDeclaration(s) && s.name) {
            const result = factoryResult(s);
            if (result) factories.set(s.name.text, result);
        }
        if (!ts.isVariableStatement(s) || s.modifiers?.length || !(s.declarationList.flags & ts.NodeFlags.Const)) continue;
        for (const d of s.declarationList.declarations) {
            const init = d.initializer;
            if (ts.isIdentifier(d.name) && init && ts.isCallExpression(init) && ts.isIdentifier(init.expression)
                && init.expression.text === '$derived' && init.arguments.length === 1) locals.set(d.name.text, init.arguments[0]);
        }
    }
    const counts = new Map<string, number>();
    function visit(n: ts.Node): void {
        // A property key in { fields: [...] } is not a use of a local named
        // fields. A shorthand { fields } does read the binding and counts.
        if (ts.isIdentifier(n) && !(ts.isPropertyAssignment(n.parent) && n.parent.name === n)) {
            counts.set(n.text, (counts.get(n.text) ?? 0) + 1);
        }
        ts.forEachChild(n, visit);
    }
    visit(sf);
    const calls = new Map<string, number>();
    function closed(expr: ts.Expression): boolean {
        if (ts.isConditionalExpression(expr)) return closed(expr.whenTrue) && closed(expr.whenFalse);
        if (ts.isCallExpression(expr) && ts.isIdentifier(expr.expression)) {
            const name = expr.expression.text;
            calls.set(name, (calls.get(name) ?? 0) + 1);
            const result = factories.get(name);
            return !!result && flatSchema(result);
        }
        return flatSchema(expr);
    }
    for (const name of new Set(names)) {
        const expr = locals.get(name);
        if (!expr || words.has(name) || counts.get(name) !== 1 || !closed(expr)) return;
    }
    // The declaration and the calls we inspected must account for every
    // occurrence. An assignment, shadow or escape invalidates the proof.
    for (const [name, count] of calls) {
        if (words.has(name) || counts.get(name) !== count + 1) return;
    }
    return new Set(uses.keys());
}
