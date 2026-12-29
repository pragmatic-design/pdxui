// Template projection — projects the .pdx template into a TS function `__pdxRender`
// (appended to the virtual file after the script) where every template expression is
// emitted VERBATIM in the right scope (for-of for @for, catch for @catch, and so on).
// It builds a 1:1 SegmentMap over the verbatim text; the scaffolding is not mapped.
// Signals are already typed as their value ($signal<T>:T) → no unwrapping needed.
//
// The names a template introduces are typed, not `any` (#122): a handler's `$event`, the error of
// `@catch` / `@await … @error` (`unknown`), a snippet's parameters. The projection is checked
// `strict`, in a program of its own (#468): forcing `strict` on the script raised 398 errors on the
// showcase that are not errors, so the script stays in the lenient program (./ts-service).

import type { TemplateNode } from '@pdxui/compiler';
import { parseDeferTriggers, projectedButtons } from '@pdxui/compiler';
import { SegmentMap } from './segment-map';
import { buttonAction } from './action-projection';
import { attributeValue, QUOTED_ATTRIBUTE } from './template-attributes';
import { handlerEventType } from './handler-event';

export interface TemplateProjection { code: string; map: SegmentMap; }

/**
 * Resolves the (safe) TS type of a component's prop attribute, or null. Asked with `@name` for an
 * event, it answers the type of that event's `$event` — `CustomEvent<Payload>` — or null when the
 * payload is unknown.
 */
export type ResolveType = (tag: string, attr: string) => string | null;

/**
 * What types a `@snippet name(…)` written in a component (#490): the slot's signature, the component's
 * type parameters, and the props whose type uses one — the values TypeScript infers them from.
 */
export interface SnippetType {
    /** `T extends { id: string }`, as `@generic` declares each. */
    generics: string[];
    /** The props whose type uses a type parameter, `items: T[]`. */
    props: { name: string; type: string }[];
    /** `(item: T, index: number)`, as `@slot` declares it. */
    signature: string;
}

/** The snippet type of slot `name` of component `tag`, or null when it is not known. */
export type ResolveSnippet = (tag: string, name: string) => SnippetType | null;

// Type-check ONLY string-literal values (`'x'` / `"x"`): assigning one to a
// number/boolean prop or to the wrong string enum is a real bug (`:count="'x'"`, for one).
// Boolean/number literals are NOT checked: auto-generated manifests often type as
// `string` props that accept a boolean (attribute reflection) → false positives.
const STRING_LITERAL = /^\s*('[^']*'|"[^"]*")\s*$/;

