// Lazy loading with composite triggers and permission integration.
// Innovation: viewport | idle(2000) composite triggers + @require permission-aware.

import { signal, effect, collectDisposers, untracked, currentScope, onScopeSuspension, isScopeSuspended } from '../reactivity/signal';
import type { OwnerScope } from '../reactivity/signal';
import { pausableTimeout } from '../reactivity/scope-timer';
import { placePartNode } from './part-nodes';
import { DEV } from '../utils/env';
import { trackUrgentLoad, queuePrefetch, cancelPrefetch } from './load-queue';
import type { DeferCode } from './defer-code';
import { isDeferring, deferredBlock } from './deferred-block';
import { blockDocument } from '../utils/block-document';


const isBrowser = typeof window !== 'undefined';

// ─── Types ─────────────────────────────────────────────────────────

export interface DeferOptions {
    /** The render triggers: 'viewport', 'idle', 'idle(2000)', 'interaction', 'timer(1000)', 'immediate'.
     *  Composite: 'viewport | idle(2000)' (OR — any trigger fires). They render the body, and load its
     *  code if it has not been loaded yet. */
    trigger?: string;
    /** A render trigger too (`when (expr)`): fires the first time it is truthy, and does not un-fire. */
    when?: () => unknown;
    /**
     * The prefetch triggers (`; prefetch …`): they load the code without rendering (#281). With none
     * written, a block that renders on `viewport` has its code asked for when the browser is idle
     * ({@link viewportPrefetch}).
     */
    prefetch?: string;
    /** A prefetch trigger too (`; prefetch when (expr)`). */
    prefetchWhen?: () => unknown;
    /** Permission required before loading. */
    permission?: string;
    /** Placeholder shown before trigger fires. */
    placeholder?: () => Node | DocumentFragment;
    /** Loading state after trigger, before load completes. */
    loading?: () => Node | DocumentFragment;
    /** Error state if the render's load fails; `retry` loads the code again. */
    error?: (err: Error, retry: () => void) => Node | DocumentFragment;
}

// Match: `viewport` among the triggers of a block, alone or combined with `|`. Groups: none
const VIEWPORT_TRIGGER = /(?:^|\|)\s*viewport\s*(?:\||$)/;

/**
 * The prefetch of a block that renders on `viewport` and was given none: at once, which is the
 * prefetch queue's next idle moment (load-queue.ts). What is under the fold is not what the page
 * needs to paint, and it is what a reader who scrolls will want: loaded when the block came into the
 * viewport, the reader met the placeholder and waited for the download there. The viewport still
 * decides when the block is rendered.
 *
 * Not on a connection that asks to save data, or a 2G one, where a speculative download competes
 * with the page being read: as the router's own prefetches (`prefetchAllowed`). The absence of the
 * Network Information API is not a slow connection.
 */
