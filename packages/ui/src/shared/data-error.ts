// The error state of a data component (#1916): a load that failed is not "no data". pdx-list,
// pdx-chart, pdx-entity-grid, pdx-kanban and pdx-scheduler draw it in place of their empty state,
// all with this shape — `data-part="error"`, `role="alert"`, a message and a Retry button — so a page
// styles and tests one thing. pdx-data-grid draws the same shape with its own classes and strings.

// The alert's own stylesheet, `@pdxui/design/components/data-error.css`, is imported by each component
// that draws it, beside this module: core's component-css test holds every component stylesheet to a
// component that carries it.
import '@pdxui/design/surfaces/buttons.css';
import { uiString, uiText } from './i18n';
import './data-error-strings';

/** The page's `error(err, retry)` snippet, when it gave one. */
export type DataErrorSnippet = (err: Error, retry: () => void) => Node | null | undefined;

export interface DataErrorView {
    /** The alert, hidden until a load fails: the component puts it where its empty state goes. */
    readonly el: HTMLElement;
    /**
     * Show the alert for `err`, or hide it for null. Returns true when hiding it took the focus away
     * (Retry had it): the component then puts the focus on its own content, not on the page.
     */
    show(err: Error | null): boolean;
    /** The error shown now; null when the alert is hidden. */
    current(): Error | null;
}

/** Whether a snippet drew anything: one that rendered an empty fragment leaves the default content. */
function showsSomething(node: Node): boolean {
    if (node.nodeType === Node.ELEMENT_NODE) return true;
    if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').trim() !== '';
    if (node.nodeType === Node.DOCUMENT_FRAGMENT_NODE) return [...node.childNodes].some(showsSomething);
    return false;
}

/**
 * The error alert of a data component. `retry` loads again (a source's refresh, or the component's
 * `pdx-retry`); `snippet` is read when the alert is drawn, so one given after mount is the one drawn.
 */
export function createDataError(retry: () => void, snippet: () => DataErrorSnippet | null | undefined): DataErrorView {
    const el = document.createElement('div');
    el.className = 'pdx-data-error';
    el.dataset.part = 'error';
    // An alert, not a status: a load that failed is news, and "no data" would be the wrong one.
    el.setAttribute('role', 'alert');
    el.style.display = 'none';
    let shown: Error | null = null;
    let custom = false;

    function fill(err: Error): void {
        const own = snippet()?.(err, retry);
        custom = !!own && showsSomething(own);
        if (custom) {
            el.appendChild(own!);
            return;
        }
        const text = document.createElement('div');
        text.className = 'pdx-data-error-text';
        uiText(text, () => uiString('data-error', 'title'));
        el.appendChild(text);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'pdx-outline pdx-data-error-retry';
        uiText(button, () => uiString('data-error', 'retry'));
        button.addEventListener('click', retry);
        el.appendChild(button);
    }

    return {
        el,
        current: () => shown,
        show(err) {
            if (!err) {
                if (shown === null) return false;
                const hadFocus = el.contains(document.activeElement);
                el.style.display = 'none';
                el.replaceChildren();
                shown = null;
                return hadFocus;
            }
            el.style.display = '';
            if (err === shown) return false;
            // A retry that failed again: the default content says the same, and is kept with its focus.
            // Only a snippet, which is given the error, is drawn again for a new one.
            const keep = shown !== null && !custom && el.hasChildNodes();
            shown = err;
            if (keep) return false;
            el.replaceChildren();
            fill(err);
            return false;
        },
    };
}
