// Tagged template literal html`` → DOM with reactive bindings.
// Supports: text interpolation, @event(.mod), :prop, ::twoWay.
// Template caching: same template strings → reuse parsed HTMLTemplateElement.
// Importable without a DOM; calling html`` needs one (#93).

import { collectDisposers, currentScope, runInScope, effect, onDispose, signal, untracked } from '../reactivity/signal';
import { setProp, bindGesture } from './dom';
import { placePartNode } from './part-nodes';
import { isComponentValue, sanitizeBoundUrl } from '../security/sanitize-url';
import type { Signal } from '../utils/types';
import { modelEvent } from '../utils/model-event';
import { parseTwoWay, twoWayAccessor, twoWayWriter, bindGroup, type TwoWayField } from './two-way-value';
import { attach, type Attachment } from './attach';
import { isServerRender, deferredTemplate } from '../server/mode';
import { isHydrating, listenHydrated, takeEdit } from '../hydrate/mode';
import { writeInlineStyle } from './inline-style';
import { ATTR_TO_PROP, GLOBAL_ALIASES } from './property-aliases';
import { classText } from './class-value';
import {
    PLACEHOLDER, COMMENT_PH_PREFIX, PH_REGEX, buildBindingPlan, nodeAt, type BindingPlan,
} from './template-plan';

// Properties whose value becomes a navigable/fetchable URL — a runtime-controlled value
// (API/user data) must never be assigned raw (`javascript:`, `//evil.com`). Lowercased.
// NOTE: `data` is intentionally EXCLUDED — it is an overloaded property name (grids, charts,
// lists pass arrays/objects via :data) and is only a URL on the native <object> element.
// Treating it as a URL stringifies the bound value (`[object Object],…`), breaking data binding.
const URL_PROPS = new Set(['href', 'src', 'action', 'formaction', 'xlink:href', 'poster']);

const isBrowser = typeof document !== 'undefined';

// Placeholder must survive innerHTML parsing — no null bytes (browsers strip \u200B).
// Text placeholder (PLACEHOLDER) for ATTRIBUTE values (comments aren't valid in attributes).
// Comment placeholder (COMMENT_PH_PREFIX) for TEXT CONTENT — survives innerHTML in table context
// (text nodes inside <tbody> get moved by the parser, comment nodes don't).
// Both are defined in template-plan.ts, which finds them in a parsed template.

type TemplateValue = unknown;

// Cache: TemplateStringsArray identity → parsed template, and where its bindings are
const templateCache = new WeakMap<TemplateStringsArray, { tpl: HTMLTemplateElement; plan: BindingPlan }>();

/**
 * Tagged template literal that produces reactive DOM. It needs a DOM: where there is none it throws,
 * naming the call, instead of returning something that is not a fragment. Module evaluation never
 * calls it, so a module that uses it still imports.
 */
export function html(strings: TemplateStringsArray, ...values: TemplateValue[]): DocumentFragment {
    // Rendering to a string (#160): a DocumentFragment that holds the template's strings and values,
    // nothing built; renderToString turns it into markup.
    // Hydrating (#160, part 4): the same, for the code that adopts the server's nodes.
    if (isServerRender() || isHydrating()) return deferredTemplate(strings, values);
    if (!isBrowser) {
        throw new Error('html`` needs a DOM; it was called in an environment without one (Node, a build tool)');
    }

    let cached = templateCache.get(strings);
    if (!cached) {
        // Build raw HTML with context-aware placeholders:
        // - Inside tag (attribute context) → text placeholder (comments invalid in attrs)
        // - Outside tag (content) → comment placeholder (survives innerHTML table parsing)
        let raw = strings[0];
        let cumulative = strings[0];
        // An incremental scanner: the mini-parser's state advances chunk by chunk instead
        // of re-scanning the cumulative string from scratch for every interpolation
        // (re-scanning is O(n²) on the first parse of large templates).
        const tagState: TagScanState = { inTag: false, inQuote: false, quoteChar: '', pos: 0 };
        advanceTagState(cumulative, tagState);
        for (let i = 0; i < values.length; i++) {
            if (tagState.inTag) {
                raw += `${PLACEHOLDER}${i}\u200B`;
            } else {
                raw += `<!--${COMMENT_PH_PREFIX}${i}-->`;
            }
            raw += strings[i + 1];
            cumulative += strings[i + 1];
            advanceTagState(cumulative, tagState);
        }
        const tpl = document.createElement('template');
        raw = expandSelfClosingTags(raw);

        // Table context fix: if the template starts with <tr, <td, <th, or <caption,
        // wrap in <table><tbody> so innerHTML parses table elements correctly.
        // The browser strips these elements when they're outside table context.
        const trimmed = raw.trimStart().toLowerCase();
        const needsTableContext = /^<(tr|td|th|caption|col|colgroup|thead|tbody|tfoot)[\s>]/.test(trimmed);
        if (needsTableContext) {
            // The host must be the element this fragment's own parent WOULD be. A <tbody> is the
            // right context for <tr> and for the section elements, but NOT for a bare cell: the
            // parser allows only <tr> inside <tbody> and drops a <td>/<th>, leaving its text
            // behind. A bare <col> is dropped anywhere but inside <colgroup>. Both are named in
            // the regex above as supported, so each gets the host that keeps it.
            const wrapper = document.createElement('table');
            let host: HTMLElement;
            if (/^<(td|th)[\s>]/.test(trimmed)) {
                const tbody = document.createElement('tbody');
                host = document.createElement('tr');
                tbody.appendChild(host);
                wrapper.appendChild(tbody);
            } else if (/^<col[\s>]/.test(trimmed)) {
                host = document.createElement('colgroup');
                wrapper.appendChild(host);
            } else {
                host = document.createElement('tbody');
                wrapper.appendChild(host);
            }
            host.innerHTML = raw;
            // Move children into template content
            while (host.firstChild) {
                tpl.content.appendChild(host.firstChild);
            }
        } else {
            tpl.innerHTML = raw;
        }
        cached = { tpl, plan: buildBindingPlan(tpl.content) };
        templateCache.set(strings, cached);
    }

    const frag = cached.tpl.content.cloneNode(true) as DocumentFragment;
    bindPlan(frag, cached.plan, values);
    return frag;
}

