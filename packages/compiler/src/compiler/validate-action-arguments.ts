import ts from 'typescript';
import type { SourceLoc, TemplateNode } from '../parser/template';
import { openingTagTexts, removeHtmlComments } from '../text-scan';
import { parseTs, parseTsExpression } from './parse-ts';
import { projectedButtons } from '../language/slot-markup';
import { visitScopedHtml } from './scoped-html';
import type { ScriptAnalysis } from './script-analyzer-types';
import type { ValidationWarning } from './validate';

function primitive(type?: string | null): string | undefined {
    return type === 'string' || type === 'number' || type === 'boolean' ? type : undefined;
}

// Use the parse shared with the rewriter. A signal's initial value alone is not a type.
function argumentType(text: string, analysis: ScriptAnalysis, bound: Set<string>): string | undefined {
    const stmt = parseTsExpression(text).statements[0];
    if (!stmt || !ts.isExpressionStatement(stmt)) return;
    let e = stmt.expression;
    while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (ts.isStringLiteralLike(e) || ts.isTemplateExpression(e)) return 'string';
    if (e.kind === ts.SyntaxKind.TrueKeyword || e.kind === ts.SyntaxKind.FalseKeyword) return 'boolean';
    if (ts.isNumericLiteral(e) || (ts.isPrefixUnaryExpression(e) && ts.isNumericLiteral(e.operand)
        && (e.operator === ts.SyntaxKind.MinusToken || e.operator === ts.SyntaxKind.PlusToken))) return 'number';
    if (!ts.isIdentifier(e) || bound.has(e.text)) return;
    const name = e.text;
    return primitive(analysis.props.find(p => p.name === name)?.tsType
        ?? analysis.signals.find(s => s.name === name)?.type
        ?? analysis.deriveds.find(d => d.name === name)?.type);
}

/** Resolve direct DOM assignments and local aliases without treating an unrelated
 * querySelector as evidence for every action in the file. Only a simple ID
 * selector can statically rule out a button with another ID. */
export function buttonArgumentMatcher(script: string): ((id?: string) => boolean) | undefined {
    if (!/(?:querySelector|getElementById|closest)/.test(script) || !/\bactionArg\s*=(?!=)/.test(script)) return;
    const aliases = new Map<string, string>();
    const targets = new Set<string>();
    function selector(expr: ts.Expression): string | undefined {
        while (ts.isParenthesizedExpression(expr) || ts.isAsExpression(expr) || ts.isNonNullExpression(expr)) expr = expr.expression;
        if (ts.isIdentifier(expr)) return aliases.get(expr.text);
        if (!ts.isCallExpression(expr) || !ts.isPropertyAccessExpression(expr.expression)) return;
        const method = expr.expression.name.text;
        if (!['querySelector', 'querySelectorAll', 'getElementById', 'closest'].includes(method)) return;
        const arg = expr.arguments[0];
        if (!arg || !ts.isStringLiteralLike(arg)) return '*';
        return method === 'getElementById' ? '#' + arg.text : arg.text.trim();
    }
    /** Visit `body` with `name` aliased to `query`, as a loop over the query's elements does. */
    function visitAliased(name: string, query: string, body: ts.Node): void {
        const prior = aliases.get(name);
        aliases.set(name, query);
        visit(body);
        if (prior) aliases.set(name, prior);
        else aliases.delete(name);
    }
    function visit(node: ts.Node): void {
        if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
            && node.expression.name.text === 'forEach') {
            const query = selector(node.expression.expression);
            const fn = node.arguments[0];
            if (query && fn && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) {
                const name = fn.parameters[0]?.name;
                if (name && ts.isIdentifier(name)) return visitAliased(name.text, query, fn.body);
            }
        }
        // `for (const b of host.querySelectorAll(…))`: the loop variable has no initializer.
        if (ts.isForOfStatement(node)) {
            const query = selector(node.expression);
            const init = node.initializer;
            const name = ts.isVariableDeclarationList(init) ? init.declarations[0]?.name : init;
            if (query && name && ts.isIdentifier(name)) return visitAliased(name.text, query, node.statement);
        }
        if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
            const query = selector(node.initializer);
            if (query) aliases.set(node.name.text, query);
        }
        if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
            if (ts.isIdentifier(node.left)) {
                const query = selector(node.right);
                if (query) aliases.set(node.left.text, query);
            } else if (ts.isPropertyAccessExpression(node.left) && node.left.name.text === 'actionArg') {
                const query = selector(node.left.expression);
                if (query) targets.add(/^(?:pdx-button)?#[\w-]+$/.test(query) ? query.slice(query.indexOf('#') + 1) : '*');
            }
        }
        ts.forEachChild(node, visit);
    }
    visit(parseTs(script));
    if (targets.size) return id => !id || targets.has('*') || targets.has(id);
}

/** Only pdx-button promises to pass actionArg directly to the bound action. */
export function checkActionArguments(
    ast: TemplateNode[], analysis: ScriptAnalysis, warnings: ValidationWarning[],
    position: (text: string, offset: number, base: SourceLoc) => { line: number; column: number },
): void {
    const inputs = new Map(analysis.actions?.map(a => [a.name, a]));
    const imperative = inputs.size ? buttonArgumentMatcher(analysis.body) : undefined;
    visitScopedHtml(ast, (node, bound) => {
        if (!node.content.includes(':action')) return;
        const markup = removeHtmlComments(node.content, true);
        let projected: Set<number> | undefined;
        let cursor = 0;
        for (const tag of openingTagTexts(markup)) {
            const start = markup.indexOf(tag, cursor);
            cursor = start + tag.length;
            if (!/^<pdx-button\s/i.test(tag)) continue;
            let name = '', argument = '', at = 0, targetAt = 0;
            let supplied = false;
            let id: string | undefined;
            // Consume whole quoted values, including any binding-like text inside a label.
            for (const m of tag.matchAll(/\s([^\s=<>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
                if (m[1] === 'id') id = m[2] ?? m[3];
                if (m[1] === ':action') {
                    name = (m[2] ?? m[3]).trim();
                    targetAt = start + m.index + 1;
                }
                // A reference can assign the property imperatively. Static attributes
                // and two-way bindings are outside the expression check below.
                if (/^(?:slot|:slot|:ref|:{0,2}action(?:-arg|Arg))$/.test(m[1])) supplied = true;
                if (m[1] === ':action-arg' || m[1] === ':actionArg') {
                    argument = (m[2] ?? m[3]).trim();
                    at = start + m.index + 1;
                }
            }
            const action = inputs.get(name);
            const expected = primitive(action?.inputType);
            if (!expected || bound.has(name)) continue;
            if (!argument && (supplied || imperative?.(id) || !action?.requiredInput)) continue;
            // A custom parent can supply the argument to a default slot.
            // Still check any explicit binding on the projected button.
            if (!argument && (projected ??= projectedButtons(markup)).has(start)) continue;
            const actual = argument ? argumentType(argument, analysis, bound) : 'null';
            if (!actual || actual === expected) continue;
            warnings.push({
                code: 'PDX_ACTION_ARG_TYPE', severity: 'error',
                message: argument
                    ? `@action ${name} expects ${expected}, but :action-arg supplies ${actual}.`
                    : `@action ${name} expects ${expected}, but the button has no :action-arg and passes null.`,
                hint: `Bind a ${expected} value to :action-arg or correct the parameter type of ${name}.`,
                ...node.loc && position(node.content, argument ? at : targetAt, node.loc),
            });
        }
    });
}
