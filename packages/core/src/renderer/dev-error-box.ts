// The development error box (#1996): what stands on the page where content failed to render and no
// boundary took the error. A component whose render threw was left empty, and a block whose branch
// threw on a later change was emptied, with only the console saying why.
//
// A diagnostic, like the dev server's error overlay, and only one: the error still goes where it went,
// thrown and handed to the global handlers. It is drawn in development only, when the app is already
// broken; a production build renders what it did, nothing, and carries none of this.

import { DEV } from '../utils/env';
import { currentErrorRoute, collectDisposers } from '../reactivity/signal';
import { componentLabel, ownerContext } from '../component/global-error';
import { placePartNode } from './part-nodes';
import type { Dispose } from '../utils/types';

/**
 * A box saying `error` happened in `component` (its tag) — `<tag> (src/x.pdx)` when the file is
 * known. `role="alert"`, so a screen reader hears it too. Text only: the message is never markup.
 */
export function errorBox(doc: Document, error: unknown, component?: string): HTMLElement {
    const box = doc.createElement('div');
    box.setAttribute('data-pdx-error', '');
    box.setAttribute('role', 'alert');
    box.style.cssText = 'box-sizing:border-box;margin:4px 0;padding:8px 12px;border:2px solid #b91c1c;'
        + 'border-radius:4px;background:#fef2f2;color:#7f1d1d;font:13px/1.4 ui-monospace,monospace;'
        + 'white-space:pre-wrap;overflow-wrap:anywhere;text-align:start';
    const title = doc.createElement('strong');
    title.textContent = `[pdx] Error in ${component ? componentLabel(component) : 'a block'}`;
    const message = doc.createElement('div');
    message.textContent = error instanceof Error ? error.message : String(error);
    box.append(title, message);
    return box;
}

/**
 * A block's branch, rendered: `collectDisposers(render)`. In development, when `render` throws and no
 * boundary takes the error — a boundary renders its own fallback — the box goes before `end`, then the
 * error goes on; the route is the effect's the block renders in, the one the flush gives the error.
 *
 * `DEV` is read here and not at the call: a block such as `whenChain` can be in a chunk of its own,
 * where an imported `DEV` is a binding the minifier does not fold, and the dev path stayed in
 * production. Here it folds, and a production build has `return collectDisposers(render)`.
 */
export function renderBranch<T>(render: () => T, end: Node): [T, Dispose] {
    if (!DEV) return collectDisposers(render);
    try {
        return collectDisposers(render);
    } catch (error) {
        const route = currentErrorRoute();
        const parent = end.parentNode;
        if (!route.taken && parent) {
            placePartNode(parent, errorBox(parent.ownerDocument ?? document, error, ownerContext(route.owner).component), end);
        }
        throw error;
    }
}
