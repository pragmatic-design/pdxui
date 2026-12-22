// Bindings that can never change, written once with no effect (#110).
//
// An effect over a value that cannot change is right, only wasteful: on a list it is one closure and
// one set of dependency bookkeeping per row that never re-runs. Two kinds of binding are constant:
//   - an expression of literals only: `'x'`, `1 + 2`, `true ? 'a' : 'b'`, and of the script's top-level
//     `const`s whose value is itself literals only. A call is never one, even of literals — `$t('key')`
//     reads the locale — and neither is any other name: an imported store reads signals;
//   - inside a `@for`, the loop's `track` expression, alone or with literals (`'kpi-' + k.key`): a row
//     with a different key is a different row, so a row's key is the same while the row exists.
// Everything else keeps its effect.

import ts from 'typescript';
import type { CompileContext } from './compile-context';
import { bindingNames } from './codegen-prefix';
import { maskNonCode } from './tokenizer';
import { parseTs, parseTsExpression } from './parse-ts';

/** The keywords a literal expression may contain as words. */
const LITERAL_NAMES = new Set(['true', 'false', 'null']);

/** Whitespace removed, so `row.id` and `row . id` are the same expression. */
const normalize = (expr: string): string => expr.replace(/\s+/g, '');

/** The names an expression starts a path with — `row` in `row.id`, not `id`. */
function rootNames(expr: string): string[] {
    // Match: an identifier not preceded by `.` (a member name is not a reference). Groups: [1]=name
    return [...expr.matchAll(/(?<![.\w$])([A-Za-z_$][\w$]*)/g)].map(m => m[1]);
}

/**
 * Is `node` made of literals and row keys only: no other name, no call, no assignment? `keys` are the
 * track expressions in scope, whitespace removed; a sub-expression that is exactly one of them counts
 * as a literal, so `'kpi-' + k.key` under `track k.key` is constant.
 */
function literalOnly(node: ts.Node, sf: ts.SourceFile, keys: readonly string[], constant?: (name: string) => boolean): boolean {
    if (constant && ts.isIdentifier(node) && constant(node.getText(sf))) return true;
    if (keys.length > 0 && keys.includes(normalize(node.getText(sf)))) return true;
    const sub = (n: ts.Node): boolean => literalOnly(n, sf, keys, constant);
    switch (node.kind) {
        case ts.SyntaxKind.StringLiteral:
        case ts.SyntaxKind.NumericLiteral:
        case ts.SyntaxKind.BigIntLiteral:
        case ts.SyntaxKind.NoSubstitutionTemplateLiteral:
        case ts.SyntaxKind.TrueKeyword:
        case ts.SyntaxKind.FalseKeyword:
        case ts.SyntaxKind.NullKeyword:
            return true;
        case ts.SyntaxKind.ParenthesizedExpression:
            return sub((node as ts.ParenthesizedExpression).expression);
        case ts.SyntaxKind.PrefixUnaryExpression: {
            const op = (node as ts.PrefixUnaryExpression).operator;
            // ++ and -- write: never a literal expression.
            if (op === ts.SyntaxKind.PlusPlusToken || op === ts.SyntaxKind.MinusMinusToken) return false;
            return sub((node as ts.PrefixUnaryExpression).operand);
        }
        case ts.SyntaxKind.BinaryExpression: {
            const b = node as ts.BinaryExpression;
            const op = b.operatorToken.kind;
            if (op >= ts.SyntaxKind.FirstAssignment && op <= ts.SyntaxKind.LastAssignment) return false;
            return sub(b.left) && sub(b.right);
        }
        case ts.SyntaxKind.ConditionalExpression: {
            const c = node as ts.ConditionalExpression;
            return sub(c.condition) && sub(c.whenTrue) && sub(c.whenFalse);
        }
        default:
            return false;
    }
}

/** Is the template expression `expr` made of literals, and of the row keys `keys`, only? */
export function isLiteralExpression(expr: string, keys: readonly string[] = [], constant?: (name: string) => boolean): boolean {
    const text = expr.trim();
    if (!text) return false;
    // Most bindings name a signal: a name that is neither a literal keyword nor the start of a key
    // settles it without a parse. Strings are blanked first, by the tokenizer's linear scan, so their
    // words are not names. A template literal's `${…}` is blanked with it: the parse below settles it.
    const unquoted = maskNonCode(text);
    const keyRoots = keys.length ? new Set(keys.flatMap(rootNames)) : undefined;
    if (rootNames(unquoted).some(n => !LITERAL_NAMES.has(n) && !keyRoots?.has(n) && !constant?.(n))) return false;
    const sf = parseTsExpression(text);
    const statement = sf.statements[0];
    if (sf.statements.length !== 1 || !statement || !ts.isExpressionStatement(statement)) return false;
    return literalOnly(statement.expression, sf, keys, constant);
}

