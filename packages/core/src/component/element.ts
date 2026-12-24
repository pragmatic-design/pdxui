// PdxElement — base class for Pragmatic Web Components.
// Light DOM rendering (no Shadow DOM) so CSS tokens pass through.

import { signal, effect, untracked, drainCleanups, collectScope, suspendScope, resumeScope, runInScope, currentScope, pushErrorOwner, popErrorOwner, getTopErrorHandler } from '../reactivity/signal';
import type { OwnerScope } from '../reactivity/signal';
import type { Signal, Dispose } from '../utils/types';
import type { EffectOptions } from '../reactivity/signal';
import { registerComponent, unregisterComponent, emitDevTools } from '../debug/inspector';
import { trackInstance, untrackInstance } from './define';
import type { SlotProjection } from './slots';
import { componentLabel, componentFile } from './global-error';
import { inMovingRow } from '../renderer/part-nodes';
import { errorBox } from '../renderer/dev-error-box';
import { devInstanceId, devUnmountId, devRecordError } from '../debug/devtools-api';
import { DEV } from '../utils/env';
import type { HydrateOnOptions } from '../renderer/hydrate-on';

/**
 * How a pre-rendered host takes over the markup the build wrote for it (#160, part 4), set by the
 * hydration module when the app hydrates (hydrate/host.ts): an app that does not carries none of it.
 */
export interface HostHydration {
    /**
     * Adopt `render()` over the host's markup. Returns the host's light children — the nodes its parent
     * projected into it — and the slots its render left with their own content, when it did; null when
     * the markup is not the render, the host then holding those children alone, for a mount to project.
     */
    adopt(host: Element, render: () => unknown): { light: Node[]; slots: Element[] } | null;
    /**
     * Whether a pre-rendered host is to wait for a pre-rendered ancestor that has not hydrated yet: the
     * ancestor binds what it passes it, its props first, so the host renders with them. It connects
     * again when the ancestor has mounted (`release`).
     */
    waits(host: HydratingHost): boolean;
    /** `host` has mounted: the pre-rendered hosts that waited for it connect again. */
    release(host: HydratingHost): void;
}

/** A host as hydration sees it: an element that connects, and the triggers it waits for, if any. */
export interface HydratingHost extends Element {
    connectedCallback(): void;
    /** `@hydrate trigger;` (#160, part 4d): a generated host is taken over when one fires. */
    readonly _hydrateLater: HydrateOnOptions | null;
}

let hostHydration: HostHydration | null = null;

/** Install how pre-rendered hosts hydrate (hydrate/host.ts). */
export function installHostHydration(hydration: HostHydration): void {
    hostHydration = hydration;
}

/** Options of `emit()`. */
export interface EmitOptions {
    /** Default false: the event stays on the component. True lets its ancestors see it (#138). */
    bubbles?: boolean;
    /**
     * Default false. True lets a listener `preventDefault()` it, and `emit` then answers false: the
     * component leaves the default to the listener — a nav menu's link, which an app under the
     * router navigates itself.
     */
    cancelable?: boolean;
}

// Importable without a DOM, which is not the same as rendering without one. In Node (a build tool,
// a test, static generation) `HTMLElement` is undefined and `class extends HTMLElement` would throw
// AT IMPORT TIME, making the whole bundle unimportable. Fall back to an empty stub: it is never
// instantiated there, because `define()` registers nothing without a custom element registry, so
// the class definition just needs *a* constructor to extend. tests/node-import.test.ts imports core,
// a compiled component and a library component in plain Node.
const HTMLElementBase: typeof HTMLElement = (typeof HTMLElement !== 'undefined'
    ? HTMLElement
    : (class {} as unknown as typeof HTMLElement));

/**
 * Every <slot> in a rendered template, the root included: what slot projection places the host's
 * children into (slots.ts), and what development reads to say a template renders one with none.
 */