// Match: a handler that is one arrow function — `e => …`, `(a, b) => …`, `e => { …; … }` — as the
// compiler's ARROW in codegen-template-rewrite.ts reads it. A body with a `;` outside braces is not
// one TypeScript expression, so it stays a block (`e => a(e); b()`). The body starts at a non-space,
// so it shares no spaces with the `\s*` before it (CodeQL js/polynomial-redos, as in the compiler).
const ARROW_HANDLER = /^(?:\((?:[^()]|\([^()]*\))*\)|[A-Za-z_$][\w$]*)\s*=>\s*(?:\{[\s\S]*\}|[^\s;{][^;]*)$/;

interface Range { start: number; end: number; }

/** The <pre>/<code> regions in the content: sample code, NOT to be projected. */
function maskedRanges(content: string): Range[] {
    const out: Range[] = [];
    for (const m of content.matchAll(/<(pre|code)\b[\s\S]*?<\/\1>/gi)) {
        out.push({ start: m.index, end: m.index + m[0].length });
    }
    return out;
}

/** Elements that never have a closing tag. */
const VOID_ELEMENTS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

/**
 * The innermost custom element (a tag with a `-`) still open at `offset` in the template content,
 * with its opening tag as written: the component a `@snippet` written there belongs to. Null when
 * none is.
 */
export function enclosingComponentTag(content: string, offset: number): { name: string; tag: string } | null {
    const open: { name: string; tag: string }[] = [];
    // Match: `<tag …>`, `</tag>`, `<tag … />`.  Groups: [1]=`/` of a closing tag [2]=the name [3]=`/` of a self-closing one
    for (const m of content.slice(0, offset).matchAll(/<(\/?)([a-zA-Z][\w-]*)(?:[^>"']|"[^"]*"|'[^']*')*?(\/?)>/g)) {
        const name = m[2].toLowerCase();
        if (m[1]) {
            const at = open.map(o => o.name).lastIndexOf(name);
            if (at >= 0) open.length = at;
        } else if (!m[3] && !VOID_ELEMENTS.has(name)) {
            open.push({ name, tag: m[0] });
        }
    }
    for (let i = open.length - 1; i >= 0; i--) if (open[i].name.includes('-')) return open[i];
    return null;
}

/** The name a type parameter declares: `T` in `T extends { id: string }`. */
const typeParameterName = (g: string): string => /^\s*([A-Za-z_$][\w$]*)/.exec(g)?.[1] ?? g.trim();

/**
 * @param ast            template AST
 * @param templateContent the content of the <template> block
 * @param templateStart   the offset of templateContent in the .pdx (for the segments)
 * @param genBase         the offset in the virtual file where the projected code starts
 */
export function projectTemplate(
    ast: TemplateNode[], templateContent: string, templateStart: number, genBase: number,
    resolveType?: ResolveType,
    resolveSnippet?: ResolveSnippet,
    imperativeArgument?: (id?: string) => boolean,
): TemplateProjection {
    const map = new SegmentMap();
    const masks = maskedRanges(templateContent);
    const out: string[] = [];
    let gen = genBase;
    let cursor = 0; // walks through the template content, to resolve the offsets in order

    const inMask = (off: number): boolean => masks.some(r => off >= r.start && off < r.end);
    const emit = (s: string): void => { out.push(s); gen += s.length; };

    /** Finds the offset (in content) of `text` starting from the cursor; -1 when it is not there. */
    const find = (text: string): number => {
        if (!text) return -1;
        let i = templateContent.indexOf(text, cursor);
        if (i < 0) i = templateContent.indexOf(text);
        if (i >= 0) cursor = i + text.length;
        return i;
    };

    /** Emits `text` verbatim with its source segment (when found and not masked). */
    const verbatim = (text: string): void => {
        const off = find(text);
        if (off < 0 || inMask(off)) { emit(text); return; } // emit it anyway (scaffolding), but unmapped
        map.add(gen, templateStart + off, text.length);
        emit(text);
    };

    /** Emits an expression as a type-checked statement: `;(EXPR);`. */
    const stmt = (text: string): void => {
        const t = (text ?? '').trim();
        if (!t || t.includes('${')) return; // the raw interpolation antipattern → do not project it
        const off = templateContent.indexOf(t, cursor);
        if (off >= 0 && inMask(off)) { cursor = off + t.length; return; } // inside pre/code → skip
        emit(';(');
        verbatim(t);
        emit(');\n');
    };

    /** Bindings/events from a raw HTML block (the attributes are not in the AST). */
    const htmlAttrs = (htmlContent: string, baseOff: number): void => {
        // Tag-aware: for `:attr` bindings with a LITERAL VALUE on a component whose prop
        // type is known, it checks the type (`:count="'x'"` on a number → an error).
        // Identifiers (loosely-typed signals) are NOT checked → 0 false positives.
        const tagRe = /<([\w-]+)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
        let projected: Set<number> | undefined;
        let tm: RegExpExecArray | null;
        while ((tm = tagRe.exec(htmlContent))) {
            const tag = tm[1];
            const attrsRegion = tm[2];
            const attrsBase = tm.index + 1 + tag.length; // the attribute region's offset in the content
            const action = tag === 'pdx-button' ? buttonAction(attrsRegion) : null;
            for (const bm of attrsRegion.matchAll(QUOTED_ATTRIBUTE)) {
                const name = bm[1], expr = bm[2] ?? bm[3];
                if (!name.startsWith(':') && !name.startsWith('@')) continue;
                if (!expr.trim() || expr.includes('${')) continue; // raw interpolation → skip
                const exprAbs = baseOff + attrsBase + bm.index + bm[0].length - 1 - expr.length;
                if (inMask(exprAbs)) continue;
                cursor = exprAbs;
                const bare = name.replace(/^[:@]+/, '');
                // `::name` on a component's model (#124): the value is checked against the model's
                // type, asked as `::name`. A modifier changes what is written, so it is not checked.
                const modelType = name.startsWith('::') && !bare.includes('.') && resolveType ? resolveType(tag, name) : null;
                const type = name.startsWith(':') && resolveType ? resolveType(tag, bare) : null;
                // Every handler's `$event` is typed (#122, #479; ./handler-event).
                const eventType = handlerEventType(name, tag, resolveType);
                emit(';');
                if (eventType && ARROW_HANDLER.test(expr.trim())) {
                    // A handler that IS an arrow is called with the event (the compiler's ARROW): its
                    // parameter is the event, typed as `$event` is, and not an implicit any (#468).
                    emit(`((__h: ($event: ${eventType}) => unknown) => {})(`);
                    map.add(gen, templateStart + exprAbs, expr.length); emit(expr);
                    emit(');\n');
                } else if (eventType) {
                    // A block body: a handler may be several statements, `save(); count += 2`, which
                    // a parenthesised expression cannot hold (#487). A reference, a call, a lambda and
                    // a mutation are each a statement as well.
                    // Model dispatch as a separate path in the virtual render function.
                    // The IIFE inherits the enclosing @if narrowing. The return keeps
                    // its assignments out of subsequent bindings and other handlers.
                    emit(`if (true as boolean) { (($event: ${eventType}) => { `);
                    map.add(gen, templateStart + exprAbs, expr.length); emit(expr);
                    emit('; })(null!); return; }\n');
                } else if (action?.omitted && !imperativeArgument?.(action.id) && name === ':action') {
                    if ((projected ??= projectedButtons(htmlContent)).has(tm.index)) continue;
                    // A button sends null. Accept actions with no parameter and
                    // optional parameters too. Map the failure to the action itself.
                    emit('((a: { execute: ((arg: null) => unknown) | ((arg: undefined) => unknown) | (() => unknown) } | null | undefined) => a)(');
                    map.add(gen, templateStart + exprAbs, expr.length); emit(expr);
                    emit(');\n');
                } else if (action && (name === ':action-arg' || name === ':actionArg')) {
                    // Reuse the call signature in this scope. Only the original argument is mapped.
                    emit('(' + action.target + ')?.execute(');
                    map.add(gen, templateStart + exprAbs, expr.length); emit(expr);
                    emit(');\n');
                } else if (modelType) {
                    // A value of the model's type, or a form field of it (#128).
                    emit(`__pdxBind<${modelType}>(`);
                    map.add(gen, templateStart + exprAbs, expr.length); emit(expr);
                    emit(');\n');
                } else if (type && type !== 'string' && STRING_LITERAL.test(expr)) {
                    emit(`((__v: ${type}) => __v)(`);
                    map.add(gen, templateStart + exprAbs, expr.length); emit(expr);
                    emit(');\n');
                } else {
                    emit('(');
                    map.add(gen, templateStart + exprAbs, expr.length); emit(expr);
                    emit(');\n');
                }
            }
            // `<pdx-link to="/users/:id" :params="{ id: u.id }">` (#150): checked as the call it makes,
            // `navigate(to, params)`, against the app's routes. Only a literal `to` — `to="…"`, or
            // `:to="'…'"` — is a pattern to check; a computed one is a URL, which nothing types.
            if (tag === 'pdx-link') {
                // Match: `to="/x"` or `:to="'/x'"`. Groups: [1]=a static path [2]=a bound literal path
                const toM = /(?<=\s)(?:to\s*=\s*"([^"]*)"|:to\s*=\s*"\s*'([^']*)'\s*")/.exec(attrsRegion);
                // Match: `:params="expr"`. Groups: [1]=the expression
                const paramsM = /(?<=\s):params\s*=\s*"([^"]*)"/.exec(attrsRegion);
                const path = toM ? (toM[1] ?? toM[2]) : undefined;
                if (toM && path !== undefined && !path.includes('${')) {
                    const pathAbs = baseOff + attrsBase + toM.index + toM[0].indexOf(path, toM[0].indexOf('='));
                    if (!inMask(pathAbs)) {
                        // The literal with the quotes it has in the source — `"` around `to="…"`, `'`
                        // inside `:to="'…'"` — mapped whole: TypeScript reports a wrong path on the
                        // literal, quotes included, and an unmapped quote would drop the error.
                        const quote = toM[1] !== undefined ? '"' : "'";
                        emit(";(null! as typeof import('@pdxui/router').navigate)(");
                        map.add(gen, templateStart + pathAbs - 1, path.length + 2); emit(quote + path + quote);
                        if (paramsM && paramsM[1].trim() && !paramsM[1].includes('${')) {
                            const paramsAbs = baseOff + attrsBase + paramsM.index + paramsM[0].indexOf('"') + 1;
                            emit(', ');
                            map.add(gen, templateStart + paramsAbs, paramsM[1].length); emit(paramsM[1]);
                        }
                        emit(');\n');
                    }
                }
            }
            // `attach:name="value"` (#143): the name is an attachment, `(el, value: () => V) => void |
            // (() => void)`, and the value its V. Match: `attach:name` and its optional value.
            // Groups: [1]=name [2]=value
            const attachRe = /(?<=\s)attach:([A-Za-z_$][\w$]*)(?:\s*=\s*"([^"]*)")?/g;
            let am: RegExpExecArray | null;
            while ((am = attachRe.exec(attrsRegion))) {
                const nameAbs = baseOff + attrsBase + am.index + 'attach:'.length;
                if (inMask(nameAbs)) continue;
                const value = am[2];
                emit(';__pdxAttach(');
                map.add(gen, templateStart + nameAbs, am[1].length); emit(am[1]);
                if (value !== undefined && value.trim() && !value.includes('${')) {
                    const valueAbs = baseOff + attrsBase + am.index + am[0].indexOf('"') + 1;
                    emit(', ');
                    map.add(gen, templateStart + valueAbs, value.length); emit(value);
                }
                emit(');\n');
            }
        }
    };

    const walk = (nodes: TemplateNode[]): void => {
        for (const node of nodes) {
            switch (node.type) {
                case 'html': {
                    let base = templateContent.indexOf(node.content, cursor);
                    if (base < 0) base = templateContent.indexOf(node.content);
                    if (base >= 0) { htmlAttrs(node.content, base); cursor = base + node.content.length; }
                    break;
                }
                case 'interpolation':
                    stmt(node.expr);
                    break;
                case 'if':
                    emit('if ('); verbatim(node.condition.trim()); emit(') {\n');
                    walk(node.body);
                    emit('}\n');
                    if (node.elseBody) { emit('else {\n'); walk(node.elseBody); emit('}\n'); }
                    break;
                case 'show':
                    emit('if ('); verbatim(node.condition.trim()); emit(') {\n'); walk(node.body); emit('}\n');
                    break;
                case 'for': {
                    emit('for (const ');
                    verbatim(node.item.trim());
                    emit(' of ('); verbatim(node.items.trim()); emit(')) {\n');
                    if (node.index) emit(`let ${node.index} = 0;\n`);
                    walk(node.body);
                    emit('}\n');
                    if (node.emptyBody) walk(node.emptyBody);
                    break;
                }
                case 'switch':
                    emit('switch ('); verbatim(node.expr.trim()); emit(') {\n');
                    for (const c of node.cases) { emit('case ' + c.value + ': {\n'); walk(c.body); emit('break; }\n'); }
                    if (node.defaultBody) { emit('default: {\n'); walk(node.defaultBody); emit('}\n'); }
                    emit('}\n');
                    break;
                case 'try':
                    // The options block (#1365): each value checked against its key. Both mapped to the
                    // text the author wrote — TypeScript reports a value of the wrong type on its key.
                    if (node.options?.length) {
                        emit(';__pdxTryOptions({ ');
                        for (const o of node.options) { verbatim(o.key); emit(': '); verbatim(o.expr); emit(', '); }
                        emit('});\n');
                    }
                    emit('try {\n'); walk(node.body); emit('}\n');
                    // `unknown`, as TypeScript types a strict `catch` binding (#122).
                    emit('catch ('); verbatim((node.errorVar || 'err').trim()); emit(': unknown) {\n');
                    // The retry function the boundary passes second: declared so a call to
                    // it in the catch body type-checks instead of reading as an unknown name.
                    emit('const ' + (node.retryVar || 'retry') + ' = (): void => {};\n');
                    walk(node.catchBody ?? []); emit('}\n');
                    break;
                case 'await':
                    // `@await (x as name)` (#145): the body sees the result, typed — `T` for a
                    // `Promise<T>`, `data()` without `undefined` for a source.
                    if (node.as) { emit('{ const ' + node.as + ' = __pdxAwaited('); verbatim(node.condition.trim()); emit(');\n'); walk(node.body); emit('}\n'); }
                    else { emit('if ('); verbatim(node.condition.trim()); emit(') {\n'); walk(node.body); emit('}\n'); }
                    if (node.errorBody) { emit('{ const ' + (node.errorVar || 'err') + ': unknown = 0; const ' + (node.retryVar || 'retry') + ' = (): void => {};\n'); walk(node.errorBody); emit('}\n'); }
                    if (node.loading) walk(node.loading);
                    break;
                case 'let':
                    emit('let '); verbatim(node.name.trim()); emit(' = ('); verbatim(node.expr.trim()); emit(');\n');
                    break;
                case 'defer': {
                    // `when ( … )` is an expression of the script's names, in either phase (#281).
                    const triggers = parseDeferTriggers(node.trigger);
                    for (const e of [...triggers.render.when, ...(triggers.prefetch?.when ?? [])]) { emit('if ('); verbatim(e.trim()); emit(') {}\n'); }
                    if (node.body) walk(node.body);
                    if (node.placeholder) walk(node.placeholder);
                    if (node.loading) walk(node.loading);
                    // `@error (err, retry)`, as `@await`'s: the error is `unknown`, `retry` a function.
                    if (node.error) { emit('{ const ' + (node.errorVar || 'err') + ': unknown = 0; const ' + (node.retryVar || 'retry') + ' = (): void => {};\n'); walk(node.error); emit('}\n'); }
                    break;
                }
                case 'hydrate':
                    // `when ( … )` is an expression of the script's names, as `@defer`'s.
                    for (const e of parseDeferTriggers(node.trigger).render.when) { emit('if ('); verbatim(e.trim()); emit(') {}\n'); }
                    walk(node.body);
                    break;
                case 'require': case 'portal':
                    walk(node.body ?? []);
                    if ('elseBody' in node && node.elseBody) walk(node.elseBody);
                    break;
                case 'render':
                    // `@render row(it, i)` (#489): its arguments are expressions of the template.
                    for (const a of node.args) stmt(a);
                    if (node.fallback) walk(node.fallback);
                    break;
                case 'snippet': {
                    // `@snippet row(u, i) { … }` (#489): its parameters are the values the child
                    // passes. With the child's signature known (#490), the body is the argument of a
                    // call to a function typed by it, generic in the child's type parameters, whose
                    // first argument holds the props that use them as bound on the tag: TypeScript
                    // infers `T` from `:items="users"`, or takes it from `T="User"`, and types the
                    // parameters. Without it they are `any`, left unchecked.
                    const host = node.loc?.offset !== undefined ? enclosingComponentTag(templateContent, node.loc.offset) : null;
                    const typed = host && resolveSnippet ? resolveSnippet(host.name, node.name) : null;
                    if (!host || !typed) {
                        emit('{\n');
                        for (const p of node.params) emit(`let ${p}: any;\n`);
                        walk(node.body);
                        emit('}\n');
                        break;
                    }
                    const params = typed.generics.length > 0 ? `<${typed.generics.join(', ')}>` : '';
                    const propsType = typed.props.map(p => `${p.name}?: ${p.type}`).join('; ');
                    const bound = typed.props.flatMap(p => {
                        const kebab = p.name.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`);
                        const value = attributeValue(host.tag, `:${p.name}`) ?? attributeValue(host.tag, `:${kebab}`);
                        return value !== null && value.trim() && !value.includes('${') ? [`${p.name}: (${value})`] : [];
                    });
                    const explicit = typed.generics.map(g => attributeValue(host.tag, typeParameterName(g)));
                    const typeArgs = explicit.some(t => t !== null) ? `<${explicit.map(t => t ?? 'unknown').join(', ')}>` : '';
                    emit(`;(null! as ${params}(__p: { ${propsType} }, __f: ${typed.signature} => unknown) => void)${typeArgs}(`);
                    emit(`{ ${bound.join(', ')} }, (${node.params.join(', ')}) => {\n`);
                    walk(node.body);
                    emit('});\n');
                    break;
                }
                case 'custom-directive':
                    if (node.expr) stmt(node.expr);
                    if (node.body) walk(node.body);
                    break;
            }
        }
    };

    emit('function __pdxRender() {\n');
    walk(ast);
    emit('}\n');

    return { code: out.join(''), map };
}
