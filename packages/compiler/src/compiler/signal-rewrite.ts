// Signal declaration helpers — emit the const __name = signal(…) / computed(…) declarations
// and the auto-return object. The mutation/read rewriting is the AST rewriter's, rewriteAst in
// signal-rewrite-ast.ts: setup bodies and $derived expressions alike go through it.

import ts from 'typescript';
import type { SignalDecl } from './script-analyzer';
import { skipNonCode } from './tokenizer';
import { rewriteAst, type WarningSink } from './signal-rewrite-ast';
import { jsQuote } from './js-literal';
import { parseTsExpression } from './parse-ts';

/**
 * Is this fragment, as a whole, an arrow function? The question `$derived(…)` has to answer before
 * deciding whether to wrap the expression in `() =>`.
 *
 * It is asked of the parser because no pattern can answer it: an arrow may appear anywhere inside
 * an expression that is not one. Unparseable input answers false — the caller then wraps, which is
 * the harmless direction (a wrapped non-expression fails loudly at compile time; an unwrapped one
 * fails at runtime, far from here).
 */
function isArrowFunction(expr: string): boolean {
    const sf = parseTsExpression(expr);
    const statement = sf.statements[0];
    if (!statement || !ts.isExpressionStatement(statement)) return false;
    const inner = ts.isParenthesizedExpression(statement.expression)
        ? statement.expression.expression
        : statement.expression;
    return ts.isArrowFunction(inner);
}

/**
 * Rewrite bare prop reads in an initializer expression to `ctx.prop.peek()`.
 * String/comment/template-aware, and skips object keys (identifier followed by `:`
 * that is not `::`) so `{ label: label }` only rewrites the VALUE, and string
 * contents like `'label: x'` are left untouched (compiler rule #10).
 */