/**
 * Bind a fresh clone's values where its template's plan says they go. Every target is reached
 * before any is bound: binding inserts and removes nodes, which would shift the paths after it.
 * The order is the one the scan had: attributes, then comments, then text.
 */
function bindPlan(root: DocumentFragment, plan: BindingPlan, values: TemplateValue[]): void {
    const { attributes, comments, texts } = plan;
    const attrEls = attributes.map(b => nodeAt(root, b.path) as Element);
    const commentNodes = comments.map(b => nodeAt(root, b.path) as Comment);
    const textNodes = texts.map(p => nodeAt(root, p) as Text);

    for (let i = 0; i < attributes.length; i++) bindPlannedAttribute(attrEls[i], attributes[i], values);
    // A comment or text node an attribute binding took out of the clone (an `innerHTML` prop) is
    // not bound: the scan that this plan replaces did not find it either.
    for (let i = 0; i < comments.length; i++) {
        if (root.contains(commentNodes[i])) replaceCommentNode(commentNodes[i], values[comments[i].index]);
    }
    for (let i = 0; i < textNodes.length; i++) {
        if (root.contains(textNodes[i])) replaceTextNode(textNodes[i], values);
    }
}

export function bindPlannedAttribute(el: Element, b: BindingPlan['attributes'][number], values: TemplateValue[]): void {
    el.removeAttribute(b.name);
    if (b.pure >= 0) {
        bindAttribute(el, b.name, values[b.pure]);
        return;
    }
    // Mixed static + dynamic content — concatenate the parts, reactively when one is a function.
    const { segments, slots } = b;
    const hasFunctions = slots.some(s => s >= 0 && typeof values[s] === 'function');
    if (hasFunctions) {
        bindAttribute(el, b.name, () => segments.map((seg, i) => {
            const s = slots[i];
            if (s < 0) return seg;
            const v = values[s];
            return typeof v === 'function' ? String((v as () => unknown)() ?? '') : String(v ?? '');
        }).join(''));
    } else {
        bindAttribute(el, b.name, segments.map((seg, i) => (slots[i] < 0 ? seg : String(values[slots[i]] ?? ''))).join(''));
    }
}

