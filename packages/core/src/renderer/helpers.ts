// Declarative helpers for html`` inline templates.
// Zero compilation — pure JS functions that return reactive DOM.

import { DEV } from '../utils/env';
import { effect, signal, collectDisposers, onDispose } from '../reactivity/signal';
import { repeat, mountList, type RepeatOptions } from './list';
import { staticRowRenderer } from './list-static';
import type { ListEmpty } from './list-empty';
// `enter`/`exit` for portal(), a hand-written API the compiler does not emit, dropped with it when an
// app does not use it; `blockAnimation` for the hand-written when() alone (#1259).
import { enter, exit, blockAnimation } from './transitions';
import type { ListAnimation, BlockAnimation } from './transitions';
import { placePartNode } from './part-nodes';
import { renderBranch } from './dev-error-box';
import { isDeferring, deferredBlock } from './deferred-block';
import type { Dispose } from '../utils/types';
import { blockDocument } from '../utils/block-document';

/**
 * Collect every node currently between two markers (exclusive). Used for teardown so that
 * nodes appended AFTER the initial render — e.g. rows added by a nested each() — are also
 * removed. A captured snapshot taken at render time would miss them.
 */
export function nodesBetween(start: Node, end: Node): Node[] {
    const out: Node[] = [];
    let n = start.nextSibling;
    while (n && n !== end) { out.push(n); n = n.nextSibling; }
    return out;
}

/** Options for transition choreography. */
export interface TransitionOptions {
    enter?: string;
    exit?: string;
    move?: string;
    /** Delay increment per item (ms) for staggered list animations. */
    stagger?: number;
    /** Transition sequencing: 'simultaneous' (default), 'out-in' (exit before enter), 'in-out'. */
    mode?: 'simultaneous' | 'out-in' | 'in-out';
    /**
     * What a keyed list runs these with (#1246): `listAnimation`. The compiler names it for a `@for`
     * that declares a transition, and the hand-written `repeat()`, `repeatRows()` and `each()` give it
     * themselves, so a list with no transition carries none of transitions.ts. A conditional reads `block`.
     */
    animate?: ListAnimation;
    /**
     * What a conditional block runs these with (#1259): `blockAnimation`. The compiler names it for an
     * `@if` that declares a transition, and the hand-written `when()` gives it itself, so a block with
     * no transition carries none of transitions.ts. A list reads `animate`.
     */
    block?: BlockAnimation;
}

/** Whether `options` ask a block for an animation: an enter, an exit, a move or a mode. */
function hasTransitions(options: TransitionOptions | undefined): boolean {
    return !!options && !!(options.enter || options.exit || options.move || options.mode);
}

/**
 * Conditional rendering. Reactively shows thenFn or elseFn based on condition.
 * Supports enter/exit transitions when TransitionOptions are provided: the hand-written entry, which
 * gives them `blockAnimation` itself (#1259). What the compiler emits for `@if` is `whenBlock`.
 *
 * Usage:
 *   ${when(() => isOpen(), () => html`<span>Open!</span>`)}
 *   ${when(() => isOpen(), () => html`<span>Yes</span>`, () => html`<span>No</span>`,
 *          { enter: 'fade-in', exit: 'fade-out' })}
 */
export function when(
    condition: () => boolean,
    thenFn: () => Node | DocumentFragment,
    elseFn?: (() => Node | DocumentFragment | null) | null,
    options?: TransitionOptions
): DocumentFragment {
    const animated = hasTransitions(options) && !options!.block ? { ...options, block: blockAnimation } : options;
    return whenBlock(condition, thenFn, elseFn, animated);
}

/**
 * Conditional rendering as the compiler emits it for `@if` (#1259): its transitions run with the
 * animation its options name, `block`, which the compiler names for an `@if` that declares one. With
 * none, its branches are placed and removed as they are, and this module brings in no animation code.
 */
export function whenBlock(
    condition: () => boolean,
    thenFn: () => Node | DocumentFragment,
    elseFn?: (() => Node | DocumentFragment | null) | null,
    options?: TransitionOptions
): DocumentFragment {
    // Rendered to a string or hydrating (#160): the call, for the code that writes the block.
    if (isDeferring()) return deferredBlock((v) => v.when(condition, thenFn, elseFn, options));
    const frag = blockDocument().createDocumentFragment();
    const start = blockDocument().createComment('when');
    const end = blockDocument().createComment('/when');
    frag.appendChild(start);
    frag.appendChild(end);
    followWhen(start, end, condition, thenFn, elseFn, options, null);
    return frag;
}

