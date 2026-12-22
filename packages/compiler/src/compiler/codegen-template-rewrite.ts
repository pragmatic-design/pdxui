// What a template's attributes compile to, for the inline render path: event handlers, a two-way
// accessor and the `dynamic(…)` call of a `<component :is>`. The html`` rewrite this file was named for
// is gone (#526), and the alpha scoped slot outlet's `renderSlot(…)` call with it (#492).

import type { CompileContext } from './compile-context';
import ts from 'typescript';
import { parseTs } from './parse-ts';
import { scopeBindings, collectBlockBindings, isReadPosition } from './signal-rewrite-ast';
import { prefixCtx, callSignals, bindingNames, withPlainLocals } from './codegen-prefix';
import { splitAtDepthZero } from './tokenizer';
import { jsQuote } from './js-literal';

// ─── Event handler building ──────────────────────────────────────
//
// PDX aims to match (or beat) the event ergonomics of Vue/Svelte/Solid. An @event value can be:
//   • a function reference        @click="inc"            → ctx.inc            (the event is the 1st arg)
//   • a method call               @click="save(item)"     → () => ctx.save(ctx.item)
//   • an inline signal mutation   @click="count++"        → () => ctx.count.set(v => v + 1)
//                                 @click="open = !open"   → () => ctx.open.set(!ctx.open())
//   • an arrow / lambda           @input="e => name = e.target.value"
//   • multiple statements         @click="count++; touched = true"
//   • the raw event via $event    @click="select($event.detail)"   (Vue-style)
// Modifiers (.prevent/.stop/.once/.self/.capture/.passive + key filters) are handled at runtime.

// A plain reference: identifier or member access, no operators/calls → passed as a function ref.
const BARE_REF = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/;
// An arrow function: `(a, b) => …`, `e => …`, `() => …`, each optionally `async` (#675: without it an
// async handler was taken for a statement and wrapped, so it returned a function nobody called).
// Groups: [1]=`async ` or nothing [2]=params (with/without parens) [3]=body
// One level of nested parentheses in the params is supported (a default with a call).
// The body starts at a non-space, so it cannot share the spaces before it with `\s*` (#461, CodeQL
// js/polynomial-redos): every caller trims, so the captures are the ones `\s*([\s\S]+)` gave.
const ARROW = /^(async\s+)?(\((?:[^()]|\([^()]*\))*\)|[A-Za-z_$][\w$]*)\s*=>\s*(\S[\s\S]*)$/;
// count++ / ++count / count-- / --count
const INC_DEC = /^(?:(\+\+|--)\s*([A-Za-z_$][\w$]*)|([A-Za-z_$][\w$]*)\s*(\+\+|--))$/;
// count = x | count += x | count -= x | count *= x | count /= x | count %= x  (= not ==)
// | count ||= x | count &&= x | count ??= x.  Groups: [1]=name [2]=operator [3]=right side,
// from its first non-space, as ARROW's body.
const ASSIGN = /^([A-Za-z_$][\w$]*)\s*(=(?!=)|\+=|-=|\*\*=|\*=|\/=|%=|\|\|=|&&=|\?\?=)\s*(\S[\s\S]*)$/;

/**
 * Build the JS for an @event handler value (see the table above). Falls into one of:
 *  reference · arrow (pass-through) · single mutation · single expression · multi-statement block.
 * Without this, `@click="count++"` would compile to `safeHandler(ctx.count++)` — evaluated once
 * at bind time, clobbering the signal; arrows would be double-wrapped; `$event` unavailable.
 *
 * Every handler runs inside `batch()` (#114, the owner's decision): writes outside it flush one by
 * one, so a handler writing three signals ran an effect reading them three times, twice on a state
 * half written. Core's `batchHandler` does it, once per module import rather than spelled out at
 * every handler, keeping the call's `this` and its return value — `safeHandler` reads the promise
 * an async handler returns to route its rejection. Both render paths call this builder; the caller
 * imports `batchHandler`.
 */
export function buildEventHandler(expr: string, ctx: CompileContext): string {
    return `batchHandler(${unbatchedHandler(expr, ctx)})`;
}

/**
 * A template's handler as one call to core's `eventHandler` (#1207): `batchHandler` and `safeHandler`
 * in one, naming the component and `event`. The caller imports `eventHandler`.
 *
 * With `scopeNames`, a @for row's handler, declared once for every row (#375): the same handler,
 * taking after the event the scope the row stores with it — the names in scope where it is written,
 * as one value when there is one and as an array when there are more. Core's `delegate` passes it.
 */