export function slotsIn(content: Node | null): Element[] {
    if (!content) return [];
    const out: Element[] = [];
    if (content instanceof Element && content.localName === 'slot') out.push(content);
    if (content instanceof Element || content instanceof DocumentFragment) {
        out.push(...Array.from(content.querySelectorAll('slot')));
    }
    return out;
}

/**
 * Whether `el` sits under a kept-alive element — a frozen route page. Read in a disconnect: the
 * freeze moves the page into a DocumentFragment whole, so the parent chain is intact there, while an
 * element removed on its own (an `@if`, a row) has no parent left to walk (#268).
 */
function keptAliveAncestor(el: Element): boolean {
    for (let n = el.parentNode; n; n = n.parentNode) {
        if ((n as { _keepAlive?: boolean })._keepAlive === true) return true;
    }
    return false;
}

/** Each component class's observed attributes grouped by canonical name, in declaration order. */
const formsByClass = new WeakMap<object, Map<string, string[]>>();

/** The observed forms of each canonical attribute of `ctor` — `arialabel` → [arialabel, aria-label]. */
function attrForms(ctor: typeof PdxElement): Map<string, string[]> {
    let forms = formsByClass.get(ctor);
    if (!forms) {
        forms = new Map();
        for (const attr of ctor.attrs) {
            const canonical = ctor.attrCanonical?.get(attr) ?? attr;
            const list = forms.get(canonical);
            if (list) list.push(attr); else forms.set(canonical, [attr]);
        }
        formsByClass.set(ctor, forms);
    }
    return forms;
}

/**
 * The value of an observed attribute of `el`: the canonical form (`arialabel`) or one of its aliases
 * (`aria-label`), the alias winning when both are written. An attribute that is not observed is read
 * as written.
 */
export function attrValue(el: PdxElement, canonical: string): string | null {
    const forms = attrForms(el.constructor as typeof PdxElement).get(canonical);
    if (!forms) return el.getAttribute(canonical);
    let value: string | null = null;
    for (const attr of forms) {
        const v = el.getAttribute(attr);
        if (v !== null) value = v;
    }
    return value;
}

/**
 * Call `fn` with the new value whenever the observed attribute `canonical` of `el`, or an alias of
 * it, changes, until the element's next destroying disconnect.
 */
export function watchAttr(el: PdxElement, canonical: string, fn: (raw: string | null) => void): void {
    (el._attrHandlers ??= new Map()).set(canonical, fn);
}

/** Base class for PDX UI Web Components. */
export abstract class PdxElement extends HTMLElementBase {
    /** Override to declare observed attributes that auto-map to signals. */
    static attrs: string[] = [];
    /** Maps an observed attribute (lowercase or kebab) → the signal's canonical key. See component(). */
    static attrCanonical?: Map<string, string>;
    /** The `.pdx` this component was compiled from — development builds only. See component(). */
    static file?: string;
    /**
     * Slot projection (#1246): set for a component whose template renders a <slot> — `defineComponent`
     * with the `projection` feature, and `component()` — which places the host's children there. Null,
     * the children captured at the mount are disposed, as for a template with no slot.
     */
    static slotProjection: SlotProjection | null = null;

    /** Attribute-backed signals, keyed by attribute name. */
    private _attrSignals = new Map<string, Signal<string | null>>();

    /** Effect disposers for cleanup on disconnect. */
    _disposers: Dispose[] = [];

    /** Whether the component has been connected and rendered. */
    private _mounted = false;

    /** The scope its body rendered in: suspended while the component is frozen (#269). */
    private _scope: OwnerScope | null = null;

    /** Keep-alive flag — when true, disconnectedCallback skips cleanup (freeze, not destroy). */
    _keepAlive = false;

    /**
     * Frozen with a kept-alive ancestor (#268): disconnected by the move that froze it, not destroyed.
     * The next connect is a resume, and runs `onShow`.
     */
    _frozenWithAncestor = false;

    /** Set by {@link moveMounted} while a DOM move takes this element out and puts it back. */
    _moving = false;