/**
 * Keep the branch `condition` picks between `start` and `end`. `adopted`: the branch already there,
 * hydrated, and what disposes it; null when nothing is rendered yet.
 */
export function followWhen(
    start: Comment,
    end: Comment,
    condition: () => boolean,
    thenFn: () => Node | DocumentFragment,
    elseFn: (() => Node | DocumentFragment | null) | null | undefined,
    options: TransitionOptions | undefined,
    adopted: { show: boolean; dispose: Dispose } | null,
): void {
    // Disposer for the effects created inside the currently-rendered branch.
    // Disposed when the branch actually swaps and on teardown — prevents leaked
    // bindings re-running on detached nodes.
    let childDispose: Dispose | null = adopted?.dispose ?? null;
    // Memoized last-rendered condition. `undefined` = nothing rendered yet.
    let prevShow: boolean | undefined = adopted?.show;
    // A generation token: a .then() of an out-in exit overtaken by a more recent run
    // must neither render stale content nor overwrite the disposer.
    let renderGen = 0;
    // The animation the options name (#1259); with none, the branches are placed and removed as they are.
    const animation = options?.block;
    if (DEV && !animation && hasTransitions(options)) {
        console.warn('[pdx] A conditional block was given transitions and no animation to run them with, so it renders without them: pass block: blockAnimation, or render it with when(), which gives it.');
    }
    const insert = (parent: Node, nodes: Node[]): void => {
        if (animation) animation.insert(parent, nodes, end, options);
        else for (const n of nodes) placePartNode(parent, n, end);
    };
    const remove = (nodes: Node[]): Promise<void> => {
        if (animation) return animation.remove(nodes, options);
        for (const n of nodes) n.parentNode?.removeChild(n);
        return Promise.resolve();
    };

    const render = (parent: Node, show: boolean): void => {
        childDispose?.(); // dispose the branch we're replacing
        childDispose = null;
        // In development, a branch that throws leaves a box in its place (#1996).
        const [content, dispose] = renderBranch(
            () => (show ? thenFn() : (elseFn?.() ?? null)),
            end,
        );
        childDispose = dispose;
        if (content) {
            const nodes = content instanceof DocumentFragment
                ? Array.from(content.childNodes)
                : [content];
            insert(parent, nodes);
        }
    };

    effect(() => {
        // Coerce: `prevShow` uses `undefined` as the "nothing rendered yet" sentinel, so a
        // condition that RETURNS undefined would compare equal to it on the first run and
        // return early — rendering NEITHER branch, silently. Templates yield truthy/falsy
        // values, not strict booleans (`@if (obj.maybeMissing)` is ordinary PDX), so this
        // is reachable from plain authoring, not just from a type violation.
        const show = !!condition();
        // Memoize: an unchanged condition must NOT tear down and rebuild the branch.
        // Rebuilding loses input focus/scroll and, with a nested each(), the effect's
        // returned-cleanup would fire on every notification, thrashing the whole subtree.
        if (show === prevShow) return;
        prevShow = show;

        const gen = ++renderGen;
        const parent = end.parentNode;
        if (!parent) return;

        const mode = options?.mode ?? 'simultaneous';
        // Remove EVERYTHING currently between the markers — not a captured snapshot — so
        // nodes appended later by a nested each()/when() are removed too.
        const oldNodes = nodesBetween(start, end);

        if (oldNodes.length > 0 && mode === 'out-in') {
            // Sequenced: exit old, THEN enter new (only if this run is still the latest).
            childDispose?.(); childDispose = null;
            remove(oldNodes).then(() => {
                if (gen !== renderGen) return; // superseded
                const newParent = end.parentNode;
                if (newParent) render(newParent, show);
            });
            return;
        }

        // Default: simultaneous exit + enter.
        if (oldNodes.length > 0) void remove(oldNodes);
        render(parent, show);
    });

    // Final teardown: dispose the current branch when the enclosing scope is removed.
    // No per-re-run cleanup — that would fight the memoization above.
    onDispose(() => { renderGen++; childDispose?.(); childDispose = null; });
}