export function rewritePropPeeks(expr: string, propNames: Set<string>): string {
    if (propNames.size === 0) return expr;
    let result = '';
    let pos = 0;
    while (pos < expr.length) {
        const skip = skipNonCode(expr, pos);
        if (skip !== null && skip > pos) {
            result += expr.slice(pos, skip);
            pos = skip;
            continue;
        }
        const ch = expr[pos];
        if (/[A-Za-z_$]/.test(ch)) {
            const start = pos;
            while (pos < expr.length && /[\w$]/.test(expr[pos])) pos++;
            const id = expr.slice(start, pos);
            const prevChar = start > 0 ? expr[start - 1] : '';
            // Object key: identifier followed by a single `:` (not `::`).
            const after = expr.slice(pos).match(/^\s*:/);
            const isObjectKey = !!after && expr[pos + after[0].length] !== ':';
            // A `.peek()` the script wrote on the prop is the signal's own, as elsewhere in the script
            // (#676): peeked again it was `ctx.start.peek().peek()`, asked of the value, and threw
            // (#1419). Match: `.peek` then `(`, whitespace allowed around the dot
            const peeksItself = /^\s*\.\s*peek\s*\(/.test(expr.slice(pos));
            if (propNames.has(id) && prevChar !== '.' && !isObjectKey) {
                result += peeksItself ? `ctx.${id}` : `ctx.${id}.peek()`;
            } else {
                result += id;
            }
            continue;
        }
        result += ch;
        pos++;
    }
    return result;
}

/**
 * A `$signal` or `$store` initialiser, its reads taken at setup time: a prop is `ctx.name.peek()`, and
 * a `$signal` is `__name.peek()` (#682). Left as written, a signal read named a variable the module
 * does not have — it lives as `__name` — and setup threw. The signals go through the AST rewrite, in
 * parentheses so an object literal is an expression: a parameter of the same name inside stays the
 * parameter.
 */
export function rewriteInitialiser(expr: string, propNames: Set<string>, signalNames: Set<string>, filename: string, derivedNames: Set<string> = new Set()): string {
    const withProps = rewritePropPeeks(expr, propNames);
    if (!signalNames.size && !derivedNames.size) return withProps;
    return rewriteAst(`(${withProps})`, signalNames, derivedNames, filename, undefined, undefined, true).slice(1, -1);
}

/**
 * The file's name without its folders or `.pdx`, as a signal's debug name begins. Split on both
 * separators: a Windows path split on `/` alone stayed whole, and its `\u` of `packages\ui` written into
 * the name's string made a module that does not parse (#675). The effects' names already did this.
 */
function debugBaseName(filename: string): string {
    return filename.replace(/\.pdx$/, '').split(/[\\/]/).pop() ?? '';
}

/**
 * Generate signal declaration code.
 * let count = $signal(0) → const __count = signal(0, { name: 'file:count' });
 */
export function generateSignalDeclarations(signals: SignalDecl[], filename: string, propNames: Set<string>, production = false, signalNames: Set<string> = new Set(), derivedNames: Set<string> = new Set()): string {
    return signals.map(s => {
        // A prop, $derived or $signal the initial expression reads is read with .peek(), its value at setup.
        // `$signal()` starts at undefined. Left empty, the debug name after it became
        // `signal(, { name })`, a module that does not parse (#186).
        const initExpr = s.initialExpr.trim() === '' ? 'undefined' : rewriteInitialiser(s.initialExpr, propNames, signalNames, filename, derivedNames);
        // Production: strip debug name for smaller output
        if (production) {
            return `    const __${s.name} = signal(${initExpr});`;
        }
        return `    const __${s.name} = signal(${initExpr}, { name: ${jsQuote(`${debugBaseName(filename)}:${s.name}`)} });`;
    }).join('\n');
}


/**
 * Generate derived (computed) declarations.
 * const doubled = $derived(count * 2) → const doubled = computed(() => __count() * 2);
 *
 * Signals are rewritten with __ prefix: count → __count()
 * Other deriveds are called without prefix: userData → userData()
 */
export function generateDerivedDeclarations(
    deriveds: { name: string; expr: string }[],
    signalNames: Set<string>,
    derivedNames?: Set<string>,
    filename = '',
    production = false,
    /** Where a PDX_REWRITE_FALLBACK goes: without it the finding reached only the console (#202). */
    sink?: WarningSink,
    /** The names that hold a function: a call of one is read, then called (#1451, `rewriteAst`). */
    functionNames?: ReadonlySet<string>,
): string {
    // The same debug name a `$signal` gets, for the same reason: without it a computed is an
    // anonymous function in every reading `__pdx_debug` gives, so «what does this depend on» and
    // «who is subscribed to that» answer with lists of `(anonymous)`. Stripped in production, like
    // the signals'.
    const baseName = debugBaseName(filename);
    const debugArg = (name: string): string =>
        production || !baseName ? '' : `, { name: ${jsQuote(`${baseName}:${name}`)} }`;
    return deriveds.map(d => {
        // Route derived reads through the TS-AST rewriter (same path as the setup body):
        // signals → __name(), other callables (deriveds + props) → name(). The AST natively
        // handles spread (`[...items]`), spaceless ternaries (`cond ? on: off`), generics,
        // strings and comments — a regex mishandles all of these.
        // Wrap in parens so the fragment parses as an EXPRESSION (a bare `{ a: x }` would
        // otherwise parse as a block); strip the wrapper back off afterwards.
        const callables = new Set(derivedNames ?? []);
        callables.delete(d.name); // a derived never reads itself
        const wrapped = rewriteAst(`(${d.expr})`, signalNames, callables, '__derived.ts', undefined, sink, false, undefined, undefined, functionNames);
        const expr = wrapped.startsWith('(') && wrapped.endsWith(')')
            ? wrapped.slice(1, -1)
            : d.expr;
        const trimmedExpr = expr.trimStart();

        // If expr is already an arrow function, pass it directly to computed()
        // $derived(() => count * 2) → computed(() => __count() * 2), NOT computed(() => () => ...)
        //
        // Asked of the AST, not of a pattern. `/^\(.*\)\s*=>/` answers yes for anything that
        // merely CONTAINS an arrow after a parenthesis: `.*` is greedy and crosses nested
        // structure, so `(docs ?? []).filter((d) => d.k)` matches from its first `(` to the `)`
        // after `d`, and the whole expression would go to computed() naked. `computed(value)` instead
        // of `computed(() => value)` throws `fn is not a function` on the first read, from inside
        // recompute, with a stack that names the reader and not this line.
        if (isArrowFunction(trimmedExpr)) {
            return `    const ${d.name} = computed(${expr}${debugArg(d.name)});`;
        }

        // Wrap object literals in parens: computed(() => ({...})) not computed(() => {...})
        const looksLikeObject = trimmedExpr.startsWith('{') &&
            /^\{\s*\w+\s*:/.test(trimmedExpr);
        const wrappedExpr = looksLikeObject ? `(${expr})` : expr;
        return `    const ${d.name} = computed(() => ${wrappedExpr}${debugArg(d.name)});`;
    }).join('\n');
}

/**
 * Generate the auto-return object from exports list.
 */
export function generateAutoReturn(exports: { name: string; kind: string }[]): string {
    if (exports.length === 0) return '';
    const entries = exports.map(e => {
        if (e.kind === 'signal') return `${e.name}: __${e.name}`;
        return e.name;
    });
    return `    return { ${entries.join(', ')} };`;
}