    /** True once the pdx-route-change listener is attached (bound once per element). */
    private _routeListenerBound = false;

    /** Lifecycle callback queues — populated by composable hooks during setup. */
    _mountCallbacks: (() => void)[] = [];
    _destroyCallbacks: (() => void)[] = [];
    _updatedCallbacks: (() => void)[] = [];
    _errorCallbacks: ((err: unknown) => void)[] = [];
    _showCallbacks: (() => void)[] = [];
    _hideCallbacks: (() => void)[] = [];
    _propsChangeCallbacks: ((changes: { name: string; oldValue: unknown; newValue: unknown }[]) => void)[] = [];
    _beforeLeaveCallbacks: (() => boolean | 'destroy' | Promise<boolean>)[] = [];
    _routeChangeCallbacks: ((params: Record<string, string>) => void)[] = [];

    /** The <slot> elements this component's own template rendered — the only ones it projects into. */
    _ownSlots: Element[] = [];

    /**
     * What a prop does when its observed attribute changes, by canonical attribute name: set in
     * `body()` by {@link watchAttr}, called by `attributeChangedCallback`, dropped by the destroying
     * disconnect. A call, not a signal and an effect per prop: a component with fifteen props made
     * fifteen of each on every mount. A field, not a method: a member is a name no prop may take.
     */
    _attrHandlers: Map<string, (raw: string | null) => void> | null = null;
    /** Original values of attributes edited between destruction and the next mount. */
    _detachedAttrs?: Map<string, string | null>;

    /**
     * Returns the attribute signal for reactive attribute reading, made on first use. Alias
     * attributes (aria-label, say) share the CANONICAL signal (arialabel, say).
     */
    attr(name: string): Signal<string | null> {
        let sig = this._attrSignals.get(name);
        if (!sig) {
            sig = signal<string | null>(attrValue(this, name));
            this._attrSignals.set(name, sig);
        }
        return sig;
    }

    // --- Lifecycle ---

    /** Override in subclass for Shadow DOM support. Default: this (Light DOM). */
    get _renderTarget(): Node { return this; }

    /** The triggers a generated host waits for before it is taken over (#160); none by default. */
    get _hydrateLater(): HydrateOnOptions | null { return null; }

    connectedCallback(): void {
        // Untracked (#1309): a component connected inside someone else's effect — a parent that builds
        // its children in one — must not subscribe that effect to what its setup, render and onMount
        // read. Its own effects track their reads still: this clears the current effect, not the owner
        // scope the mount collects into.
        untracked(() => this._connect());
    }

