// html`` rendered to a string, with no DOM (#160): what static generation writes a route's HTML with.
//
// It renders what the client would build from the same template and the same values, read once: a
// function value is called untracked, no listener is attached, no mount callback runs. The markup is
// the client's, node for node, so that hydration can adopt it (#160, part 4): every place the client
// puts content a value gave — a text, a nested template, a list — is bracketed by `<!--pdx-->` and
// `<!--/pdx-->`, because the HTML parser merges adjacent text that the client keeps apart.
//
// How each binding renders follows template.ts: `@event`, `:ref` and `attach:` write nothing; `:class.x`,
// `:style.x` and `:show` write the class and style they would set; `:prop` writes the attribute a
// property reflects on a plain element, and is handed to a component as the property; a plain
// attribute follows `setProp`. A component renders as its host, marked `data-pdx-ssr`, with its own
// render inside and its children projected into its slots as the client projects them
// (render-component.ts). Text and attribute values are escaped, bound URLs sanitised as the client
// sanitises them.

import { untracked, collectDisposers } from '../reactivity/signal';
import { withRenderMessages, type ServerI18n } from '../i18n/translate';
import { sanitizeUrlForTag } from '../security/sanitize-url';
import { styleDeclarations } from '../renderer/inline-style';
import { classText } from '../renderer/class-value';
import { twoWayAccessor } from '../renderer/two-way-value';
import { PH_EXTRACT, PH_REGEX } from '../renderer/template-plan';
import { templateTree, VOID_ELEMENTS, type TreeNode, type TreeAttribute } from './template-tree';
import { withServerRender, isDeferredTemplate, isServerBlock, isServerElement, writingInside, type DeferredTemplate, type ServerBlock, type ServerElement, type BlockMark } from './mode';
import { renderHost, type SkippedComponent } from './render-component';
import { serverBlocks } from './blocks';
// Every named reference, as the browser and the compiler decode them (#1540); server-only, off the client.
import { decodeEntities } from './html-entities';
import { isDeferredBlock } from '../renderer/deferred-block';
import { serverHeadSink, setServerHeadSink, type HeadConfig, type MetaTag, type LinkTag } from '../browser/head';

/**
 * The head a page's components set while it renders on the server (#160): what a static build writes
 * into the page. The last title set wins, as in the browser, where a page's title replaces its layout's.
 */
export interface ServerHead {
    title: string | null;
    meta: MetaTag[];
    link: LinkTag[];
}

export type { SkippedComponent } from './render-component';

/** Brackets a value's content, so that hydration finds it after the parser merged its text. */
export const PART_OPEN = '<!--pdx-->';
export const PART_CLOSE = '<!--/pdx-->';

/** A component's children, as the markup each of its slots receives. */
interface Projected {
    readonly default: string;
    readonly named: ReadonlyMap<string, string>;
}

/** The children projected into a component's slots, and the component, by the id its host carries. */
interface Projection extends Projected {
    readonly owner: number;
}

/**
 * Brackets what a slot received, so that hydration (#160, part 4) tells the component's own nodes from
 * the ones projected into it — which its parent's template rendered and binds. `owner` is the id of the
 * host whose slot it is (`data-pdx-ssr`), `name` the slot's name, empty for the default one.
 */
export const slotOpen = (owner: number, name: string): string => `<!--pdx-slot:${owner}:${name}-->`;
export const SLOT_CLOSE = '<!--/pdx-slot-->';

/** The ids of the hosts the current render has written, so that each slot names its own. */
let hostSeq = 0;

/** Where the current render reports the components it could not render. */
let skipped: SkippedComponent[] = [];

/** Render what `fn` returns — an html`` template, typically — to a string. */
export function renderToString(fn: () => unknown, i18n?: ServerI18n): string {
    return renderToStringWithReport(fn, i18n).html;
}

/** The same, with the components that rendered as empty hosts and why. */
export function renderToStringWithReport(fn: () => unknown, i18n?: ServerI18n): { html: string; skipped: SkippedComponent[]; head: ServerHead } {
    if (i18n) return withRenderMessages(i18n, () => renderToStringWithReport(fn));
    const outer = skipped;
    const outerSeq = hostSeq;
    skipped = [];
    hostSeq = 0;
    // The head this render's components set (`useHead`, `useTitle`, a `.pdx`'s `@title` and `@meta`).
    const head: ServerHead = { title: null, meta: [], link: [] };
    const collect = (set: HeadConfig): void => {
        if (set.title !== undefined) head.title = set.title;
        head.meta.push(...(set.meta ?? []));
        head.link.push(...(set.link ?? []));
    };
    const outerSink = serverHeadSink;
    setServerHeadSink(collect);
    try {
        const html = withServerRender(() => untracked(() => content(fn(), null)));
        return { html, skipped, head };
    } finally {
        setServerHeadSink(outerSink);
        skipped = outer;
        hostSeq = outerSeq;
    }
}

