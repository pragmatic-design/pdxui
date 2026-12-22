// An event on a generated page before its component is live (#1626). A host the server wrote waits,
// unmounted, until its component's definition runs — a route chunk still loading, a module not
// evaluated yet — and a click there reached no listener: «Open Dialog» clicked at once opened nothing.
//
// Click and submit wait at the window, before the document's capture listeners, so their default runs
// through the handlers the page will have. Typing and focus reach the page immediately. Once the host
// is live, only the new template bindings on the original path need those events.
//
// Left alone:
//   - a host waiting for its own `@hydrate` trigger: its first event takes it over (later.ts), and a
//     hold here would stop that event before it reached the host;
//   - a click on a link: the browser follows it as it would on any page, a generated one included;
//   - an event before the app's script has run: nothing of the app listens yet. The script is not put
//     inline in the page, which a strict CSP would refuse (hydrate-entry.ts).

import { collectPendingBindings, rememberEdit } from './mode';

/** What a person does on a host not live yet, dispatched again once it is. */
const EARLY = ['click', 'submit', 'input', 'change', 'keydown', 'focusin'] as const;
/** Of those, the ones whose default waits for the replay. */
const HELD: ReadonlySet<string> = new Set(['click', 'submit']);
/** Where the server left a host to hydrate. */
const PENDING = '[data-pdx-ssr]';

interface Binding {
    node: Node;
    handler: EventListener;
    options?: AddEventListenerOptions;
}
interface EarlyEvent {
    event: Event;
    boundary: Element | null;
    local?: { bindings: Binding[]; deliver: typeof deliver };
}

// Index only paths with pending edits. Mounting a list should not scan the whole
// queue for each of its listeners. Drop the index as soon as the queue changes.
let paths: WeakMap<Node, EarlyEvent[]> | undefined;
function pendingPaths(): WeakMap<Node, EarlyEvent[]> {
    if (paths) return paths;
    paths = new WeakMap();
    for (const entry of queue) {
        if (!entry.boundary) continue;
        for (let node = entry.event.target as Node | null; node; node = node.parentNode) {
            const list = paths.get(node);
            if (list) list.push(entry);
            else paths.set(node, [entry]);
            if (node === entry.boundary) break;
        }
    }
    return paths;
}

/** An event the page has already seen belongs only to listeners bound since it happened. */
function collect(node: Node, type: string, handler: EventListener, options?: AddEventListenerOptions): EventListener {
    const pending = pendingPaths().get(node);
    if (!pending) return handler;
    let binding: Binding | undefined;
    for (const entry of pending) {
        if (entry.event.type !== type) continue;
        if (!binding) {
            // Share the once flag between queued events and any live event arriving in between.
            let used = false;
            const once = function(this: EventTarget, event: Event) {
                if (used) return;
                used = true;
                node.removeEventListener(type, once, options);
                handler.call(this, event);
            };
            binding = { node, handler: options?.once ? once : handler, options };
        }
        // Keep local dispatch reachable only through the listener registration
        // path. A click-only page can drop both collection and delivery.
        (entry.local ??= { bindings: [], deliver }).bindings.push(binding);
    }
    return binding?.handler ?? handler;
}

/**
 * Use the DOM's capture order, stopPropagation, currentTarget and composedPath without
 * dispatching another public input/key/focus event. Only the bindings collected for
 * this edit listen on the temporary channel. A nested dispatch is a separate event.
 */
function deliver(target: Element, event: Event, bindings: Binding[]): void {
    const channel = 'pdx:replay';
    const copy = copyOf(event, channel);
    let handling = false;
    Object.defineProperty(copy, 'type', { get: () => handling ? event.type : channel });
    const listeners = bindings.map(({ node, handler, options }) => {
        const listener = (e: Event) => {
            if (e !== copy) return;
            handling = true;
            try { handler.call(node, copy); }
            finally { handling = false; }
        };
        node.addEventListener(channel, listener, options);
        return listener;
    });
    try { target.dispatchEvent(copy); }
    finally {
        handling = true;
        bindings.forEach(({ node, options }, i) => node.removeEventListener(channel, listeners[i], options));
    }
}