/**
 * Keyed list rendering with string key support.
 * Thin wrapper over repeat() with friendlier API.
 *
 * Usage:
 *   ${each(() => items(), 'id', (item) => html`<div>${item.name}</div>`)}
 *   ${each(() => items(), (item) => item.id, (item) => html`<div>${item.name}</div>`)}
 */
export function each<T>(
    items: () => T[],
    key: string | ((item: T, index: number) => unknown),
    renderFn: (item: T, index: number) => Node,
    options?: TransitionOptions
): DocumentFragment {
    const keyFn = typeof key === 'string'
        ? (item: T) => (item as Record<string, unknown>)[key]
        : key;
    return repeat(items, keyFn, renderFn, options ? { transitions: options } : undefined);
}

/**
 * {@link each}, as a destructured `@for` — `@for (rows as { id, label }; track id)` — compiles to:
 * a large append renders in slices, as a plain `@for`'s `eachRow` does (#242, #398). A hand-written
 * `each()` keeps the single pass, because its caller may read the DOM right after the write.
 */
export function eachDestructured<T>(
    items: () => T[],
    key: string | ((item: T, index: number) => unknown),
    renderFn: (item: T, index: number) => Node,
    options?: TransitionOptions,
    empty?: ListEmpty
): DocumentFragment {
    const keyFn = typeof key === 'string'
        ? (item: T) => (item as Record<string, unknown>)[key]
        : key;
    // mountList, not repeat(): what the compiler emits names its list animation itself (#1246).
    return mountList(items, keyFn, { mode: 'value', render: renderFn }, { transitions: options, slices: true, empty });
}

/** The list options of a compiled `@for`: its transitions and its `@empty` (#1233), when it has them. */
function forOptions(transitions: TransitionOptions | undefined, empty: ListEmpty | undefined): RepeatOptions | undefined {
    return transitions || empty ? { transitions, empty } : undefined;
}

/**
 * Keyed list whose rows see their CURRENT item — what `@for` compiles to.
 *
 * Like {@link each}, but `renderFn` receives getters: `item()` and `index()`. A row reused for the
 * same key keeps its DOM node, and its getters move to the new object and position, so an immutable
 * update (`rows.map(r => r.id === id ? { ...r, done: true } : r)`) reaches the row's bindings. With
 * `each()` the row's closures keep the object it was created with. Read the getters
 * inside a binding (`${() => item().name}`) — a read while the row is built is a snapshot.
 */
export function eachRow<T>(
    items: () => T[],
    key: string | ((item: T, index: number) => unknown),
    renderFn: (item: () => T, index: () => number) => Node,
    options?: TransitionOptions,
    empty?: ListEmpty
): DocumentFragment {
    const keyFn = typeof key === 'string'
        ? (item: T) => (item as Record<string, unknown>)[key]
        : key;
    // mountList, not repeatRows(): what the compiler emits names its list animation itself (#1246).
    return mountList(items, keyFn, { mode: 'getters', render: renderFn }, forOptions(options, empty));
}

/**
 * {@link eachRow} with static rows (#1233) and value rows (#1237): what `@for` compiles to when the row
 * reads its item as a value — never its index, no two-way binding. Each row's getter answers the item
 * it holds, with no item signal. A value row keeps its effects: a kept key whose item is replaced has
 * the new item written to the row and those effects run again on it, its nodes kept. A static row, its
 * bindings written once, or a row with a block inside, is built again in its place instead.
 */
export function eachStatic<T>(
    items: () => T[],
    key: string | ((item: T, index: number) => unknown),
    renderFn: (item: () => T, index: () => number) => Node,
    options?: TransitionOptions,
    empty?: ListEmpty
): DocumentFragment {
    const keyFn = typeof key === 'string'
        ? (item: T) => (item as Record<string, unknown>)[key]
        : key;
    return mountList(items, keyFn, staticRowRenderer(renderFn), forOptions(options, empty));
}

