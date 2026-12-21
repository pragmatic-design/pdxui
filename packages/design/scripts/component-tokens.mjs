// Each component's tokens (#154): the `--pdx-<component>-<property>[-<state>]` custom properties the
// design CSS reads for it — what a page may override at `:root`, on a subtree or on one element.
//
// A token belongs to the component whose name is its longest prefix (`--pdx-button-group-gap` is the
// group's, not the button's). Only a token read as the FIRST argument of a `var()` counts: the name
// read as a fallback after it is a renamed token's old name, kept for older themes, and not part of
// the surface. Some namespaces share a component's name and are not its: they are listed here.
//
// Read by packages/ui/scripts/gen-manifest.mjs, which writes the tokens into the manifest's
// `cssProperties`; the lint rule of #514 reuses the ownership defined here.

import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';

/**
 * The registry of global namespaces (#514): tokens no component owns, whatever their prefix looks like.
 *   - `--pdx-row-*` sizes a table row, not the layout component pdx-row;
 *   - `--pdx-control-*` is what controls share — the height a row of buttons and inputs aligns on,
 *     the corner a button-like control takes. A component that needs another's measure reads it here,
 *     with the other's token as the fallback alias, so a theme that sets the old name still applies.
 * Every other token is global when no component name is its prefix (`--pdx-color-*`, `--pdx-space-*`).
 */
export const GLOBAL_PREFIXES = ['--pdx-row-', '--pdx-control-'];

/** Lazy, as in lint-tokens.mjs: under a bundler `import.meta.url` is not a file: URL, and callers there pass the root. */
function defaultSrc() {
    return fileURLToPath(new URL('../src', import.meta.url));
}

/** Every .css file under a directory, recursively; the generated `layered` copies of the themes left out. */
function cssFiles(dir) {
    const out = [];
    for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) { if (name !== 'layered') out.push(...cssFiles(p)); }
        else if (name.endsWith('.css')) out.push(p);
    }
    return out.sort();
}

