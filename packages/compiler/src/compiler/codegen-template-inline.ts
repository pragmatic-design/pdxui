// Inline DOM construction codegen: the render path of every .pdx, in dev and in a build (#107).
// Generates imperative DOM code instead of html`` tagged templates: no innerHTML parsing, no
// placeholder regex, no bindAttribute dispatch. Each block's static markup is built once and cloned,
// and the render binds the nodes a compile-time walk reaches (inline-static-tree.ts, #109).

import { awaitTimingArg, deferLoadFn, extractLoopInvariants, generateTransition, virtualOptions } from './codegen-template';
import type {
    TemplateNode, IfNode, ForNode, SwitchNode, RequireNode,
    InterpolationNode, ShowNode, PortalNode, DeferNode, HydrateNode, TryNode, AwaitNode, LetNode,
    CustomDirectiveNode, RenderNode, SnippetNode,
} from '../parser/template';
import { parseTemplate } from '../parser/template';
import { maskNonCode } from './tokenizer';
import { compactText, preservesWhitespace } from './minify';
import type { ScriptSnippet } from './script-analyzer-types';
import { prefixCtx, callSignals, isRowBinding, withLoopScope, withBoundaryScope, withPlainLocals, trackKeyArg, pipeChain } from './codegen-prefix';
import { renderSnippetCall, snippetSourceOf } from './snippet-calls';
import { createCompileContext, type CompileContext } from './compile-context';
import { boundPropName, checkStaticAttribute } from './codegen-prop-names';
import { BindingDedup } from './inline-dedup';
import { buildEventHandler, templateEventHandler, dynamicComponentCall, rewriteTwoWayAccessor } from './codegen-template-rewrite';
import { expandAttributeForms, gestureOf, gestureValue, type Gesture } from './codegen-attribute-forms';
import { isSingleElementBody, withoutEdgeWhitespace } from './show-single-element';
import { soleControlFlow } from './inline-sole-block';
import { ifChain, type IfChain } from './if-chain';
import { hasNativeProperty } from './native-properties';
import { templateMark, htmlOriginOf, attributeOrigins } from './codegen-origins';
import { originMark } from './sourcemap';
import { arrowOf, jsQuote, jsString } from './js-literal';
import { deferTriggerOptions, hydrateTriggerOptions, onlyWhenCondition } from './defer-triggers';
import { StaticTree, type TemplateHoists } from './inline-static-tree';
import { isConstantBinding, withRowKey, withRowValue } from './codegen-constant-bindings';
import { isTextExpression } from './codegen-text-bindings';
import { mountValue } from './codegen-mount-values';
import { GROUP, groupLines } from './inline-bind-group';
import { isStaticRow, isValueRow } from './static-rows';
import { specialisedClassBinding } from './inline-class-binding';
import { delegableHandler } from './inline-event-delegation';
import { rewriteKeyedSelectors, selectorName } from './inline-keyed-selector';
import { selectionSiteOf } from './inline-row-selection';
import { decodeEntities } from './html-entities';

// ─── Constants ────────────────────────────────────────────────────