export function templateEventHandler(expr: string, ctx: CompileContext, event: string, scopeNames?: string[]): string {
    const fn = scopeNames === undefined ? unbatchedHandler(expr, ctx)
        : `(__e,${scopeNames.length === 1 ? scopeNames[0] : `[${scopeNames.join(',')}]`})=>(${unbatchedHandler(expr, ctx)})(__e)`;
    return `eventHandler(${fn}, ctx.el, ${jsQuote(event)})`;
}

/** The handler itself, before `buildEventHandler` puts it inside `batch()`. */
function unbatchedHandler(expr: string, ctx: CompileContext): string {
    const e = expr.trim();

    // 0. No handler: `@click.stop` is there for its modifiers, and does nothing else. Written as
    //    `() => ` it was a module that did not parse.
    if (e === '') return '() => {}';

    // 1. Bare reference → function reference (the event is passed as the first argument).
    if (BARE_REF.test(e)) return prefixCtx(e, ctx);

    // 2. Arrow / lambda → keep the function; rewrite its body (params stay local).
    const arrow = rewriteArrow(e, ctx);
    if (arrow !== null) return arrow;

    // 3. Inline statement(s). One statement → tight arrow; many → block. The event is `$event`.
    const stmts = splitAtDepthZero(e, ';').map(s => s.trim()).filter(Boolean);
    if (stmts.length > 1 || /^(?:if|for|switch|while|let|const|var|try|return|function)\b/.test(e)) {
        return `($event) => { ${rewriteStatements(e, ctx)} }`;
    }
    const single = stmts[0] ?? e;
    const body = rewriteStatement(single, ctx);
    // Expose $event only when referenced, so simple handlers stay as `() => …`.
    return /\$event\b/.test(single) ? `($event) => ${body}` : `() => ${body}`;
}

/**
 * The general two-way form, `::x="{ get: () => …, set: (v) => … }"` (#126), with each function
 * rewritten as a handler's: reads of a signal are calls, an assignment in `set` writes the signal
 * (`cents = …` → `ctx.cents.setRaw(…)`). Null when `expr` is not an object with `get` and `set`.
 */
export function rewriteTwoWayAccessor(expr: string, ctx: CompileContext): string | null {
    const e = expr.trim();
    if (!e.startsWith('{') || !e.endsWith('}')) return null;
    const fields = new Map<string, string>();
    for (const entry of splitAtDepthZero(e.slice(1, -1), ',').map(s => s.trim()).filter(Boolean)) {
        // Match: `get: <value>` / `set: <value>`. Groups: [1]=key [2]=value
        const m = /^(get|set)\s*:\s*(\S[\s\S]*)$/.exec(entry);
        if (!m) return null;
        fields.set(m[1], m[2]);
    }
    const get = fields.get('get');
    const set = fields.get('set');
    if (get === undefined || set === undefined) return null;
    const fn = (value: string): string => rewriteArrow(value, ctx) ?? callSignals(prefixCtx(value, ctx), ctx);
    return `{ get: ${fn(get)}, set: ${fn(set)} }`;
}

/**
 * An arrow function written in a handler, with its body rewritten as handler statements (its
 * parameters stay local), or null when `expr` is not one. Used for a handler that IS an arrow and
 * for an arrow a handler assigns to a `$signal` (`onSave = () => count++`, #187).
 */
function rewriteArrow(expr: string, ctx: CompileContext): string | null {
    const arrow = ARROW.exec(expr);
    if (!arrow) return null;
    const [, asyncKeyword, params, body] = arrow;
    const names = bindingNames(params.replace(/^\(|\)$/g, ''));
    const block = body.trimStart().startsWith('{');
    const inner = block ? body.trim().slice(1, -1) : body;
    const rewritten = rewriteStatements(inner, ctx, names);
    return `${asyncKeyword ? 'async ' : ''}${params} => ${block ? `{ ${rewritten} }` : rewritten}`;
}

/** A statement block can contain local declarations and nested control flow. */
function rewriteStatements(code: string, ctx: CompileContext, extraLocals: string[] = []): string {
    return withPlainLocals(extraLocals, ctx, () => {
        if (/\b(?:if|for|switch|while|let|const|var|try|return|function)\b/.test(code)) return rewriteBlock(code, ctx);
        return splitAtDepthZero(code, ';').map(s => s.trim()).filter(Boolean)
            .map(s => rewriteStatement(s, ctx)).join('; ');
    });
}

function invalidTarget(name: string, ctx: CompileContext): boolean {
    if (!ctx.nonSignalNames?.has(name) || ctx.scopeVars.has(name)) return false;
    ctx.warnings.push({
        code: 'PDX_HANDLER_TARGET', severity: 'error',
        message: `Cannot write '${name}' in this handler because it is not a writable signal.`,
        hint: 'Use a $signal for mutable state or call a function declared in the script.',
    });
    return true;
}

