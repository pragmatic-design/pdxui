// Sanitization helpers for innerHTML — prevents XSS from user-provided content.
// Uses DOMParser + whitelist approach: only allowed tags/attrs survive.

import { sanitizeUrl, sanitizeMediaUrl } from '@pdxui/core';

const SVG_TAGS = new Set([
    'svg', 'path', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'rect',
    'g', 'defs', 'use', 'symbol', 'text', 'tspan', 'title', 'desc',
    'clippath', 'mask', 'pattern', 'lineargradient', 'radialgradient', 'stop',
    'animate', 'animatetransform', 'animatemotion', 'set', 'marker', 'image',
    'feblend', 'fecolormatrix', 'fecomponenttransfer', 'fecomposite', 'feconvolvematrix',
    'fediffuselighting', 'fedisplacementmap', 'feflood', 'fegaussianblur',
    'feimage', 'femerge', 'femergenode', 'femorphology', 'feoffset',
    'fespecularlighting', 'fetile', 'feturbulence',
]);

const SVG_ATTRS = new Set([
    'viewbox', 'xmlns', 'fill', 'stroke', 'stroke-width', 'stroke-linecap',
    'stroke-linejoin', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity',
    'fill-opacity', 'fill-rule', 'clip-rule', 'opacity', 'd', 'points',
    'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2',
    'width', 'height', 'transform', 'class', 'id',
    'text-anchor', 'dominant-baseline', 'font-size', 'font-family', 'font-weight',
    'letter-spacing', 'word-spacing', 'text-decoration',
    'gradientunits', 'gradienttransform', 'spreadmethod', 'offset', 'stop-color', 'stop-opacity',
    'patternunits', 'patterntransform', 'preserveaspectratio',
    'marker-start', 'marker-mid', 'marker-end', 'markerwidth', 'markerheight',
    'refx', 'refy', 'orient', 'color-interpolation-filters',
    'stddeviation', 'in', 'in2', 'result', 'mode', 'values', 'type',
    'dx', 'dy', 'flood-color', 'flood-opacity', 'lighting-color',
    'clip-path', 'mask', 'filter', 'color', 'display', 'visibility',
    'href', 'xlink:href', 'role', 'aria-hidden', 'aria-label', 'focusable',
    'tabindex', 'data-name',
]);

const HTML_TAGS = new Set([
    'div', 'span', 'p', 'a', 'b', 'i', 'em', 'strong', 'u', 's', 'small', 'sub', 'sup',
    'mark', 'abbr', 'time', 'code', 'pre', 'kbd', 'samp', 'var',
    'ul', 'ol', 'li', 'dl', 'dt', 'dd',
    'br', 'hr', 'wbr',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'colgroup', 'col',
    'img', 'picture', 'source', 'figure', 'figcaption',
    'details', 'summary', 'blockquote', 'cite', 'q',
    'label', 'input', 'button',
    // SVG tags also allowed in HTML context
    ...SVG_TAGS,
]);

const HTML_ATTRS = new Set([
    // NB: `id` is intentionally NOT allowed in HTML context — a user-supplied id can
    // shadow a DOM property (DOM clobbering) or collide with app anchors. SVG keeps `id`
    // (via SVG_ATTRS) because gradient/clip/use references need it.
    'class', 'title', 'lang', 'dir', 'hidden', 'tabindex',
    'role', 'aria-label', 'aria-hidden', 'aria-expanded', 'aria-selected',
    'aria-disabled', 'aria-describedby', 'aria-labelledby', 'aria-live',
    'href', 'rel', 'download',
    'src', 'alt', 'width', 'height', 'loading', 'decoding',
    'type', 'value', 'placeholder', 'disabled', 'readonly', 'checked',
    'colspan', 'rowspan', 'scope', 'headers', 'start',
    'data-test', 'data-key', 'data-index',
    // SVG attrs also allowed
    ...SVG_ATTRS,
]);