    /** What connectedCallback does, run untracked by it: the first mount, or the resume from a freeze. */
    private _connect(): void {
        // A connectedCallback can arrive after the element has left the document. The case that
        // happens here: a parent removes its light-DOM children to project them, the removal is a
        // CEReactions operation, and it flushes the child's reaction still queued from the insertion —
        // so the child would mount DETACHED, before its parent's setup, outside the template (and any
        // error boundary) it is about to be projected into. Mounting waits for the real connection,
        // which the projection delivers. happy-dom connects children before parents and
        // never shows this; Chromium does.
        if (!this.isConnected) return;
        if (!this._mounted) {
            if (hostHydration?.waits(this)) return;
            // First mount: render component
            this._mounted = true;
            // Every component host is a boundary a parent's scoped style stops at (#152): the donut
            // scope's limit, `[data-pdx-root] > *`. Set before the render, so the first paint has it.
            this.setAttribute('data-pdx-root', '');
            // The id `__PDX_DEVTOOLS__.tree()` and `inspect()` know this instance by.
            if (DEV) devInstanceId(this);
            // A pre-rendered host (static generation, #160): its children are the build's render of
            // this component, not content to project. Where the app hydrates, the render below takes
            // them over. Otherwise they go, with the mark, and the client render below replaces them
            // in this same task.
            const hydrating = this.hasAttribute('data-pdx-ssr') && hostHydration !== null;
            if (this.hasAttribute('data-pdx-ssr') && !hydrating) {
                this.removeAttribute('data-pdx-ssr');
                while (this.firstChild) this.removeChild(this.firstChild);
            }
            const target = this._renderTarget;
            if (!hydrating) this._captureChildren(target);
            // Effects created while mounting report their errors to the boundary that encloses
            // this element in the DOM — the one whose content this is, which popped its own
            // handler before we connected.
            pushErrorOwner(this);
            // A setup or render that throws inside an error boundary goes to that boundary.
            // An exception leaving connectedCallback is REPORTED by the browser, not
            // rethrown to the code that inserted the element, so the boundary's own try would never
            // see it and its fallback would never render. Resolved while we are still the error owner and
            // still in the DOM; called after, below.
            let failed: { error: unknown; boundary: (err: unknown) => void } | null = null;
            try {
                // Collect the template's binding effects (html``, when/each/match)
                // so they are disposed on disconnect — they are NOT created via
                // this.track(), so without this they would leak on unmount.
                const [rendered, disposeBody, scope] = collectScope(() => {
                    try {
                        if (hydrating) {
                            let attempted = false;
                            const adopted = hostHydration!.adopt(this, () => {
                                attempted = true;
                                return this.body();
                            });
                            if (adopted) {
                                this._lightChildren = adopted.light;
                                return { content: null, slots: adopted.slots };
                            }
                            // A mismatched render has already run setup. Retire its hooks
                            // before a second setup registers the ones that should mount.
                            if (attempted) this._disposeSetup(false);
                            // The build's markup is not this render: the host now holds the children
                            // its parent projected, and mounts as it would have without the build.
                            this._captureChildren(target);
                        }
                        return { content: this.body() };
                    } catch (error) {
                        return { content: null, error, threw: true };
                    }
                });
                if ('threw' in rendered) {
                    // Effects the template created before it threw belong to a render that is not going
                    // on screen.
                    disposeBody();
                    if (DEV) devRecordError(rendered.error, 'render', this.localName, componentFile(this.localName));
                    const boundary = getTopErrorHandler();
                    if (!boundary) {
                        // The browser reports it as a bare `Uncaught Error`, which says nothing about
                        // where: name the component and its file first, then let it go.
                        if (DEV) {
                            console.error(`[pdx] Unhandled error in setup/render of ${componentLabel(this.localName)}:`, rendered.error);
                            // And on the page, where its content would be (#1996).
                            target.appendChild(errorBox(this.ownerDocument, rendered.error, this.localName));
                        }
                        throw rendered.error;
                    }
                    failed = { error: rendered.error, boundary };
                    return;
                }
                const content = rendered.content;
                this._disposers.push(disposeBody);
                this._scope = scope;
                // The slots this template rendered — taken NOW, while the content is detached and
                // no child component has rendered its own <slot> into it. A hydrated render is in place
                // already: its own slots are the ones the adoption left, which received nothing.
                const projection = (this.constructor as typeof PdxElement).slotProjection;
                if (projection) this._ownSlots = rendered.slots ?? projection.find(content);
                else if (DEV && slotsIn(content).length > 0) {
                    console.warn(`[pdx] <${this.localName}> renders a <slot> and its class has no slot projection: its children are not placed in it. Define it with component(), or give defineComponent the projection feature ({ projection: slotProjection }).`);
                }
                if (content) {
                    target.appendChild(content);
                }
                if (projection) {
                    projection.project(this);
                    projection.watch(this);
                } else {
                    this._disposeUnprojected();
                }

                // HMR's registry of live instances, which only a hot update reads (#1246, part 3a).
                if (DEV) trackInstance(this.tagName.toLowerCase(), this);
                if (DEV) registerComponent(this);
                if (DEV) emitDevTools('component:mount', { tag: this.tagName.toLowerCase(), id: DEV ? devInstanceId(this) : undefined });
                this.connected();
                for (const fn of this._mountCallbacks) fn();
            } finally {
                popErrorOwner();
                // After the pop: the boundary renders its fallback now, and effects created there must
                // not take this failed element — about to be removed — as their error owner.
                if (failed) failed.boundary(failed.error);
                // The pre-rendered hosts that waited for this one connect now, mounted or failed.
                hostHydration?.release(this);
            }

            // Listen for route param changes (same page, different params).
            // Bound ONCE per element: without the guard, every destroy→remount cycle
            // would pile up one more listener and the callbacks would run N times.
            if (this._routeChangeCallbacks.length && !this._routeListenerBound) {
                this._routeListenerBound = true;
                this.addEventListener('pdx-route-change', ((e: CustomEvent) => {
                    for (const fn of this._routeChangeCallbacks) fn(e.detail);
                }) as EventListener);
            }
        } else if (this._keepAlive || this._frozenWithAncestor) {
            // Resume from freeze: DOM is intact. Each effect a change came due for while frozen runs
            // once, and the framework's polling and timers start again (#269).
            this._frozenWithAncestor = false;
            if (this._scope) resumeScope(this._scope);
            if (DEV) emitDevTools('component:show', { tag: this.tagName.toLowerCase(), id: DEV ? devInstanceId(this) : undefined });
            for (const fn of this._showCallbacks) fn();
        } else if (this._scope) {
            // Moved out with `_keepAlive` set only for the move — a parent taking its light-DOM children
            // to project them marks them so — and the flag cleared before it came back: the move froze
            // it, and this connect ends that.
            resumeScope(this._scope);
        }
    }