/** Preserve JavaScript statement structure, including shadowing, evaluation order and
 * the value of an assignment used as an expression. Only replace the identifier. */
function rewriteBlock(code: string, ctx: CompileContext): string {
    const tree = parseTs(code);
    const edits: { start: number; end: number; text: string }[] = [];
    function visit(node: ts.Node, local: Set<string>): void {
        const bindings = scopeBindings(node);
        if (bindings?.length) local = new Set([...local, ...bindings]);
        if (ts.isIdentifier(node) && !local.has(node.text)) {
            const parent = node.parent;
            const name = node.text;
            const write = (ts.isBinaryExpression(parent) && parent.left === node
                && parent.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && parent.operatorToken.kind <= ts.SyntaxKind.LastAssignment)
                || ((ts.isPostfixUnaryExpression(parent) || ts.isPrefixUnaryExpression(parent))
                    && (parent.operator === ts.SyntaxKind.PlusPlusToken || parent.operator === ts.SyntaxKind.MinusMinusToken));
            const shorthand = ts.isShorthandPropertyAssignment(parent) && parent.name === node;
            const call = ts.isCallExpression(parent) && parent.expression === node;
            let text = name;
            if (write && !ctx.scopeVars.has(name)) {
                if (!invalidTarget(name, ctx)) text = `({get value(){return ctx.${name}()},set value(v){ctx.${name}.setRaw(v)}}).value`;
            } else if (isReadPosition(node) || shorthand || call) {
                const ref = prefixCtx(name, ctx);
                const read = call && !ctx.stateSignalNames?.has(name) ? ref : callSignals(ref, ctx);
                text = shorthand && read !== name ? `${name}: ${read}` : read;
            }
            if (text !== name) edits.push({ start: node.getStart(tree), end: node.end, text });
        }
        ts.forEachChild(node, child => visit(child, local));
    }
    visit(tree, new Set(collectBlockBindings(tree.statements)));
    for (const edit of edits.reverse()) code = code.slice(0, edit.start) + edit.text + code.slice(edit.end);
    return code;
}

/** One statement: a bare-identifier signal mutation → `ctx.x.set(...)`, else a prefixed expression. */
function rewriteStatement(stmt: string, ctx: CompileContext): string {
    // A callback in an options object has its own parameter scope. A method
    // name there is a key, not a component reference to prefix with ctx.
    if (stmt.includes('{') && (stmt.includes('=>') || /\)\s*\{/.test(stmt))) return rewriteBlock(stmt, ctx);
    return signalMutation(stmt, ctx) ?? callSignals(prefixCtx(stmt, ctx), ctx);
}

/**
 * Rewrite a bare-identifier mutation, or null if not a mutation. An update (`++`, `--`, `+=` …)
 * keeps the updater form, `ctx.name.set(v => …)`; an assignment (`=`, `||=`, `&&=`, `??=`) stores
 * its value as it is, `ctx.name.setRaw(…)`, so a function is kept rather than called as an updater
 * (#187). An arrow on the right side has its body rewritten like a handler's.
 */
function signalMutation(expr: string, ctx: CompileContext): string | null {
    let m = INC_DEC.exec(expr);
    if (m) {
        const name = m[2] || m[3];
        if (ctx.scopeVars.has(name)) return expr;
        if (invalidTarget(name, ctx)) return 'undefined';
        const delta = (m[1] || m[4]) === '++' ? '+ 1' : '- 1';
        return `ctx.${name}.set(v => v ${delta})`;
    }
    m = ASSIGN.exec(expr);
    if (m) {
        const [, name, op, rawRhs] = m;
        if (ctx.scopeVars.has(name)) return rewriteBlock(expr, ctx);
        if (invalidTarget(name, ctx)) return 'undefined';
        const raw = rawRhs.trim();
        const rhs = rewriteArrow(raw, ctx) ?? callSignals(prefixCtx(raw, ctx), ctx);
        if (op === '=') return `ctx.${name}.setRaw(${rhs})`;
        const logical = LOGICAL[op];
        if (logical) return `(ctx.${name}() ${logical} ctx.${name}.setRaw(${rhs}))`;
        let param = 'v';
        while (ctx.scopeVars.has(param) || rhs.includes(param)) param = '_' + param;
        return `ctx.${name}.set(${param} => ${param} ${op.slice(0, -1)} (${rhs}))`;
    }
    return null;
}

/** The logical assignment operators, by the short-circuit operator each stands for. */
const LOGICAL: Record<string, string> = { '||=': '||', '&&=': '&&', '??=': '??' };

// ─── Dynamic Component ───────────────────────────────────────────

/**
 * The `dynamic(…)` call a `<component :is="expr" …>` tag stands for, or null without `:is`. Shared by
 * both render paths, so the inline one makes the same component with the same keep-alive cache (#200).
 */