/**
 * A value in content: what the client's `toNodes`/`bindInterpolation` would put there, as markup.
 * `mark` is what an enclosing helper does to the nodes this value places at its top level.
 */
function content(value: unknown, slots: Projection | null, mark: BlockMark | null = null): string {
    if (typeof value === 'function') return content(untracked(value as () => unknown), slots, mark);
    if (isDeferredTemplate(value)) return renderTemplate(value, slots, mark);
    if (isDeferredBlock(value)) return renderBlock(value.visit(serverBlocks), slots, mark);
    if (isServerBlock(value)) return renderBlock(value, slots, mark);
    if (isServerElement(value)) return createdElement(value, mark);
    if (Array.isArray(value)) return value.map((v) => content(v, slots, mark)).join('');
    if (value == null || value === false) return '';
    if (typeof value === 'object') return '';
    return mark?.hidden ? SHOW_PLACEHOLDER : escapeText(String(value));
}

/** The comment a false `show()` puts in place of a top-level text node. */
const SHOW_PLACEHOLDER = '<!--show-->';

function renderTemplate(t: DeferredTemplate, slots: Projection | null, mark: BlockMark | null): string {
    return nodes(templateTree(t.strings), t.values, slots, mark);
}

/**
 * A helper's content between its markers. The branch or the rows render inside an ownership scope
 * disposed at the end, as the client disposes a branch it removes: nothing they create outlives the
 * render. The block's mark joins the one around it — a list inside a false `show()` has rows that are
 * both items and hidden, as on the client.
 */
function renderBlock(b: ServerBlock, slots: Projection | null, outer: BlockMark | null): string {
    const mark = b.mark && outer
        ? { item: b.mark.item || outer.item, hidden: b.mark.hidden || outer.hidden, attributes: { ...outer.attributes, ...b.mark.attributes } }
        : (b.mark ?? outer);
    const render = (parts: () => readonly unknown[]): string => {
        const [inner, dispose] = collectDisposers(() => untracked(() => parts().map((part) => content(part, slots, mark)).join('')));
        dispose();
        return inner;
    };
    let inner: string;
    if (b.fallback === null) inner = render(b.parts);
    else {
        // An error boundary: what the content threw while it rendered — its parts or anything they
        // render — renders the fallback in its place, as the client's boundary shows it.
        const fallback = b.fallback;
        // The fallback is marked `pdx-caught`: hydration adopts it instead of the content, which the
        // markup would not tell apart.
        try { inner = render(b.parts); } catch (error) { inner = CAUGHT + render(() => fallback(error)); }
    }
    return (b.open === null ? '' : `<!--${b.open}-->`) + inner + (b.close === null ? '' : `<!--${b.close}-->`);
}

/** What an error boundary rendered its fallback after, for hydration (#160): the comment it starts with. */
export const CAUGHT = '<!--pdx-caught-->';

/** A component's children: none. */
const NO_CHILDREN: Projected = { default: '', named: new Map() };

/**
 * An element created by its tag (ServerElement): its attributes, on a component the properties the
 * client assigns it, and its children — projected into a component's default slot.
 */
function createdElement(e: ServerElement, mark: BlockMark | null): string {
    const attrs = new Map<string, string | null>(Object.entries(e.attributes));
    for (const [name, value] of Object.entries(mark?.attributes ?? {})) attrs.set(name, value);
    if (mark?.item) attrs.set('data-pdx-item', '');
    if (mark?.hidden && e.tag !== 'svg' && e.tag !== 'math') attrs.set('style', joinStyle([attrs.get('style'), 'display: none;']));
    if (e.tag.includes('-')) {
        const children = (): string => content(e.inner, null);
        const host = componentHost(e.tag, attrs, new Map(Object.entries(e.props)),
            () => (e.inner == null ? NO_CHILDREN : { default: children(), named: new Map() }), children);
        if (host !== null) return host;
        const own = serverElements.get(e.tag);
        if (own) return ownRender(e.tag, attrs, own);
    }
    const open = openTag(e.tag, attrs);
    return VOID_ELEMENTS.has(e.tag) ? open : `${open}${content(e.inner, null)}</${e.tag}>`;
}