/** The custom properties a CSS text reads first in a `var()`, comments ignored. */
export function primaryReads(css) {
    const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const out = new Set();
    // Match: `var(` and the property it reads. Groups: [1]=the property
    for (const m of text.matchAll(/var\(\s*(--pdx-[\w-]+)/g)) {
        // A `var()` right after a comma is a fallback, the comma being its enclosing var's.
        const before = text.slice(0, m.index).trimEnd();
        if (before.endsWith(',')) continue;
        out.add(m[1]);
    }
    return out;
}

/** The custom properties `tokens.css` declares, with their values: a token's default. */
function declaredDefaults(src) {
    const css = readFileSync(join(src, 'tokens.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const out = new Map();
    // Match: a declaration of a custom property, after a `;` or `{` it does not consume (the next
    // declaration starts at that `;`). Groups: [1]=property [2]=value
    for (const m of css.matchAll(/(?:^|(?<=[;{]))\s*(--pdx-[\w-]+)\s*:\s*([^;{}]+);/gm)) {
        // `initial` declares the token unset: the reader's fallback is what applies, not a default.
        const value = m[2].trim().replace(/\s+/g, ' ');
        if (!out.has(m[1]) && value !== 'initial') out.set(m[1], value);
    }
    return out;
}

/** The component a token belongs to — the longest name it starts with — or null. */
export function ownerOf(token, names) {
    if (GLOBAL_PREFIXES.some((p) => token.startsWith(p))) return null;
    let best = null;
    for (const name of names) if (token.startsWith(`--pdx-${name}-`) && (!best || name.length > best.length)) best = name;
    return best;
}

/** The component names, from the ui manifest: each tag without `pdx-`. `repo` is the repository root. */
export function componentNames(repo) {
    const manifest = JSON.parse(readFileSync(join(repo, 'packages', 'ui', 'custom-elements.json'), 'utf8'));
    return manifest.modules.flatMap((m) => (m.declarations ?? []).filter((d) => d.tagName).map((d) => d.tagName.replace(/^pdx-/, '')));
}

/**
 * The components a stylesheet styles: the one its file name names, and every one its selectors name —
 * as a tag (`pdx-toggle`), a class (`.pdx-toggle`) or a surface class (`.pdx-surface-card`).
 */
function styledBy(file, css, names) {
    const base = file.split('/').pop().replace(/\.css$/, '');
    // The preludes only: what stands before each `{`, so a token name in a value is no selector.
    const preludes = [...css.matchAll(/([^{}]*)\{/g)].map((m) => m[1]).join('\n');
    const out = new Set(names.includes(base) ? [base] : []);
    for (const name of names) {
        // Match: `pdx-<name>` or `pdx-surface-<name>` as a whole word, after a `.` or not. Groups: none
        if (new RegExp(`(^|[^\\w-])\\.?pdx-(surface-)?${name}(?![\\w-])`).test(preludes)) out.add(name);
    }
    return out;
}

/**
 * The reads of another component's token in one stylesheet (#514): each custom property read as the
 * FIRST argument of a `var()` that a component owns and the stylesheet does not style. A fallback alias
 * is not a read. A theme and `tokens.css` set every component's tokens: they are no component's
 * stylesheet, and are not checked. `file` is relative to packages/design/src, with `/`.
 */
export function foreignTokenReads(file, css, names) {
    if (file.startsWith('themes/') || file === 'tokens.css') return [];
    const text = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
    const own = styledBy(file, text, names);
    const out = [];
    // Match: `var(` and the property it reads. Groups: [1]=the property
    for (const m of text.matchAll(/var\(\s*(--pdx-[\w-]+)/g)) {
        if (text.slice(0, m.index).trimEnd().endsWith(',')) continue; // a fallback, as in primaryReads
        const owner = ownerOf(m[1], names);
        if (!owner || own.has(owner)) continue;
        out.push({ file, token: m[1], owner, line: text.slice(0, m.index).split('\n').length });
    }
    return out;
}

/** Every read of another component's token across the design CSS, and how many files were scanned. */
export function lintComponentTokens(src, names) {
    const files = cssFiles(src);
    const reads = [];
    for (const f of files) {
        const rel = f.slice(src.length + 1).split(/[\\/]/).join('/');
        reads.push(...foreignTokenReads(rel, readFileSync(f, 'utf8'), names));
    }
    return { files: files.length, reads };
}

/**
 * A nested rule's selector as the browser applies it: each `&` is its parent, `:is(…)`, and a selector
 * without one is a descendant of it.
 */
function nestedSelector(parent, prelude) {
    if (parent === null) return prelude;
    return selectorList(prelude).map((s) => (s.includes('&') ? s.replaceAll('&', `:is(${parent})`) : `:is(${parent}) ${s}`)).join(', ');
}

/**
 * The style rules of a stylesheet, comments already blanked: `{ selector, chunks }`, each chunk a run of
 * the rule's own declarations with its offset in the text. A rule inside an at-rule (`@media`,
 * `@supports`, `@layer`, `@container`) is listed as any other, and a nested rule with the selector it
 * applies to; a declaration in an at-rule nested in a style rule is that rule's. An at-rule at the top
 * (`@font-face`, `@property`) has no selector, and is no rule.
 */
function styleRules(text) {
    const out = [];
    const stack = [];
    let start = 0;
    const top = () => stack[stack.length - 1];
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === '{') {
            // The prelude is what follows the last `;`: the declarations before it are the parent's.
            const raw = text.slice(start, i);
            const cut = raw.lastIndexOf(';') + 1;
            if (top()) top().chunks.push({ text: raw.slice(0, cut), offset: start });
            const prelude = raw.slice(cut).trim();
            const parent = top()?.selector ?? null;
            const selector = prelude.startsWith('@') ? parent : nestedSelector(parent, prelude);
            stack.push({ selector, chunks: [] });
            start = i + 1;
        } else if (c === '}') {
            const rule = stack.pop();
            if (rule) {
                rule.chunks.push({ text: text.slice(start, i), offset: start });
                if (rule.selector !== null) out.push(rule);
            }
            start = i + 1;
        }
    }
    return out;
}

/** A selector list split at its top-level commas, those inside `:is()`/`:where()` kept. */
function selectorList(selector) {
    const out = [];
    let depth = 0;
    let from = 0;
    for (let i = 0; i < selector.length; i++) {
        const c = selector[i];
        if (c === '(' || c === '[') depth++;
        else if (c === ')' || c === ']') depth--;
        else if (c === ',' && depth === 0) { out.push(selector.slice(from, i).trim()); from = i + 1; }
    }
    out.push(selector.slice(from).trim());
    return out;
}

/**
 * The declarations of a component's token that hide a value set from above (#2010), in one stylesheet.
 *
 * A component token is set "at `:root`, on a subtree, or on the element itself". A declaration on an
 * element inside the component, or on a rule that weighs more than the host, hides the first two: the
 * value is inherited, then declared over. A stylesheet reads the token instead, with its default, into
 * a private `--_<component>-*` copy. The one place a component's own stylesheet may declare its token is
 * its host at zero specificity, `:where(pdx-<name>[…])`, for an attribute or a state chosen on that
 * element: the choice beats an inherited value, and a value set on the element itself beats the choice.
 * `owners` maps each documented token to its component's name (the tag without `pdx-`); `file` is
 * relative to packages/design/src, with `/`. Themes and `tokens.css` set every token by design, and are
 * not checked.
 */
export function tokenDeclarationsOffHost(file, css, owners) {
    if (file.startsWith('themes/') || file === 'tokens.css') return [];
    const text = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
    const out = [];
    for (const rule of styleRules(text)) {
        for (const chunk of rule.chunks) {
            // Match: a custom property declared in the rule's own declarations. Groups: [1]=the property
            for (const m of chunk.text.matchAll(/(--pdx-[\w-]+)\s*:/g)) {
                const owner = owners.get(m[1]);
                if (!owner) continue;
                // Match: the whole selector is `:where(pdx-<owner>…)`, one compound, no combinator inside.
                const host = new RegExp(`^:where\\(pdx-${owner}(?![\\w-])[^\\s>+~()]*(\\([\\w-]+\\)[^\\s>+~()]*)*\\)$`);
                if (selectorList(rule.selector).every((s) => host.test(s))) continue;
                const line = text.slice(0, chunk.offset + m.index).split('\n').length;
                out.push({ file, token: m[1], selector: rule.selector.replace(/\s+/g, ' '), line });
            }
        }
    }
    return out;
}

/**
 * The documented tokens, from the ui manifest: token → its component's name, for every `cssProperties`
 * entry (those read from the design CSS and those a component's `@cssprop` documents). `repo` is the
 * repository root.
 */
export function documentedTokens(repo) {
    const manifest = JSON.parse(readFileSync(join(repo, 'packages', 'ui', 'custom-elements.json'), 'utf8'));
    const out = new Map();
    for (const d of manifest.modules.flatMap((m) => m.declarations ?? [])) {
        for (const p of d.cssProperties ?? []) if (d.tagName && !out.has(p.name)) out.set(p.name, d.tagName.replace(/^pdx-/, ''));
    }
    return out;
}

/** Every declaration of a documented token off its component's host, across the design CSS. */
export function lintTokenDeclarations(src, repo) {
    const owners = documentedTokens(repo);
    const files = cssFiles(src);
    const found = [];
    for (const f of files) {
        const rel = f.slice(src.length + 1).split(/[\\/]/).join('/');
        found.push(...tokenDeclarationsOffHost(rel, readFileSync(f, 'utf8'), owners));
    }
    return { files: files.length, tokens: owners.size, found };
}

/**
 * The tokens of each component, from the design CSS: component name (the tag without `pdx-`) →
 * `{ name, default? }[]`, sorted by name. `src` is packages/design/src.
 */
export function componentTokens(names, src = defaultSrc()) {
    const reads = new Set();
    for (const file of cssFiles(src)) for (const t of primaryReads(readFileSync(file, 'utf8'))) reads.add(t);
    const defaults = declaredDefaults(src);
    const out = new Map();
    for (const token of [...reads].sort()) {
        const owner = ownerOf(token, names);
        if (!owner) continue;
        if (!out.has(owner)) out.set(owner, []);
        out.get(owner).push({ name: token, ...(defaults.has(token) ? { default: defaults.get(token) } : {}) });
    }
    return out;
}