export function dynamicComponentCall(tag: string, ctx: CompileContext): string | null {
    // Consume a whole attribute (including its quoted value) before inspecting the next.
    const attrs = [...tag.matchAll(/\s+(@[\w-]+\s*\([^)]*\)|[^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)];
    const value = (attr: RegExpMatchArray) => attr[2] ?? attr[3] ?? attr[4];
    const is = attrs.find(attr => attr[1] === ':is');
    if (!is || value(is) == null) return null;
    const tagCode = callSignals(prefixCtx(value(is), ctx), ctx);
    const propBindings: string[] = [];
    const options: string[] = [];
    for (const attr of attrs) {
        const name = attr[1];
        if (name === ':is') continue;
        if (/^:[\w-]+$/.test(name) && value(attr) != null) {
            const camelName = name.slice(1).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
            propBindings.push(`${camelName}: ${callSignals(prefixCtx(value(attr), ctx), ctx)}`);
        } else if (name === 'keep-alive' || /^@(?:keepAlive|mode|transition)(?:\s*\(.*\))?$/.test(name)) {
            options.push(name);
        } else {
            ctx.warnings.push({
                code: 'PDX_DYNAMIC_ATTRIBUTE',
                severity: 'warn',
                message: `Unsupported attribute "${name}" on a dynamic component.`,
                hint: 'Use a one-way :prop binding or render a concrete component for listeners and two-way bindings.',
            });
        }
    }
    const modifiers = options.join(' ');

    const propsArg = propBindings.length > 0
        ? `() => ({ ${propBindings.join(', ')} })`
        : 'null';

    // Extract options: @keepAlive, @transition, @mode
    const optionParts: string[] = [];

    if (options.some(name => name === 'keep-alive' || name.startsWith('@keepAlive'))) {
        // `@keepAlive(n)`: at most n views kept, the least recently shown dropped first (#270). Without
        // it the runtime's default, 10. Match: `@keepAlive(…)`. Groups: [1]=what is inside.
        const max = modifiers.match(/@keepAlive\s*\(\s*([^)]*?)\s*\)/);
        if (max && /^[1-9]\d*$/.test(max[1])) {
            optionParts.push(`keepAlive: true, maxAlive: ${max[1]}`);
        } else {
            if (max) {
                ctx.warnings.push({
                    code: 'PDX_KEEPALIVE_MAX',
                    severity: 'error',
                    message: `"${max[0]}": the maximum of kept-alive views is a whole number of at least 1.`,
                    hint: 'Write @keepAlive(3) for three views, or @keepAlive alone for the default of 10.',
                });
            }
            optionParts.push('keepAlive: true');
        }
    }

    const transMatch = modifiers.match(/@transition\s*\(\s*['"]([^'"]+)['"]\s*(?:,\s*['"]([^'"]+)['"])?\s*\)/);
    if (transMatch) {
        optionParts.push(`transition: { enter: ${jsQuote(transMatch[1])}, exit: ${jsQuote(transMatch[2] ?? transMatch[1])} }`);
    }

    const modeMatch = modifiers.match(/@mode\s*\(\s*['"]([^'"]+)['"]\s*\)/);
    if (modeMatch) {
        optionParts.push(`mode: ${jsQuote(modeMatch[1])}`);
    }

    const optionsArg = optionParts.length > 0
        ? `, { ${optionParts.join(', ')} }`
        : '';

    return `dynamic(() => ${tagCode}, ${propsArg}${optionsArg})`;
}

// ─── Helpers ─────────────────────────────────────────────────────

/** Find the closing > of a tag, skipping quoted attribute values. */
export function findTagEnd(str: string, start: number): number {
    let inQuote = false;
    let quoteChar = '';
    let braceDepth = 0;   // inside a ${ ... } interpolation
    for (let i = start + 1; i < str.length; i++) {
        if (inQuote) {
            if (str[i] === quoteChar) inQuote = false;
            continue;
        }
        // Unquoted `${...}` interpolations (e.g. injected form/event bindings like
        // :error=${() => ...}) contain '>' inside arrow functions (`=>`); those must NOT be
        // mistaken for the tag end, otherwise the tag is truncated and later bindings spill
        // out as escaped text. Track brace depth and skip everything inside the interpolation.
        if (braceDepth > 0) {
            if (str[i] === '{') braceDepth++;
            else if (str[i] === '}') braceDepth--;
            continue;
        }
        if (str[i] === '$' && str[i + 1] === '{') { braceDepth++; i++; continue; }
        if (str[i] === '"' || str[i] === "'") { inQuote = true; quoteChar = str[i]; continue; }
        if (str[i] === '>') return i;
    }
    return str.length - 1;
}