function viewportPrefetch(options: DeferOptions): string | undefined {
    if (options.prefetch !== undefined || options.prefetchWhen || !VIEWPORT_TRIGGER.test(options.trigger ?? '')) return options.prefetch;
    const conn = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (conn && (conn.saveData === true || conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g')) return undefined;
    return 'immediate';
}

/** Each block's key in the prefetch queue: its own, so two blocks never share a queued load. */
let prefetchKeys = 0;

export type DeferState = 'placeholder' | 'triggered' | 'loading' | 'loaded' | 'error';

// ─── defer() ───────────────────────────────────────────────────────

/**
 * Lazy-load content when trigger conditions are met.
 *
 * Usage:
 *   ${defer({
 *     trigger: 'viewport | idle(2000)',
 *     placeholder: () => html`<div class="skeleton">...</div>`,
 *     loading: () => html`<spinner/>`,
 *   }, () => import('./heavy-chart.js'), (mod) => html`<heavy-chart/>`)}
 *
 * Simple usage (no dynamic import):
 *   ${defer({ trigger: 'viewport' },
 *     null,
 *     () => html`<div class="heavy">Loaded!</div>`)}
 */
export function defer(
    options: DeferOptions,
    loadFn: (() => Promise<unknown>) | null,
    renderFn: (module?: unknown) => Node | DocumentFragment
): DocumentFragment {
    // Rendered to a string or hydrating (#160): the call, for the code that writes the block.
    if (isDeferring()) return deferredBlock((v) => v.defer(options, loadFn, renderFn));
    const frag = blockDocument().createDocumentFragment();
    const start = blockDocument().createComment('defer');
    const end = blockDocument().createComment('/defer');
    frag.appendChild(start);
    frag.appendChild(end);
    followDefer(start, end, options, loadFn, renderFn, null);
    return frag;
}

/**
 * What a hydration hands a deferred block the server rendered (#160): the viewport sentinel it wrote,
 * if any, and how to take over the content of the state the block starts in.
 */
export interface DeferAdoption {
    readonly sentinel: HTMLElement | null;
    /** Adopt what `render` makes over the server's content, after the sentinel (hydrate/adopt.ts). */
    adopt(render: () => unknown): void;
}

/**
 * The deferred block between `start` and `end`: its triggers, its load and the content of each state. `adoption`:
 * the server's markup, whose sentinel the viewport trigger takes and whose content the first render
 * takes over instead of rendering. The triggers run first, so a trigger that fires at once has the
 * block in the state the server rendered by then.
 */
export function followDefer(
    start: Comment,
    end: Comment,
    options: DeferOptions,
    loadFn: (() => Promise<unknown>) | null,
    renderFn: (module?: unknown) => Node | DocumentFragment,
    adoption: DeferAdoption | null,
): void {
    let adopting = adoption;
    let sentinelToTake = adoption?.sentinel ?? null;
    const state = signal<DeferState>('placeholder');
    const loadedModule = signal<unknown>(null);
    const loadError = signal<Error | null>(null);
    let sentinel: HTMLElement | null = null;
    let cleanups: (() => void)[] = [];
    // The idle and timer triggers pause with the page that holds the block (#269).
    const scope = currentScope();
    const prefetchKey = `defer:${++prefetchKeys}`;

    // ─── Two phases (#281) ──────────────────────────────────────────
    // The code is loaded once: the prefetch keeps the promise and the render reuses it — at once if the
    // code has arrived, when it does if it is in flight. A load that fails is forgotten, so the next
    // one, the render's or a retry's, calls `loadFn` again; a failed prefetch renders nothing.
    let code: Promise<unknown> | null = null;

    function load(): Promise<unknown> {
        if (!loadFn) return Promise.resolve(undefined);
        if (code) return code;
        // A loader can reject before returning its promise (e.g. resolving
        // a version). Route both failures through the same error branch.
        let pending: Promise<unknown>;
        try {
            pending = loadFn();
        } catch (error) {
            return Promise.reject(error);
        }
        code = pending;
        pending.catch(() => { if (code === pending) code = null; });
        return pending;
    }

    /** The prefetch phase: the code, through the prefetch queue, and nothing rendered. */
    function prefetch() {
        if (!loadFn || code || state.peek() !== 'placeholder') return;
        // Started later, by the queue: by then the render may have loaded it, or failed to — a failed
        // render's load is not tried again behind its back.
        queuePrefetch(prefetchKey, () => (state.peek() === 'placeholder' ? load() : code ?? Promise.resolve()));
    }

    /** The render phase: the body, once its code is there. */
    function doLoad() {
        if (state.peek() !== 'placeholder' && state.peek() !== 'triggered') return;
        state.set('loading');
        cleanupTriggers();

        const arrived = arrivedCode(loadFn);
        if (arrived) {
            // The code has arrived (defer-code.ts): the body renders in this task, as a block with no
            // code to load does, not a flush later in the live page.
            loadedModule.set(arrived.module);
            state.set('loaded');
        } else if (loadFn) {
            // The block is on screen and waiting: it goes ahead of the queue, and queued prefetches
            // hold back until it has loaded.
            trackUrgentLoad(load())
                .then(mod => {
                    loadedModule.set(mod);
                    state.set('loaded');
                })
                .catch(err => {
                    loadError.set(err instanceof Error ? err : new Error(String(err)));
                    state.set('error');
                });
        } else {
            // No async load — render immediately
            state.set('loaded');
        }
    }

    /** `@error`'s retry: the code is loaded again, and the body rendered when it arrives. */
    function retry(error: Error) {
        if (loadError.peek() !== error) return;
        loadError.set(null);
        state.set('placeholder');
        doLoad();
    }

    // What the block has on screen, and who watches it: a viewport trigger watches the start of the
    // block, and every element of the placeholder drawn for it (setupViewportTrigger says why).
    let currentNodes: Node[] = [];
    let extentWatchers: ((el: Element) => void)[] = [];
    const watchExtent = (nodes: Node[]): void => {
        for (const watch of extentWatchers) for (const n of nodes) if (n instanceof Element) watch(n);
    };

    function cleanupTriggers() {
        cancelPrefetch(prefetchKey);
        extentWatchers = [];
        for (const c of cleanups) c();
        cleanups = [];
        if (sentinel?.parentNode) sentinel.parentNode.removeChild(sentinel);
        sentinel = null;
    }

    // Set up triggers after mount
    effect(() => {
        const parent = end.parentNode;
        if (!parent || state() !== 'placeholder') return;

        // The prefetch triggers first: an `immediate` render must not leave a prefetch armed after it.
        const arm = (triggers: string | undefined, when: (() => unknown) | undefined, fire: () => void): void => {
            for (const trigger of (triggers ?? '').split('|').map(t => t.trim()).filter(Boolean)) {
                // A sentinel the server wrote is the viewport trigger's, once.
                const taken = trigger === 'viewport' ? sentinelToTake : null;
                if (taken) sentinelToTake = null;
                const cleanup = activateTrigger(trigger, parent, end, scope, fire, taken, (watch) => {
                    extentWatchers.push(watch);
                    // A placeholder already drawn when the trigger is armed.
                    for (const n of currentNodes) if (n instanceof Element) watch(n);
                });
                if (cleanup) cleanups.push(cleanup);
            }
            if (when) cleanups.push(activateWhen(when, fire));
        };
        arm(viewportPrefetch(options), options.prefetchWhen, prefetch);
        arm(options.trigger, options.when, () => {
            state.set('triggered');
            doLoad();
        });

        return cleanupTriggers;
    });

    // Render based on state
    effect(() => {
        const s = state();
        const parent = end.parentNode;
        if (!parent) return;

        for (const n of currentNodes) n.parentNode?.removeChild(n);
        currentNodes = [];

        // Hydrating: the first render takes over the content the server wrote for this state.
        if (adopting) {
            const a = adopting;
            adopting = null;
            return untracked(() => adoptState(s, a, parent));
        }

        // Built and placed UNTRACKED: this effect follows the block's state and nothing else. Tracked,
        // every signal the body read while it was built — and every one a component it mounted read in
        // its setup — rebuilt the whole body when it changed, and a form in it lost what had been typed
        // (#450). The body's own bindings are effects of their own, and keep reacting.
        return untracked(() => renderState(s, parent));
    });

    /** What state `s` renders. */
    function stateContent(s: DeferState): Node | DocumentFragment | null | undefined {
        switch (s) {
            case 'placeholder':
                return options.placeholder?.();
            case 'loading':
                return options.loading?.() ?? options.placeholder?.();
            case 'loaded':
                return renderFn(loadedModule.peek());
            case 'error': {
                const err = loadError.peek();
                return err ? options.error?.(err, () => retry(err)) : null;
            }
        }
        return null;
    }

    /** The content the server wrote for state `s`, taken over in the state's own scope. */
    function adoptState(s: DeferState, a: DeferAdoption, parent: Node): () => void {
        const [, disposeState] = collectDisposers(() => a.adopt(() => stateContent(s) ?? null));
        // The content is after the sentinel the server wrote, or after the block's marker.
        const first = (a.sentinel && a.sentinel.parentNode === parent ? a.sentinel : start).nextSibling;
        for (let n = first; n && n !== end; n = n.nextSibling) currentNodes.push(n);
        if (s === 'placeholder') watchExtent(currentNodes);
        return disposeState;
    }

    /** One state's nodes, built and put before the end marker; returns what disposes them. */
    function renderState(s: DeferState, parent: Node): () => void {
        // Each state renders in its own scope, disposed when the state changes and when the block is
        // removed (#261). A later run — the body once the load has resolved — happens in a flush, where
        // no scope is current: without its own, what the body created belonged to nobody.
        const [content, disposeState] = collectDisposers(() => stateContent(s));

        if (content) {
            const nodes = content instanceof DocumentFragment
                ? Array.from(content.childNodes)
                : [content];
            for (const n of nodes) placePartNode(parent, n, end);
            currentNodes = nodes;
            if (s === 'placeholder') watchExtent(nodes);
        }
        return disposeState;
    }
}

/** `loadFn` as a DeferCode whose code has arrived (defer-code.ts), or null. */
export function arrivedCode(loadFn: (() => Promise<unknown>) | null): DeferCode | null {
    return loadFn && (loadFn as Partial<DeferCode>).arrived ? (loadFn as DeferCode) : null;
}

// ─── Trigger Activation ────────────────────────────────────────────

/**
 * Arm one trigger of a block, before `before` in `parent`: `onTrigger` runs when it fires. Returns what
 * disarms it, or null for one that fired at once. Shared with `@hydrate`'s blocks (hydrate/later.ts).
 */
export function activateTrigger(
    trigger: string,
    parent: Node,
    before: Node,
    scope: OwnerScope | null,
    onTrigger: () => void,
    sentinel: HTMLElement | null = null,
    /** Given, by a viewport trigger, the function that adds an element to what it watches. */
    onExtent?: (watch: (el: Element) => void) => void,
): (() => void) | null {
    if (!isBrowser) return null;

    const timerMatch = trigger.match(/^timer\((\d+)\)$/);
    const idleMatch = trigger.match(/^idle(?:\((\d+)\))?$/);

    if (trigger === 'immediate') {
        onTrigger();
        return null;
    }

    if (trigger === 'viewport') {
        return setupViewportTrigger(parent, before, onTrigger, sentinel, onExtent);
    }

    if (idleMatch) {
        const timeout = idleMatch[1] ? parseInt(idleMatch[1]) : 2000;
        return setupIdleTrigger(timeout, scope, onTrigger);
    }

    // `hover` was the same trigger under another name; the beta removed it (#281, decision 37), and a
    // hand-written `defer()` that still says it gets the unknown-trigger warning below.
    if (trigger === 'interaction') {
        return setupInteractionTrigger(before, onTrigger);
    }

    if (timerMatch) {
        const ms = parseInt(timerMatch[1]);
        return pausableTimeout(scope, onTrigger, ms);
    }

    // Unknown trigger — fire immediately. The safe failure for a hand-written defer() (render rather
    // than never render); a `.pdx` never gets here, the compiler stops it as PDX_DEFER_UNKNOWN_TRIGGER.
    // In development it says so, once per trigger: loading at once is the opposite of what was asked.
    if (DEV && !warnedTriggers.has(trigger)) {
        warnedTriggers.add(trigger);
        console.warn(`[pdx] defer: '${trigger}' is not a trigger, so the block loads at once. The triggers are immediate, viewport, idle, idle(<n>), interaction, timer(<n>), combined with |.`);
    }
    onTrigger();
    return null;
}

/**
 * `when (expr)`: fires the first time the expression is truthy, and does not un-fire — a deferred block
 * is never removed by its trigger. Once fired, the next run reads nothing, and the effect is subscribed
 * to nothing.
 */
export function activateWhen(condition: () => unknown, onTrigger: () => void): () => void {
    let fired = false;
    return effect(() => {
        if (fired) return;
        if (condition()) {
            fired = true;
            untracked(onTrigger);
        }
    });
}

/** The unknown triggers already warned about, so a list of deferred rows warns once. */
const warnedTriggers = new Set<string>();

/**
 * `existing`: the sentinel the server wrote (#160), taken instead of a new one.
 *
 * The sentinel is one point, the start of the block. A block with a placeholder is on screen when any
 * of the placeholder is: a page that arrives below the start of a tall one — a link to an anchor under
 * it, a scroll restored, a field under it scrolled into view — has the placeholder in front of the
 * reader and the point above the margin, and watching the point alone never loaded it. `onExtent` is
 * handed the function that adds an element to what is watched; the block gives it its placeholder.
 */
function setupViewportTrigger(
    parent: Node,
    before: Node,
    onTrigger: () => void,
    existing: HTMLElement | null = null,
    onExtent?: (watch: (el: Element) => void) => void,
): () => void {
    const sentinel = existing ?? document.createElement('span');
    if (!existing) {
        sentinel.style.display = 'block';
        sentinel.style.height = '1px';
        sentinel.style.visibility = 'hidden';
        (parent as Element).insertBefore(sentinel, before);
    }

    const observer = new IntersectionObserver((entries) => {
        if (entries.some(e => e.isIntersecting)) {
            onTrigger();
            observer.disconnect();
        }
    }, { rootMargin: '100px' });

    observer.observe(sentinel);
    let watching = true;
    onExtent?.((el) => { if (watching) observer.observe(el); });

    return () => {
        watching = false;
        observer.disconnect();
        sentinel.parentNode?.removeChild(sentinel);
    };
}

function setupIdleTrigger(timeout: number, scope: OwnerScope | null, onTrigger: () => void): () => void {
    const w = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
    };
    // Fallback to a timeout, which pauses with the page like the timer trigger.
    if (!w.requestIdleCallback) return pausableTimeout(scope, onTrigger, timeout);
    const request = w.requestIdleCallback;
    let id: number | undefined;
    const ask = (): void => { id = request(() => { id = undefined; onTrigger(); }, { timeout }); };
    const cancel = (): void => {
        if (id !== undefined) w.cancelIdleCallback?.(id);
        id = undefined;
    };
    // A frozen page is not idle work: the request is dropped, and asked again on resume.
    const removeHook = scope ? onScopeSuspension(scope, cancel, ask) : null;
    if (!isScopeSuspended(scope)) ask();
    return () => { cancel(); removeHook?.(); };
}

/**
 * `hover` / `interaction`: listen on the element the block ends up IN.
 *
 * Takes the end marker, not the parent the caller had: triggers are set up from
 * `end.parentNode`, and at that moment the fragment has not been inserted yet, so the "parent" is
 * the DocumentFragment. A fragment is not an `Element`, so that parent would fall back to
 * `document.body` — and `pointerenter` on the body fires the moment the pointer enters the page. A
 * trigger that means "when the user touches this" would behave like "when the user touches
 * anything": clicking a nav link would fetch the chart of a tab nobody had opened.
 *
 * So the element is resolved LATE, from the marker, once it has been placed. `viewport` solves
 * the same problem with its sentinel; this one cannot, because it has to listen on the real
 * container rather than on a 1px span.
 *
 * Bounded: a block whose fragment is never inserted simply never arms. Retrying forever would be
 * a frame callback per deferred block for the life of the page, and firing on the body is the
 * behaviour being removed.
 */
const INTERACTION_ATTACH_FRAMES = 10;

function setupInteractionTrigger(marker: Node, onTrigger: () => void): () => void {
    let el: Element | null = null;
    let frame: ReturnType<typeof requestAnimationFrame> | null = null;
    let attempts = 0;

    const handler = (): void => { onTrigger(); cleanup(); };
    const cleanup = (): void => {
        if (frame !== null) { cancelAnimationFrame(frame); frame = null; }
        el?.removeEventListener('pointerenter', handler);
        el?.removeEventListener('focusin', handler);
    };

    const attach = (): void => {
        frame = null;
        const host = marker.parentNode;
        if (host instanceof Element) {
            el = host;
            el.addEventListener('pointerenter', handler, { once: true });
            el.addEventListener('focusin', handler, { once: true });
            return;
        }
        if (++attempts <= INTERACTION_ATTACH_FRAMES) frame = requestAnimationFrame(attach);
    };

    attach();
    return cleanup;
}
