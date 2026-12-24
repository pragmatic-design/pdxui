// CSS-based transition choreography for enter/exit/move animations.
// Applies CSS classes during lifecycle, removed after transitionend.
//
// Built-in animations: fade-in, fade-out, slide-left/right/up/down,
// scale-in, scale-out, collapse.
//
// Class lifecycle:
//   Enter: .pdx-enter-from → .pdx-enter-active → (transitionend) → remove classes
//   Exit:  .pdx-exit-from → .pdx-exit-active → (transitionend) → remove node

import type { TransitionOptions } from './helpers';
import { placePartNode } from './part-nodes';

// ─── Public API ────────────────────────────────────────────────────

/**
 * Apply enter transition to a node. Adds CSS classes, waits for transition, removes classes.
 * Returns a Promise that resolves when the transition completes.
 */
export function enter(node: Node, animation?: string): Promise<void> {
    return animation ? enterRow(node, animation) : Promise.resolve();
}

/**
 * Apply exit transition to a node. Adds CSS classes, waits for transition, then removes the node.
 * Returns a Promise that resolves when the node is removed.
 */
export function exit(node: Node, animation?: string): Promise<void> {
    if (!animation || !(node instanceof HTMLElement)) {
        node.parentNode?.removeChild(node);
        return Promise.resolve();
    }

    const el = node;
    const cls = animation;

    // Initial state
    el.classList.add(`pdx-${cls}`, 'pdx-exit-from');
    void el.offsetHeight;

    // Transition to exit-active
    el.classList.remove('pdx-exit-from');
    el.classList.add('pdx-exit-active');

    return onTransitionEnd(el).then(() => {
        el.parentNode?.removeChild(el);
    });
}

/**
 * The enter of one list row (#207). `delay` is its `@stagger` share, written as the row's
 * `transition-delay` and cleared when it has entered; the timeout that ends a row with no CSS
 * transition waits for it too. With `after`, the row is put in its from-state at once and starts
 * entering only when `after` settles: `@mode('out-in')`, where the leaving rows go first.
 */
export function enterRow(node: Node, animation: string, delay = 0, after?: Promise<unknown>): Promise<void> {
    if (!(node instanceof HTMLElement)) return Promise.resolve();
    const el = node;
    el.classList.add(`pdx-${animation}`, 'pdx-enter-from');
    if (delay > 0) el.style.transitionDelay = `${delay}ms`;
    const start = (): Promise<void> => {
        void el.offsetHeight;
        el.classList.remove('pdx-enter-from');
        el.classList.add('pdx-enter-active');
        return onTransitionEnd(el, 1000 + delay).then(() => {
            el.classList.remove(`pdx-${animation}`, 'pdx-enter-active');
            if (delay > 0) el.style.transitionDelay = '';
        });
    };
    return after ? after.then(start, start) : start();
}

// ─── Transition-aware DOM helpers for when()/each() ────────────────

/**
 * Insert nodes with optional enter transition and stagger delay.
 * Stagger adds incremental transitionDelay per item for cascading animations.
 */
export function insertWithTransition(
    parent: Node,
    nodes: Node[],
    before: Node | null,
    options?: TransitionOptions
): void {
    const stagger = options?.stagger ?? 0;
    for (let i = 0; i < nodes.length; i++) {
        placePartNode(parent, nodes[i], before);
        if (options?.enter) void enterRow(nodes[i], options.enter, stagger * i);
    }
}

/**
 * Remove nodes with optional exit transition.
 * Returns a Promise that resolves when all exits complete.
 */
export function removeWithTransition(
    nodes: Node[],
    options?: TransitionOptions
): Promise<void> {
    if (!options?.exit) {
        for (const n of nodes) n.parentNode?.removeChild(n);
        return Promise.resolve();
    }

    return Promise.all(
        nodes.map(n => exit(n, options.exit))
    ).then(() => {});
}

// ─── Internal ──────────────────────────────────────────────────────

/** CSS creates a separate transition for each property. Wait for all finite
 * effects on this element, including cancellation, without waiting on children. */
function onTransitionEnd(el: HTMLElement, timeout = 1000): Promise<void> {
    // Some DOMs implement Element.getAnimations without CSS transitions.
    // In those DOMs an empty result cannot tell us whether CSS is still active.
    if (typeof CSSTransition !== 'undefined' && typeof el.getAnimations === 'function') {
        const motion = el.getAnimations().filter(a =>
            ('transitionProperty' in a || 'animationName' in a) && a.playState !== 'paused'
            && a.effect?.getComputedTiming().endTime !== Infinity);
        if (!motion.length) return Promise.resolve();
        // A long-running decoration, or an animation paused after this
        // snapshot, must not keep an exiting node alive indefinitely.
        return new Promise<void>(resolve => {
            const timer = setTimeout(resolve, timeout);
            void Promise.allSettled(motion.map(a => a.finished)).then(() => {
                clearTimeout(timer);
                resolve();
            });
        });
    }
    // Older DOM implementations expose only events.
    return new Promise(resolve => {
        const done = () => {
            clearTimeout(timer);
            el.removeEventListener('transitionend', onEnd);
            resolve();
        };

        const onEnd = (e: TransitionEvent) => {
            // Only handle transitions on this element (not children)
            if (e.target === el) done();
        };

        el.addEventListener('transitionend', onEnd);

        // Fallback: resolve after timeout even if no transition fires
        // (e.g., element has no CSS transition defined)
        const timer = setTimeout(done, timeout);
    });
}