/**
 * Generate a `@for` body with its track key known as constant. A key of an outer loop whose names
 * the inner loop declares again is dropped for the inner body: there, `row.id` reads the inner row.
 */
export function withRowKey<T>(node: { item: string; index?: string; track: string }, ctx: CompileContext, generate: () => T): T {
    const names = [...bindingNames(node.item), ...(node.index ? [node.index] : [])];
    const outer = ctx.rowKeys.slice();
    const kept = outer.filter(key => !rootNames(key).some(n => names.includes(n)));
    ctx.rowKeys.length = 0;
    ctx.rowKeys.push(...kept);
    if (node.track.trim()) ctx.rowKeys.push(normalize(node.track));
    try {
        return generate();
    } finally {
        ctx.rowKeys.length = 0;
        ctx.rowKeys.push(...outer);
    }
}

/**
 * Generate a static row's body (#1233) with its item known as constant, beside the track key: in a
 * static row the item cannot change — a row whose key keeps a new item is built again — so a binding
 * of the item is written once.
 */
export function withRowValue<T>(item: string, ctx: CompileContext, generate: () => T): T {
    ctx.rowKeys.push(item);
    try {
        return generate();
    } finally {
        ctx.rowKeys.pop();
    }
}

/** The binary operators whose result is a boolean whatever their operands: comparisons, `in`, `instanceof`. */
const BOOLEAN_OPERATORS = new Set([
    ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken,
    ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.LessThanToken, ts.SyntaxKind.LessThanEqualsToken,
    ts.SyntaxKind.GreaterThanToken, ts.SyntaxKind.GreaterThanEqualsToken, ts.SyntaxKind.InKeyword,
    ts.SyntaxKind.InstanceOfKeyword,
]);

/** Is `node` a string literal or a template literal, whose value is a string whatever it holds? */
const isStringSyntax = (node: ts.Node): boolean =>
    ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node);

/**
 * Is the value of `node` certainly a primitive, whatever its names hold (#1270)? A template literal is
 * a string; `+` with a string on either side is one; `!x`, `typeof x` and a comparison are a boolean or
 * a string. A primitive in a top-level `const` is fixed for the instance: the template reads it as a
 * plain property of the setup's object, and nothing it holds can be read reactively. A call, a name or
 * a member may hold anything — a function, a signal's getter, an object read through a store — and
 * makes no such promise.
 */
function certainlyPrimitive(node: ts.Expression): boolean {
    if (isStringSyntax(node)) return true;
    if (ts.isParenthesizedExpression(node)) return certainlyPrimitive(node.expression);
    if (ts.isTypeOfExpression(node)) return true;
    if (ts.isPrefixUnaryExpression(node)) return node.operator === ts.SyntaxKind.ExclamationToken;
    if (ts.isBinaryExpression(node)) {
        const op = node.operatorToken.kind;
        if (BOOLEAN_OPERATORS.has(op)) return true;
        if (op === ts.SyntaxKind.PlusToken) return certainlyString(node.left) || certainlyString(node.right);
    }
    return false;
}

/** Is the value of `node` certainly a string: string syntax, or a `+` with a string on either side? */
function certainlyString(node: ts.Expression): boolean {
    if (isStringSyntax(node)) return true;
    if (ts.isParenthesizedExpression(node)) return certainlyString(node.expression);
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
        return certainlyString(node.left) || certainlyString(node.right);
    }
    return false;
}

/**
 * The names the script declares at its top level with `const`, which the template reads as values that
 * cannot change: a value of literals only — `const MAX = 10;` — or certainly a primitive, whatever it
 * reads — `` const contentId = `${uid}-content`; `` (#1270). A destructuring, a `let` and anything
 * initialised by a call or a bare name are left out.
 */
export function literalConstNames(script: string): Set<string> {
    const names = new Set<string>();
    const sf = parseTs(script);
    for (const statement of sf.statements) {
        if (!ts.isVariableStatement(statement)) continue;
        if (!(statement.declarationList.flags & ts.NodeFlags.Const)) continue;
        for (const d of statement.declarationList.declarations) {
            if (!ts.isIdentifier(d.name) || !d.initializer) continue;
            if (literalOnly(d.initializer, sf, []) || certainlyPrimitive(d.initializer)) names.add(d.name.text);
        }
    }
    return names;
}

/** Can the binding written `expr` in the template never change where it is? */
export function isConstantBinding(expr: string, ctx: CompileContext): boolean {
    // Only look up names this expression reads. Enumerating all script constants for every
    // binding took quadratic time on large generated components.
    return isLiteralExpression(expr, ctx.rowKeys, name => ctx.literalConsts.has(name) && !ctx.scopeVars.has(name));
}