/**
 * What a custom element that is no component of ours writes when it is rendered to a string: the
 * attributes it adds, and its content (#160). The router's outlet writes the route it shows.
 */
export interface ServerRender {
    readonly attributes?: Readonly<Record<string, string>>;
    readonly content: unknown;
    /**
     * Run while its content is written: what the element knows about the elements inside it — the
     * outlet counts the outlets around a nested one.
     */
    readonly around?: (write: () => string) => string;
}

const serverElements = new Map<string, (attributes: ReadonlyMap<string, string | null>) => ServerRender>();

/**
 * Render `tag` — a custom element that is not a component — to a string with `render`, given the
 * attributes its template wrote. Without one, it renders as a plain element with its template's children.
 */
export function registerServerElement(tag: string, render: (attributes: ReadonlyMap<string, string | null>) => ServerRender): void {
    serverElements.set(tag, render);
}

function ownRender(tag: string, attrs: ReadonlyMap<string, string | null>, render: (attributes: ReadonlyMap<string, string | null>) => ServerRender): string {
    const rendered = render(attrs);
    const all = new Map(attrs);
    for (const [name, value] of Object.entries(rendered.attributes ?? {})) all.set(name, value);
    const write = (): string => content(rendered.content, null);
    return `${openTag(tag, all)}${rendered.around ? rendered.around(write) : write()}</${tag}>`;
}

/**
 * A component as its host, marked pre-rendered (`data-pdx-ssr`), with its own render inside and
 * `children` projected into its slots; null when the tag is no component of ours (render-component.ts).
 */
function componentHost(tag: string, attrs: ReadonlyMap<string, string | null>, props: ReadonlyMap<string, unknown>, children: () => Projected, light: () => string): string | null {
    const owner = ++hostSeq;
    // The children render after the component's own render, inside its scope, as its slots receive them.
    const host = renderHost(tag, attrs, props, (rendered) => content(rendered, { ...children(), owner }), skipped);
    if (!host) return null;
    host.attributes.set('data-pdx-ssr', String(owner));
    // A component the server could not render: its children are written as the client finds them
    // before it mounts — its light DOM, which the client projects — in a region of their own (`*`), so
    // that hydration lets its parent bind them where they are.
    if (host.skipped) {
        const children = light();
        if (children) host.inner = slotOpen(owner, '*') + children + SLOT_CLOSE;
    }
    return `${openTag(tag, host.attributes)}${host.inner}</${tag}>`;
}

/** A node list; `mark` applies to these nodes only, not to their children. */
function nodes(list: TreeNode[], values: readonly unknown[], slots: Projection | null, mark: BlockMark | null = null): string {
    let out = '';
    for (const n of list) {
        if (n.kind === 'text') out += mark?.hidden ? SHOW_PLACEHOLDER : n.raw;
        else if (n.kind === 'comment') out += `<!--${n.raw}-->`;
        else if (n.kind === 'hole') out += PART_OPEN + content(values[n.index], slots, mark) + PART_CLOSE;
        else out += element(n, values, slots, mark);
    }
    return out;
}

// ─── Elements ─────────────────────────────────────────────────────

type ElementNode = Extract<TreeNode, { kind: 'element' }>;

/** What an element's bindings wrote, unescaped: attributes, class and style built up apart, props. */
interface ElementState {
    tag: string;
    attributes: Map<string, string | null>;
    classes: string[];
    style: string[];
    /** Text a `:textContent` binding put in place of the children. */
    text: string | null;
    /** Markup an `:innerHTML` binding put in place of the children, written as it is, as the client parses it. */
    html: string | null;
    /** What `:prop` bindings hand a component, by property name. */
    props: Map<string, unknown>;
    /** A `<select>`'s bound value: written on the option it names, not on the select (#934). */
    selectValue: string | null;
    group?: unknown;
}

/**
 * The value of the `<select>` whose options are being written, while they are: the option it names is
 * marked `selected`. `value` is no attribute of a `<select>`, so the page would show its first option
 * until the client set the property. Undefined outside a select with a bound value.
 */
let selectValue: string | undefined;