/**
 * Switch/case rendering. Reactively renders the matching case.
 * Use `_` key as default/fallback case.
 *
 * Usage:
 *   ${match(() => status(), {
 *       active: () => html`<span class="green">Active</span>`,
 *       inactive: () => html`<span class="red">Inactive</span>`,
 *       _: () => html`<span>Unknown</span>`,
 *   })}
 */
export function match<T extends string | number>(
    value: () => T,
    cases: Record<string, () => Node | DocumentFragment> & { _?: () => Node | DocumentFragment }
): DocumentFragment {
    // Rendered to a string or hydrating (#160): the call, for the code that writes the block.
    if (isDeferring()) return deferredBlock((v) => v.match(value, cases));
    const frag = blockDocument().createDocumentFragment();
    const start = blockDocument().createComment('match');
    const end = blockDocument().createComment('/match');
    frag.appendChild(start);
    frag.appendChild(end);
    followMatch(start, end, value, cases, null);
    return frag;
}

/** Keep the case `value()` picks between the markers; `adopted`: the one already there, hydrated. */
export function followMatch<T extends string | number>(
    start: Comment,
    end: Comment,
    value: () => T,
    cases: Record<string, () => Node | DocumentFragment>,
    adopted: { key: string; dispose: Dispose } | null,
): void {
    let childDispose: Dispose | null = adopted?.dispose ?? null;
    // Memoized last-rendered case key. `undefined` = nothing rendered yet.
    let prevKey: string | undefined = adopted?.key;

    effect(() => {
        const key = String(value());
        // Memoize: same case → keep the branch alive. Its internal bindings update
        // on their own; rebuilding would lose focus/scroll and thrash nested lists.
        if (key === prevKey) return;
        prevKey = key;

        const parent = end.parentNode;
        if (!parent) return;

        // Dispose the previous case, then remove EVERYTHING between the markers (live, not a
        // snapshot) so nested-list nodes go too, and removeChild never hits an already-detached
        // node → no NotFoundError.
        childDispose?.(); childDispose = null;
        for (const n of nodesBetween(start, end)) parent.removeChild(n);

        // Render matching case (or default)
        const caseFn = caseFor(cases, key);
        if (caseFn) {
            // In development, a case that throws leaves a box in its place (#1996).
            const [content, dispose] = renderBranch(caseFn, end);
            childDispose = dispose;
            const nodes = content instanceof DocumentFragment
                ? Array.from(content.childNodes)
                : [content];
            for (const n of nodes) placePartNode(parent, n, end);
        }
    });

    // Final teardown: dispose the current case when the enclosing scope is removed.
    onDispose(() => { childDispose?.(); childDispose = null; });
}

/**
 * The case `match()` renders for `key`: its own, or the `_` default. An own property only (#927): a
 * key such as 'toString' or 'constructor' would otherwise find Object.prototype's method, and call it
 * as a case.
 */
export function caseFor(cases: Record<string, () => Node | DocumentFragment>, key: string): (() => Node | DocumentFragment) | undefined {
    return (Object.hasOwn(cases, key) ? cases[key] : undefined) ?? cases._;
}

/**
 * Show/hide without removing from DOM. Toggles display:none.
 * Unlike when(), preserves element state (scroll, canvas, form values).
 *
 * Usage:
 *   ${show(() => isVisible(), html`<div class="panel">...</div>`)}
 */
export function show(
    condition: () => boolean,
    content: Node | DocumentFragment
): DocumentFragment {
    // Rendered to a string or hydrating (#160): the call, for the code that writes the block.
    if (isDeferring()) return deferredBlock((v) => v.show(condition, content));
    const frag = blockDocument().createDocumentFragment();
    const nodes = content instanceof DocumentFragment
        ? Array.from(content.childNodes)
        : [content];

    for (const n of nodes) frag.appendChild(n);

    // A root TEXT node cannot take display:none: hidden, it is swapped for a comment that keeps its
    // place, and swapped back when shown (#265). It holds no state, so detaching it is safe; an
    // element keeps its node and takes display:none, so its state, focus and component survive.
    const placeholders = new Map<Text, Comment>();
    for (const n of nodes) if (n instanceof Text) placeholders.set(n, n.ownerDocument.createComment('show'));
    showNodes(nodes, condition, placeholders);
    return frag;
}