let queue: EarlyEvent[] = [];
let listening = false;
let waitsForOwnTrigger: (host: Element) => boolean = () => false;

/**
 * A delayed module may already have missed the event that would have activated it. A focus is such an
 * event only for a part whose `trigger` names `interaction` (no other trigger's name holds the word):
 * a router moves the focus to the page it shows, and a page waiting for a timer does not wait for that.
 */
export function hasEarlyInteraction(contains: (target: EventTarget | null) => boolean, trigger?: string): boolean {
    return queue.some(({ event }) => contains(event.target)
        && (event.type !== 'focusin' || (!!trigger?.includes('interaction') && (event.target as Element).contains(document.activeElement))));
}

/**
 * Hear the events on hosts not hydrated yet, from now on. `ownTrigger` says whether a host waits for its
 * own `@hydrate` trigger, whose first event is its to take.
 *
 * The listener stays for the page's life: generated markup put in the page later — a fragment whose
 * component has not arrived yet — has the same window. On a live element it costs one `closest()`.
 */
export function listenBeforeHydration(ownTrigger: (host: Element) => boolean): void {
    waitsForOwnTrigger = ownTrigger;
    if (listening || typeof document === 'undefined') return;
    listening = true;
    for (const type of EARLY) {
        const root = HELD.has(type) ? document.defaultView ?? document : document;
        root.addEventListener(type, onEarly, true);
    }
}

function onEarly(e: Event): void {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const host = target.closest(PENDING);
    if (!host) return;
    let boundary = host;
    for (let h: Element | null = host; h; h = h.parentElement?.closest(PENDING) ?? null) {
        if (waitsForOwnTrigger(h)) return;
        boundary = h;
    }
    if (e.type === 'click' && target.closest('a[href]')) return;
    rememberEdit(e);
    const held = HELD.has(e.type);
    if (held) {
        e.preventDefault();
        e.stopImmediatePropagation();
    }
    // Live ancestors handle typing and focus immediately. Only newly mounted handlers
    // inside the pending subtree should see the replay bubble.
    queue.push({ event: e, boundary: held ? null : boundary });
    if (!held) {
        paths = undefined;
        collectPendingBindings(collect);
    }
}

/**
 * A host has mounted: the events whose element now has no host around it still waiting are dispatched
 * again, in the order they happened. An element the adoption replaced — the markup was not the render —
 * is gone, and so is what happened on it.
 */
export function replayEarlyEvents(): void {
    if (queue.length === 0) return;
    const ready: EarlyEvent[] = [];
    const still: EarlyEvent[] = [];
    for (const entry of queue) {
        const target = entry.event.target as Element;
        if (!target.isConnected) continue;
        (target.closest(PENDING) ? still : ready).push(entry);
    }
    queue = still;
    paths = undefined;
    if (!still.length) collectPendingBindings();
    for (const { event, boundary, local } of ready) {
        const target = event.target as Element;
        if (!target.isConnected) continue;
        if (event.type === 'focusin' && !target.contains(document.activeElement)) continue;
        if (boundary) {
            if (local && boundary.contains(target)) local.deliver(target, event, local.bindings);
        } else if (event.type === 'submit' && target instanceof HTMLFormElement) {
            target.requestSubmit(event instanceof SubmitEvent ? event.submitter : null);
        } else {
            target.dispatchEvent(copyOf(event, event.type));
        }
    }
}

/** An event of the same kind and the same fields as `e`, to dispatch again. */
function copyOf(e: Event, type: string): Event {
    if (e instanceof MouseEvent) return new MouseEvent(type, e);
    if (e instanceof KeyboardEvent) return new KeyboardEvent(type, e);
    if (e instanceof InputEvent) return new InputEvent(type, e);
    if (e instanceof FocusEvent) return new FocusEvent(type, e);
    return new Event(type, e);
}