    disconnectedCallback(): void {
        // Taken out to be put straight back (moveMounted): nothing ends, and the connect that follows
        // finds the element still mounted, so it does nothing either.
        if (this._moving || inMovingRow(this)) return;
        // Freeze mode: skip cleanup, just notify onHide — for the kept-alive element itself, and for a
        // component inside one, which the same move disconnected (#268). The kept-alive page is still
        // its ancestor: the move keeps the subtree whole, inside the fragment.
        // Out of the document, too: a component MOVED within a kept-alive page gets this callback
        // once it is already back in the page, and that is no freeze.
        const frozenWithAncestor = !this._keepAlive && this._mounted && !this.isConnected && keptAliveAncestor(this);
        if (this._keepAlive || frozenWithAncestor) {
            if (frozenWithAncestor) this._frozenWithAncestor = true;
            for (const fn of this._hideCallbacks) fn();
            // A frozen page costs no CPU (#269): its effects are parked, its polling and timers paused.
            // After onHide, which may still write the state a resume reads.
            if (this._scope) suspendScope(this._scope);
            if (DEV) emitDevTools('component:hide', { tag: this.tagName.toLowerCase(), id: DEV ? devInstanceId(this) : undefined });
            return;
        }

        // Destroy mode: full cleanup
        try {
            this._disposeSetup(true);
        } finally {
            if (DEV) untrackInstance(this.tagName.toLowerCase(), this);
            if (DEV) unregisterComponent(this);
            if (DEV) emitDevTools('component:unmount', { tag: this.tagName.toLowerCase(), id: devUnmountId(this) });
            this._mounted = false;
            this._restoreLightChildren();
        }
    }

    private _disposeSetup(disconnect: boolean): void {
        this._mountGeneration++;
        try {
            drainCleanups([...this._destroyCallbacks, () => { if (disconnect) this.disconnected(); }, ...this._disposers]);
        } finally {
            this._disposers = [];
            this._attrHandlers = null;
            this._scope = null;
            this._mountCallbacks = [];
            this._destroyCallbacks = [];
            this._updatedCallbacks = [];
            this._errorCallbacks = [];
            this._showCallbacks = [];
            this._hideCallbacks = [];
            this._propsChangeCallbacks = [];
            this._beforeLeaveCallbacks = [];
            this._routeChangeCallbacks = [];
        }
    }