/** Keep `nodes` shown or hidden as `condition` says: an element by its display, a text by its placeholder. */
export function showNodes(nodes: readonly Node[], condition: () => boolean, placeholders: Map<Text, Comment>): void {
    effect(() => {
        const visible = condition();
        for (const n of nodes) {
            if (n instanceof HTMLElement) {
                n.style.display = visible ? '' : 'none';
            } else if (n instanceof Text) {
                const placeholder = placeholders.get(n)!;
                if (visible) { if (placeholder.parentNode) placeholder.replaceWith(n); }
                else if (n.parentNode) n.replaceWith(placeholder);
            }
        }
    });
}

/**
 * Render content into a different DOM location (teleport).
 * Keeps reactivity and component context intact.
 *
 * Usage:
 *   ${portal(() => html`<div class="modal">...</div>`, 'body')}
 *   ${portal(() => html`<div class="tooltip">...</div>`, '#tooltip-root')}
 */
export interface PortalOptions {
    /** CSS animation class for enter transition (e.g. 'fade-in'). */
    enter?: string;
    /** CSS animation class for exit transition (e.g. 'fade-out'). */
    exit?: string;
}

/**
 * Render content into a different part of the document, while it stays owned by the component that
 * declared it.
 *
 * For anything that must escape an ancestor's `overflow: hidden`, `transform` or stacking context —
 * a dropdown inside a scrolling panel, a modal inside a card. The content is created here, so its
 * effects are disposed with this subtree even though the nodes live elsewhere; that ownership is the
 * reason to use this rather than `document.body.appendChild`.
 *
 * `enter`/`exit` name CSS classes for the transitions.
 */
export function portal(
    contentFn: () => Node | DocumentFragment,
    target: string | Element,
    options?: PortalOptions,
): DocumentFragment {
    // Rendered to a string or hydrating (#160): the call, for the code that writes the block.
    if (isDeferring()) return deferredBlock((v) => v.portal(contentFn, target, options));
    const frag = blockDocument().createDocumentFragment();
    const marker = blockDocument().createComment('portal');
    frag.appendChild(marker);

    // The target may appear AFTER the mount (an async route/layout): without a retry
    // the effect would exit without tracking anything and never try again.
    const _retry = signal(0);
    let tries = 0;

    effect(() => {
        _retry();
        const targetEl = typeof target === 'string'
            ? document.querySelector(target)
            : target;
        if (!targetEl) {
            if (typeof target === 'string' && tries < 60) {
                tries++;
                requestAnimationFrame(() => _retry.set(v => v + 1));
            } else {
                if (DEV) console.warn(`[pdx] portal: target "${String(target)}" not found`);
            }
            return;
        }
        tries = 0;

        // An ownership scope: the effects created by the content are disposed
        // on re-run and on teardown — without it, they would run forever on detached nodes.
        const [content, dispose] = collectDisposers(() => contentFn());
        const nodes = content instanceof DocumentFragment
            ? Array.from(content.childNodes)
            : [content];
        for (const n of nodes) targetEl.appendChild(n);

        // The enter/exit of transitions.ts have a timeout fallback: without a real
        // CSS transition the node is removed and cleaned up all the same.
        if (options?.enter) {
            for (const n of nodes) enter(n, options.enter);
        }

        return () => {
            dispose();
            if (options?.exit) {
                for (const n of nodes) exit(n, options.exit!);
            } else {
                for (const n of nodes) n.parentNode?.removeChild(n);
            }
        };
    });

    return frag;
}

// dynamic() is now in renderer/dynamic.ts with enhanced features.
// Re-export for backward compatibility.
export { dynamic } from './dynamic';
export type { DynamicOptions } from './dynamic';

/**
 * Value transformation chain. Applies transforms left-to-right.
 *
 * Usage:
 *   ${pipe(item.price, currency, compact)}
 *   :text=${() => pipe(name(), uppercase, truncate(20))}
 */
// Variadic transform chain: each transform's input is the prior's output, so a
// precise type would need heavy overloads — `any` is the pragmatic transform type.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function pipe<T>(value: T, ...transforms: ((v: any) => any)[]): unknown {
    return transforms.reduce((v, fn) => fn(v), value as unknown);
}
