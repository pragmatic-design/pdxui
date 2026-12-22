// PDX_AGENT_ACTION_UNBOUND (#502, decision 31): an agent has no capability a person does not.
//
// An `@action … with { agent: '…' }` is a write an agent may call. A person must be able to call it
// too, from a control of the template: a `:action="name"` binding (`<pdx-button :action="save">`), or
// an event handler that calls `name.execute(…)` or `name(…)`. An action with `agent` that no control
// runs is an error on its `@action` line. An action without `agent` is not checked.

import type { TemplateNode } from '../parser/template';
import type { ScriptAnalysis } from './script-analyzer-types';
import type { ValidationWarning } from './validate';
import { escapeForRegExp } from './regexp-escape';
import ts from 'typescript';
import { parseTs } from './parse-ts';
import { scopeBindings } from './signal-rewrite-ast';

/** The markup of the template: the text of every `html` node, at any depth. */
function markupOf(nodes: readonly TemplateNode[]): string[] {
    const out: string[] = [];
    const visit = (value: unknown): void => {
        if (Array.isArray(value)) { for (const v of value) visit(v); return; }
        if (!value || typeof value !== 'object') return;
        const node = value as { type?: string; content?: unknown };
        if (node.type === 'html' && typeof node.content === 'string') out.push(node.content);
        for (const child of Object.values(value)) if (child && typeof child === 'object') visit(child);
    };
    visit(nodes);
    return out;
}

// Match: an event handler attribute, `@click="…"` or `@submit.prevent='…'`, whose value may hold the
// other quote. Groups: [1]=a double-quoted value [2]=a single-quoted value
const HANDLER = /(?:^|\s)@[\w:.-]+\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

/** Follow inline callbacks through literal options passed to a call. Stop at
 * declarations, so an unrelated object stored in the handler cannot grant access. */
function inlineCallback(node: ts.Node): boolean {
    if (!ts.isFunctionExpression(node) && !ts.isArrowFunction(node) && !ts.isMethodDeclaration(node)) return false;
    let value: ts.Node = node;
    while (true) {
        const parent: ts.Node = value.parent;
        if (ts.isCallExpression(parent)) return true;
        if (ts.isParenthesizedExpression(parent) || ts.isArrayLiteralExpression(parent)) value = parent;
        else if (ts.isPropertyAssignment(parent) && parent.initializer === value) value = parent.parent;
        else if (ts.isMethodDeclaration(value) && ts.isObjectLiteralExpression(parent)) value = parent;
        else return false;
    }
}

/** Only a call in the handler itself counts. A string, a shadowed name and an
 * uncalled nested function give no evidence that the control runs the action. */
function callsAction(root: ts.Node, name: string): boolean {
    const visit = (node: ts.Node): boolean => {
        if (node !== root && ts.isFunctionLike(node) && !inlineCallback(node)) return false;
        if (scopeBindings(node)?.includes(name)) return false;
        if (ts.isCallExpression(node)) {
            const fn = node.expression;
            const target = ts.isPropertyAccessExpression(fn) && fn.name.text === 'execute' ? fn.expression : fn;
            if (ts.isIdentifier(target) && target.text === name) return true;
        }
        return ts.forEachChild(node, visit) ?? false;
    };
    return visit(root);
}

/** Whether some control of `markup` runs the action `name`. */
function runsAction(markup: readonly string[], name: string, script: ts.SourceFile): boolean {
    const n = escapeForRegExp(name);
    // Match: `:action="name"` / `:action='name'` — the action bound to a control. Groups: none
    const bound = new RegExp(`(?:^|\\s):action\\s*=\\s*(["'])\\s*${n}\\s*\\1`);
    for (const text of markup) {
        if (bound.test(text)) return true;
        for (const m of text.matchAll(HANDLER)) {
            const handler = (m[1] ?? m[2]).trim();
            if (/^[\w$]+$/.test(handler)) {
                const matches = script.statements.filter((s): s is ts.FunctionDeclaration =>
                    ts.isFunctionDeclaration(s) && s.name?.text === handler && !!s.body);
                if (matches.length === 1 && callsAction(matches[0], name)) return true;
            } else {
                const tree = parseTs(handler);
                const first = tree.statements[0];
                const root = first && ts.isExpressionStatement(first) && ts.isArrowFunction(first.expression)
                    ? first.expression : tree;
                if (callsAction(root, name)) return true;
            }
        }
    }
    return false;
}

/** Every action with `agent` that no control of the template runs, as PDX_AGENT_ACTION_UNBOUND. */
export function validateAgentActions(analysis: ScriptAnalysis, ast: readonly TemplateNode[]): ValidationWarning[] {
    const agentActions = (analysis.actions ?? []).filter((a) => a.agent !== undefined);
    if (agentActions.length === 0) return [];
    const markup = markupOf(ast);
    const script = parseTs(analysis.body);
    return agentActions.filter((a) => !runsAction(markup, a.name, script)).map((a) => ({
        code: 'PDX_AGENT_ACTION_UNBOUND',
        severity: 'error' as const,
        message: `\`@action ${a.name}\` is offered to agents (\`agent\`), and no control of the template runs it: an agent would have a capability a person does not.`,
        hint: `Give a person the same control: <pdx-button :action="${a.name}">…</pdx-button>, or a handler that calls ${a.name}.execute(…) — or remove \`agent\`.`,
    }));
}