const EVENT_ATTR_RE = /^on/i;
// Attributes that resolve to a URL. SMIL `to`/`from`/`values` can animate an element's
// href (`<set attributeName="xlink:href" to="javascript:…">`) → treat them as URL-bearing too.
const URL_ATTR_NAMES = new Set(['href', 'xlink:href', 'src', 'to', 'from', 'values', 'by']);
// SMIL elements that can mutate another attribute's value at runtime.
const SMIL_TAGS = new Set(['animate', 'animatetransform', 'animatemotion', 'set']);
// The admitted elements whose `src` loads a picture: it gets core's media policy, which also takes a
// raster data:image and a blob: URL. pdx-rich-text stores every pasted image as data:image, and the
// link policy would drop it whenever HTML is loaded. Links keep the link policy.
const MEDIA_SRC_TAGS = new Set(['img', 'source']);

/** Is `value` acceptable for URL attribute `name` on element `tag`? */
function safeUrlAttr(tag: string, name: string, value: string): boolean {
    if (name === 'src' && MEDIA_SRC_TAGS.has(tag)) return sanitizeMediaUrl(value) !== null;
    return sanitizeUrl(value) !== null;
}

/**
 * A colour and nothing else: a hex value, a colour function, or a name made of letters. A function's
 * arguments may hold words (`color(srgb …)`, what a browser computes for a derived token) and never a
 * parenthesis, so no function nests inside: no `url(`, no `var(`, no `expression(`. A colour cannot
 * load anything or reach the page.
 */
