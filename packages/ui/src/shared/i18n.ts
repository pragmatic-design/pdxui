// How @pdxui/ui reads and writes its user-visible strings.
//
// The English defaults are not here: each component registers its own from a `<name>-strings.ts`
// beside it, which loads with the component, so an app pays only for the strings of what it renders
// (#1975). The list a translator reads is generated from those modules — the skill's
// component-strings.md — and `packages/core/tests/i18n-no-literal-strings.test.ts` fails on a literal
// written anywhere else.

import { getComponentString, formatMessage, componentStringsChanged, effect } from '@pdxui/core';

/**
 * Read a string for a component. Reactive: called inside a template function or a `ctx.track`, it
 * re-runs when a locale is loaded.
 *
 * Called once in an imperative `setAttribute` it captures the value of that moment, which is why
 * an attribute written from a library string goes through `uiAttr()` instead.
 */
export function uiString(component: string, key: string): string {
    return getComponentString(component, key)();
}

/**
 * Write an attribute from a library string, and keep it right when the locale changes.
 *
 * `uiString()` inside a template or a `ctx.track()` is already reactive — it reads a computed. This
 * is for the other half, and it is most of them: a component that names an element imperatively.
 *
 *     el.setAttribute('aria-label', uiString('breadcrumb', 'label'));   // captured at build time
 *     uiAttr(el, 'aria-label', () => uiString('breadcrumb', 'label'));  // and kept
 *
 * ONE effect for the whole library, not one per attribute: a locale switch is rare and an effect
 * per element would cost more to keep than the writes cost to repeat. Nothing here keeps a removed
 * component alive, and a `<pdx-router-outlet>` that freezes a page into a DocumentFragment
 * (keepAlive) keeps its translations — which is why a disconnected element is NOT dropped: only a
 * collected one is.
 *
 * The element is held weakly, and so is its `read`: `_readers` is a WeakMap keyed by the element. A
 * `read` written inside a component's setup keeps alive the closure it was made in, and through it
 * `ctx` and the element itself; held in the list beside a WeakRef, it kept every instance that ever
 * called this, and the WeakRef never cleared (#881). A WeakMap's value lives only as long as its key
 * is reachable from somewhere else, so the `read` that reaches its own element no longer holds it.
 */
interface BoundAttr { ref: WeakRef<Element>; attr: string }

/** The key `uiText` binds under: not a valid attribute name, so it cannot collide with one. */
const TEXT = '#text';
/** The prefix `uiProp` binds a property under, `.options`: not a valid attribute name either. */
const PROP = '.';

// Only imperative bindings use the registry. A template-only app can drop
// the whole factory call, including the watcher of its initially empty list.
const bind = /* @__PURE__ */ createBinder();

function createBinder() {
    const _bound: BoundAttr[] = [];
    const _readers = new WeakMap<Element, Map<string, () => unknown>>();
    // The length at which the list is next swept of collected elements: twice what the last sweep
    // left, so a page that binds n strings walks the list a number of times that does not grow with n.
    // Swept every 512 registrations it was walked n/512 times: a fifth of the time building 1,000
    // date pickers.
    let _sweepAt = 512;

    function write(el: Element, attr: string, value: unknown): void {
        if (attr === TEXT) el.textContent = value as string;
        else if (attr.startsWith(PROP)) (el as unknown as Record<string, unknown>)[attr.slice(PROP.length)] = value;
        else el.setAttribute(attr, value as string);
    }

    /**
     * Forget the bindings of collected elements and, when the strings changed (`rewrite`), write the
     * live ones again. A sweep alone writes nothing: what a binding wrote when it was made still holds.
     */
    function sweepUiAttrs(rewrite: boolean): void {
        let live = 0;
        for (const entry of _bound) {
            const el = entry.ref.deref();
            const read = el && _readers.get(el)?.get(entry.attr);
            if (!el || !read) continue;
            if (rewrite) write(el, entry.attr, read());
            _bound[live++] = entry;
        }
        _bound.length = live;
    }

    function bind(el: Element, attr: string, read: () => unknown): void {
        write(el, attr, read());
        let readers = _readers.get(el);
        if (!readers) {
            readers = new Map();
            _readers.set(el, readers);
        }
        // A second binding of the same attribute replaces the read, and keeps the one entry: a footer
        // re-labelled on every step would otherwise add an entry each time.
        const known = readers.has(attr);
        readers.set(attr, read);
        if (!known) {
            _bound.push({ ref: new WeakRef(el), attr });
            // A long list writes thousands of these; without an occasional sweep the array only grows.
            if (_bound.length >= _sweepAt) {
                sweepUiAttrs(false);
                _sweepAt = Math.max(512, _bound.length * 2);
            }
        }
    }

    // The registry is shared. Starting its watcher in the first component's effect
    // would dispose it with that component and freeze every other translation.
    effect(() => {
        componentStringsChanged();
        sweepUiAttrs(true);
    });
    return bind;
}

export function uiAttr(el: Element, attr: string, read: () => string): void {
    bind(el, attr, read);
}

/**
 * Write an element's text from a library string, and keep it right when the locale changes: what
 * `uiAttr()` does for an attribute, for a button or a label built imperatively. It replaces the
 * element's children, so it is for an element whose whole content is that string.
 *
 *     todayBtn.textContent = uiString('date-picker', 'today');           // captured at build time
 *     uiText(todayBtn, () => uiString('date-picker', 'today'));          // and kept
 */
export function uiText(el: Element, read: () => string): void {
    bind(el, TEXT, read);
}

/**
 * Write a property of a component built imperatively from library strings, and write it again when
 * the locale changes: a `<pdx-select>` whose `options` name the filter operators. The value is
 * assigned again as a whole, so `read` builds a new one each time.
 *
 *     sel.options = ops.map(op => ({ value: op, label: opLabel(op) }));         // captured
 *     uiProp(sel, 'options', () => ops.map(op => ({ value: op, label: opLabel(op) })));  // and kept
 */
export function uiProp(el: Element, prop: string, read: () => unknown): void {
    bind(el, PROP + prop, read);
}

/**
 * Fill `{name}` placeholders: `format(uiString('pagination','range'), { from, to, total })`. An ICU
 * plural block — `{count, plural, one {# item} other {# items}}` — is resolved for the current locale
 * first, by the same code as `$t()`, so a translation can pluralise a string.
 */
export function format(template: string, values: Record<string, string | number>): string {
    return formatMessage(template, values);
}

/**
 * The text before and after one `{name}` placeholder, for a sentence whose placeholder is rendered as
 * its own node: «Type <strong>DELETE</strong> to confirm:». A translation may move the placeholder
 * anywhere in the sentence; one without it is shown whole, before the node.
 */
export function aroundPlaceholder(template: string, name: string): [before: string, after: string] {
    const token = `{${name}}`;
    const at = template.indexOf(token);
    return at < 0 ? [template, ''] : [template.slice(0, at), template.slice(at + token.length)];
}