// Template nodes are shared across renders. Only cache a literal opening tag, never its
// children or any request value. Keep the parent context used by virtual lists.
const staticTags = new WeakMap<ElementNode, { open: string; role: string | null; tabindex: string | null }>();
const WHOLE_BINDING = new RegExp(`^${PH_EXTRACT.source}$`);

function element(n: ElementNode, values: readonly unknown[], slots: Projection | null, mark: BlockMark | null): string {
    // The slot this template rendered, with the content projected into it (element.ts `_projectSlots`):
    // replaced by it, or left with its own default content when it has none.
    if (n.name === 'slot' && slots) {
        const name = n.attributes.find((a) => a.name === 'name')?.value ?? null;
        const projected = name ? slots.named.get(name) : slots.default;
        if (projected) return slotOpen(slots.owner, name ?? '') + projected + SLOT_CLOSE;
    }
    const cached = !mark && staticTags.get(n);
    if (cached) {
        if (n.void) return cached.open;
        const inner = writingInside({ tag: n.name, role: cached.role, tabindex: cached.tabindex }, () => nodes(n.children, values, slots));
        return `${cached.open}${inner}</${n.name}>`;
    }
    const s: ElementState = { tag: n.name, attributes: new Map(), classes: [], style: [], text: null, html: null, props: new Map(), selectValue: null };
    for (const a of n.attributes) attribute(s, a, values);
    // What the enclosing helper sets on a top-level element (list.ts `createRow`, helpers.ts `show`):
    // after the element's own bindings, as the client sets it after the template built the element.
    if (mark?.attributes) for (const [name, value] of Object.entries(mark.attributes)) s.attributes.set(name, value);
    if (mark?.item) s.attributes.set('data-pdx-item', '');
    if (mark?.hidden && n.name !== 'svg' && n.name !== 'math') s.style.push('display: none;');
    const attrs = s.attributes;
    if ('group' in s) {
        const option = attrs.get('value') ?? 'on';
        const radio = attrs.get('type')?.toLowerCase() === 'radio';
        const checked = radio ? String(s.group) === option : Array.isArray(s.group) && s.group.some(v => String(v) === option);
        if (checked) attrs.set('checked', null);
        else attrs.delete('checked');
    }
    if (s.classes.length) attrs.set('class', [attrs.get('class'), ...s.classes].filter(Boolean).join(' '));
    if (s.style.length) attrs.set('style', joinStyle([attrs.get('style'), ...s.style]));
    // An option of a select with a bound value: selected when it is the one the value names — by its
    // `value`, or by its text when it has none, as the browser matches it.
    if (n.name === 'option' && selectValue !== undefined) {
        const own = attrs.has('value') ? (attrs.get('value') ?? '') : optionText(n, values);
        if (own === selectValue) attrs.set('selected', null);
        else attrs.delete('selected');
    }

    if (n.name.includes('-')) {
        const host = componentHost(n.name, attrs, s.props, () => project(n, values, slots), () => nodes(n.children, values, slots));
        if (host !== null) return host;
        const own = serverElements.get(n.name);
        if (own) return ownRender(n.name, attrs, own);
    }
    const open = openTag(n.name, attrs);
    // An option depends on its select. Textarea children are RCDATA. Custom elements
    // and slots can acquire a renderer or a projection on a later request.
    if (!mark && !n.name.includes('-') && n.name !== 'slot' && n.name !== 'option' && n.name !== 'textarea'
        && n.attributes.every(a => a.value === null || !PH_EXTRACT.test(a.value))) {
        staticTags.set(n, { open, role: attrs.get('role') ?? null, tabindex: attrs.get('tabindex') ?? null });
    }
    if (n.void) return open;
    let inner: string;
    if (s.html !== null) inner = s.html;
    else if (s.text !== null) inner = escapeText(s.text);
    else if (n.name === 'textarea') {
        // A textarea is RCDATA. Comment markers would become part of its value.
        inner = n.children.map(child => child.kind === 'hole'
            ? escapeText(textOf(read(values[child.index])))
            : nodes([child], values, slots)).join('');
    }
    else {
        // A block among its children knows the element it is in: a virtual list reads its role.
        inner = writingInside({ tag: n.name, role: attrs.get('role') ?? null, tabindex: attrs.get('tabindex') ?? null }, () => {
            if (n.name !== 'select' || s.selectValue === null) return nodes(n.children, values, slots);
            // Its options — written by this template, through an <optgroup>, by a list — know the value.
            const outer = selectValue;
            selectValue = s.selectValue;
            try { return nodes(n.children, values, slots); } finally { selectValue = outer; }
        });
    }
    return `${open}${inner}</${n.name}>`;
}