const COLOR_VALUE = /^(#[0-9a-f]{3,8}|(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\([a-z0-9.,%\s/+-]*\)|[a-z]{3,24})$/i;
const COLOR_PROPERTIES = new Set(['color', 'background-color']);

/** `value` is a colour by the rule a kept `style` follows: one the rich text's cell background may take (#1862). */
export function isColorValue(value: string): boolean {
    return COLOR_VALUE.test(value.trim());
}

/** An alignment, and only on the blocks that carry one: a keyword, so it cannot load anything either. */
const ALIGN_VALUE = /^(left|right|center|justify|start|end)$/i;
const ALIGN_TAGS = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

/** `style` reduced to what was asked to be kept, or null when nothing is left. */
function keptStyle(style: string, tag: string, keep: SanitizeOptions): string | null {
    const kept: string[] = [];
    for (const declaration of style.split(';')) {
        const at = declaration.indexOf(':');
        if (at < 0) continue;
        const property = declaration.slice(0, at).trim().toLowerCase();
        const value = declaration.slice(at + 1).trim();
        if (keep.colors && COLOR_PROPERTIES.has(property) && COLOR_VALUE.test(value)) kept.push(`${property}: ${value}`);
        else if (keep.alignment && property === 'text-align' && ALIGN_TAGS.has(tag) && ALIGN_VALUE.test(value)) {
            kept.push(`${property}: ${value}`);
        }
    }
    return kept.length > 0 ? kept.join('; ') : null;
}

/** What sanitizeHTML keeps on request, beyond its allow-list. */
export interface SanitizeOptions {
    /** A `style`'s `color` and `background-color` when their value is a colour (#1696). */
    readonly colors?: boolean;
    /** A link's `target="_blank"`, with `rel="noopener noreferrer"` set on it (#1697). */
    readonly newTabLinks?: boolean;
    /** A paragraph's or heading's `text-align`, when its value is an alignment keyword (#1698). */
    readonly alignment?: boolean;
    /**
     * A span's `data-mention` and `data-variable`, the id of a mentioned person and the key of a
     * mail-merge variable (#1699): text an attribute holds, which loads and runs nothing.
     */
    readonly mentions?: boolean;
    /**
     * The attributes pdx-rich-text writes for itself (#1844), each on its element and with a keyword
     * for a value, never a URL: the closed list is `EDITOR_ATTRIBUTES`.
     */
    readonly editorAttributes?: boolean;
}

/**
 * The editor's own attributes, by name: the element each goes on and the value it must match.
 * `data-pdx-align` is an image's alignment; `data-pdx-indent` a paragraph's or heading's indent (#1855);
 * `data-pdx-size` and `data-pdx-font` text's size and family, `data-pdx-leading` a block's line height (#1863);
 * `data-pdx-embed` a link's video from the allow-list of providers, `<provider>:<id>` (#1872): the iframe
 * rule below is unchanged, and the parser re-checks the id against the provider's pattern;
 * `data-language` is read only, from what the editor wrote before #1844 (`<pre data-language="ts">`).
 * A later attribute joins this list, not a new option.
 */
const EDITOR_ATTRIBUTES: ReadonlyMap<string, { readonly tags: ReadonlySet<string>; readonly value: RegExp }> = new Map([
    ['data-pdx-align', { tags: new Set(['figure']), value: /^(left|center|right|full)$/ }],
    ['data-pdx-indent', { tags: new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']), value: /^[1-8]$/ }],
    ['data-pdx-leading', { tags: new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']), value: /^(tight|normal|loose)$/ }],
    ['data-pdx-size', { tags: new Set(['span']), value: /^(small|large)$/ }],
    ['data-pdx-font', { tags: new Set(['span']), value: /^(heading|mono)$/ }],
    ['data-pdx-embed', { tags: new Set(['a']), value: /^(youtube|vimeo):[A-Za-z0-9_-]{1,40}$/ }],
    ['data-language', { tags: new Set(['pre']), value: /^\w{1,40}$/ }],
]);

/** A mention's id or a variable's key on a span (#1699), or one of the editor's attributes (#1844), kept when asked. */
function keptEditorAttr(name: string, value: string, tag: string, keep: SanitizeOptions): boolean {
    if (keep.mentions && tag === 'span' && (name === 'data-mention' || name === 'data-variable')) return true;
    const own = keep.editorAttributes ? EDITOR_ATTRIBUTES.get(name) : undefined;
    return !!own && own.tags.has(tag) && own.value.test(value);
}

// The SVG path never opts into the HTML editor's attributes or styles.
// Pass the extension only from sanitizeHTML so an icon does not ship those rules.
type ExtraAttribute = (el: Element, tag: string, name: string, value: string) => boolean;

function htmlAttributes(keep: SanitizeOptions): ExtraAttribute {
    return (el, tag, name, value) => {
        if (name === 'style' && (keep.colors || keep.alignment) && !SVG_TAGS.has(tag)) {
            const kept = keptStyle(value, tag, keep);
            if (!kept) return false;
            el.setAttribute('style', kept);
            return true;
        }
        if (name === 'target' && keep.newTabLinks && tag === 'a' && value === '_blank') {
            el.setAttribute('rel', 'noopener noreferrer');
            return true;
        }
        return keptEditorAttr(name, value, tag, keep);
    };
}

function stripDangerousAttrs(el: Element, allowed: Set<string>, extra?: ExtraAttribute): void {
    // A SMIL animation that targets a URL attribute can smuggle a javascript: URL past the
    // per-attribute check below — drop the whole element if it animates href/xlink:href.
    const tag = el.tagName.toLowerCase();
    if (SMIL_TAGS.has(tag)) {
        const target = (el.getAttribute('attributeName') || '').toLowerCase();
        if (target === 'href' || target === 'xlink:href') {
            el.remove();
            return;
        }
    }
    // `id` is allowed (via SVG_ATTRS) only for SVG elements, which need it for internal
    // gradient/clip/use references. On HTML elements a user-supplied id is a DOM-clobbering
    // vector, so strip it there.
    for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        if (EVENT_ATTR_RE.test(name) || (name === 'id' && !SVG_TAGS.has(tag))) {
            el.removeAttribute(attr.name);
        } else if (!allowed.has(name) && !extra?.(el, tag, name, attr.value)) {
            el.removeAttribute(attr.name);
        } else if (URL_ATTR_NAMES.has(name) && !safeUrlAttr(tag, name, attr.value)) {
            // sanitizeUrl rejects javascript:/data:/vbscript:, control-char-smuggled schemes
            // (`java&#9;script:`, decoded by DOMParser) and protocol-relative URLs; the media policy
            // an image src gets adds only blob: and raster data:image.
            el.removeAttribute(attr.name);
        }
    }
}

function walkAndSanitize(node: Node, allowedTags: Set<string>, allowedAttrs: Set<string>, extra?: ExtraAttribute): void {
    const children = Array.from(node.childNodes);
    for (const child of children) {
        if (child.nodeType === Node.ELEMENT_NODE) {
            const el = child as Element;
            const tag = el.tagName.toLowerCase();
            if (tag === 'script' || tag === 'style' || tag === 'iframe' || tag === 'object'
                || tag === 'embed' || tag === 'form' || tag === 'foreignobject') {
                el.remove();
                continue;
            }
            if (!allowedTags.has(tag)) {
                // Sanitize the subtree FIRST, then promote the (now-clean) children and drop the
                // wrapper. Without this, promoted children bypass sanitization (they aren't in the
                // iterated snapshot) → e.g. <wrapper><img onerror=…></wrapper> would survive. XSS.
                walkAndSanitize(el, allowedTags, allowedAttrs, extra);
                while (el.firstChild) node.insertBefore(el.firstChild, el);
                el.remove();
                continue;
            }
            stripDangerousAttrs(el, allowedAttrs, extra);
            walkAndSanitize(el, allowedTags, allowedAttrs, extra);
        }
    }
}

let _parser: DOMParser | null = null;
function getParser(): DOMParser {
    if (!_parser) _parser = new DOMParser();
    return _parser;
}

/**
 * The sanitised output of the last inputs (#896). Every named `pdx-icon` and every menu icon goes
 * through `sanitizeSVG`, so the same handful of icons was parsed again for every instance that drew
 * one: 23% of a `pdx-rich-text` mount. The function is pure and this holds strings only. Bounded, so an
 * app that sanitises arbitrary SVG does not grow it without end: past the bound the oldest goes.
 */
const SVG_CACHE_SIZE = 256;
const _svgCache = new Map<string, string>();

/**
 * Sanitize SVG markup — strips script tags, event handlers, foreignObject,
 * and any non-whitelisted SVG tags/attributes.
 */
export function sanitizeSVG(input: string): string {
    if (!input || !input.includes('<')) return input;
    const cached = _svgCache.get(input);
    if (cached !== undefined) return cached;
    const doc = getParser().parseFromString(input, 'text/html');
    walkAndSanitize(doc.body, SVG_TAGS, SVG_ATTRS);
    const output = doc.body.innerHTML;
    if (_svgCache.size >= SVG_CACHE_SIZE) {
        const oldest = _svgCache.keys().next();
        if (!oldest.done) _svgCache.delete(oldest.value);
    }
    _svgCache.set(input, output);
    return output;
}

/**
 * Sanitize general HTML — whitelist of safe tags and attributes.
 * Strips scripts, event handlers, iframes, embeds, forms.
 *
 * `colors`: a `style` keeps its `color` and `background-color` when their value is a colour, and loses
 * everything else; without it a `style` goes. pdx-rich-text's text and highlight colours are styles (#1696).
 * `newTabLinks`: a link keeps `target="_blank"`, with `rel="noopener noreferrer"`; without it, and for
 * any other target, `target` goes. pdx-rich-text's links can open in a new tab (#1697).
 * `alignment`: a paragraph or heading keeps a `text-align` whose value is an alignment keyword
 * (#1698); combined with `colors`, a style keeps both.
 * `editorAttributes`: the attributes pdx-rich-text writes for itself, from a closed list (#1844).
 */
export function sanitizeHTML(input: string, options: SanitizeOptions = {}): string {
    if (!input || !input.includes('<')) return input;
    const doc = getParser().parseFromString(input, 'text/html');
    walkAndSanitize(doc.body, HTML_TAGS, HTML_ATTRS, htmlAttributes(options));
    return doc.body.innerHTML;
}

/**
 * Escape a string for safe insertion as text content in HTML.
 * Use when you need to embed user text inside an HTML string template.
 */
export function escapeHTML(str: string): string {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