/** The HTML void elements: no content, no closing tag. The html`` rewrite expands `<x />` of any other. */
export const VOID_ELEMENTS = new Set([
    'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
    'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

/**
 * Bound names whose value is a URL: the inline path hands them to core's `sanitizeBoundUrl`.
 * A copy of core's list (`URL_PROPS` in renderer/template.ts, `URL_ATTRS` in renderer/dom.ts),
 * because the compiler does not import core; `inline-url-binding.test.ts` fails if they differ.
 */
export const URL_BINDINGS = new Set(['href', 'src', 'action', 'formaction', 'xlink:href', 'poster']);

/**
 * Properties that are false when their attribute is absent, by attribute name: a binding of one whose
 * value at mount is `false` has nothing to write into the markup (#1275). Any other property's default
 * is the element's, which the compiler does not know: `:value` false would write "false".
 */
const BOOLEAN_PROPERTIES = new Set(['disabled', 'checked', 'hidden', 'readonly', 'required', 'multiple', 'selected', 'open', 'inert', 'autofocus']);

/**
 * HTML attribute names whose DOM property is spelled differently. A copy of core's `ATTR_TO_PROP`
 * (renderer/template.ts), because the compiler does not import core; `inline-attr-to-prop.test.ts`
 * fails if they differ. Without it `:tabindex` would assign `el["tabindex"]`, a property nobody reads.
 * `class` is here for the parity of the table; `:class` itself compiles to `classBind`.
 */
export const ATTR_TO_PROP: Record<string, string> = {
    class: 'className',
    for: 'htmlFor',
    tabindex: 'tabIndex',
    readonly: 'readOnly',
    maxlength: 'maxLength',
    cellspacing: 'cellSpacing',
    cellpadding: 'cellPadding',
    rowspan: 'rowSpan',
    colspan: 'colSpan',
    usemap: 'useMap',
    frameborder: 'frameBorder',
    contenteditable: 'contentEditable',
    textcontent: 'textContent',
    innertext: 'innerText',
    innerhtml: 'innerHTML',
};

// Only aliases shared by every HTML element apply to a custom element. The
// others belong to specific native elements (input.readOnly, label.htmlFor).
export const GLOBAL_ALIASES = new Set(['class', 'tabindex', 'contenteditable', 'textcontent', 'innertext', 'innerhtml']);

const SVG_NS = 'http://www.w3.org/2000/svg';

function startsWithTableRow(body: TemplateNode[]): boolean {
    const first = body.find(n => n.type !== 'html' || n.content.trim() !== '');
    return first?.type === 'html' && /^\s*<tr(?=[\s>])/i.test(first.content);
}

/**
 * Elements whose whitespace-only text CSS ignores: between table-internal boxes it generates no box
 * (CSS 2.1 §17.2.1, anonymous table objects). A cell, `<td>` or `<th>`, is not one: its text is content.
 */
const TABLE_INTERNAL = new Set(['table', 'thead', 'tbody', 'tfoot', 'tr', 'colgroup']);

/**
 * Properties an SVG element can ASSIGN. Its other DOM properties of the same name as an attribute —
 * `width`, `x`, `href`, `className` — are read-only SVGAnimated* views, so a bound name on SVG is
 * written as the attribute, as core's `bindProperty` does.
 */
const SVG_WRITABLE_PROPS = new Set(['textContent', 'innerHTML', 'style']);

/** What the generator needs to know about the element a binding sits on. */
interface ElementKind {
    /** A custom element (its tag has a hyphen): a hyphenated name is its camelCase prop. */
    custom: boolean;
    /** In the SVG namespace: bound names are attributes, save the writable properties above. */
    svg: boolean;
    /** The element name, lowercase: a component's bound names are resolved against its props. */
    tag: string;
}

/**
 * Is `prop` written with setAttribute rather than assigned? The rule is core's `bindProperty`:
 * aria-* and data-* always; a name with `:` (it cannot be a property); on SVG every name but the
 * writable ones; on a plain element a name with `-`, which a JavaScript property cannot contain.
 * A hyphenated name on a component is its prop, camelCased by `propName`.
 */
function isAttributeBinding(prop: string, kind: ElementKind): boolean {
    if (prop.startsWith('aria-') || prop.startsWith('data-') || prop.includes(':')) return true;
    if (kind.svg) return !SVG_WRITABLE_PROPS.has(prop);
    return !kind.custom && prop.includes('-');
}

/**
 * The property a bound name assigns: `tabindex` is `tabIndex` (core's `ATTR_TO_PROP`, on every
 * element, as core maps it), and a component's `item-height` is its `itemHeight` prop.
 */
function propName(prop: string, kind: ElementKind): string {
    const mapped = !kind.custom || GLOBAL_ALIASES.has(prop) ? ATTR_TO_PROP[prop] : undefined;
    if (mapped) return mapped;
    return kind.custom ? prop.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()) : prop;
}

const KEY_MAP: Record<string, string | string[]> = {
    enter: 'Enter', escape: 'Escape', space: ' ', tab: 'Tab',
    delete: ['Delete', 'Backspace'],
    up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
};

// ─── Public API ───────────────────────────────────────────────────

/**
 * Generate imperative DOM construction code from template AST. Returns an IIFE.
 *
 * Each block's static-markup builder and walk are module-level declarations: given `hoists`, they are
 * pushed there for the caller to write before the component; without it they open the IIFE itself, so
 * the expression stands on its own.
 */
export function generateInlineNodes(nodes: TemplateNode[], imports: Set<string>, ctx?: CompileContext, hoists?: TemplateHoists): string {
    const own: TemplateHoists = hoists ?? { lines: [], count: 0 };
    const gen = new InlineGen(imports, 0, ctx, false, own);
    // A production build shares a binding repeated at the top level of the render (inline-dedup.ts).
    // Not on the server (#160): its render runs once, and its bindings are written into the html``.
    if (ctx?.production && !ctx.ssr) gen.dedup = new BindingDedup();
    gen.root(nodes);
    return gen.build(hoists ? [] : own.lines);
}

/**
 * The script's template `@snippet`s (#489), each a function declaration of the render: declared, so
 * a `@render` above it in the render's code finds it. Their blocks' builders go to `hoists`.
 */
export function generateScriptSnippets(snippets: readonly ScriptSnippet[], imports: Set<string>, ctx: CompileContext, hoists: TemplateHoists): string[] {
    return snippets.map(s => new InlineGen(imports, 0, ctx, false, hoists).scriptSnippet(s));
}

// ─── Generator ────────────────────────────────────────────────────

function conflictsWithRowCode(names: Iterable<string> | null | undefined): boolean {
    if (names) {
        for (const name of names) if (name === '__rowBlock' || /^__el\d+$/.test(name)) return true;
    }
    return false;
}

class InlineGen {
    /** The render's statements: the dynamic work. The static markup is in `tree`. */
    private lines: string[] = [];
    // A native select can only apply its value once its options have been inserted
    // and their bound values written. Keep the original line until the end tag so
    // the static tree still records this element as a binding target.
    private selectValue?: { depth: number; line: number };
    private idx: number;
    private readonly tree = new StaticTree();
    /** Where every block's builder and walk are declared, shared by the generators of one render. */
    private readonly hoists: TemplateHoists;
    /** The tags this block and the blocks inside it create — `@defer` loads them. */
    private readonly tags = new Set<string>();
    /** Parallel to the open elements: whether that element's children are in the SVG namespace. */
    private svgStack: boolean[] = [];
    /** Whether the top level of this generator is inside an <svg> (a block body within one). */
    private readonly baseSvg: boolean;
    /** Parallel to the open elements: whether that element is table-internal (`TABLE_INTERNAL`). */
    private tableStack: boolean[] = [];
    /** Whether the top level of this generator is placed in a table-internal element (a row's body). */
    private readonly baseTable: boolean;
    /** Parallel to the open elements: whether that element is, or is under, a component. */
    private opaqueStack: boolean[] = [];
    /** Whether this generator's top level is under a component or in a @portal: its events stay direct (#113). */
    private readonly baseOpaque: boolean;
    /** Parallel to the open elements: whether that element is a component, whose children it projects. */
    private hostStack: boolean[] = [];
    private preserveStack: boolean[] = [];
    private preservesText(): boolean { return this.preserveStack.at(-1) ?? false; }
    /** Whether `sole`, the node a block is alone, draws between markers (`place`'s `block`). */
    private soleBlock = true;
    /** A ref or attachment can inspect the tree during binding, before insertion. */
    private exposesParent = false;
    /**
     * Whether this generator's top level is a component's children: a block's body, the block placed
     * among them. A block placed there is handed to core's `slotted`, which projects it as one unit (#1957).
     */
    private readonly baseHost: boolean;
    private imports: Set<string>;
    private ctx: CompileContext;
    /** Loop-invariant reads already hoisted in THIS block: signal name to the computed holding it. */
    private li = new Map<string, string>();
    /** The top-level generator's binding deduplication; a block body's generator has none. */
    dedup: BindingDedup | null = null;
    /** The bindings written with this block's group (#1275; inline-bind-group), resolved when it is done. */
    private grouped = 0;
    /**
     * For each of them, in order, the value the static markup holds for it — a JS literal — or null when
     * none is known (#1275; codegen-mount-values). `bindGroup` takes them as written.
     */
    private held: Array<string | null> = [];
    /** The static attributes of the element whose attributes are being read, by lower-case name. */
    private staticNames = new Set<string>();
    /** Whether that element has a `:style.x`, which a grouped `:style` written last would wipe. */
    private styleParts = false;

    constructor(imports: Set<string>, startIdx: number, ctx: CompileContext | undefined, baseSvg: boolean, hoists: TemplateHoists, baseTable = false, baseOpaque = false, baseHost = false) {
        this.imports = imports;
        this.idx = startIdx;
        this.baseSvg = baseSvg;
        this.baseTable = baseTable;
        this.baseOpaque = baseOpaque;
        this.baseHost = baseHost;
        this.hoists = hoists;
        // Fallback context for backward compat (tests that don't pass ctx). Built by the factory
        // rather than spelled out: an inline literal would silently go stale every time
        // CompileContext gains a field.
        this.ctx = ctx ?? createCompileContext();
    }

    private v(prefix = 'el'): string { return `__${prefix}${this.idx++}`; }
    /** The origin mark the next line written carries: set just before a node's statement. */
    private pending = '';
    /** The condition of a one-element `@show`, bound on the next element opened (#129). */
    private showNext: string | null = null;
    /**
     * Set (to null) when this generator writes a block that is one control-flow node alone: `place`
     * then records the node's expression here instead of putting it in the markup (#685).
     */
    private sole: string | null | undefined = undefined;
    private out(line: string): void {
        // Asked only for a line that is written: a site declares itself before the list.
        if (!this.tree.discarding()) this.lines.push(this.pending + this.selectionSite(line));
        this.pending = '';
    }

    /**
     * `line`, or — in a value row, when it is an effect that follows from the row's selection alone —
     * the call that writes it as a selection site (inline-row-selection.ts): the site is declared once
     * before the list, beside the rows' handlers, and the list follows the selector for its rows.
     */
    private selectionSite(line: string): string {
        const row = this.ctx.rowSelection;
        if (!row || this.ctx.rowHandlers === null || !line.startsWith('effect(')) return line;
        const found = selectionSiteOf(line, row.key);
        if (!found) return line;
        const site = this.v('ss');
        this.ctx.rowHandlers.push(`const ${site}=(${found.el},__on)=>{${found.body}};`);
        // What the key is compared with, read by a function declared beside the site: by the row as it
        // is built, outside any effect, and by the list's one effect. Declared there, and not written
        // in the row, it is not a read the loop lifts into a computed.
        const signal = found.selector.slice(selectorName('').length);
        let followed = row.sites.get(signal);
        if (!followed) {
            followed = { source: this.v('sr'), sites: [] };
            row.sites.set(signal, followed);
            this.ctx.rowHandlers.push(`const ${followed.source}=()=>ctx.${signal}();`);
        }
        followed.sites.push(site);
        this.imports.add('selectRow');
        // A row the server rendered may show another selection: there the site is always written.
        return `selectRow(${found.el},${site},${row.key},${followed.source}${found.idle && !this.ctx.hydrate ? ',true' : ''});`;
    }

    /**
     * Put the node `expr` evaluates to where the walk has reached: an empty text node in the static
     * markup marks the place, and the render replaces it. `guard`: `expr` may not be a Node, and then
     * the marker is only removed.
     */
    /** `block`: what is placed draws between two markers, a block a component's children may hold (#1957). */
    private place(expr: string, guard = false, block = true): void {
        if (this.tree.discarding()) return;
        // A block that is this node alone returns it, unplaced (`soleBlock`, #685).
        if (this.sole !== undefined && !guard) { this.sole = expr; this.soleBlock = block; return; }
        // On the server (#160) the place is a hole of the block's html``; what is not a fragment —
        // the only nodes there are — renders nothing, as the client removes the marker.
        if (this.ctx.ssr) { this.tree.hole(guard ? `${expr} instanceof DocumentFragment?${expr}:null` : expr); return; }
        const m = this.v('m');
        this.tree.anchor(m);
        if (this.ctx.hydrate) {
            // Hydrating (#160): core's placePart puts the block in place, or has it take over what the
            // server wrote there.
            this.imports.add('placePart');
            this.out(guard
                ? `placePart(${m},${expr} instanceof Node?${expr}:document.createDocumentFragment());`
                : `placePart(${m},${expr});`);
            return;
        }
        this.out(guard
            ? `if(${expr} instanceof Node)${m}.replaceWith(${expr});else ${m}.remove();`
            : `${m}.replaceWith(${block ? this.slotted(expr) : expr});`);
    }
    /** Are the elements created here, under the current parent, SVG? */
    private childrenSvg(): boolean { return this.svgStack[this.svgStack.length - 1] ?? this.baseSvg; }
    /** Is the current parent table-internal, where whitespace-only text renders nothing? */
    private inTable(): boolean { return this.tableStack[this.tableStack.length - 1] ?? this.baseTable; }
    /** Is the current parent a component, under one, or in a @portal? */
    private opaque(): boolean { return this.opaqueStack[this.opaqueStack.length - 1] ?? this.baseOpaque; }
    /**
     * Is what is placed here a component's child, which it projects? Not on the server, nor hydrating:
     * a host whose children the server wrote never projects them.
     */
    private hostChild(): boolean {
        return !this.ctx.ssr && !this.ctx.hydrate && (this.hostStack[this.hostStack.length - 1] ?? this.baseHost);
    }
    /** `expr`, a block, handed to core's `slotted` when it is a component's child (#1957). */
    private slotted(expr: string): string {
        if (!this.hostChild()) return expr;
        this.imports.add('slotted');
        return `slotted(${expr})`;
    }
    private read(expr: string): string {
        const code = callSignals(prefixCtx(expr, this.ctx), this.ctx);
        if (this.ctx.rowKeys.length === 0) return code;
        // In a @for, `key === sig` reads a keyed selector: a change of sig re-runs two rows (#117).
        const keys = this.ctx.rowKeys.map(k => callSignals(prefixCtx(k, this.ctx), this.ctx));
        return rewriteKeyedSelectors(code, keys, (name) => this.ctx.selectors.add(name));
    }
    /** A binding's value as written: shared with its repeats when this generator deduplicates. */
    private shared(value: string): string { return this.dedup ? this.dedup.share(value) : value; }

    /**
     * On the server (#160): a binding written into the element's tag in the block's html``,
     * `name=${value}`, which core renders as its client binds it. Listeners, refs, gestures and
     * attachments are the client's and write nothing.
     */
    private serverBind(el: string, name: string, value: string): void { this.tree.bound(el, name, value); }

    walk(nodes: TemplateNode[]): void {
        for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i];
            // Inside `<component :is>…</component>` only the markup is read, to find the closing tag.
            if (this.tree.discarding() && node.type !== 'html') continue;
            switch (node.type) {
                case 'html': this.html(node.content, htmlOriginOf(this.ctx, node), node.raw === true); break;
                case 'interpolation': this.interp(node); break;
                case 'if': this.ifN(node); break;
                case 'for': {
                    // Otherwise HTML parsing inserts a tbody after the opening marker. Hydration
                    // then cannot adopt the range and discards edits made before the first render.
                    const section = !node.virtual && this.tree.openElement()?.tag.toLowerCase() === 'table'
                        && startsWithTableRow(node.body) && (!node.emptyBody?.length || startsWithTableRow(node.emptyBody));
                    if (section) this.html('<tbody>');
                    this.forN(node);
                    if (section) this.html('</tbody>');
                    break;
                }
                case 'switch': this.switchN(node); break;
                case 'require': this.requireN(node); break;
                case 'show': this.showN(node); break;
                case 'portal': this.portalN(node); break;
                case 'defer': this.deferN(node); break;
                case 'hydrate': this.hydrateN(node); break;
                case 'try': this.tryN(node); break;
                case 'await': this.awaitN(node); break;
                case 'let': {
                    // Evaluate the initializer in the previous scope. Later declarations may
                    // shadow this one without redeclaring a JS binding or a compiler helper.
                    const getter = this.letN(node);
                    return withLoopScope({ item: node.name }, true, this.ctx, () => this.walk(nodes.slice(i + 1)), getter);
                }
                case 'custom-directive': this.customDirectiveN(node as CustomDirectiveNode); break;
                // An alpha scoped slot: PDX_REMOVED_FORM, and nothing rendered (#492).
                case 'removed-slot': break;
                case 'render': this.renderN(node); break;
                case 'snippet': this.snippetN(node); break;
                default:
                    // NOT a silent break. A node type this generator cannot render would vanish
                    // from the module without a trace. A warning is the difference between a
                    // missing feature and an invisible one.
                    this.ctx.warnings.push({
                        code: 'PDX_INLINE_NODE_UNSUPPORTED',
                        severity: 'warn',
                        message: `The inline render path cannot compile a '${(node as { type: string }).type}' node, so it was left out.`,
                        hint: 'Open an issue naming this node type.',
                    });
                    break;
            }
        }
    }

    /**
     * `@render row(it, i)` (#489): core's renderSnippet calls the snippet with the arguments, in this
     * block's scope, and again when the snippet or an argument changes. `@else { … }` is its fallback.
     */
    private renderN(node: RenderNode): void {
        this.imports.add('renderSnippet');
        const args = node.args.map(a => this.read(a));
        const fallback = node.fallback ? `()=>{${this.sub(node.fallback)}}` : null;
        this.place(renderSnippetCall(snippetSourceOf(node.name, this.ctx), args, fallback));
    }

    /**
     * `@snippet row(u, i) { … }` inside a component's tag (#489): the template is assigned to that
     * element's `row` property, before the element connects. Its body is this path's own block, with
     * the parameters as plain locals; opaque, as the content of a component's tag is (#113).
     */
    private snippetN(node: SnippetNode): void {
        const host = this.tree.openElement();
        if (!host || !host.tag.includes('-')) {
            throw new Error(`@snippet ${node.name} is not inside a component's tag: it fills a slot of the component it is written in.`);
        }
        const body = withPlainLocals(node.params, this.ctx, () => this.block(node.body, true, false).code);
        const snippet = `(${node.params.join(',')})=>{${body}}`;
        // On the server the template is the component's property, handed to it as its parent's
        // other properties are (#160): through a getter, as every bound value is, so that the string
        // renderer reads the function instead of calling it.
        if (this.ctx.ssr) { this.serverBind(host.v, `:${node.name}`, `()=>${snippet}`); return; }
        this.tree.target(host.v);
        this.out(`${host.v}[${jsQuote(node.name)}]=${snippet};`);
    }

    /** A script `@snippet` with a template body (#489): a function of the render, hoisted. */
    scriptSnippet(snippet: ScriptSnippet): string {
        const nodes = parseTemplate(snippet.body);
        const body = withPlainLocals(snippet.params, this.ctx, () => this.block(nodes).code);
        return `function ${snippet.name}(${snippet.params.join(',')}){${body}}`;
    }

    // ─── HTML Fragment Parsing ────────────────────────────────

    /** `raw`: an @raw block, whose unquoted `${…}` is text, not a value the compiler wrote. */
    html(content: string, at: ((k: number) => number | null) | null = null, raw = false): void {
        let i = 0;
        while (i < content.length) {
            if (content[i] !== '<') {
                const next = content.indexOf('<', i);
                const text = content.slice(i, next === -1 ? content.length : next);
                // Whitespace-only text is one space, as the browser's parser keeps it in dev: emitting
                // nothing would make two inline siblings run together in a build. Inside a
                // table-internal element it renders nothing at all — CSS 2.1 §17.2.1 — and is not
                // emitted: a node per gap on every row of a table (#111).
                const blank = /^\s+$/.test(text);
                if (text && !(blank && this.inTable())) {
                    const preserve = raw || this.preservesText();
                    const value = !preserve && this.ctx.minify ? compactText(text) : text;
                    this.tree.text(blank && !preserve ? ' ' : decodeEntities(value), raw);
                }
                i = next === -1 ? content.length : next;
                continue;
            }
            if (content[i + 1] === '/') {
                const end = content.indexOf('>', i);
                if (this.selectValue && this.selectValue.depth === this.tree.depth()) {
                    const [binding] = this.lines.splice(this.selectValue.line, 1);
                    this.lines.push(binding);
                    this.selectValue = undefined;
                }
                if (this.tree.depth() > 0) { this.tree.close(); this.svgStack.pop(); this.tableStack.pop(); this.opaqueStack.pop(); this.hostStack.pop(); this.preserveStack.pop(); }
                i = end === -1 ? content.length : end + 1;
            } else if (content[i + 1] === '!') {
                const end = content.indexOf('-->', i);
                i = end === -1 ? content.length : end + 3;
            } else {
                const tagEnd = this.tagEnd(content, i);
                const tagStart = i;
                this.openTag(content.slice(i, tagEnd + 1), at ? (k) => at(tagStart + k) : null, raw);
                i = tagEnd + 1;
            }
        }
    }

    /**
     * Where the tag opened at `start` ends.
     *
     * Quoted values are skipped, and so is an unquoted `${…}` value — which is not a nicety: the
     * form binding pass injects `:error=${() => ctx.f?.error()}` on every `<pdx-form-field>`, and
     * `=>` contains a `>`. Without this the tag would end inside the arrow, the rest of it would
     * become a text node, and the module would not parse at all. An author never writes `${…}` in
     * an attribute — rule 7 of CONTRIBUTING.md — but the compiler does.
     */
    private tagEnd(s: string, start: number): number {
        let inQ = false, qCh = '';
        for (let i = start + 1; i < s.length; i++) {
            if (inQ) { if (s[i] === qCh) inQ = false; continue; }
            if (s[i] === '"' || s[i] === "'") { inQ = true; qCh = s[i]; continue; }
            if (s[i] === '$' && s[i + 1] === '{') { i = this.matchBrace(s, i + 1); continue; }
            if (s[i] === '>') return i;
        }
        return s.length - 1;
    }

    private openTag(tag: string, at: ((k: number) => number | null) | null = null, raw = false): void {
        const nm = tag.match(/^<([\w-]+)/);
        if (!nm) return;
        const name = nm[1];
        const isVoid = VOID_ELEMENTS.has(name) || tag.endsWith('/>');
        // `<component :is>` is the dynamic component, as on the template path — not an element named
        // `component` with `@keepAlive` read as an event and compiled to `batchHandler(() => )` (#200).
        const dynamicCall = name === 'component' && !raw ? dynamicComponentCall(tag, this.ctx) : null;
        if (dynamicCall) {
            this.imports.add('dynamic');
            const node = this.v();
            this.out(`const ${node} = ${dynamicCall};`);
            this.place(node, false, false);
            // Its closing tag pops something: content nothing renders, as the template path drops
            // what is written between the tags (#358).
            if (!isVoid) {
                this.tree.openSink();
                this.svgStack.push(false);
                this.tableStack.push(false);
                this.opaqueStack.push(true);
                this.hostStack.push(false);
                this.preserveStack.push(false);
            }
            return;
        }
        // <svg> and everything inside it live in the SVG namespace: created with createElement they
        // would be HTML elements that draw nothing. foreignObject's children are HTML again.
        const svg = name === 'svg' || this.childrenSvg();
        const kind: ElementKind = { custom: !svg && name.includes('-'), svg, tag: name.toLowerCase() };

        const el = this.v();
        if (!this.tree.discarding()) this.tags.add(kind.tag);
        this.tree.element(el, svg
            ? `__d.createElementNS(${jsString(SVG_NS)}, ${jsQuote(name)})`
            : `__d.createElement(${jsQuote(name)})`, isVoid, name, svg);
        // An element the render binds — an attribute that became a statement of the render — is one
        // the walk reaches.
        const before = this.lines.length;
        this.attrs(tag, el, kind, at ? attributeOrigins(tag, at) : null, raw);
        if (this.showNext !== null) {
            this.pending = '';
            this.showBind(el, this.showNext);
            this.showNext = null;
        }
        if (this.lines.length > before) this.tree.target(el);
        if (!isVoid) {
            this.svgStack.push(svg && name !== 'foreignObject');
            this.tableStack.push(!svg && TABLE_INTERNAL.has(kind.tag));
            this.opaqueStack.push(this.opaque() || name.includes('-'));
            this.hostStack.push(kind.custom);
            this.preserveStack.push(this.preservesText() || preservesWhitespace(kind.tag));
        }
    }

    // ─── Attribute Processing ─────────────────────────────────

    private attrs(tag: string, el: string, kind: ElementKind, origins: Map<string, number> | null = null, raw = false): void {
        // :class / :style objects → :class.x / :style.x, the expansion the template path shares: read
        // raw, the object reached classBind as "[object Object]" and propBind as a whole el.style (#96).
        if (!raw) {
            tag = expandAttributeForms(tag, (name, from) => {
                const o = origins?.get(from);
                if (origins && o != null) origins.set(name, o);
            });
        }
        const sp = tag.indexOf(' ');
        if (sp === -1) return;
        const s = tag.slice(sp, tag.endsWith('/>') ? -2 : -1);
        // Match attribute names plus quoted OR unquoted ${...} values. The form-binding
        // pass injects pre-rewritten interpolations like `:checked=${() => ctx.f?.value()}`;
        // those must be detected (not silently produce `el["checked"] = ;`).
        // Groups: [1]=name  [2]/[3]=quoted value  [4]=`${` opening an unquoted value.
        // Names take `-` and `:` — `:aria-label`, `:xlink:href`, `@pdx-change`, `xlink:href` — and
        // `.` for modifiers. Without them `:aria-label` would match `:aria` with an empty value and
        // the module would not parse. A two-way name takes `(digits)` too: `::value.debounce(300)` (#126).
        const re = /(::(?:[\w.:-]|\(\d+\))+|:[\w.:-]+|@[\w.:-]+|[\w:-]+)(?:=(?:"([^"]*)"|'([^']*)'|(\$\{)))?/g;
        // The static class is written FIRST, whichever side of the class bindings it sits on: `:class`
        // and `:class.x` add and remove their own classes through classList, and a static
        // setAttribute("class") after them would wipe what they had added. The attribute, not
        // `className`: on SVG that is a read-only SVGAnimatedString.
        // Match: ` class="a b"` (not `:class`, not `data-class`)  Groups: [1]/[2]=the value
        const staticClass = /\sclass=(?:"([^"]*)"|'([^']*)')/.exec(s);
        const staticClassValue = staticClass ? (staticClass[1] ?? staticClass[2]) : '';
        // Match: a `:class.x` binding, after the object expansion above. Groups: [1]=the class
        const toggled = [...s.matchAll(/\s:class\.([\w-]+)/g)].map(t => t[1]);
        if (staticClass) this.tree.attribute(el, 'class', staticClassValue);
        // What a binding of this element may write into the markup (#1275): not an attribute the tag
        // writes itself, on either side of it. A word of a quoted value may read as a name here, and
        // only keeps a value out of the markup.
        // Match: a name not preceded by `:` or `@`, before `=`, a space or the end. Groups: [1]=name
        this.staticNames = new Set([...s.matchAll(/(?:^|\s)([A-Za-z][\w:-]*)(?=[\s=]|$)/g)].map(x => x[1].toLowerCase()));
        // Match: a `:style.x` binding. A `:style` beside one keeps its own effect, at its place.
        this.styleParts = /\s:style\./.test(s);
        let shortcuts: Set<string> | undefined;
        let m;
        while ((m = re.exec(s)) !== null) {
            const n = m[1];
            let val = m[2] ?? m[3] ?? '';
            let preRewritten = false;
            // `:value` with no value reads the identifier of the same name, as on the template path
            // (rewriteTagAttributes, step 4). Left empty it compiled to `const __b = ;` (#200).
            if (m[2] === undefined && m[3] === undefined && !m[4] && /^:\w+$/.test(n)) val = n.slice(1);
            // Unquoted ${...} value — extract balanced inner expression (already final JS).
            if (m[4]) {
                const open = m.index + m[0].length - 2; // position of `${`
                const close = this.matchBrace(s, open + 1);
                re.lastIndex = close + 1;
                if (raw) {
                    // In @raw it is what the author wrote, and the browser reads it as a plain value:
                    // the template path's markup shows `${x}`, and so does this (#71).
                    this.tree.attribute(el, n, s.slice(open, close + 1));
                    continue;
                }
                val = s.slice(open + 2, close);
                preRewritten = true;
            }
            // The statement this attribute becomes points at it.
            const origin = origins?.get(n);
            this.pending = origin == null ? '' : originMark(origin);
            if (kind.tag === 'select' && !kind.svg && !this.ctx.ssr && !tag.endsWith('/>') && !this.tree.discarding()
                && (n === ':value' || n === ':value.once' || n === '::value' || n.startsWith('::value.'))) {
                this.selectValue = { depth: this.tree.depth(), line: this.lines.length };
            }
            if (n.startsWith('::'))          this.twoWay(el, n.slice(2), val, kind);
            else if (n.startsWith(':class.')) this.classToggle(el, n.slice(7), val);
            else if (n.startsWith(':style.')) this.styleProp(el, n.slice(7), val);
            else if (n === ':show')           this.showBind(el, val);
            else if (n === ':ref' || n === 'ref') this.refBind(el, val);
            else if (n.startsWith('attach:'))  this.attachBind(el, n.slice('attach:'.length), m[2] === undefined && m[3] === undefined && !m[4] ? '' : val, preRewritten);
            else if (n === ':class')          this.classBind(el, val, staticClassValue, preRewritten, toggled, kind);
            else if (n.startsWith(':'))       this.propBind(el, n.slice(1), val, kind, preRewritten);
            else if (gestureOf(n))            this.gestureBind(el, gestureOf(n)!, val, preRewritten);
            else if (n.startsWith('@')) {
                // Compare only explicit keyboard filters on this tag. A handler can
                // inspect other modifiers at runtime, so preserve both listeners.
                if (!this.ctx.ssr && (n.startsWith('@keydown.') || n.startsWith('@keyup.'))) {
                    const [event, ...mods] = n.split('.');
                    if (mods.some(mod => Object.hasOwn(KEY_MAP, mod))) {
                        const signature = event + '.' + mods.sort().join('.');
                        shortcuts ??= new Set();
                        if (shortcuts.has(signature)) this.ctx.warnings.push({
                            code: 'PDX_DUP_SHORTCUT', severity: 'warn',
                            message: 'Duplicate keyboard binding "' + n + '" on this element.',
                            hint: 'Use one handler to decide which command runs for this key.',
                        });
                        shortcuts.add(signature);
                    }
                }
                this.eventBind(el, n.slice(1), val, preRewritten, kind.custom || this.opaque());
            }
            else if (n === 'class')           continue; // written first, above
            // A type argument of a generic component, `T="User"` (#490): it types the snippets in the
            // tag for the editor, and is no attribute of the element. A capital first letter is the
            // mark: HTML attribute names are written in lower case.
            else if (kind.custom && /^[A-Z][\w$]*$/.test(n)) continue;
            else if (val && n === 'data-part' && this.ctx.parts.has(val)) {
                // A declared part (#134): the attribute is written, and the element is the part's ref,
                // or one of its elements when the template renders the part more than once (#988).
                this.tree.attribute(el, n, val);
                if (this.ctx.repeatedParts.has(val)) this.partsBind(el, val);
                else this.refBind(el, val);
            }
            else {
                // Read by the component only when it declares it (#1957): said where it is not.
                if (kind.custom && !raw) checkStaticAttribute(kind.tag, n, this.ctx);
                this.tree.attribute(el, n, val ? decodeEntities(val, true) : '');
            }
            this.pending = '';
        }
    }

    /** Find the index of the `}` matching the `{` of a `${` at position `braceOpen`. */
    private matchBrace(s: string, braceOpen: number): number {
        let depth = 1;
        for (let i = braceOpen + 1; i < s.length; i++) {
            if (s[i] === '{') depth++;
            else if (s[i] === '}') { depth--; if (depth === 0) return i; }
        }
        return s.length - 1;
    }

    private propBind(el: string, prop: string, expr: string, kind: ElementKind, preRewritten = false): void {
        if (this.ctx.ssr) {
            const name = prop.endsWith('.once') ? prop.slice(0, -'.once'.length) : prop;
            this.serverBind(el, `:${this.boundName(name, kind)}`, preRewritten ? expr : arrowOf(this.read(expr)));
            return;
        }
        // `:x.once` (#126): the value is read now, untracked, and assigned once. On a plain element it
        // is core's binding with its once flag (#1270), the write a binding makes, given the value.
        if (prop.endsWith('.once')) {
            this.imports.add('untracked');
            const name = this.boundName(prop.slice(0, -'.once'.length), kind);
            const value = `untracked(${arrowOf(preRewritten ? `(${expr})()` : this.read(expr))})`;
            const call = this.onceCall(el, name, value, kind);
            this.out(call ?? `{ const __b = ${value}; ${this.assign(el, name, '__b', kind)} }`);
            return;
        }
        // A value that cannot change — a literal, an instance constant, a @for row's track key — is
        // written once (#110, #1270), with no effect.
        if (!preRewritten && isConstantBinding(expr, this.ctx)) {
            const name = this.boundName(prop, kind);
            const call = this.onceCall(el, name, this.read(expr), kind);
            this.out(call ?? `{ ${this.assign(el, name, this.read(expr), kind)} }`);
            return;
        }
        // Pre-rewritten values are already final JS (often a `() => …` getter from form-binding).
        const value = preRewritten ? `(${expr})()` : this.shared(this.read(expr));
        // A plain element's binding is one call to core's (#1207): the effect, the last value and the
        // write are the same in every binding, and written out each was the heaviest construct of a
        // compiled component. Which of the three writes it is stays decided here.
        // In the block's group (#1275): one effect runs every binding of the block, and reads each value
        // again when anything another reads changes. An attribute, a style or a URL writes a string, the
        // same for an equal value: it joins. A property or a component's prop is assigned the value as
        // it is, and a new object at each read — `[10, 20, 50]` — would be assigned again, the component
        // starting over: it joins only when its value is a primitive. A `:style` beside a `:style.x`
        // keeps its own, at its place: written last with the group, it would wipe that one.
        const name = this.boundName(prop, kind);
        const writesString = URL_BINDINGS.has(name.toLowerCase()) || (!kind.custom && name === 'style') || isAttributeBinding(name, kind);
        const grouped = !(kind.tag === 'select' && name === 'value')
            && !(this.styleParts && !kind.custom && name === 'style')
            && (writesString || (!preRewritten && isTextExpression(expr, this.ctx)));
        const helper = this.boundAttributeCall(el, name, value, kind, false, grouped);
        if (helper !== null) {
            // Counted only when its line is written: a value given for a discarded one would land on
            // the next binding's entry.
            if (grouped && !this.tree.discarding()) {
                this.grouped++;
                this.held.push(preRewritten ? null : this.heldValue(el, name, expr, kind));
            }
            this.out(helper);
            return;
        }
        this.imports.add('effect');
        // The value this binding wrote last, as core's binding keeps it (`template.ts`): the effect
        // re-runs when anything it READ changes — the row object a field comes from, replaced after
        // another field's save — and writing the same value again would put it back over what the
        // component holds since, a field being typed in (#44). It starts as an object no value is.
        // Named after the element and the prop (one binding each), on the binding's own line.
        const written = `${el}w_${prop.replace(/\W/g, '_')}`;
        this.out(`let ${written} = {}; effect(() => { const __b = ${value}; if (Object.is(__b, ${written})) return; ${written} = __b; ${this.assign(el, this.boundName(prop, kind), '__b', kind)} });`);
    }

    /**
     * How a value written once is written (#1270): core's binding given the value and its once flag, or
     * null for the assignment spelled out. The call is lighter — the module names nothing it does not
     * name already, where the assignment repeats the null rule at every binding — and the assignment
     * is faster: measured on a stub element, the call cost 5 ns a write more, V8 inlining the assignment
     * and not the binder. So a `@for` row, where the write runs once a row and the module carries it once,
     * keeps the assignment; elsewhere it runs once an instance, and the call is the weight saved.
     */
    private onceCall(el: string, prop: string, value: string, kind: ElementKind): string | null {
        if (this.ctx.rowKeys.length > 0) return null;
        return this.boundAttributeCall(el, prop, value, kind, true);
    }

    /** Props and primitive signals already provide stable zero-argument
     * readers. Keep method calls and expressions in the original closure. */
    private bindingReader(value: string): string {
        if (value.startsWith('ctx.') && value.endsWith('()')
            && this.ctx.textNames.has(value.slice(4, -2))) return value.slice(0, -2);
        return arrowOf(value);
    }

    /**
     * The call to core's binding of an attribute or property (`bound-attribute.ts`), the same writes
     * `assign` spells out: the attribute, a property the element certainly has, the property asked for
     * with `in`, a URL through `sanitizeBoundUrl` (`bindUrl`), or a component's prop through
     * `assignBoundProperty` (`bindComponentProp`, #1346). Null only for a component's prop written once:
     * that is one `assignBoundProperty` call already, with nothing to save.
     * `once` (#1270): a value that cannot change, or a `:name.once`, is written with no effect — the
     * same call with its flag, and then `value` is passed as the value, not as a getter: a getter cost
     * an allocation per row for nothing.
     * `grouped` (#1275): the binding is added to the block's group, run with the block's other bindings
     * in one effect; written as GROUP until the block is done (`groupLines`).
     */
    private boundAttributeCall(el: string, prop: string, value: string, kind: ElementKind, once = false, grouped = false): string | null {
        // Parenthesised when the value starts with `{`: `() => { a: 'x' }['a']` is a block (render-parity).
        // As a plain argument, `{ a: 'x' }['a']` is an expression already.
        const getter = once ? value : this.bindingReader(value);
        const flag = once ? ', 1' : grouped ? `, ${GROUP}` : '';
        const attribute = isAttributeBinding(prop, kind);
        // A URL (#1346): sanitised, and a refused or null value removes the attribute. The property it
        // goes to, or null where the name is only an attribute.
        if (URL_BINDINGS.has(prop.toLowerCase())) {
            this.imports.add('bindUrl');
            const target = attribute ? 'null' : jsString(propName(prop, kind));
            return `bindUrl(${el}, ${jsString(prop)}, ${target}, ${getter}${flag});`;
        }
        if (kind.custom && !attribute) {
            if (once) return null;
            this.imports.add('bindComponentProp');
            return `bindComponentProp(${el}, ${jsString(propName(prop, kind))}, ${getter}${flag});`;
        }
        // `:style="expr"` writes `style.cssText`, HTML and SVG alike (#1240): not the property, which
        // only a browser forwards to cssText.
        if (!kind.custom && prop === 'style') {
            this.imports.add('bindStyleText');
            return `bindStyleText(${el}, ${getter}${flag});`;
        }
        if (attribute) {
            this.imports.add('bindAttribute');
            return `bindAttribute(${el}, ${jsString(prop)}, ${getter}${flag});`;
        }
        const p = jsString(propName(prop, kind));
        if (hasNativeProperty(kind.tag, propName(prop, kind))) {
            this.imports.add('bindNativeProperty');
            return `bindNativeProperty(${el}, ${jsString(prop)}, ${p}, ${getter}${flag});`;
        }
        this.imports.add('bindAttributeOrProperty');
        return `bindAttributeOrProperty(${el}, ${jsString(prop)}, ${p}, ${getter}${flag});`;
    }

    /**
     * The value a grouped binding has at mount with the props at their defaults, written into the
     * static markup, as the JS literal `bindGroup` is given; null when it is not known, or not one the
     * markup can hold as the write would (#1275; codegen-mount-values). An attribute: the attribute, or
     * nothing for null and false. `:style`: the style attribute. A property: only `false` of one that is
     * false when its attribute is absent. A URL is sanitised at its write, a component's prop is the
     * component's: neither. Not when hydrating — the markup is the server's — nor over an attribute the
     * tag writes itself.
     */
    private heldValue(el: string, prop: string, expr: string, kind: ElementKind): string | null {
        if (this.ctx.hydrate || this.staticNames.has(prop.toLowerCase())) return null;
        if (URL_BINDINGS.has(prop.toLowerCase())) return null;
        const at = mountValue(expr, this.ctx);
        if (!at.known || at.value === undefined) return null;
        const v = at.value;
        if (!kind.custom && prop === 'style') {
            if (typeof v === 'string') { if (v !== '') this.tree.attribute(el, 'style', v); return jsString(v); }
            return v === null ? 'null' : null;
        }
        if (isAttributeBinding(prop, kind)) {
            if (v === null || v === false) return String(v);
            this.tree.attribute(el, prop, v === true ? '' : String(v));
            return typeof v === 'string' ? jsString(v) : String(v);
        }
        if (kind.custom) return null;
        return v === false && BOOLEAN_PROPERTIES.has(prop.toLowerCase()) ? 'false' : null;
    }

    /**
     * A component's bound name, as the component declares it: `:withborder` is its `withBorder`
     * prop, as in the interpreted build (`boundPropName`). A plain element's is unchanged.
     */
    private boundName(prop: string, kind: ElementKind): string {
        return kind.custom ? boundPropName(kind.tag, prop, this.ctx) : prop;
    }

    /**
     * `:class`, as core's `bindProperty` does it: through classList, owning only the classes it wrote.
     * Each value removes the previous value's classes and adds its own, so the static class and a
     * class `:class.x` turned on stay; a dynamic class that is also static is never
     * removed. `el["class"]` is an expando and `className` is read-only on SVG. In a block,
     * so two bound elements in one scope do not collide.
     *
     * Where the compiler can see the classes the value yields, a specialised update is written
     * instead (`inline-class-binding.ts`, #112).
     */
    private classBind(el: string, expr: string, staticClass: string, preRewritten: boolean, toggled: string[], kind: ElementKind): void {
        if (this.ctx.ssr) { this.serverBind(el, ':class', preRewritten ? expr : arrowOf(this.read(expr))); return; }
        this.imports.add('effect');
        const statics = staticClass.split(/\s+/).filter(Boolean);
        if (!preRewritten) {
            const specialised = specialisedClassBinding(el, expr, (e) => this.read(e),
                { staticClasses: statics, toggled, custom: kind.custom, svg: kind.svg }, this.imports);
            if (specialised !== null) {
                this.out(specialised);
                return;
            }
        }
        const value = preRewritten ? `(${expr})()` : this.read(expr);
        // core's classText: null, undefined and false are no class, as they are no text, and an object
        // is a class per truthy key (#1996). Written as `String(${value} ?? '')`, `a || b` made
        // `a || b ?? ''` — a syntax error.
        this.imports.add('classText');
        this.out(`{ const __s = new Set(${jsString(statics)}); let __w = []; effect(() => { `
            + `const __n = classText(${value}).split(/\\s+/).filter(Boolean); `
            + `for (const __t of __w) if (!__n.includes(__t) && !__s.has(__t)) ${el}.classList.remove(__t); `
            + `for (const __t of __n) ${el}.classList.add(__t); __w = __n; }); }`);
    }

    /**
     * The statement that writes `value` for the bound name `prop`. A URL name goes through core's
     * `sanitizeBoundUrl`, as the interpreted path does, and a refused value removes the attribute:
     * assigning it raw would make `:href` holding `javascript:` a live link in this build only.
     * A name that is an attribute (`isAttributeBinding`) is set with setAttribute, and removed for
     * null or false, as core's attribute branch does.
     */
    private assign(el: string, prop: string, value: string, kind: ElementKind): string {
        // `:style` on a plain element: its string to `style.cssText`, null as '' (#1240, `bindStyleText`).
        if (!kind.custom && prop === 'style') return `const __v = ${value}; ${el}.style.cssText = __v == null ? '' : String(__v);`;
        const url = URL_BINDINGS.has(prop.toLowerCase());
        if (url) this.imports.add('sanitizeBoundUrl');
        if (isAttributeBinding(prop, kind)) return this.attributeWrite(el, prop, value, url);
        const p = jsString(propName(prop, kind));
        const property = url
            ? `const __safeUrl = sanitizeBoundUrl(${el}, ${p}, ${value}); `
                + `if (__safeUrl == null) ${el}.removeAttribute(${p}); else ${el}[${p}] = __safeUrl;`
            : `${el}[${p}] = ${value};`;
        // A plain element's property set is fixed, so it is asked, as core's `bindProperty` does
        // (`camel in el`): a name the element does not have — `:itemprop`, `:for` on a
        // <div> — is its attribute. Assigning it would set an expando nothing reads. A
        // component declares its props, and is never asked. Its value goes through core's
        // `assignBoundProperty`: before the component connects, `offsetTop` or `prefix` is still the
        // DOM's read-only getter, and a plain assignment would throw.
        if (kind.custom) {
            this.imports.add('assignBoundProperty');
            return url
                ? `const __safeUrl = sanitizeBoundUrl(${el}, ${p}, ${value}); `
                    + `if (__safeUrl == null) ${el}.removeAttribute(${p}); else assignBoundProperty(${el}, ${p}, __safeUrl);`
                : `assignBoundProperty(${el}, ${p}, ${value});`;
        }
        // On a plain element null is cleared by core's `clearBoundProperty`, the rule `bindProperty`
        // uses: by the property's type. Assigning null coerces — `maxLength = null` becomes 0 —
        // and removing the attribute alone leaves a field's `value` on screen. A component keeps
        // the assignment above: its props are signal-backed.
        if (!url) this.imports.add('clearBoundProperty');
        const plainProperty = url
            ? property
            : `const __v = ${value}; if (__v == null) clearBoundProperty(${el}, ${jsString(prop)}, ${p}); else ${el}[${p}] = __v;`;
        // An element that certainly has the property answers `in` with yes every time: the attribute
        // branch never runs, and the question is not written (native-properties.ts, #685).
        if (hasNativeProperty(kind.tag, propName(prop, kind))) return plainProperty;
        return `if (${p} in ${el}) { ${plainProperty} } else { ${this.attributeWrite(el, prop, value, url)} }`;
    }

    /** Write `value` as the attribute `prop`: null or false removes it, as core's attribute branch does. */
    private attributeWrite(el: string, prop: string, value: string, url: boolean): string {
        const a = jsString(prop);
        const set = url
            ? `const __safeUrl = sanitizeBoundUrl(${el}, ${a}, __v); if (__safeUrl == null) ${el}.removeAttribute(${a}); else ${el}.setAttribute(${a}, __safeUrl);`
            : `${el}.setAttribute(${a}, __v === true ? '' : String(__v));`;
        return `const __v = ${value}; if (__v == null || __v === false) ${el}.removeAttribute(${a}); else { ${set} }`;
    }

    /**
     * `@swipe.left`, `@longpress`, `@pinch` → `bindGesture(el, name, value)`, core's gesture setup, with
     * the handler built as an event handler is (#99). As an event, `@swipe.left` listened for `swipe`
     * filtered by the ArrowLeft key.
     */
    private gestureBind(el: string, gesture: Gesture, expr: string, preRewritten = false): void {
        if (this.ctx.ssr) return;
        this.imports.add('bindGesture');
        if (!preRewritten) this.imports.add('batchHandler');
        const handler = preRewritten ? expr : buildEventHandler(expr, this.ctx);
        this.out(`bindGesture(${el}, ${jsQuote(gesture.name)}, ${gestureValue(gesture, handler)});`);
    }

    /**
     * The name of a row handler declared once before the outermost @for (#375), declaring it unless the
     * same handler is declared already (#1346): two `@click="choose(c)"` in two branches of a row are one
     * function. A hoisted handler reads only `ctx` and what the row passes it, so equal text is the same
     * function; each `delegate` call still passes its own row's scope.
     */
    private rowHandler(fn: string): string {
        const handlers = this.ctx.rowHandlers!;
        for (const h of handlers) {
            // Match: const __rh3=<fn>;  Groups: [1]=the name
            const m = h.match(/^const (\w+)=/);
            if (m && h === `const ${m[1]}=${fn};`) return m[1];
        }
        const name = this.v('rh');
        handlers.push(`const ${name}=${fn};`);
        return name;
    }

    /** `opaque`: the element is a component, under one, or in a @portal — never delegated (#113). */
    private eventBind(el: string, desc: string, expr: string, preRewritten = false, opaque = false): void {
        if (this.ctx.ssr) return;
        const parts = desc.split('.');
        const ev = parts[0], mods = new Set(parts.slice(1));
        const unknown = [...mods].find(mod => !['once', 'passive', 'capture', 'prevent', 'stop', 'self'].includes(mod)
            && !Object.hasOwn(KEY_MAP, mod));
        if (unknown || (mods.has('passive') && mods.has('prevent'))) {
            this.ctx.warnings.push({
                code: 'PDX_EVENT_MODIFIER', severity: 'error',
                message: unknown ? `Unsupported modifier .${unknown} on "@${desc}".` : `Incompatible modifiers on "@${desc}".`,
                hint: unknown === 'entr' ? 'Use .enter.' : unknown ? 'Remove this modifier and check the event in a handler.' : 'Use either .passive or .prevent.',
            });
        }
        const ref = expr.trim();
        if (!preRewritten && this.ctx.stateSignalNames?.has(ref) && !this.ctx.scopeVars.has(ref)) {
            this.ctx.warnings.push({
                code: 'PDX_HANDLER_SIGNAL', severity: 'warn',
                message: `The event handler reads '${ref}' without calling the stored function.`,
                hint: `Use @${desc}="${ref}()" to call the current callback.`,
            });
        }
        // A type this component delegates (inline-event-delegation.ts): stored on the element, called by
        // core's one listener per type, in DOM order.
        const delegated = this.ctx.delegatedEvents.has(ev) && delegableHandler(ev, [...mods], opaque);
        if (delegated) this.imports.add('delegate');
        // A delegated handler in a @for row is declared once, before the outermost @for, and the row
        // stores with it the names in scope where it is written (#375): built per row, it was three
        // closures a row. A `${…}` value is an expression already, and stays where it is.
        const scopeNames = [...this.ctx.scopeVars].map(n => this.ctx.rowVars.has(n) ? this.ctx.localGetters.get(n) ?? n : n);
        const hoisted = delegated && !preRewritten && this.ctx.rowHandlers !== null && scopeNames.length > 0;
        const scopeArg = scopeNames.length === 1 ? scopeNames[0] : `[${scopeNames.join(',')}]`;
        const listen = (fn: string, options: string): string => {
            if (!delegated && this.ctx.hydrate && /^(input|change|keydown|focusin)$/.test(ev)) {
                this.imports.add('listenHydrated');
                return `listenHydrated(${el},${jsQuote(ev)},${fn}${options});`;
            }
            if (!delegated) return `${el}.addEventListener(${jsQuote(ev)}, ${fn}${options});`;
            if (!hoisted) return `delegate(ctx.el,${el},${jsQuote(ev)},${fn});`;
            return `delegate(ctx.el,${el},${jsQuote(ev)},${this.rowHandler(fn)},${scopeArg});`;
        };
        // The SAME builder the template path uses, so every handler form the docs promise compiles
        // the same here: `$event` bound, `count++` and `open = !open` rewritten
        // as signal writes, and two statements kept as two statements.
        //
        // A `${…}` value arrives already rewritten by the caller and is passed through untouched.
        // Batched and its errors routed, through core's `eventHandler` (#1207). A pre-rewritten value is
        // not batched, as before, and keeps `safeHandler` alone.
        if (preRewritten) this.imports.add('safeHandler'); else this.imports.add('eventHandler');
        const handler = preRewritten
            ? `safeHandler(${expr}, ctx.el?.tagName?.toLowerCase(), ${jsQuote(ev)})`
            : templateEventHandler(expr, this.ctx, ev, hoisted ? scopeNames : undefined);

        const optP: string[] = [];
        if (mods.has('once')) optP.push('once:true');
        if (mods.has('capture')) optP.push('capture:true');
        if (mods.has('passive')) optP.push('passive:true');
        const opts = optP.length > 0 ? `, {${optP.join(',')}}` : '';

        const rt = new Set(mods);
        rt.delete('once'); rt.delete('capture'); rt.delete('passive');

        if (rt.size === 0) {
            this.out(listen(handler, opts));
        } else {
            const w: string[] = [];
            if (rt.has('self')) w.push('if(e.target!==e.currentTarget)return;');
            // A key filter applies to keyboard events only, as core's bindEvent applies it: applied to
            // every event, `@click.enter` never fired on a click (#100).
            for (const [mod, keys] of Object.entries(KEY_MAP)) {
                if (rt.has(mod)) {
                    const a = Array.isArray(keys) ? keys : [keys];
                    w.push(`if(e instanceof KeyboardEvent&&!${jsString(a)}.includes(e.key))return;`);
                }
            }
            if (rt.has('prevent')) w.push('e.preventDefault();');
            if (rt.has('stop')) w.push('e.stopPropagation();');
            if (hoisted) {
                // The handler once, and the modifiers around it once, passing the row's scope on.
                w.push(`${this.rowHandler(handler)}(e,__s);`);
                this.out(listen(`(e,__s)=>{${w.join('')}}`, opts));
                return;
            }
            w.push(`(${handler})(e);`);
            this.out(delegated || this.ctx.hydrate
                ? listen(`(e)=>{${w.join('')}}`, opts)
                : `${el}.addEventListener(${jsQuote(ev)},(e)=>{${w.join('')}}${opts});`);
        }
    }

    /**
     * `::value`, `::checked`: core's `bindTwoWay`, the call the template path makes, with the same
     * descriptor. A copy here listened to `input` on everything — a component's `pdx-change` and a
     * `<select>`'s `change` never reached the signal (#97) — so the wiring exists once, in core.
     * A component's name is resolved to the prop it declares, as a one-way binding's is: `::withborder`
     * is its `withBorder`, not an expando. The modifiers after the name are kept.
     */
    private twoWay(el: string, desc: string, expr: string, kind: ElementKind): void {
        this.imports.add('bindTwoWay');
        const [name, ...mods] = desc.split('.');
        const resolved = [this.boundName(name, kind), ...mods].join('.');
        const member = /^([\w$]+)\s*(?:\?\.|\.|\[)/.exec(expr.trim());
        if (member && this.ctx.stateSignalNames?.has(member[1]) && !this.ctx.scopeVars.has(member[1])) {
            this.ctx.warnings.push({
                code: 'PDX_TWO_WAY_MEMBER', severity: 'error',
                message: `The signal member "${expr}" has no setter for ::${desc}.`,
                hint: 'Use { get: () => user.name, set: rename } with a script function such as function rename(name: string) { user = { ...user, name }; }.',
            });
        }
        if (this.ctx.ssr) {
            this.serverBind(el, `::${resolved}`, rewriteTwoWayAccessor(expr, this.ctx) ?? prefixCtx(expr, this.ctx));
            return;
        }
        // The general form `{ get, set }` (#126): its functions are rewritten as handlers are.
        const value = rewriteTwoWayAccessor(expr, this.ctx) ?? prefixCtx(expr, this.ctx);
        this.out(`bindTwoWay(${el}, ${jsQuote(resolved)}, ${value});`);
    }

    private classToggle(el: string, cls: string, expr: string): void {
        if (this.ctx.ssr) { this.serverBind(el, `:class.${cls}`, arrowOf(this.read(expr))); return; }
        this.imports.add('effect');
        this.out(`effect(()=>{${el}.classList.toggle(${jsString(cls)},!!(${this.shared(this.read(expr))}));});`);
    }

    private styleProp(el: string, prop: string, expr: string): void {
        if (this.ctx.ssr) { this.serverBind(el, `:style.${prop}`, arrowOf(this.read(expr))); return; }
        this.imports.add('effect');
        this.out(`effect(()=>{${el}.style.setProperty(${jsString(prop)},String(${this.shared(this.read(expr))}??''));});`);
    }

    private showBind(el: string, expr: string): void {
        if (this.ctx.ssr) { this.serverBind(el, ':show', arrowOf(this.read(expr))); return; }
        this.imports.add('effect');
        this.out(`effect(()=>{${el}.style.display=(${this.shared(this.read(expr))})?'':'none';});`);
    }

    private refBind(el: string, expr: string): void {
        if (this.ctx.ssr) return;
        // core's bindRef, the template path's own: it sets the ref and resets it to null when the
        // rendering scope is disposed (#262).
        this.exposesParent = true;
        this.imports.add('bindRef');
        this.out(`bindRef(${el},${prefixCtx(expr, this.ctx)});`);
    }

    /** A part the template renders more than once (#988): core's bindParts adds the element to its array. */
    private partsBind(el: string, name: string): void {
        if (this.ctx.ssr) return;
        this.exposesParent = true;
        this.imports.add('bindParts');
        this.out(`bindParts(${el},${prefixCtx(name, this.ctx)});`);
    }

    /**
     * `attach:name="value"` (#143): core's `attach(el, name, () => value)`, which runs the attachment
     * in an effect owned by this render. The name resolves like a template identifier; a built-in the
     * script does not declare is in `importedNames`, put there by codegen-new.
     */
    private attachBind(el: string, name: string, expr: string, preRewritten: boolean): void {
        if (this.ctx.ssr) return;
        this.exposesParent = true;
        this.imports.add('attach');
        const fn = prefixCtx(name, this.ctx);
        if (!expr && !preRewritten) { this.out(`attach(${el},${fn});`); return; }
        const value = preRewritten ? `(${expr})` : `(${this.read(expr)})`;
        this.out(`attach(${el},${fn},${arrowOf(value)});`);
    }

    // ─── Interpolation ────────────────────────────────────────

    interp(node: InterpolationNode): void {
        // core's bindInterpolation, the template path's own: a primitive is the text node's text
        // (null, undefined and false empty), a Node or an array is put in as nodes. Writing only
        // `.data`, an array read `a,b` in a build and `ab` in dev (#100).
        const expr = this.read(node.expr);
        if (this.ctx.ssr) {
            // A hole of the block's html``: core renders the value as bindInterpolation would (#160).
            if (node.pipes?.length > 0) this.imports.add('templatePipe');
            this.tree.hole(arrowOf(node.pipes?.length > 0 ? pipeChain(expr, node.pipes, this.ctx) : expr));
            return;
        }
        const t = this.v('t');
        this.tree.anchor(t, true);
        this.pending = templateMark(this.ctx, node.exprOffset);
        // Text the compiler can see is text joins the block's group (#1275): one effect for the block.
        // `bindInterpolation` when it is the block's only binding (`groupLines`), which adds its import.
        if (!(node.pipes?.length > 0) && !isConstantBinding(node.expr, this.ctx) && isTextExpression(node.expr, this.ctx)) {
            this.grouped++;
            // The markup holds an empty marker there: a value that renders no text needs no write.
            const at = this.ctx.hydrate ? null : mountValue(node.expr, this.ctx);
            const none = at?.known && (at.value === '' || at.value === null || at.value === false);
            this.held.push(none && at.known ? (at.value === '' ? "''" : String(at.value)) : null);
            this.out(`bindText(${t},${this.bindingReader(this.shared(expr))},${GROUP});`);
            return;
        }
        this.imports.add('bindInterpolation');
        if (node.pipes?.length > 0) {
            // The same chain as the template path, the value first in every pipe (#199).
            this.imports.add('templatePipe');
            this.out(`bindInterpolation(${t},${arrowOf(pipeChain(expr, node.pipes, this.ctx))});`);
        } else if (isConstantBinding(node.expr, this.ctx)) {
            // Cannot change: core writes it once, by the same rule, with no effect (#110).
            this.out(`bindInterpolation(${t},${arrowOf(expr)},true);`);
        } else {
            this.out(`bindInterpolation(${t},${arrowOf(this.shared(expr))});`);
        }
    }

    // ─── Control Flow ─────────────────────────────────────────

    /** A block's body — its render, cloning its own static markup — and the tags it creates. */
    /** `opaque`: a @portal's body, whose events do not reach the component — never delegated (#113). */
    /** `host`: the block's body is a component's children, as the block is (a snippet's or a portal's is not). */
    private block(nodes: TemplateNode[], opaque = false, host = this.hostChild(), row = false): { code: string; tags: Set<string> } {
        // A block inside an <svg> builds SVG elements too.
        // A block placed in a table-internal element — a @for row in <tbody> — is table-internal too.
        // A block among a component's children: what its body places at its top level is too (#1957).
        const g = new InlineGen(this.imports, this.idx, this.ctx, this.childrenSvg(), this.hoists, this.inTable(), opaque || this.opaque(), host);
        if (this.preservesText()) g.preserveStack.push(true);
        const sole = soleControlFlow(nodes);
        if (sole) {
            g.sole = null;
            g.walk([sole.node]);
            const lines = g.finishedLines(g.lines);
            this.idx = g.idx;
            for (const t of g.tags) this.tags.add(t);
            // The whitespace around it is the block's edge, which keeps none (#907).
            const empty = this.ctx.ssr ? this.serverEmpty() : 'document.createDocumentFragment()';
            return { code: `${lines.join('')}return ${g.sole ? (g.soleBlock ? g.slotted(g.sole) : g.sole) : empty};`, tags: g.tags };
        }
        g.walk(nodes);
        const lines = g.finishedLines(g.lines);
        this.idx = g.idx;
        for (const t of g.tags) this.tags.add(t);
        if (this.ctx.ssr) return { code: `${lines.join('')}return ${g.tree.serverLiteral(this.imports)};`, tags: g.tags };
        // Keep the fragment walk if traversal locals would shadow a binding or
        // importing the row helper would redeclare a user import.
        const direct = row && !host && !g.exposesParent && !this.ctx.hydrate &&
            !conflictsWithRowCode(this.ctx.scopeVars) && !conflictsWithRowCode(this.ctx.importedNames);
        const prologue = g.tree.prologue(this.hoists, this.imports, this.ctx, direct);
        return { code: `${prologue.join('')}${lines.join('')}return ${this.blockResult()};`, tags: g.tags };
    }

    /** `lines` with this block's group resolved (#1275): named and run, or given back to a lone binding. */
    private finishedLines(lines: readonly string[]): string[] {
        return groupLines(lines, this.grouped, this.held, this.imports);
    }

    private sub(nodes: TemplateNode[]): string { return this.block(nodes).code; }

    /**
     * The render's root (#1354). A template whose only root is a control-flow node returns that node, as
     * a block does (`block`, #685): a markup of one marker, its walk and a `replaceWith` placed nothing
     * of their own. Not on the server, whose render returns its html``, nor when hydrating, where the
     * root's range is what the server wrote and is taken over.
     */
    root(nodes: TemplateNode[]): void {
        const sole = this.ctx.ssr || this.ctx.hydrate ? null : soleControlFlow(nodes);
        if (sole) this.sole = null;
        this.walk(sole ? [sole.node] : nodes);
    }

    /** What a block returns: its fragment, or — hydrating, when it took over its range — that range. */
    private blockResult(): string {
        if (!this.ctx.hydrate) return '__frag';
        this.imports.add('adoptedRange');
        return '__h?adoptedRange(__h):__frag';
    }

    /** On the server (#160), the empty block: an html`` with nothing in it. */
    private serverEmpty(): string {
        this.imports.add('html');
        return 'html``';
    }

    ifN(node: IfNode): void {
        const chain = ifChain(node);
        if (chain) { this.ifChainN(node, chain); return; }
        // core's whenBlock, which carries no animation; one with a transition names blockAnimation, which
        // an app whose blocks have none does not carry (#1259).
        this.imports.add('whenBlock');
        const transition = generateTransition(node.transition, 'block');
        if (transition) this.imports.add('blockAnimation');
        const cond = callSignals(prefixCtx(node.condition, this.ctx), this.ctx);
        const then = this.sub(node.body);
        const els = node.elseBody ? `()=>{${this.sub(node.elseBody)}}` : 'null';
        const cf = this.v('cf');
        this.pending = templateMark(this.ctx, node.exprOffset);
        this.out(`const ${cf}=whenBlock(${this.bindingReader(cond)},()=>{${then}},${els}${transition});`);
        this.place(cf);
    }

    /** An `@if` / `@else if` chain (if-chain.ts): one whenChain, picking the first condition that holds. */
    private ifChainN(node: IfNode, chain: IfChain): void {
        this.imports.add('whenChain');
        const picks = chain.links.map((l, i) => `(${callSignals(prefixCtx(l.condition, this.ctx), this.ctx)})?${i}:`).join('');
        const fallback = chain.elseBody ? String(chain.links.length) : '-1';
        const branches = chain.links.map((l) => `()=>{${this.sub(l.body)}}`);
        if (chain.elseBody) branches.push(`()=>{${this.sub(chain.elseBody)}}`);
        const cf = this.v('cf');
        this.pending = templateMark(this.ctx, node.exprOffset);
        this.out(`const ${cf}=whenChain(()=>${picks}${fallback},[${branches.join(',')}]);`);
        this.place(cf);
    }

    /**
     * `@for … @virtual` (#283): core's `eachVirtual`, placed where the `@for` was — the element around
     * it is the scroll container. Its options: the estimate written, the rows' tag for the spacers,
     * getters for a plain item, and `@empty`, which the list itself renders (a source may be loading).
     */
    private virtualForN(node: ForNode): void {
        const rows = isRowBinding(node);
        this.imports.add('eachVirtual');
        const items = callSignals(prefixCtx(node.items, this.ctx), this.ctx);
        const keyArg = trackKeyArg(node, this.ctx);
        const body = this.rowBody(() => withLoopScope(node, rows, this.ctx, () => withRowKey(node, this.ctx, () => this.sub(node.body))));
        const params = node.index ? `${node.item},${node.index}` : node.item;
        const cf = this.v('cf');
        this.pending = templateMark(this.ctx, node.exprOffset);
        this.out(`const ${cf}=eachVirtual(${arrowOf(items)},${keyArg},(${params})=>{${body}},${virtualOptions(node, rows, node.emptyBody ? `()=>{${this.sub(node.emptyBody)}}` : null)});`);
        this.place(cf);
    }

    /**
     * Generate a @for's rows. The outermost @for collects the declarations of the delegated handlers
     * its rows — and the rows of every @for inside them — would otherwise build per row (#375), and
     * writes them here, before the list: once per render of the list, not once per row.
     */
    private rowBody(generate: () => string): string {
        if (this.ctx.rowHandlers !== null) return generate();
        const handlers: string[] = [];
        this.ctx.rowHandlers = handlers;
        let body: string;
        try {
            body = generate();
        } finally {
            this.ctx.rowHandlers = null;
        }
        for (const line of handlers) this.out(line);
        return body;
    }

    forN(node: ForNode): void {
        if (node.virtual) { this.virtualForN(node); return; }
        // Row getters for a plain item, as in codegen-template.ts.
        const rows = isRowBinding(node);
        // A row whose content follows only from its item is built once, with nothing reactive
        // (static-rows.ts, #1233): its item is a constant while it is generated, so each binding is
        // written once, and core's eachStatic builds the row again when its key keeps a new item.
        // A value row (#1237) is an eachStatic row too, its item a value, but its item is not a
        // constant: every binding keeps its effect, which core runs again when its key keeps a new item.
        const constantItem = rows && isStaticRow(node, this.ctx);
        const isStatic = constantItem || (rows && isValueRow(node));
        // A destructured binding: value rows, sliced as eachRow's are (#398).
        // `@sync`: every row in the task that wrote the list. Core's `…Sync` helpers are the same lists
        // without the slicer, so a bundle whose lists are all `@sync` carries no slicing code.
        const helper = node.sync
            ? (isStatic ? 'eachStaticSync' : rows ? 'eachRowSync' : 'eachDestructuredSync')
            : (isStatic ? 'eachStatic' : rows ? 'eachRow' : 'eachDestructured');
        this.imports.add(helper);
        const items = callSignals(prefixCtx(node.items, this.ctx), this.ctx);
        const keyArg = trackKeyArg(node, this.ctx);
        // Only a row whose bindings are local to its static tree can return a bare
        // element. Blocks and transitions may need sibling markers or a live range.
        const generate = () => this.block(node.body, false, this.hostChild(), isStatic).code;
        // A value row's bindings that follow from its selection alone are written as selection sites,
        // which the list follows (inline-row-selection.ts): the row's key, as `read` compares it.
        const outerSelection = this.ctx.rowSelection;
        const selection = isStatic && !constantItem && !this.ctx.ssr && node.track.trim()
            ? { key: '', sites: new Map<string, { source: string; sites: string[] }>() } : null;
        const valueRow = selection
            ? () => {
                selection.key = callSignals(prefixCtx(this.ctx.rowKeys[this.ctx.rowKeys.length - 1], this.ctx), this.ctx);
                this.ctx.rowSelection = selection;
                try { return generate(); } finally { this.ctx.rowSelection = outerSelection; }
            }
            : () => {
                this.ctx.rowSelection = null;
                try { return generate(); } finally { this.ctx.rowSelection = outerSelection; }
            };
        let body = this.rowBody(() => withLoopScope(node, rows, this.ctx, () => withRowKey(node, this.ctx,
            constantItem ? () => withRowValue(node.item.trim(), this.ctx, valueRow) : valueRow)));
        // What the list follows, each with the sites its rows carry: eachStatic's last argument.
        const followed = selection && selection.sites.size > 0
            ? `,rowSelections([${[...selection.sites.values()].map((f) => `[${f.source},${f.sites.join(',')}]`).join(',')}])` : '';
        if (followed) this.imports.add('rowSelections');
        const params = node.index ? `${node.item},${node.index}` : node.item;
        // A list's transitions run with core's listAnimation, named here (#1246): a list with none
        // brings no animation code into the bundle.
        const transition = generateTransition(node.transition, 'list');
        if (transition) this.imports.add('listAnimation');
        const cf = this.v('cf');

        // A read that does not depend on the row is lifted into ONE computed, outside the loop —
        // the same transform the template path applies, through the same `extractLoopInvariants`,
        // so the two paths cannot disagree about what is invariant.
        //
        // It matters more here than it reads: this path writes an `effect()` per row, and each one
        // subscribes to the signal itself. Unhoisted, a 1500-row list puts 1500 entries in that
        // signal's subscriber set where the template path puts one, and a change re-reads the signal
        // 1500 times instead of recomputing once. Production only, like the template path's: in dev the
        // read stays where the author wrote it.
        if (this.ctx.production) {
            const executable = maskNonCode(body);
            const invariants = extractLoopInvariants(executable, node.item, this.ctx);
            if (invariants.size) {
                // All replacements see the same offsets in the original mask. A two-way
                // target is the signal itself. Match whole names, including a literal $.
                const read = /(?<!bindTwoWay\(\w+, '[^']*', )ctx\.([\w$]+)(?:\(\)|(?![\w$(.]))/g;
                body = body.replace(read, (match, name: string, offset: number) => {
                    if (executable[offset] !== 'c' || !invariants.has(name)) return match;
                    this.imports.add('computed');
                    // Only bindingReader emits a bare primitive reader. Other bare
                    // references (e.g. a pipe transform) need the value as before.
                    const reader = !match.endsWith('()') && this.ctx.textNames.has(name);
                    return this.hoist(name) + (reader ? '' : '()');
                });
            }
        }
        // What follows the row renderer, by position: the transitions, `@empty`, and for eachStatic the
        // selections its rows show. A trailing one that is absent is not written.
        const tail: string[] = [transition ? transition.slice(1) : ''];
        let source = arrowOf(items);
        if (node.emptyBody) {
            // @empty — rendered by the list itself, between its markers, while it has no row (#1233):
            // a when() around the list was one more effect, two more markers and one more scope on
            // every mount. A missing source shows @empty, as the when() did (`?.length>0`).
            this.imports.add('listEmpty');
            tail.push(`listEmpty(()=>{${this.sub(node.emptyBody)}})`);
            source = arrowOf(`(${items})??[]`);
        } else {
            tail.push('');
        }
        if (isStatic) tail.push(followed ? followed.slice(1) : '');
        while (tail.length > 0 && tail[tail.length - 1] === '') tail.pop();
        this.pending = templateMark(this.ctx, node.exprOffset);
        this.out(`const ${cf}=${helper}(${source},${keyArg},(${params})=>{${body}}${tail.map((arg) => `,${arg || 'undefined'}`).join('')});`);
        this.place(cf);
    }

    /**
     * The computed that holds a loop-invariant read, one per signal and per BLOCK — two @for loops
     * side by side share it instead of each declaring its own, which would fail with `const __li_draft
     * has already been declared`: every line this generator writes lands in the same JS block, so a
     * second declaration of the same name is a syntax error, not a shadow.
     *
     * The name carries the counter for the other direction: a loop nested inside another one writes
     * into its own generator, and if both picked `__li_unit` the outer one's rewrite would reach the
     * inner declaration and turn it into `const __li_unit = computed(() => __li_unit())` — a read of
     * itself, which throws the first time a row renders.
     */
    private hoist(name: string): string {
        const known = this.li.get(name);
        if (known) return known;
        const alias = `__li${this.idx++}_${name}`;
        this.li.set(name, alias);
        this.out(`const ${alias}=computed(()=>ctx.${name}());`);
        return alias;
    }

    letN(node: LetNode): string {
        const expr = callSignals(prefixCtx(node.expr, this.ctx), this.ctx);
        this.imports.add('computed');
        const getter = `${this.v('let')}_${node.name}`;
        this.out(`const ${getter}=computed(()=> (${expr}));`);
        return getter;
    }

    switchN(node: SwitchNode): void {
        this.imports.add('match');
        const expr = callSignals(prefixCtx(node.expr, this.ctx), this.ctx);
        // Escape the entire case domain if a literal would collide with match's
        // fallback key or the special object-literal __proto__ setter.
        const escape = node.cases.some(c => c.value === '_' || c.value === '__proto__');
        const key = escape ? `':' + String(${expr})` : expr;
        const cases = node.cases.map(c => `${jsString(escape ? ':' + c.value : c.value)}:()=>{${this.sub(c.body)}}`);
        if (node.defaultBody) cases.push(`_:()=>{${this.sub(node.defaultBody)}}`);
        const cf = this.v('cf');
        this.out(`const ${cf}=match(${arrowOf(key)},{${cases.join(',')}});`);
        this.place(cf);
    }

    requireN(node: RequireNode): void {
        this.imports.add('requirePermission');
        const body = this.sub(node.body);
        const els = node.elseBody ? `()=>{${this.sub(node.elseBody)}}` : 'null';
        const cf = this.v('cf');
        this.out(`const ${cf}=requirePermission(${jsQuote(node.permission)},()=>{${body}},${els});`);
        this.place(cf);
    }

    showN(node: ShowNode): void {
        // One element: built here, in this block, its display bound as it is (#129).
        if (isSingleElementBody(node.body)) {
            this.showNext = node.condition;
            this.walk(withoutEdgeWhitespace(node.body));
            return;
        }
        this.imports.add('show');
        const cond = callSignals(prefixCtx(node.condition, this.ctx), this.ctx);
        const body = this.sub(node.body);
        const cf = this.v('cf');
        // Hydrating (#160), placed in its own value's place: the content is built before show() is
        // called, so the place is offered to it first (core's offerPart), and it takes over what the
        // server wrote there. Alone in its block, the block's own range reaches it the same way.
        if (this.ctx.hydrate && this.sole === undefined && !this.tree.discarding()) {
            this.imports.add('offerPart');
            this.imports.add('placePart');
            const m = this.v('m');
            this.tree.anchor(m);
            this.out(`const ${cf}=(offerPart(${m}),show(${arrowOf(cond)},(()=>{${body}})()));`);
            this.out(`placePart(${m},${cf});`);
            return;
        }
        this.out(`const ${cf}=show(${arrowOf(cond)},(()=>{${body}})());`);
        this.place(cf, false, false);
    }

    portalN(node: PortalNode): void {
        this.imports.add('portal');
        const body = this.block(node.body, true, false).code;
        const cf = this.v('cf');
        this.out(`const ${cf}=portal(()=>(()=>{${body}})(),${jsQuote(node.target)});`);
        this.place(cf, false, false);
    }

    deferN(node: DeferNode): void {
        const { code: body, tags: created } = this.block(node.body);
        const expr = (e: string) => callSignals(prefixCtx(e, this.ctx), this.ctx);
        // A block whose only trigger is a `when`, with no placeholder, loading or error, is core's
        // deferWhen, which carries none of what defer() has for the rest (#1287). defer() is what the
        // server and a hydration read, so they keep it.
        const whenOnly = this.ctx.ssr || this.ctx.hydrate || node.placeholder || node.loading || node.error
            ? null : onlyWhenCondition(node.trigger, expr);
        this.imports.add(whenOnly ? 'deferWhen' : 'defer');
        const opts = whenOnly ? [] : deferTriggerOptions(node.trigger, expr, true);
        if (node.placeholder) opts.push(`placeholder:()=>{${this.sub(node.placeholder)}}`);
        if (node.loading) opts.push(`loading:()=>{${this.sub(node.loading)}}`);
        if (node.error) {
            // `@error (err, retry)`, as `@await`'s (#281).
            const errVar = node.errorVar || 'err';
            const retryVar = node.retryVar ?? 'retry';
            const errorBody = node.error;
            opts.push(`error:(${errVar},${retryVar})=>{${withBoundaryScope(errVar, retryVar, this.ctx, () => this.sub(errorBody))}}`);
        }
        // The components the body creates, its own and those of the blocks inside it, as the template
        // path reads them off its markup: the block loads its components, or nothing does (#44).
        // Every custom element, the app's too (#136): `deferLoadFn` imports what `importPathOf` resolves.
        const tags = [...created].filter((t) => t.includes('-'));
        // One loader per @defer, at module level, shared by every block of it: once its code has
        // arrived, a block renders in the task its trigger fires in (core's defer-code.ts, #685).
        let load = deferLoadFn(tags, this.ctx);
        if (load !== 'null') {
            this.imports.add('deferCode');
            const n = this.hoists.codes = (this.hoists.codes ?? 0) + 1;
            this.hoists.lines.push(`const __code${n}=deferCode(${load});`);
            load = `__code${n}`;
        }
        const cf = this.v('cf');
        this.out(whenOnly
            ? `const ${cf}=deferWhen(${whenOnly},${load},()=>{${body}});`
            : `const ${cf}=defer({${opts.join(',')}},${load},()=>{${body}});`);
        this.place(cf);
    }

    /** `@hydrate (trigger) { … }` (#160, part 4d): the content, taken over later on a generated page. */
    hydrateN(node: HydrateNode): void {
        this.imports.add('hydrateOn');
        const body = this.sub(node.body);
        const opts = hydrateTriggerOptions(node.trigger, (e) => callSignals(prefixCtx(e, this.ctx), this.ctx));
        const cf = this.v('cf');
        this.out(`const ${cf}=hydrateOn({${opts.join(',')}},()=>{${body}});`);
        this.place(cf);
    }

    tryN(node: TryNode): void {
        this.imports.add('errorBoundary');
        const body = this.sub(node.body);
        const catchBody = withBoundaryScope(node.errorVar, node.retryVar, this.ctx, () => this.sub(node.catchBody));
        // errorBoundary's options (#1365): each value read as the block renders, as a prop is.
        const opts = node.options?.length
            ? `,{${node.options.map((o) => `${o.key}:${callSignals(prefixCtx(o.expr, this.ctx), this.ctx)}`).join(',')}}`
            : '';
        const cf = this.v('cf');
        this.out(`const ${cf}=errorBoundary(()=>{${body}},(${node.errorVar},${node.retryVar})=>{${catchBody}}${opts});`);
        this.place(cf);
    }

    awaitN(node: AwaitNode): void {
        // See generateAwait in codegen-template.ts: core's awaitBlock decides the branch.
        this.imports.add('awaitBlock');
        const awaited = callSignals(prefixCtx(node.condition, this.ctx), this.ctx);
        const bound = node.as;
        // The bound name is a getter, read as `name()` like a @for row's item: the body stays when
        // a refresh brings new data, and reads it.
        const body = bound
            ? withLoopScope({ item: bound }, true, this.ctx, () => this.sub(node.body))
            : this.sub(node.body);
        const loading = node.loading ? `()=>{${this.sub(node.loading)}}` : 'null';
        let error = 'null';
        if (node.errorBody) {
            const errVar = node.errorVar || 'err';
            const retryVar = node.retryVar ?? 'retry';
            const errorBody = node.errorBody;
            error = `(${errVar},${retryVar})=>{${withBoundaryScope(errVar, retryVar, this.ctx, () => this.sub(errorBody))}}`;
        }
        const opts = awaitTimingArg(node);
        const cf = this.v('cf');
        this.out(`const ${cf}=awaitBlock(${arrowOf(awaited)},(${bound ?? ''})=>{${body}},${loading},${error}${opts ? `,${opts}` : ''});`);
        this.place(cf);
    }

    // ─── Custom Directives ──────────────────────────────────────

    customDirectiveN(node: CustomDirectiveNode): void {
        if (this.ctx.customDirectiveHandlers?.has(node.name)) {
            const handler = this.ctx.customDirectiveHandlers.get(node.name)!;
            const bodyCode = `(()=>{${this.sub(node.body)}})()`;
            const generated = handler.generate(node.expr, bodyCode, this.imports);
            const cf = this.v('cf');
            // An expression, its value what the directive renders (#688). Placed as a function's body,
            // an expression rendered nothing and only an undocumented `return` did.
            this.out(`const ${cf}=(${generated});`);
            this.place(cf, true);
            return;
        }
        // A directive the parser read with no handler to generate it: the comment the template path
        // writes, not nothing (#100). compile() cannot reach it — the parser reads exactly the names
        // that have a handler — but a caller of generateInlineNodes with its own context can.
        this.tree.comment(` unknown directive @${node.name} `);
    }

    // ─── Build Output ─────────────────────────────────────────

    /** The render's IIFE; `leading` are module-level declarations written into it, when it stands alone. */
    build(leading: string[]): string {
        let lines = this.lines;
        if (this.dedup) {
            const shared = this.dedup.finish(lines);
            if (shared.decls.length > 0) this.imports.add('computed');
            lines = [...shared.decls, ...shared.lines];
        }
        // After the deduplication, which reads the bindings' values as they are written (#1275).
        lines = this.finishedLines(lines);
        // On the server (#160) the render returns its markup as html``, with no builder or walk. A root
        // that is one control-flow node returns it, and has no markup of its own (`root`, #1354).
        const sole = this.sole !== undefined;
        const ret = sole ? (this.sole ?? 'document.createDocumentFragment()')
            : this.ctx.ssr ? this.tree.serverLiteral(this.imports) : this.blockResult();
        const prologue = this.ctx.ssr || sole ? [] : this.tree.prologue(this.hoists, this.imports, this.ctx);
        // One keyed selector per signal a @for compares its key with (#117), owned by the render.
        // A signal every comparison of which became a selection site is followed by its lists, which
        // read it themselves: no selector is declared for it, and the keyed selector stays out of a
        // bundle that has no other use for it.
        const written = [...leading, ...lines, ret].join('\n');
        const selectors = [...this.ctx.selectors].filter(n => written.includes(`${selectorName(n)}.is(`))
            .map(n => `const ${selectorName(n)}=selector(()=>ctx.${n}());`);
        if (selectors.length > 0) this.imports.add('selector');
        const body = [...leading, ...prologue, ...selectors, ...lines].map(l => '    ' + l).join('\n');
        return `(() => {\n${body}\n    return ${ret};\n  })()`;
    }
}