/**
 * An `<option>`'s text, as the browser takes it for the value of one with no `value` attribute: its
 * text and its values' text, whitespace collapsed and trimmed.
 */
function optionText(n: ElementNode, values: readonly unknown[]): string {
    const text = (list: TreeNode[]): string => list.map((c) => {
        if (c.kind === 'text') return decodeEntities(c.raw);
        if (c.kind === 'hole') {
            const v = read(values[c.index]);
            return typeof v === 'string' || typeof v === 'number' ? String(v) : '';
        }
        return c.kind === 'element' ? text(c.children) : '';
    }).join('');
    return text(n.children).replace(/\s+/g, ' ').trim();
}

/** A component element's children, grouped as its slots receive them, rendered in its parent's context. */
function project(n: ElementNode, values: readonly unknown[], slots: Projection | null): Projected {
    const named = new Map<string, TreeNode[]>();
    const rest: TreeNode[] = [];
    for (const child of n.children) {
        const slot = child.kind === 'element' ? child.attributes.find((a) => a.name === 'slot')?.value ?? null : null;
        if (slot) named.set(slot, [...(named.get(slot) ?? []), child]);
        else rest.push(child);
    }
    const rendered = new Map<string, string>();
    for (const [name, group] of named) rendered.set(name, nodes(group, values, slots));
    return { default: nodes(rest, values, slots), named: rendered };
}

function openTag(name: string, attrs: ReadonlyMap<string, string | null>): string {
    let open = `<${name}`;
    for (const [attr, value] of attrs) open += value === null ? ` ${attr}` : ` ${attr}="${escapeAttr(value)}"`;
    return `${open}>`;
}

function attribute(s: ElementState, a: TreeAttribute, values: readonly unknown[]): void {
    if (a.value === null || !PH_EXTRACT.test(a.value)) {
        s.attributes.set(a.name, a.value === null ? null : decodeEntities(a.value, true));
        return;
    }
    const whole = a.value.match(WHOLE_BINDING);
    if (!whole) {
        // Static and bound parts in one value: the client concatenates them into one string.
        const joined = a.value.split(PH_REGEX).map((seg) => {
            const m = seg.match(PH_EXTRACT);
            return m ? String(read(values[Number(m[1])]) ?? '') : decodeEntities(seg, true);
        }).join('');
        binding(s, a.name, joined);
        return;
    }
    binding(s, a.name, values[Number(whole[1])]);
}

/** A bound attribute by its prefix, as template.ts routes it. */
function binding(s: ElementState, key: string, value: unknown): void {
    if (key.startsWith('@') || key === ':ref' || key.startsWith('attach:')) return;
    // A two-way value is read as the client's bindTwoWay reads it: a field, a signal, or `{ get, set }`.
    if (key.startsWith('::')) { property(s, key.slice(2).split('.')[0], twoWayAccessor(value)?.get() ?? read(value)); return; }
    if (key === ':show') { if (!read(value)) s.style.push('display: none;'); return; }
    if (key.startsWith(':class.')) { if (read(value)) s.classes.push(key.slice(7)); return; }
    if (key.startsWith(':style.')) {
        addStyle(s, key.slice(7), String(read(value) ?? ''));
        return;
    }
    if (key.startsWith(':')) { property(s, key.endsWith('.once') ? key.slice(1, -5) : key.slice(1), read(value)); return; }
    plainAttribute(s, key, read(value));
}

/** A function value is read once, untracked: the client's first run of its effect. */
function read(value: unknown): unknown {
    return typeof value === 'function' ? untracked(value as () => unknown) : value;
}

/** `setProp`: a plain attribute. */
function plainAttribute(s: ElementState, key: string, value: unknown): void {
    if (key === 'class' && typeof value === 'string') { s.attributes.set('class', value); return; }
    if (key === 'style' && typeof value === 'object' && value !== null) { addStyleObject(s, value); return; }
    if (typeof value === 'boolean') { if (value) s.attributes.set(key, ''); else s.attributes.delete(key); return; }
    if (/^on/i.test(key)) { s.attributes.delete(key); return; }
    if (value == null || value === false) { s.attributes.delete(key); return; }
    setUrlOrString(s, key, value);
}