    /**
     * Take the author's children back out of the render, and empty the element: it holds what it was
     * written with again, so the next connect mounts from that.
     *
     * A move by application code — a sortable list, a portal, a wrapper — is a disconnect and a
     * connect. The disconnect destroys the component; were its render left in the element, the
     * connect would take that render for light-DOM children and project it into the new <slot>:
     * pdx-toggle would hold a button inside a button. Children the application removed in the
     * meantime are not brought back.
     */
    private _restoreLightChildren(): void {
        if (this._renderTarget !== this) return;
        const contained = this._lightChildren.filter(n => n !== this && this.contains(n));
        // A consumer's block goes back whole, with what it drew, and so does one that waited (#1957).
        const kept = (this.constructor as typeof PdxElement).slotProjection?.restore?.(this, contained) ?? contained;
        this._lightChildren = [];
        for (const n of kept) n.parentNode?.removeChild(n);
        while (this.firstChild) this.removeChild(this.firstChild);
        for (const n of kept) this.appendChild(n);
    }

    attributeChangedCallback(name: string, _old: string | null, value: string | null): void {
        const ctor = this.constructor as typeof PdxElement;
        const canonical = ctor.attrCanonical?.get(name) ?? name;
        if (this._mountGeneration && !this._mounted && !this._attrHandlers) {
            const changed = this._detachedAttrs ??= new Map();
            if (!changed.has(canonical)) changed.set(canonical, _old);
            if (value === changed.get(canonical)) changed.delete(canonical);
        }
        this._attrHandlers?.get(canonical)?.(value);
        const sig = this._attrSignals.get(canonical);
        if (sig) sig.set(value);
    }

    static get observedAttributes(): string[] {
        return (this as unknown as typeof PdxElement).attrs;
    }

    // --- Protected API ---

    /** Override to return the component's DOM template. Called once on first connect. */
    body(): DocumentFragment | Node | null {
        return null;
    }

    /** Called after first render. Override for post-mount logic. */
    connected(): void {}

    /** Called on disconnect. Override for cleanup. Effects are auto-disposed. */
    disconnected(): void {}

    /**
     * Dispatch a custom event with optional detail payload. It stays on the component unless
     * `bubbles: true` (#138), like Angular's `output()`: bubbling by default, an event named `change`
     * was, on an ancestor, the native `change` of every input inside, and a select's close closed the
     * dialog around it. `composed` follows `bubbles`.
     *
     * Answers what `dispatchEvent` answers: false when the event was `cancelable` and a listener
     * prevented it.
     */
    emit(event: string, detail?: unknown, options?: EmitOptions): boolean {
        const bubbles = options?.bubbles ?? false;
        return this.dispatchEvent(new CustomEvent(event, {
            detail,
            bubbles,
            composed: bubbles,
            cancelable: options?.cancelable ?? false,
        }));
    }

    /** Bumped by every destroying disconnect: a frame scheduled by an earlier mount checks it. */
    private _mountGeneration = 0;

    /**
     * Run `fn` in the next animation frame, only if the mount that scheduled it is still alive.
     *
     * Many components build their DOM in a frame after the first render. A setup destroyed before
     * its frame — a component moved by app code in the task that mounted it — would otherwise still
     * run that frame, and build into the element next to the new mount's build: pdx-list with its
     * rows twice.
     */
    frame(fn: () => void): void {
        const generation = this._mountGeneration;
        requestAnimationFrame(() => {
            if (generation === this._mountGeneration) fn();
        });
    }

    /** Track an effect for auto-disposal on disconnect. */
    protected track(fn: () => void | (() => void), options?: EffectOptions): Dispose {
        // Also after mount (from onMount, a timer, a rAF): the effect is this component's.
        // Outside any scope (onMount, a timer) it joins the component's own, and is frozen with it.
        const scope = currentScope() === null ? this._scope : null;
        pushErrorOwner(this);
        let dispose: Dispose;
        try { dispose = scope ? runInScope(scope, () => effect(fn, options)) : effect(fn, options); } finally { popErrorOwner(); }
        this._disposers.push(dispose);
        return dispose;
    }