/** The HTML void elements: no content, no closing tag. `<x />` of any other is expanded. */
const VOID_ELEMENTS = new Set([
    'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
    'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

/**
 * `<x … />` of a non-void element → `<x …></x>`, as the compiler does for .pdx templates. The HTML
 * parser does not honour `/>` there: it opens the element, and what follows becomes its child — a
 * component then renders its own content and the child is gone. Run once per template: the parsed
 * template is cached.
 *
 * One left-to-right scan, each character read once: quoted attribute values are skipped whole, so a
 * `/>` or `>` inside one is not the end of the tag. It was a regex whose attribute part and trailing
 * whitespace competed for the same characters, and which re-scanned to the end from every `<` after
 * an unclosed quote — seconds on a 100 KB template (#67).
 */
function expandSelfClosingTags(markup: string): string {
    let out = '';
    let copied = 0;
    let i = markup.indexOf('<');
    while (i !== -1) {
        let end = i + 1;
        if (!isAsciiLetter(markup.charCodeAt(end))) { i = markup.indexOf('<', end); continue; }
        while (end < markup.length && isTagNameChar(markup.charCodeAt(end))) end++;
        const name = markup.slice(i + 1, end);
        // To the `>` that closes the tag, a quoted value read as one unit.
        let quote = '';
        let close = end;
        for (; close < markup.length; close++) {
            const c = markup[close];
            if (quote) { if (c === quote) quote = ''; }
            else if (c === '"' || c === "'") quote = c;
            else if (c === '>') break;
        }
        if (close >= markup.length) break; // an unterminated tag: the rest is left as it is
        if (markup[close - 1] === '/' && close - 1 >= end && !VOID_ELEMENTS.has(name.toLowerCase())) {
            out += markup.slice(copied, i) + `<${name}${markup.slice(end, close - 1).trimEnd()}></${name}>`;
            copied = close + 1;
        }
        i = markup.indexOf('<', close + 1);
    }
    return out + markup.slice(copied);
}

/** `[A-Za-z]`, by character code. */
function isAsciiLetter(c: number): boolean {
    return (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
}

/** `[\w-]`, by character code: what may follow the first letter of a tag name. */
function isTagNameChar(c: number): boolean {
    return isAsciiLetter(c) || (c >= 48 && c <= 57) || c === 95 || c === 45;
}

/** Replace a comment placeholder with static or reactive content. */
function replaceCommentNode(comment: Comment, value: TemplateValue): void {
    const parent = comment.parentNode!;
    if (typeof value === 'function') {
        // Reactive binding — comment becomes anchor for dynamic content
        const anchor = document.createTextNode('');
        parent.insertBefore(anchor, comment);
        parent.removeChild(comment);
        let currentNodes: Node[] = [anchor];

        effect(() => {
            // This run owns the effects of the template it returns, and gives them back before the next
            // run and when the binding is disposed. Without a scope of its own, only the FIRST run's
            // nested effects belonged to anything (the scope collecting while the component mounted):
            // a later run's were disposed by nothing, and one that read a long-lived signal kept the
            // removed component alive (#881).
            const [result, disposeRun] = collectDisposers(() => (value as () => unknown)());
            currentNodes = placeValueNodes(currentNodes, result);
            return disposeRun;
        });
    } else {
        // Static value — insert nodes and remove comment
        const nodes = toNodes(value);
        for (const n of nodes) parent.insertBefore(n, comment);
        parent.removeChild(comment);
    }
}

/**
 * Put what a reactive value returned where its nodes are: `currentNodes`, the first of which marks the
 * place. Returns the nodes that stand there now.
 */
function placeValueNodes(currentNodes: Node[], result: unknown): Node[] {
    // Remove all current nodes except the anchor (first)
    for (let i = 1; i < currentNodes.length; i++) {
        currentNodes[i].parentNode?.removeChild(currentNodes[i]);
    }
    const newNodes = toNodes(result);
    const ref = currentNodes[0];
    // Use ref.parentNode (live parent in DOM), NOT the captured `parent`
    // (which may be the original DocumentFragment, now empty after appendTo DOM)
    // The text cases change the anchor in place and need no parent: a text node taken out of
    // the page — `@show` false hides a root text that way (#265) — must still be current when
    // it is put back. Only replacing the anchor with other nodes needs one.
    const liveParent = ref.parentNode;
    if (newNodes.length === 0) {
        if (ref instanceof Text) ref.data = '';
        return [ref];
    }
    if (newNodes.length === 1 && newNodes[0] instanceof Text && ref instanceof Text) {
        ref.data = (newNodes[0] as Text).data;
        return [ref];
    }
    if (!liveParent) return [ref];
    const refNext = ref.nextSibling;
    liveParent.removeChild(ref);
    for (const n of newNodes) placePartNode(liveParent, n, refNext);
    return newNodes;
}

/**
 * A reactive template value whose first result is already on the page (#160, hydration): `adopt`
 * takes over the nodes the server wrote for it and returns them; every later run puts its result in
 * their place as a mounted binding does. Each run owns what it creates, as in `replaceCommentNode`.
 */
export function bindAdoptedValue(value: () => unknown, adopt: (result: unknown) => Node[]): void {
    let currentNodes: Node[] = [];
    let first = true;
    effect(() => {
        const [result, disposeRun] = collectDisposers(() => {
            const r = value();
            // Adopted inside this run's scope: what the adoption binds belongs to it.
            if (first) currentNodes = adopt(r);
            return r;
        });
        if (first) first = false;
        else currentNodes = placeValueNodes(currentNodes, result);
        return disposeRun;
    });
}

/** The tag/quote/comment mini-parser's state for the incremental scan. */
interface TagScanState {
    inTag: boolean;
    inQuote: boolean;
    quoteChar: string;
    /** The next index to scan in the cumulative string. */
    pos: number;
}

/**
 * Advances the parser's state from state.pos to the end of str. The same semantics as the
 * old isInsideTag (quote-aware, comment-skip), but incremental: every character
 * is visited once over the whole template. A comment not yet closed
 * leaves pos parked at its start: the next chunk tries again with more text.
 */
function advanceTagState(str: string, s: TagScanState): void {
    let j = s.pos;
    for (; j < str.length; j++) {
        const c = str[j];
        if (s.inQuote) {
            if (c === s.quoteChar) s.inQuote = false;
            continue;
        }
        if (c === '"' || c === "'") {
            if (s.inTag) { s.inQuote = true; s.quoteChar = c; }
            continue;
        }
        // Skip comment (if it closes within the available text; otherwise retry on the next chunk)
        if (c === '<' && str[j + 1] === '!' && str[j + 2] === '-' && str[j + 3] === '-') {
            const endIdx = str.indexOf('-->', j + 4);
            if (endIdx >= 0) { j = endIdx + 2; continue; }
            s.pos = j;
            return;
        }
        if (c === '<') s.inTag = true;
        if (c === '>') s.inTag = false;
    }
    s.pos = j;
}

// ─── Attribute Binding (shared by fast and fallback paths) ─────────

/** Bind a single attribute by prefix routing. */
function bindAttribute(el: Element, key: string, value: TemplateValue): void {
            if (key.startsWith('::')) {
                // Two-way binding: ::value=${signal}, ::value.trim.lazy=${signal}
                bindTwoWay(el, key.slice(2), value);
            } else if (key === ':ref') {
                // Element reference: :ref=${refSignal}
                bindRef(el, value);
            } else if (key.startsWith('attach:')) {
                // Attachment (#143): attach:name=${[fn, () => value]} → attach(el, fn, getter)
                const [fn, read] = value as unknown as [Attachment, (() => unknown)?];
                attach(el, fn, read);
            } else if (key === ':show') {
                // Show/hide: :show=${() => bool}
                bindShow(el as HTMLElement, value);
            } else if (key.startsWith(':class.')) {
                // Class toggle: :class.active=${() => bool}
                bindClassToggle(el, key.slice(7), value);
            } else if (key.startsWith(':style.')) {
                // Style property: :style.color=${() => value}
                bindStyleProp(el as HTMLElement, key.slice(7), value);
            } else if (key.startsWith(':') && key.endsWith('.once')) {
                // Assigned once (#126): :title.once=${() => t()} reads its value now and never again.
                bindProperty(el, key.slice(1, -'.once'.length), untracked(() => (typeof value === 'function' ? (value as () => unknown)() : value)));
            } else if (key.startsWith(':')) {
                // Property binding: :disabled=${expr}
                bindProperty(el, key.slice(1), value);
            } else if (key.startsWith('@')) {
                // A gesture the compiler rewrote (@__swipe, @__longpress, @__pinch) — handed to
                // bindEvent it was a listener for an event nobody dispatches (#99). Anything else is
                // an event binding: @click.prevent=${handler}
                if (!bindGesture(el, key.slice(1), value)) bindEvent(el, key.slice(1), value);
            } else if (typeof value === 'function') {
                // Reactive attribute (backward-compat)
                effect(() => {
                    setProp(el, key, (value as () => unknown)());
                });
            } else {
                setProp(el, key, value);
            }
}

// ─── Property Binding (:attr) ──────────────────────────────────────

const SVG_NS = 'http://www.w3.org/2000/svg';

/** What a reactive property binding has written before its first write: nothing, not `undefined`. */
const UNWRITTEN = Symbol('unwritten');

/** Convert kebab-case to camelCase: item-template → itemTemplate */
function kebabToCamel(s: string): string {
    return s.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
}

/** One-way property binding. Sets JS property on element. */
/**
 * Can this property be ASSIGNED, or is it a bare getter?
 *
 * Consulted when a binding clears to null/undefined on a custom element: a component
 * installs its prop setters in `connectedCallback`, so before the upgrade the same name is a getter
 * with no setter and assigning throws. And once per binding on an SVG element, whose
 * SVGAnimated* properties are getters only. Both run when a binding is set up or a value goes away,
 * not on every render, so walking the prototype chain is cheap.
 */
function hasSetter(el: Element, prop: string): boolean {
    for (let o: object | null = el; o; o = Object.getPrototypeOf(o)) {
        const d = Object.getOwnPropertyDescriptor(o, prop);
        if (d) return typeof d.set === 'function' || d.writable === true;
    }
    return false;
}

/**
 * Whether `prop` on `el` is the platform's — defined by HTMLElement or Element — and not by a
 * component's class: the first prototype that has it is one of those.
 */
function platformProperty(el: Element, prop: string): boolean {
    let o: object | null = el;
    while ((o = Object.getPrototypeOf(o)) && !Object.prototype.hasOwnProperty.call(o, prop));
    return o === HTMLElement.prototype || o === Element.prototype;
}

/**
 * Assign a bound value to a property.
 *
 * A component installs its prop accessors when it connects, and a template binds while it builds the
 * fragment, before that. Most names are then simply absent, and assigning leaves an own data
 * property that the component takes over as a pre-upgrade value. A name the DOM also has as a bare
 * getter — `offsetTop` on pdx-affix, `prefix` on pdx-input — is not absent: assigning reaches the
 * native getter and throws "which has only a getter". On a custom element that value is defined as
 * the element's own data property instead, the same thing the plain assignment leaves for any other
 * name.
 *
 * The prototype walk runs only while the element has no own property of that name, which after the
 * component's setup it always has. The inline build calls this too, for a component's props.
 *
 * A null for a name the platform defines and the component does not — `tabIndex`, `hidden`, `title`
 * — is the plain element's "no value", `clearBoundProperty` (#1263): `el.tabIndex = null` coerces to 0,
 * a tab stop. A prop the component declares is its own property, and takes the null by its own rule.
 */
export function assignBoundProperty(el: Element, prop: string, value: unknown): void {
    // The attribute a platform property reflects is its name in lower case (`tabIndex` → `tabindex`):
    // `class` and `for`, the two that are not, never reach a component as a property. Not while
    // rendering to a string: the server's elements have none of the platform's prototypes, and an
    // attribute that was never written has nothing to clear.
    if (value == null && el.tagName.includes('-') && !isServerRender() && !Object.prototype.hasOwnProperty.call(el, prop) && platformProperty(el, prop)) {
        clearBoundProperty(el, prop.toLowerCase(), prop);
        return;
    }
    if (el.tagName.includes('-') && !Object.prototype.hasOwnProperty.call(el, prop) && !hasSetter(el, prop)) {
        Object.defineProperty(el, prop, { value, writable: true, configurable: true, enumerable: true });
        return;
    }
    (el as unknown as Record<string, unknown>)[prop] = value;
}

/**
 * A bound value went to null or undefined on a PLAIN element's property `prop`, bound as `attr`.
 * What "no value" means follows the type the property holds, as Vue's `patchDOMProp` does:
 *
 * - boolean (`checked`, `disabled`) → false;
 * - string (`value`, `textContent`, `title`) → '' and the attribute goes. Removing the attribute
 *   alone leaves live state on screen: a field's `value` and a node's text are not their attribute;
 * - anything else — a number (`maxLength`, `tabIndex`), an object (`style`) → the attribute goes, and
 *   nothing is assigned: `maxLength = null` coerces to 0, a field that takes no characters, and
 *   `style = null` does not clear the inline style everywhere (happy-dom keeps it).
 *
 * The inline build calls this too, so both builds clear a property the same way.
 */
export function clearBoundProperty(el: Element, attr: string, prop: string): void {
    const target = el as unknown as Record<string, unknown>;
    const type = typeof target[prop];
    if (type === 'boolean') target[prop] = false;
    else if (type === 'string') { target[prop] = ''; el.removeAttribute(attr); }
    else el.removeAttribute(attr);
}

function bindProperty(el: Element, prop: string, value: TemplateValue): void {
    // Attribute or property?
    //
    // aria-* and data-* are always attributes. Beyond those, "everything else is a camelCase prop
    // the compiler normalized" is only true of a CUSTOM ELEMENT, which declares such props. On a
    // plain element a hyphenated name can ONLY be an attribute — a hyphen cannot appear in a
    // JavaScript identifier — so `:pdx-theme="t"` on a <div> set as `el.pdxTheme` would vanish:
    // invisible in the DOM, matched by no selector, logged nowhere.
    //
    // The discriminator is the ELEMENT, not the name, and deliberately not `camel in el`: bindings
    // run when the template is instantiated, which can precede the auto-import that upgrades a
    // component, so asking whether the property exists would answer "no" for a component that does
    // declare it and stringify an object into an attribute. A tag containing `-` is a custom
    // element by definition, and that fact does not depend on timing.
    // Convert kebab-case to camelCase for JS property access (compiler emits kebab for HTML safety)
    const isCustomElement = el.tagName.includes('-');
    const camel = (isCustomElement && !GLOBAL_ALIASES.has(prop) ? undefined : ATTR_TO_PROP[prop]) ?? kebabToCamel(prop);
    // An SVG element keeps its state in attributes. Its DOM properties of the same names — `width`,
    // `x`, `href`, `className` — are read-only SVGAnimated* views, and `camel in el` is true for them,
    // so the property path would assign and throw "which has only a getter" in every browser.
    // happy-dom does not model them, so no core test can see it; the Chromium check is
    // svg-bound-attributes.spec.ts. A property SVG CAN assign — `textContent`, `style` — keeps the
    // property path.
    const svgReadOnly = el.namespaceURI === SVG_NS && !hasSetter(el, camel);
    // On a PLAIN element the property set is fixed at parse time, so asking is safe and catches the
    // no-hyphen cases too: `itemprop` is not a DOM property either, and would disappear the same
    // way `pdx-theme` would.
    const useAttr = svgReadOnly || prop.startsWith('aria-') || prop.startsWith('data-')
        || (!isCustomElement && !(camel in el));
    const resolved = useAttr ? prop : camel;

    // Special case: :class must MERGE with static class="..." from HTML, not replace it. Written
    // through classList, not `className`: on SVG that is an SVGAnimatedString, not a string.
    //
    // The binding owns only the classes it wrote: on each value it removes the previous value's and
    // adds the new one's. Rewriting the whole attribute as static + dynamic would drop a class that
    // `:class.x` had turned on, on the next `:class` change, with its condition still true.
    // A dynamic class that is also in the static class is never removed.
    if (camel === 'className') {
        const staticTokens = new Set((el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean));
        let written: string[] = [];
        // `false` is no class, as it is no text: `on && 'x'` off wrote class="false". An object is a
        // class per truthy key (`classText`, #1996).
        const writeClass = (raw: unknown) => {
            const next = classText(raw).split(/\s+/).filter(Boolean);
            for (const t of written) if (!next.includes(t) && !staticTokens.has(t)) el.classList.remove(t);
            for (const t of next) el.classList.add(t);
            written = next;
        };
        if (typeof value === 'function') effect(() => writeClass((value as () => unknown)()));
        else writeClass(value);
        return;
    }

    if (typeof value === 'function') {
        // The value this binding wrote last. The effect re-runs when anything it READ changes — the
        // row object a field comes from, replaced after another field's save — and writing the prop
        // again with the value it had already written is wrong. The component may have moved its own
        // prop on since (an input being typed in), and the re-run would put the stale value back over
        // it: a name being typed would go back to the saved one, and its rename would be lost.
        // A binding writes when ITS value changes.
        let written: unknown = UNWRITTEN;
        effect(() => {
            const v = (value as () => unknown)();
            if (Object.is(v, written)) return;
            written = v;
            if (useAttr) {
                if (v == null || v === false) el.removeAttribute(prop);
                else if (URL_PROPS.has(prop.toLowerCase())) setUrlAttribute(el, prop, v);
                else el.setAttribute(prop, v === true ? '' : String(v));
            } else if (v == null) {
                if (isCustomElement && hasSetter(el, resolved)) {
                    // A component's props are signal-backed, and the branches above wrote this one as
                    // a PROPERTY. Removing the attribute leaves that property — and the signal behind
                    // it — holding the previous value, so "the value went away" would be the one
                    // transition that never propagates: a `:error` binding could raise a message and
                    // never take it back. Assign, so the signal sees the change.
                    (el as unknown as Record<string, unknown>)[resolved] = v;
                } else if (!isCustomElement) {
                    // Plain element: cleared by the property's type. Assigning null coerces —
                    // `maxLength = null` becomes 0 — and removing the attribute alone leaves a
                    // field's `value` on screen.
                    clearBoundProperty(el, prop, resolved);
                } else {
                    // A component with no setter YET, and that is not a fallback that hides anything:
                    // prop setters are installed in `connectedCallback`, so before the upgrade the
                    // property is a bare getter and assigning throws ("Cannot set property form ...
                    // which has only a getter"). The value it would have carried is null, and the
                    // upgrade reads the attributes anyway.
                    el.removeAttribute(prop);
                }
            } else if (URL_PROPS.has(resolved.toLowerCase()) && !isComponentValue(el, v)) {
                const safe = sanitizeBoundUrl(el, resolved, v);
                if (safe == null) el.removeAttribute(prop);
                else assignBoundProperty(el, resolved, safe);
            } else if (resolved === 'style') {
                writeInlineStyle(el, v);
            } else {
                assignBoundProperty(el, resolved, v);
            }
        });
    } else {
        if (useAttr) {
            if (value == null || value === false) el.removeAttribute(prop);
            else if (URL_PROPS.has(prop.toLowerCase())) setUrlAttribute(el, prop, value);
            else el.setAttribute(prop, value === true ? '' : String(value));
        } else if (value == null) {
            el.removeAttribute(prop);
        } else if (URL_PROPS.has(resolved.toLowerCase()) && !isComponentValue(el, value)) {
            const safe = sanitizeBoundUrl(el, resolved, value);
            if (safe == null) el.removeAttribute(prop);
            else assignBoundProperty(el, resolved, safe);
        } else if (resolved === 'style') {
            writeInlineStyle(el, value);
        } else {
            assignBoundProperty(el, resolved, value);
        }
    }
}

/**
 * A URL name that lands as an attribute — `xlink:href`, which no element has as a property, or a
 * URL name on an element that lacks it — gets the same sanitising as the property side. The
 * attribute branch runs first, and writing the raw value there would let `:xlink:href="javascript:…"`
 * on an SVG link reach the DOM.
 */
function setUrlAttribute(el: Element, prop: string, value: unknown): void {
    const safe = sanitizeBoundUrl(el, prop, value);
    if (safe == null) el.removeAttribute(prop);
    else el.setAttribute(prop, safe);
}

// ─── Element Reference (:ref) ──────────────────────────────────────

/** Bind a ref signal to an element — sets signal value to the element. */
/**
 * Put `el` in the ref signal `value`, and take it out again — back to `null` — when the scope that
 * rendered it is disposed (#262), unless another element has taken the ref meanwhile, as the other
 * branch of an `@if`/`@else` does. A value that is not a signal is ignored. Both render paths bind a
 * `:ref` through it.
 */
export function bindRef(el: Element, value: unknown): void {
    const sig = value as Signal<unknown>;
    if (typeof sig === 'function' && typeof sig.set === 'function') {
        sig.set(el);
        onDispose(() => { if (sig.peek() === el) sig.set(null); });
    }
}

// ─── Show/Hide (:show) ────────────────────────────────────────────

/** Toggle display:none based on reactive condition. Preserves DOM (unlike when/if). */
function bindShow(el: HTMLElement, value: TemplateValue): void {
    if (typeof value === 'function') {
        effect(() => {
            el.style.display = (value as () => unknown)() ? '' : 'none';
        });
    } else {
        el.style.display = value ? '' : 'none';
    }
}

// ─── Class Toggle (:class.name) ───────────────────────────────────

/** Toggle a single CSS class reactively. */
function bindClassToggle(el: Element, className: string, value: TemplateValue): void {
    if (typeof value === 'function') {
        effect(() => {
            el.classList.toggle(className, !!(value as () => unknown)());
        });
    } else {
        el.classList.toggle(className, !!value);
    }
}

// ─── Style Property (:style.prop) ─────────────────────────────────

/** Set a single CSS property reactively. */
function bindStyleProp(el: HTMLElement, prop: string, value: TemplateValue): void {
    if (typeof value === 'function') {
        effect(() => {
            el.style.setProperty(prop, String((value as () => unknown)() ?? ''));
        });
    } else {
        el.style.setProperty(prop, String(value ?? ''));
    }
}

// ─── Two-Way Binding (::attr) ──────────────────────────────────────

/**
 * Two-way binding: `::value`, `::checked`, with the modifiers `.lazy`, `.trim`, `.number` and
 * `.debounce(ms)`, of a signal or of the general form `{ get, set }` (#126, see ./two-way-value).
 *
 * The inline build calls this too, so the two builds listen the same way: a component through its
 * model's event (#124) — with `.lazy`, the native `change` its inner input bubbles to the host, the
 * commit (#479); a prop that is not a model, one way (#125) — a `<select>` and a checkbox through
 * `change`. The inline path had its own copy that listened to `input` on
 * everything, and `::value` was one-way on a component in a production build (#97).
 */
export function bindTwoWay(el: Element, descriptor: string, value: TemplateValue): void {
    const parsed = parseTwoWay(descriptor);
    const { mods } = parsed;
    let { name } = parsed;
    const accessor = twoWayAccessor(value);
    if (!accessor) {
        bindProperty(el, name, value);
        return;
    }
    // `::group` (#127): on a checkbox or a radio, the group binding; on a component, its one model.
    if (name === 'group') {
        if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
            bindGroup(el, accessor, (fn) => { effect(fn); });
            return;
        }
        const tag = el.tagName.toLowerCase();
        if (tag.includes('-') && !customElements.get(tag)) {
            const scope = currentScope();
            let disposed = false;
            onDispose(() => { disposed = true; });
            void customElements.whenDefined(tag).then(() => {
                if (disposed) return;
                const bind = () => bindTwoWay(el, descriptor, value);
                if (scope) runInScope(scope, bind);
                else bind();
            });
            return;
        }
        const models = (customElements.get(tag) as { models?: ReadonlySet<string> } | undefined)?.models;
        if (models && models.size === 1) name = [...models][0];
    }
    // Convert kebab-case prop to camelCase for JS property access
    const prop = kebabToCamel(name);

    // Forward: value → DOM property. A URL name is written as the one-way binding writes it,
    // through the sanitiser and as the attribute: `formaction` is not the `formAction` property, and
    // a `javascript:` value must not reach the element whichever way it is bound.
    const urlName = URL_PROPS.has(name.toLowerCase());
    let preserve = isHydrating() && prop === 'value' && takeEdit(el);
    effect(() => {
        const v = accessor.get();
        if (preserve) { preserve = false; return; }
        if (urlName) setUrlAttribute(el, name, v);
        // `.number`'s null is an empty entry, not the text "null".
        else (el as unknown as Record<string, unknown>)[prop] = mods.number && v == null ? '' : v;
    });

    const applyValue = twoWayWriter(el, accessor, mods);
    if (accessor.field) bindFieldState(el, accessor.field);

    // A component brings its value back through a model (#124): it announces its writes with
    // `<kebab-prop>-change` and `{ value }`, and that is all the binding listens to. Every library value
    // component declares its model since #125, which removed the alpha listening to `pdx-input` /
    // `pdx-change`. A prop that is not a model binds one way: the compiler refuses `::x` there for a
    // component whose models it knows (PDX_TWO_WAY_NOT_MODEL).
    if (el.tagName.includes('-')) {
        const tag = el.tagName.toLowerCase();
        const listen = (): void => {
            const ctor = customElements.get(tag) as { models?: ReadonlySet<string> } | undefined;
            if (!ctor?.models?.has(prop)) return;
            // `.lazy` is the commit (#479): the model's event is live, and a text field's commit is its
            // inner input's native `change`, which bubbles to the host. The model holds the value.
            if (mods.lazy) {
                listenHydrated(el, 'change', () => applyValue((el as unknown as Record<string, unknown>)[prop]));
                return;
            }
            el.addEventListener(modelEvent(prop), (e) => {
                const detail = (e as CustomEvent).detail as { value?: unknown } | null;
                applyValue(detail && typeof detail === 'object' && 'value' in detail ? detail.value : (el as unknown as Record<string, unknown>)[prop]);
            });
        };
        // The class is looked up by tag. An element whose class is not defined yet has no model to look
        // up: the listener is added when it is (a component loaded later would otherwise bind one way).
        if (customElements.get(tag)) listen();
        else {
            const scope = currentScope();
            let disposed = false;
            onDispose(() => { disposed = true; });
            void customElements.whenDefined(tag).then(() => {
                if (disposed) return;
                if (scope) runInScope(scope, listen);
                else listen();
            });
        }
        return;
    }

    // Native elements: read the property on the appropriate DOM event.
    const eventName = mods.lazy ? 'change' : resolveTwoWayEvent(el, prop);
    listenHydrated(el, eventName, () => {
        applyValue((el as unknown as Record<string, unknown>)[prop]);
    });
}

/**
 * A control bound to a form field (#128) takes the rest of the field: it is marked invalid while the
 * field shows an error, required when the field must be filled in, and leaving it touches the field.
 * A component that declares an `error` or `required` prop gets them as props — it marks its own inner
 * control — and any other element the ARIA attributes; a native control its own `required`. A
 * component's props are read off its class, which may be defined after the binding: until then it is
 * marked as a plain element. Leaving means focus going outside the element: moving between the parts
 * of a component is not leaving it. Registered after the writer, so a debounced value is written
 * before the blur validates it.
 */
function bindFieldState(el: Element, field: TwoWayField): void {
    const tag = el.tagName.toLowerCase();
    const component = tag.includes('-');
    el.addEventListener('focusout', (e) => {
        const to = (e as FocusEvent).relatedTarget;
        if (to instanceof Node && el.contains(to)) return;
        field.blur();
    });
    const defined = signal(!component || customElements.get(tag) !== undefined);
    if (!defined.peek()) void customElements.whenDefined(tag).then(() => defined.set(true));
    /** The field's state as the prop `name` where the element has it, else as `aria-<name>`. */
    const mark = (name: 'invalid' | 'required', on: boolean, prop: string): void => {
        const asProp = component
            ? defined() && ((customElements.get(tag) as { attrs?: readonly string[] } | undefined)?.attrs ?? []).includes(prop)
            : prop in el;
        if (asProp) assignBoundProperty(el, prop, on);
        if (on && !asProp) el.setAttribute(`aria-${name}`, 'true');
        else el.removeAttribute(`aria-${name}`);
    };
    effect(() => {
        mark('invalid', field.invalid(), 'error');
        if (field.required) mark('required', true, 'required');
    });
}

/** Determine the appropriate event for two-way sync on native elements. */
function resolveTwoWayEvent(el: Element, prop: string): string {
    const tag = el.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea') {
        return prop === 'checked' ? 'change' : 'input';
    }
    if (tag === 'select') return 'change';
    // @not-a-class the event a component's two-way prop is listened on
    return `pdx-${prop}`;
}

// ─── Event Binding (@event.modifier) ───────────────────────────────

/** Key modifier → keyboard key mapping. */
const keyMap: Record<string, string | string[]> = {
    enter:  'Enter',
    escape: 'Escape',
    space:  ' ',
    tab:    'Tab',
    delete: ['Delete', 'Backspace'],
    up:     'ArrowUp',
    down:   'ArrowDown',
    left:   'ArrowLeft',
    right:  'ArrowRight',
};

/** Event binding with modifier support (.prevent, .stop, .once, .self, key filters). */
function bindEvent(el: Element, descriptor: string, handler: TemplateValue): void {
    const { type, listener, options } = eventListenerFor(descriptor, handler as EventListener);
    listenHydrated(el, type, listener, options);
}

/**
 * What `@name.modifiers="handler"` adds: the event type, the listener with the modifiers applied
 * (.prevent, .stop, .self, key filters), and the listener options (.once, .capture, .passive). Shared
 * by the template's `@event` and the host's (#133), which also has to remove it.
 */
export function eventListenerFor(descriptor: string, handler: EventListener): { type: string; listener: EventListener; options: AddEventListenerOptions } {
    const parts = descriptor.split('.');
    const eventName = parts[0];
    const modifiers = new Set(parts.slice(1));

    // addEventListener options
    const options: AddEventListenerOptions = {};
    if (modifiers.has('once')) options.once = true;
    if (modifiers.has('capture')) options.capture = true;
    if (modifiers.has('passive')) options.passive = true;

    // Fast path: no runtime modifiers needed
    const runtimeMods = new Set(modifiers);
    runtimeMods.delete('once');
    runtimeMods.delete('capture');
    runtimeMods.delete('passive');

    if (runtimeMods.size === 0) return { type: eventName, listener: handler, options };

    // Wrapped handler with runtime modifiers
    const wrapped = (e: Event) => {
        // .self — only fire if target === currentTarget
        if (runtimeMods.has('self') && e.target !== e.currentTarget) return;

        // Key filters (only for KeyboardEvent)
        if (e instanceof KeyboardEvent) {
            for (const [mod, keys] of Object.entries(keyMap)) {
                if (runtimeMods.has(mod)) {
                    const allowed = Array.isArray(keys) ? keys : [keys];
                    if (!allowed.includes(e.key)) return;
                }
            }
        }

        if (runtimeMods.has('prevent')) e.preventDefault();
        if (runtimeMods.has('stop')) e.stopPropagation();

        handler(e);
    };

    return { type: eventName, listener: wrapped, options };
}

// ─── Text Hydration ────────────────────────────────────────────────


/** Split a text node at placeholder boundaries and bind reactive values. */
function replaceTextNode(textNode: Text, values: TemplateValue[]): void {
    const parent = textNode.parentNode!;
    const content = textNode.data;

    const parts = content.split(PH_REGEX);

    for (const part of parts) {
        // Check if this part is a placeholder: extract index
        const phMatch = part.match(new RegExp(`${escapeRegex(PLACEHOLDER)}(\\d+)\u200B`));
        const value = phMatch ? values[parseInt(phMatch[1])] : undefined;

        if (value !== undefined) {
            if (typeof value === 'function') {
                // Reactive text binding
                const anchor = document.createTextNode('');
                parent.insertBefore(anchor, textNode);
                bindInterpolation(anchor, value as () => unknown);
            } else {
                // Static value
                const nodes = toNodes(value);
                for (const n of nodes) {
                    parent.insertBefore(n, textNode);
                }
            }
        } else if (part) {
            parent.insertBefore(document.createTextNode(part), textNode);
        }
    }

    parent.removeChild(textNode);
}

/**
 * Render what `value()` returns where `anchor`, an empty text node already in place, stands, and follow
 * it: a primitive is the anchor's text (`interpolationText`), a Node, a fragment or an array is put in
 * as nodes. Both render paths interpolate through it — the inline path wrote only text, so an array
 * read `a,b` in a production build and `ab` in dev (#100).
 *
 * `constant`: the compiler knows the value cannot change — a literal, or a `@for` row's track key
 * (#110). It is written once, by the same rule, outside any tracking: no effect is created, and what
 * it reads does not subscribe the render it sits in.
 */
export function bindInterpolation(anchor: Text, value: () => unknown, constant = false): void {
    // What the value rendered, and the parent it went into: kept from the first value that is not text.
    // Until then the anchor is the binding's one node and nothing is held for it — a list's cell, the
    // commonest interpolation there is, never renders anything else.
    let currentNodes: Node[] | null = null;
    let parent: Node | null = null;

    const write = (): void => {
        const result = value();
        if (currentNodes === null) {
            if (typeof result !== 'object' || result === null || (!(result instanceof Node) && !Array.isArray(result))) {
                writeText(anchor, result);
                return;
            }
            currentNodes = [anchor];
            parent = anchor.parentNode;
        }
        const ref = currentNodes[0];

        // A primitive into a single text node: the text changes in place, nothing is created.
        if (currentNodes.length === 1 && ref instanceof Text && !(result instanceof Node) && !Array.isArray(result)) {
            writeText(ref, result);
            return;
        }

        // Remove old nodes (except the first, which marks the place)
        for (let i = 1; i < currentNodes.length; i++) {
            currentNodes[i].parentNode?.removeChild(currentNodes[i]);
        }

        const newNodes = toNodes(result);

        if (newNodes.length === 0) {
            if (ref instanceof Text) ref.data = '';
            currentNodes = [ref];
        } else if (newNodes.length === 1 && newNodes[0] instanceof Text && ref instanceof Text) {
            // Optimize: update text in-place
            ref.data = (newNodes[0] as Text).data;
            currentNodes = [ref];
        } else {
            // Use the LIVE parent, not the one captured at hydration: after
            // the append to the DOM the original parent may be the dead fragment
            // (the same as replaceCommentNode).
            const refNext = ref.nextSibling;
            const liveParent = (ref.parentNode ?? parent)!;
            liveParent.removeChild(ref);
            for (const n of newNodes) {
                placePartNode(liveParent, n, refNext);
            }
            currentNodes = newNodes;
        }
    };
    if (constant) untracked(write);
    else effect(write);
}

// ─── Utilities ─────────────────────────────────────────────────────

/**
 * The text a value renders as when it is interpolated: `null`, `undefined` and `false` are empty text,
 * so `{{ user?.name }}` and `{{ busy && 'Saving…' }}` print nothing rather than a word; anything else
 * is `String(value)`, `0` included.
 *
 * The inline build writes its text nodes through this too, so a page reads the same in dev and in a
 * production build: a plain `String(value)` would show `null` and `false`.
 */
export function interpolationText(value: unknown): string {
    return value == null || value === false ? '' : String(value);
}

/**
 * Write an interpolated value as a text node's text. A number is handed to the node as it is: the DOM
 * turns it into the text `String(n)` gives, and does it outside V8's table of numbers already turned
 * into strings, which `String(n)` fills, and which grows and is not given back. A thousand ids written
 * as `String(id)` took it from 1 kB to 64 kB for the life of the page (measured in Chromium).
 *
 * The parameter says what the DOM takes, which is wider than what TypeScript's `Text` declares.
 */
export function writeText(node: { data: string | number }, value: unknown): void {
    // Two assignments, one a kind of value: one that takes a number here and a string there is a
    // mixed site to the engine, and measured 6% slower on a thousand rows created.
    if (typeof value === 'number') node.data = value;
    else node.data = interpolationText(value);
}

function toNodes(value: unknown): Node[] {
    if (value instanceof DocumentFragment) return nonEmpty(Array.from(value.childNodes));
    if (value instanceof Node) return [value];
    if (Array.isArray(value)) return nonEmpty(value.flatMap(toNodes));
    return [document.createTextNode(interpolationText(value))];
}

/**
 * At least one node: an empty text node stands in for nothing. A reactive block keeps its first
 * node as the anchor of the next render, so an empty array or fragment — no nodes — would leave the
 * anchor in place, and after a render of elements the anchor is the first element: `[a]` then `[]`
 * would keep `a` on the page.
 */
function nonEmpty(nodes: Node[]): Node[] {
    return nodes.length ? nodes : [document.createTextNode('')];
}

function escapeRegex(s: string): string {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