// ─── Built-in Animation CSS ────────────────────────────────────────
// These CSS rules should be included in the application's stylesheet
// or injected automatically. Here's the reference CSS:
//
// .pdx-fade-in.pdx-enter-from  { opacity: 0; }
// .pdx-fade-in.pdx-enter-active { transition: opacity 200ms ease; }
//
// .pdx-fade-out.pdx-exit-from  { opacity: 1; }
// .pdx-fade-out.pdx-exit-active { opacity: 0; transition: opacity 200ms ease; }
//
// .pdx-slide-right.pdx-enter-from  { transform: translateX(100%); }
// .pdx-slide-right.pdx-enter-active { transition: transform 300ms ease; }
// .pdx-slide-right.pdx-exit-from   { transform: translateX(0); }
// .pdx-slide-right.pdx-exit-active  { transform: translateX(100%); transition: transform 300ms ease; }
//
// (etc. for slide-left, slide-up, slide-down, scale-in, scale-out, collapse)

/** Inject built-in transition CSS into the document (once). SSR-safe. */
let injected = false;

/**
 * Inject the stylesheet the built-in transitions need (fade, slide, scale, collapse), once.
 *
 * Idempotent and SSR-safe: repeated calls do nothing and it is a no-op without a `document`. Call it
 * only if you use the transition class names WITHOUT `@pdxui/design`, which already ships them —
 * otherwise you get the same rules twice.
 */
export function injectTransitionCSS(): void {
    if (injected || typeof document === 'undefined') return;
    injected = true;

    const style = document.createElement('style');
    style.textContent = `
/* ─── Fade ─── */
.pdx-fade-in.pdx-enter-from { opacity: 0; }
.pdx-fade-in.pdx-enter-active { transition: opacity 200ms ease; }
.pdx-fade-out.pdx-exit-from { }
.pdx-fade-out.pdx-exit-active { opacity: 0; transition: opacity 200ms ease; }

/* ─── Slide Right ─── */
.pdx-slide-right.pdx-enter-from { transform: translateX(100%); }
.pdx-slide-right.pdx-enter-active { transition: transform 300ms ease; }
.pdx-slide-right.pdx-exit-active { transform: translateX(100%); transition: transform 300ms ease; }

/* ─── Slide Left ─── */
.pdx-slide-left.pdx-enter-from { transform: translateX(-100%); }
.pdx-slide-left.pdx-enter-active { transition: transform 300ms ease; }
.pdx-slide-left.pdx-exit-active { transform: translateX(-100%); transition: transform 300ms ease; }

/* ─── Slide Up ─── */
.pdx-slide-up.pdx-enter-from { transform: translateY(-100%); }
.pdx-slide-up.pdx-enter-active { transition: transform 300ms ease; }
.pdx-slide-up.pdx-exit-active { transform: translateY(-100%); transition: transform 300ms ease; }

/* ─── Slide Down ─── */
.pdx-slide-down.pdx-enter-from { transform: translateY(100%); }
.pdx-slide-down.pdx-enter-active { transition: transform 300ms ease; }
.pdx-slide-down.pdx-exit-active { transform: translateY(100%); transition: transform 300ms ease; }

/* ─── Scale ─── */
.pdx-scale-in.pdx-enter-from { transform: scale(0); opacity: 0; }
.pdx-scale-in.pdx-enter-active { transition: transform 200ms ease, opacity 200ms ease; }
.pdx-scale-out.pdx-exit-active { transform: scale(0); opacity: 0; transition: transform 200ms ease, opacity 200ms ease; }

/* ─── Collapse ─── */
.pdx-collapse.pdx-enter-from { max-height: 0; overflow: hidden; opacity: 0; }
.pdx-collapse.pdx-enter-active { max-height: 500px; transition: max-height 300ms ease, opacity 300ms ease; }
.pdx-collapse.pdx-exit-active { max-height: 0; overflow: hidden; opacity: 0; transition: max-height 300ms ease, opacity 300ms ease; }
`;
    document.head.appendChild(style);
}

/**
 * What a conditional block runs its `@transition` and `@mode` with (#1259): given as its transition
 * options' `block`, by the compiler for an `@if` that declares one and by the hand-written `when()`
 * itself, so the conditional in helpers.ts imports none of this module and an app whose blocks declare
 * no transition does not carry it — the pattern #1246 set for lists.
 */
export interface BlockAnimation {
    insert: typeof insertWithTransition;
    remove: typeof removeWithTransition;
}

/** The animation a conditional block with transitions is given. */
export const blockAnimation: BlockAnimation = { insert: insertWithTransition, remove: removeWithTransition };
