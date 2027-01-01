// What the inline render path (./codegen-template-inline) shares with the generator that once built a
// render as an html`` tagged template: the options of a transition, of a virtual list and of an
// `@await`, the loader of a `@defer`, the hoisting of a loop's invariant reads. That generator is gone
// (#526): nothing reached it after the legacy mode (#158).
// All state is passed via CompileContext — no module-level mutable variables.

import type { ForNode, TransitionConfig, AwaitNode } from '../parser/template';
import type { CompileContext } from './compile-context';
import { jsQuote, jsString } from './js-literal';
import { virtualRowTag } from './validate-virtual';

/**
 * The options object of an `eachVirtual` call (#283): the estimate written in `@virtual(n)`, the rows
 * the server writes (`serverRows`, #930), the rows' tag for the spacers, getters for a plain item, and
 * `@empty`.
 */
export function virtualOptions(node: ForNode, getters: boolean, empty: string | null): string {
    const parts = [
        node.virtual?.estimate !== undefined ? `estimate:${node.virtual.estimate}` : '',
        node.virtual?.serverRows !== undefined ? `serverRows:${node.virtual.serverRows}` : '',
        `tag:${jsString(virtualRowTag(node))}`,
        getters ? 'getters:true' : '',
        empty ? `empty:${empty}` : '',
    ].filter(Boolean);
    return `{${parts.join(',')}}`;
}

/**
 * Collect loop-invariant signal reads safe to hoist out of a production each() body.
 * ONLY hoists true signal/computed reads (ctx.count / ctx.count()). EXCLUDES:
 *   - ctx.el (a DOM node, not a signal → computed(()=>ctx.el()) would throw)
 *   - event handlers (referenced inside safeHandler(...) — hoisting would INVOKE them at render)
 * The remaining names are still verified to never appear in a call position other
 * than the signal-read form, so we never hoist a function that gets called.
 *
 * ⚠️ And a name the setup declares as NOT a signal is never hoisted. Inside the loop
 * body a signal passed by reference and a plain constant have the same text — `ctx.picked`,
 * `ctx.kindOptions` — so the text alone cannot tell them apart. Hoisting both as
 * `computed(() => ctx.NAME())`, the build would CALL the constant (`TypeError: e.kindOptions is not
 * a function`) and call a signal object's value where its method was meant (`block().set`), while
 * the dev server — which does not hoist — works. The hoister asks the same question `callSignals`
 * does, through `ctx.nonSignalNames`.
 */
export function extractLoopInvariants(bodyCode: string, loopVar: string, ctx: CompileContext): Set<string> {
    // Names used as event handlers: eventHandler(ctx.NAME, …), safeHandler(ctx.NAME, …) or
    // safeHandler(batchHandler(ctx.NAME), …). Capture the bare-ref form which is the dangerous one
    // (gets invoked when hoisted).
    const handlerNames = new Set<string>();
    // Match: a handler wrapper whose first argument is a bare `ctx.NAME`.  Groups: [1]=NAME
    const handlerRe = /(?:eventHandler|safeHandler)\(\s*(?:batchHandler\(\s*)?ctx\.([\w$]+)\s*[,)]/g;
    let hm: RegExpExecArray | null;
    while ((hm = handlerRe.exec(bodyCode)) !== null) handlerNames.add(hm[1]);
    // Both :ref and a repeated @part write to the signal itself. Passing
    // the hoisted value instead silently loses the element (#262, #988).
    const refRe = /bind(?:Ref|Parts)\([^,]+,\s*ctx\.([\w$]+)/g;
    while ((hm = refRe.exec(bodyCode)) !== null) handlerNames.add(hm[1]);

    // A nested loop already owns its computed. Replacing the read in its initializer
    // would make it read itself. Collect these names once for the whole body.
    const nested = /__li\d*_([\w$]+)/g;
    while ((hm = nested.exec(bodyCode)) !== null) handlerNames.add(hm[1]);

    const reads = new Set<string>();
    const pattern = /ctx\.([\w$]+)/g;
    let m: RegExpExecArray | null;
    while ((m = pattern.exec(bodyCode)) !== null) {
        const name = m[1];
        if (name === loopVar || name === 'emit' || name === 'track' || name === 'el') continue;
        if (ctx.nonSignalNames?.has(name)) continue;
        // A call with arguments is a function. A member such as .set or .peek needs
        // the signal itself. Either use disqualifies even an earlier read of the name.
        const end = pattern.lastIndex;
        if (bodyCode[end] === '.' || (bodyCode[end] === '(' && bodyCode[end + 1] !== ')')) {
            handlerNames.add(name);
            reads.delete(name);
        } else if (!handlerNames.has(name)) reads.add(name);
    }
    return reads;
}

/**
 * `defer`'s second argument, a `loadFn`: the block loads what it renders. Passing `null` would
 * leave the components to the tag scan's STATIC import at the top of the module — which is what
 * decides the chunk, so the payload would not be deferred at all, only the render. And the static
 * import of a tag used only inside a defer is dropped (`injectComponentImports`), so with `null`
 * nothing would import it at all (#44).
 *
 * Emitted for every tag in the body, not only the ones used exclusively here: a component
 * rendered elsewhere too keeps its static import, and `import()` on an already-loaded module
 * resolves from the module cache.
 */
export function deferLoadFn(tags: string[], ctx: CompileContext): string {
    // With each tag, what it needs beside its own module: the controls of a form whose schema is
    // closed, which is imported without them. Once each, a control two forms share.
    const paths = ctx.importPathOf
        ? [...new Set(tags.flatMap(tag => [ctx.importPathOf!(tag), ...(ctx.companionPathsOf?.(tag) ?? [])]).filter((p): p is string => !!p))]
        : [];
    return paths.length > 0
        ? `() => Promise.all([${paths.map(p => `import(${jsQuote(p)})`).join(', ')}])`
        : 'null';
}

/** `@await`'s `{ minMs, maxMs }` as awaitBlock's last argument, or '' when neither is set. */
export function awaitTimingArg(node: AwaitNode): string {
    const opts: string[] = [];
    if (node.minMs) opts.push(`minMs:${node.minMs}`);
    if (node.maxMs) opts.push(`maxMs:${node.maxMs}`);
    return opts.length ? `{${opts.join(',')}}` : '';
}

/**
 * The options a `when` / `each` / `eachRow` call takes for `@transition`, `@stagger`, `@mode` and
 * `@move`, as `, { … }` to append after its last argument, or '' for a block without them (#85). The
 * options also name the animation that runs them, which the caller imports: a list's (`'list'`) core's
 * `listAnimation` (#1246), a conditional block's (`'block'`) `blockAnimation` (#1259).
 */
export function generateTransition(config: TransitionConfig | undefined, kind: 'list' | 'block'): string {
    if (!config) return '';
    const parts: string[] = [];
    if (config.enter) parts.push(`enter: ${jsQuote(config.enter)}`);
    if (config.exit) parts.push(`exit: ${jsQuote(config.exit)}`);
    if (config.stagger) parts.push(`stagger: ${config.stagger}`);
    if (config.mode) parts.push(`mode: ${jsQuote(config.mode)}`);
    // The reconciler reads this to record positions before the mutation and play the FLIP after
    // (renderer/list.ts:172 and :299).
    if (config.move) parts.push(`move: ${jsQuote(config.move)}`);
    parts.push(kind === 'list' ? 'animate: listAnimation' : 'block: blockAnimation');
    return `, { ${parts.join(', ')} }`;
}
