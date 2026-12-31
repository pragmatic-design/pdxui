// A part of a component that is a chunk of its own: what a gesture opens (a dialog, a menu, an
// editor) or what only some configurations use (the form a row is edited through). The component
// loads it the first time it is needed, and asks for it while the browser is idle when it can tell it
// will be. pdx-data-grid's parts (#1975) and pdx-scheduler's editor are these.

import { prefetchModule } from './lazy-tags';

/** A chunk loaded once: its load, shared by the prefetch and the gesture, and the module once it is in. */
export interface LazyPart<T> {
    load(): Promise<T>;
    /** The module when it has arrived, or null: what closes a panel needs no load, since none is open. */
    readonly loaded: T | null;
}

/** A part from its dynamic import: `lazyPart(() => import('./grid-dialog'))`. */
export function lazyPart<T>(importer: () => Promise<T>): LazyPart<T> {
    let promise: Promise<T> | null = null;
    let module: T | null = null;
    return {
        // A load that failed is forgotten, so the next gesture asks again instead of failing for good.
        load: () => promise ??= importer().then((m) => (module = m), (error: unknown) => {
            promise = null;
            throw error;
        }),
        get loaded() { return module; },
    };
}

/**
 * Ask for `part` once the browser is idle, for a host still in the page: the gesture then finds the
 * module there. Nothing is asked for on a connection that saves data (`prefetchModule`).
 */
export function prefetchPart(part: LazyPart<unknown>, host: HTMLElement): void {
    if (!part.loaded) prefetchModule(() => host.isConnected ? part.load() : Promise.resolve());
}

/** Say that a part could not be loaded: `pdx-load-error`, which bubbles from `anchor` to the page. */
export function loadError(anchor: HTMLElement, error: unknown): void {
    anchor.dispatchEvent(new CustomEvent('pdx-load-error', { bubbles: true, composed: true, detail: { error } }));
}
