// Where a data component's error alert comes from (#1916). The alert itself, `data-error.ts`, and its
// stylesheet are a chunk loaded the first time a load fails: a component whose loads answer never
// fetches them, and the first paint of a page that shows one does not wait for them. This module is
// what stays in the component's own code: the loading, the placing and the focus, written once.

import type { DataErrorView, DataErrorSnippet } from './data-error';

export interface DataErrorSlotOptions {
    /**
     * The alert's stylesheet, which the component imports itself by its `.css` name,
     * `() => import('@pdxui/design/components/data-error.css')`: core's component-css test holds every
     * component stylesheet to a component that carries it.
     */
    styles: () => Promise<unknown>;
    /** Load again: a source's refresh, or the component's `pdx-retry`. */
    retry: () => void;
    /** The page's `error(err, retry)` snippet, read when the alert is drawn. */
    snippet: () => DataErrorSnippet | null | undefined;
    /** Put the alert, built hidden, where the component's empty state or content goes. */
    place: (alert: HTMLElement) => void;
    /** The error to show once the alert is built: the component's current one, which may have changed meanwhile. */
    current: () => Error | null;
    /** A retry that answered took the focused Retry away: put the focus on the component's content, not on the page. */
    refocus: () => void;
}

/** Show the error alert for `err`, or hide it for null; the first error loads it. */
export type ShowDataError = (err: Error | null) => void;

export function dataErrorSlot(options: DataErrorSlotOptions): ShowDataError {
    let view: DataErrorView | null = null;
    let loading = false;
    const show: ShowDataError = (err) => {
        if (!view) {
            if (!err || loading) return;
            loading = true;
            void Promise.all([import('./data-error'), options.styles()]).then(([{ createDataError }]) => {
                view = createDataError(options.retry, options.snippet);
                options.place(view.el);
                show(options.current());
            });
            return;
        }
        if (view.show(err)) options.refocus();
    };
    return show;
}
