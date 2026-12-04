// An event on a generated page before its component is live (#1626). A host the server wrote waits,
// unmounted, until its component's definition runs — a route chunk still loading, a module not
// evaluated yet — and a click there reached no listener: «Open Dialog» clicked at once opened nothing.
//
// The app that hydrates listens on the document, in the capture phase, for the events a person makes
// on such a host, and dispatches each again on its element once every host around it is live: what
// `@hydrate trigger;` does for its own first event (later.ts), made the default. A click and a submit
// are held until then, so their default runs with the replay, through the handlers the page now has.
// Typing is not held: the field keeps its value, and the replayed `input` hands it to the binding.
//
// Left alone:
//   - a host waiting for its own `@hydrate` trigger: its first event takes it over (later.ts), and a
//     hold here would stop that event before it reached the host;
//   - a click on a link: the browser follows it as it would on any page, a generated one included;
//   - an event before the app's script has run: nothing of the app listens yet. The script is not put
//     inline in the page, which a strict CSP would refuse (hydrate-entry.ts).

import { replay } from './later';

/** What a person does on a host not live yet, dispatched again once it is. */
const EARLY = ['click', 'submit', 'input', 'change', 'keydown', 'focusin'] as const;
/** Of those, the ones whose default waits for the replay. */
const HELD: ReadonlySet<string> = new Set(['click', 'submit']);
/** Where the server left a host to hydrate. */
const PENDING = '[data-pdx-ssr]';

let queue: Event[] = [];
let listening = false;
let waitsForOwnTrigger: (host: Element) => boolean = () => false;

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
    for (const type of EARLY) document.addEventListener(type, onEarly, true);
}

function onEarly(e: Event): void {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const host = target.closest(PENDING);
    if (!host) return;
    for (let h: Element | null = host; h; h = h.parentElement?.closest(PENDING) ?? null) {
        if (waitsForOwnTrigger(h)) return;
    }
    if (e.type === 'click' && target.closest('a[href]')) return;
    if (HELD.has(e.type)) {
        e.preventDefault();
        e.stopImmediatePropagation();
    }
    queue.push(e);
}

/**
 * A host has mounted: the events whose element now has no host around it still waiting are dispatched
 * again, in the order they happened. An element the adoption replaced — the markup was not the render —
 * is gone, and so is what happened on it.
 */
export function replayEarlyEvents(): void {
    if (queue.length === 0) return;
    const ready: Event[] = [];
    const still: Event[] = [];
    for (const e of queue) {
        const target = e.target as Element;
        if (!target.isConnected) continue;
        (target.closest(PENDING) ? still : ready).push(e);
    }
    queue = still;
    for (const e of ready) {
        // The focus moved on before the host was live: a focus there now would not be true.
        if (e.type === 'focusin' && !(e.target as Element).contains(document.activeElement)) continue;
        replay(e);
    }
}