    // --- Slot Projection (Light DOM) ---

    /** Children captured before render, for slot projection. */
    _projectedChildren: Node[] = [];

    /**
     * The author's light-DOM children, kept past the projection (which clears `_projectedChildren`):
     * the ones captured at mount and the ones placed into a slot later. A destroying disconnect puts
     * them back as the element's children.
     */
    _lightChildren: Node[] = [];

    /**
     * Take the host's children as the ones to project: kept as its light children, and moved out of
     * the render target, the components among them kept alive through the move.
     */
    private _captureChildren(target: Node): void {
        this._projectedChildren = Array.from(this.childNodes);
        this._lightChildren = this._projectedChildren.slice();
        // Light DOM: remove children for slot projection.
        // Mark ALL descendant PdxElements as keepAlive to prevent their
        // disconnectedCallback from destroying them during the move.
        if (target === this) {
            const descendants = this.querySelectorAll('*');
            for (let i = 0; i < descendants.length; i++) {
                if (descendants[i] instanceof PdxElement) {
                    (descendants[i] as PdxElement)._keepAlive = true;
                }
            }
            while (this.firstChild) this.removeChild(this.firstChild);
            for (let i = 0; i < descendants.length; i++) {
                if (descendants[i] instanceof PdxElement) {
                    (descendants[i] as PdxElement)._keepAlive = false;
                }
            }
        }
    }

    /** The captured children that were NOT projected (a template with no <slot>, or a slot
     *  with no match) were frozen with _keepAlive during the capture: without a dispose
     *  they stay detached subtrees with live effects forever. It destroys the mounted
     *  PdxElements left orphaned and frees the capture list (retention). */
    _disposeUnprojected(): void {
        for (const child of this._projectedChildren) {
            if (!(child instanceof Element)) continue;
            if (child.isConnected) continue; // projected into the DOM → alive
            const nodes: Element[] = [child, ...Array.from(child.querySelectorAll('*'))];
            for (const n of nodes) {
                if (n instanceof PdxElement && (n as unknown as { _mounted?: boolean })._mounted) {
                    n.disconnectedCallback();
                }
            }
        }
        this._projectedChildren = [];
    }

}

/**
 * The children the author put in `host`, captured when it mounts (#1957). Read in a component's setup,
 * they are out of the document: the projection has not placed them yet. A component that keeps part of
 * them out of the page — a tab panel's content until its tab opens — moves the content of a child away
 * there, before the projection, and the components in it do not mount until it puts the content back.
 * The children themselves are projected wherever they are. After the mount, the children projected,
 * with those placed into a slot later. Empty for an element that is not a component.
 */
export function lightChildren(host: Element): readonly Node[] {
    return host instanceof PdxElement ? host._lightChildren : [];
}

/**
 * Run `move` — DOM operations that take `root` (or its subtree) out of the document and put it back,
 * such as wrapping a container or moving children into a viewport — without unmounting the
 * components in it.
 *
 * A move is a disconnect and a connect, and a PdxElement treats a disconnect as its end: it disposes
 * its effects and its state, and the connect sets it up again from its light-DOM children. A plain
 * move renders once; this is the cheap path that skips the teardown and the second
 * setup, so what the user typed, scrolled or opened stays. The components under `root` ignore the
 * disconnect for the length of `move`, and stay as they were. `move` must put the
 * subtree back in the document before it returns.
 */
export function moveMounted(root: Node, move: () => void): void {
    const moving: PdxElement[] = [];
    if (root instanceof PdxElement) moving.push(root);
    if (root instanceof Element || root instanceof DocumentFragment) {
        const all = root.querySelectorAll('*');
        for (let i = 0; i < all.length; i++) {
            if (all[i] instanceof PdxElement) moving.push(all[i] as PdxElement);
        }
    }
    for (const el of moving) el._moving = true;
    try {
        move();
    } finally {
        for (const el of moving) el._moving = false;
    }
}