/** Attribute names that differ from their property, as template.ts maps them. */
const ATTR_TO_PROP: Record<string, string> = {
    class: 'className', for: 'htmlFor', tabindex: 'tabIndex', readonly: 'readOnly', maxlength: 'maxLength',
    cellspacing: 'cellSpacing', cellpadding: 'cellPadding', rowspan: 'rowSpan', colspan: 'colSpan',
    usemap: 'useMap', frameborder: 'frameBorder', contenteditable: 'contentEditable',
    textcontent: 'textContent', innertext: 'innerText', innerhtml: 'innerHTML',
};
/**
 * A plain element's properties that have no attribute: bound, they write nothing in the markup. In
 * lower case: a binding's name reaches here as the HTML parser wrote it, `:selectedIndex` as
 * `selectedindex`.
 */
const UNREFLECTED = new Set(['indeterminate', 'outerhtml', 'valueasnumber', 'valueasdate', 'selectedindex', 'defaultvalue']);
const URL_PROPS = new Set(['href', 'src', 'action', 'formaction', 'xlink:href', 'poster']);

/**
 * `:prop` (template.ts `bindProperty`): on a component, the property its parent assigns (aria-* and
 * data-* stay attributes); on a plain element, the attribute the property reflects.
 */
function property(s: ElementState, prop: string, value: unknown): void {
    const camel = ATTR_TO_PROP[prop] ?? prop.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    const aria = prop.startsWith('aria-') || prop.startsWith('data-');
    if (s.tag.includes('-') && !aria) { s.props.set(camel, value); return; }
    // The name as the HTML parser leaves it, lower case, is compared: `:textContent` arrives as
    // `textcontent`, and matched in camel case it was written as an attribute of that name instead of
    // the element's content, where the client's compiled render puts it.
    const lower = camel.toLowerCase();
    if (lower === 'classname') { for (const t of classText(value).split(/\s+/).filter(Boolean)) s.classes.push(t); return; }
    if (lower === 'textcontent' || lower === 'innertext') { s.text = textOf(value); s.html = null; return; }
    // The markup a page was handed — rendered markdown, a CMS field — as the client's `innerHTML`
    // parses it: written as it is, not escaped. It is the same sink in the browser.
    if (lower === 'innerhtml') { s.html = textOf(value); s.text = null; return; }
    if (UNREFLECTED.has(lower)) return;
    if (camel === 'style') {
        if (value != null) {
            if (typeof value === 'object') addStyleObject(s, value);
            else s.style.push(String(value));
        }
        return;
    }
    if (camel === 'group' && s.tag === 'input') { s.group = value; return; }
    if (camel === 'value' && s.tag === 'textarea') { s.text = textOf(value); return; }
    if (camel === 'value' && s.tag === 'select') { s.selectValue = value == null ? null : String(value); return; }
    const attr = aria ? prop : prop.toLowerCase();
    if (value == null || value === false) { s.attributes.delete(attr); return; }
    if (value === true) { s.attributes.set(attr, ''); return; }
    setUrlOrString(s, attr, value);
}

function setUrlOrString(s: ElementState, key: string, value: unknown): void {
    if (URL_PROPS.has(key.toLowerCase())) {
        const safe = sanitizeUrlForTag(s.tag, key, value);
        if (safe == null) s.attributes.delete(key); else s.attributes.set(key, safe);
        return;
    }
    s.attributes.set(key, String(value));
}

/**
 * Declarations from the static attribute and the bindings, as one style attribute: each piece closed
 * with its `;`, since an author's `style="color: red"` has none and the next declaration must not run
 * into its value.
 */
function joinStyle(pieces: ReadonlyArray<string | null | undefined>): string {
    return pieces.map((p) => (p ?? '').trim()).filter(Boolean).map((p) => (p.endsWith(';') ? p : `${p};`)).join(' ');
}

/** setProperty(name, '') removes a declaration. Writing "height: ;" instead leaves
 * an invalid style attribute on a server-rendered element even after hydration. */
function addStyle(s: ElementState, name: string, value: string): void {
    if (value !== '') s.style.push(`${name}: ${value};`);
}

function addStyleObject(s: ElementState, value: object): void {
    for (const [name, v] of styleDeclarations(value)) addStyle(s, name, v);
}

/** `interpolationText`: null, undefined and false are no text. */
function textOf(value: unknown): string {
    return value == null || value === false ? '' : String(value);
}

function escapeText(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttr(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
