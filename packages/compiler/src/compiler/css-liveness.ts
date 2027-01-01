// Which rules of an app's CSS can match nothing in it: a reading, not a removal.
//
// A rule is dead when every one of its selectors needs a name — a class, a custom element's tag, a
// `data-` or `aria-` attribute — that nothing in the app can write. "Can write" is read from the built
// scripts and pages, the only place where the whole app is in one text:
//
//   named   the name is in the scripts as it is, or a script builds a name that can be it: a string
//           that ends in a dash can begin it (`'pdx-alert-' + kind` makes every `pdx-alert-…`), or
//           one that begins with a dash can end it (`kind + '-panel'`). What the other part is cannot
//           be read — a number, a value that comes with the data — so it is not asked. Nothing says
//           the rule matches; nothing says it cannot.
//   held    the name is written nowhere and only a class built from the bare `pdx-` prefix could be
//           it (`'pdx-' + variant`). Such a class can be any class, so the rule is kept for as long as
//           the values that reach those places are not known: the report says which places they are.
//   dead    no string of the app can be the name.
//
// What this cannot see is a name that arrives from outside the scripts: HTML a server writes, content
// an editor holds, a class that comes with the data. That is why it reports and removes nothing.
//
// A selector is read whole: every compound of it has to be writable, and of `:is()`, `:where()`,
// `:host()` and `::slotted()` one alternative is enough. `:not()` and `:has()` are not read, which
// keeps the rule. A nested rule needs what its parents need. Keyframes, fonts and the other at-rules
// that are not selectors are left alone.

import { gzipSync } from 'zlib';
import { closing, splitTop } from './keyed-selectors';

/** What can be said of a rule: see the header. */
export type Verdict = 'named' | 'held' | 'dead';

const RANK: Record<Verdict, number> = { named: 0, held: 1, dead: 2 };
/** Of a selector's parts, all of which are needed: the worst decides. */
const worst = (a: Judged, b: Judged): Judged => (RANK[b.verdict] > RANK[a.verdict] ? b : a);
/** Of alternatives, one of which is enough: the best decides. */
const best = (a: Judged, b: Judged): Judged => (RANK[b.verdict] < RANK[a.verdict] ? b : a);

/** A verdict, and the name that decided it when it is not `named`. */
interface Judged { verdict: Verdict; name?: string }
const NAMED: Judged = { verdict: 'named' };

/** The names an app's scripts and pages can write. */
export interface WritableNames {
    /** Every word of the scripts: a name written as it is. */
    tokens: ReadonlySet<string>;
    /** The same words in lower case: HTML does not tell an attribute's or a tag's name by its case. */
    lower: ReadonlySet<string>;
    /** The starts a built name can have: a word that ends in a dash, before a quote or `${`. */
    opens: readonly string[];
    /** The ends a built name can have: a word that begins with a dash, after a quote or a `}`. */
    closes: readonly string[];
    /** Whether a name is built from the bare `pdx-` prefix anywhere. */
    bare: boolean;
    /** The names the app declares as written where no script says them: see `keptNames`. */
    kept?: (name: string) => boolean;
}

/** A name an app declares as written: as it is, a start (`legacy-*`), or a pattern. */
export type KeptName = string | RegExp;

/**
 * The test of an app's declared names. A class can be written with or without its dot and an attribute
 * with or without its brackets; a string that ends in `*` keeps every name that begins with the rest.
 */
export function keptNames(keep: readonly KeptName[]): (name: string) => boolean {
    const bare = (name: string): string => name.replace(/^[.[]|\]$/g, '');
    const exact = new Set<string>();
    const starts: string[] = [];
    const patterns: RegExp[] = [];
    for (const entry of keep) {
        if (typeof entry !== 'string') patterns.push(entry);
        else if (entry.endsWith('*')) starts.push(bare(entry.slice(0, -1)));
        else exact.add(bare(entry));
    }
    return (name) => exact.has(name) || starts.some((start) => name.startsWith(start)) || patterns.some((pattern) => { pattern.lastIndex = 0; return pattern.test(name); });
}

/** Whether a name is written as it is: in the scripts, or declared by the app. */
const written = (name: string, names: WritableNames): boolean => names.tokens.has(name) || names.kept?.(name) === true;

/** The bare prefix: a class built from it can be any class of the design system. */
const BARE = 'pdx-';

export function writableNames(script: string): WritableNames {
    // Match: a word, dashes inside it included. Groups: none
    const tokens = new Set(script.match(/[A-Za-z_][\w-]*/g) ?? []);
    const lower = new Set([...tokens].map((token) => token.toLowerCase()));
    const opens = new Set<string>();
    // Match: a word that ends in a dash, wherever in a string it is, before the string's end or a
    // template literal's `${`. Groups: [1]=the word
    for (const m of script.matchAll(/(?<![\w-])((?:[A-Za-z_][\w-]*)?\w-)(?:["'`]|\$\{)/g)) opens.add(m[1]);
    const bare = opens.delete(BARE);
    const closes = new Set<string>();
    // Match: a word that begins with a dash, at the start of a string or after a template literal's
    // `}`. Groups: [1]=the word
    for (const m of script.matchAll(/(?:["'`]|\})(-\w[\w-]*)/g)) closes.add(m[1]);
    return { tokens, lower, opens: [...opens], closes: [...closes], bare };
}

/**
 * Whether a script builds a name that can be `name`: one of its starts begins it, or one of its ends
 * ends it, with something left for the other part. `caseless` for the names HTML reads without case.
 */
function built(name: string, names: WritableNames, caseless: boolean): boolean {
    const same = caseless ? (part: string) => part.toLowerCase() : (part: string) => part;
    return names.opens.some((open) => name.length > open.length && name.startsWith(same(open)))
        || names.closes.some((close) => name.length > close.length && name.endsWith(same(close)));
}

function classVerdict(name: string, names: WritableNames): Judged {
    if (written(name, names) || built(name, names, false)) return NAMED;
    if (names.bare && name.startsWith(BARE)) return { verdict: 'held', name: '.' + name };
    return { verdict: 'dead', name: '.' + name };
}

/** `data-foo-bar` as a script's `dataset.fooBar` names it, `aria-expanded` as `ariaExpanded`. */
const camel = (name: string): string => name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());

function attributeVerdict(name: string, names: WritableNames): Judged {
    const lower = name.toLowerCase();
    // An attribute of the platform can be there without a script naming it (`open` on a dialog the
    // browser opened, `hidden` from a page's own HTML): only the ones an author invents are judged.
    if (!lower.startsWith('data-') && !lower.startsWith('aria-') && !lower.startsWith(BARE)) return NAMED;
    // A class built from the bare prefix says nothing of an attribute; an attribute built from it
    // (`'pdx-' + key`) can be any of the design system's, and is kept.
    if (names.lower.has(lower) || written(name, names) || written(lower, names) || built(lower, names, true) || (names.bare && lower.startsWith(BARE))) return NAMED;
    if (lower.startsWith('data-') && names.tokens.has(camel(lower.slice(5)))) return NAMED;
    if (lower.startsWith('aria-') && names.tokens.has(camel(lower))) return NAMED;
    return { verdict: 'dead', name: `[${name}]` };
}

// Match: a CSS identifier at the start of the text. Groups: none
const IDENT = /^-?[A-Za-z_][\w-]*/;
/** The pseudo-classes whose argument is a list of alternatives, one of which is enough. */
const ALTERNATIVES = new Set(['is', 'where', 'matches', '-webkit-any', '-moz-any', 'host', 'host-context', 'slotted']);

/** One selector, with no comma at its top level. */
export function selectorVerdict(selector: string, names: WritableNames): Judged {
    let out = NAMED;
    for (let i = 0; i < selector.length;) {
        const ch = selector[i];
        // An escaped name is not read: the rule is kept.
        if (ch === '\\') return NAMED;
        if (ch === '.') {
            const ident = IDENT.exec(selector.slice(i + 1))?.[0];
            if (!ident) { i++; continue; }
            out = worst(out, classVerdict(ident, names));
            i += 1 + ident.length;
        } else if (ch === '[') {
            const end = closing(selector, i);
            if (end < 0) return NAMED;
            const name = IDENT.exec(selector.slice(i + 1, end).trimStart())?.[0];
            if (name) out = worst(out, attributeVerdict(name, names));
            i = end + 1;
        } else if (ch === ':') {
            i += selector[i + 1] === ':' ? 2 : 1;
            const ident = IDENT.exec(selector.slice(i))?.[0] ?? '';
            i += ident.length;
            if (selector[i] !== '(') continue;
            const end = closing(selector, i);
            if (end < 0) return NAMED;
            if (ALTERNATIVES.has(ident.toLowerCase())) {
                const alternatives = splitTop(selector.slice(i + 1, end), ',').map((alt) => selectorVerdict(alt.trim(), names));
                // `:host()` with nothing in it is the host itself.
                if (alternatives.length && selector.slice(i + 1, end).trim() !== '') out = worst(out, alternatives.reduce(best));
            }
            i = end + 1;
        } else if (/[A-Za-z_]/.test(ch)) {
            const ident = IDENT.exec(selector.slice(i))?.[0] ?? ch;
            // A custom element: its tag is written where it is defined or created.
            const tag = ident.toLowerCase();
            if (ident.includes('-') && !names.lower.has(tag) && !written(ident, names) && !written(tag, names) && !built(tag, names, true)) out = worst(out, { verdict: 'dead', name: ident });
            i += ident.length;
        } else {
            i++;
        }
    }
    return out;
}

/** A style rule of a stylesheet: where it is, and what was said of it. */
export interface JudgedRule { start: number; end: number; verdict: Verdict; name?: string }

/** The at-rules whose body holds rules: read through. Every other at-rule is left as it is. */
const GROUPS = new Set(['media', 'supports', 'layer', 'container', 'starting-style']);

/** Where the statement that starts at `from` has its `{` or its `;`, brackets and strings skipped; `to` when neither. */
function statementEnd(css: string, from: number, to: number): number {
    for (let i = from; i < to; i++) {
        const ch = css[i];
        if (ch === '\\') { i++; continue; }
        if (ch === '{' || ch === ';' || ch === '}') return i;
        if (ch === '(' || ch === '[') { const end = closing(css, i); if (end < 0) return to; i = end; continue; }
        if (ch === '"' || ch === "'") { for (i++; i < to && css[i] !== ch; i++) if (css[i] === '\\') i++; continue; }
        if (ch === '/' && css[i + 1] === '*') { const end = css.indexOf('*/', i + 2); if (end < 0) return to; i = end + 1; }
    }
    return to;
}

function judgeBlock(css: string, from: number, to: number, parent: Judged, names: WritableNames, out: JudgedRule[]): void {
    let i = from;
    while (i < to) {
        const at = statementEnd(css, i, to);
        if (at >= to) return;
        if (css[at] !== '{') { i = at + 1; continue; }
        const close = closing(css, at);
        if (close < 0 || close > to) return;
        // The prelude, with the space and the comments before it left out of the rule's span.
        const lead = /^(?:\s|\/\*[\s\S]*?\*\/)*/.exec(css.slice(i, at))![0].length;
        const prelude = css.slice(i + lead, at).trim();
        if (prelude.startsWith('@')) {
            // Match: the at-rule's name. Groups: [1]=the name
            const name = /^@([\w-]+)/.exec(prelude)?.[1].toLowerCase() ?? '';
            if (GROUPS.has(name)) judgeBlock(css, at + 1, close, parent, names, out);
        } else if (prelude !== '') {
            const own = splitTop(prelude, ',').map((selector) => selectorVerdict(selector.trim(), names)).reduce(best);
            const judged = worst(parent, own);
            out.push({ start: i + lead, end: close + 1, verdict: judged.verdict, ...(judged.name ? { name: judged.name } : {}) });
            judgeBlock(css, at + 1, close, judged, names, out);
        }
        i = close + 1;
    }
}

/** Every style rule of `css`, nested ones after their parent, each with its verdict. */
export function judgeRules(css: string, names: WritableNames): JudgedRule[] {
    const out: JudgedRule[] = [];
    judgeBlock(css, 0, css.length, NAMED, names, out);
    return out;
}

/** `css` without the rules whose verdict is in `drop`; a rule inside a dropped one goes with it. */
export function withoutRules(css: string, rules: readonly JudgedRule[], drop: ReadonlySet<Verdict>): string {
    let out = '';
    let from = 0;
    for (const rule of [...rules].sort((a, b) => a.start - b.start)) {
        if (!drop.has(rule.verdict) || rule.start < from) continue;
        out += css.slice(from, rule.start);
        from = rule.end;
    }
    return out + css.slice(from);
}

/** The group rules that mean nothing with no rule in them. A layer's block is not one: empty, it still declares the layer's place. */
const CONDITIONAL = new Set(['media', 'supports', 'container', 'starting-style']);

/**
 * The text of `css` between `from` and `to` without its dead rules. Read as `judgeBlock` reads it, so
 * that what goes is a rule or a block of the stylesheet: the text of one inside a string or a comment
 * is never a statement, and is copied as it is. A conditional block that held rules and holds none
 * after goes with them; one the author wrote empty stays.
 */
function withoutDead(css: string, from: number, to: number, parent: Judged, names: WritableNames): string {
    let out = '';
    let copied = from;
    let i = from;
    while (i < to) {
        const at = statementEnd(css, i, to);
        if (at >= to) break;
        if (css[at] !== '{') { i = at + 1; continue; }
        const close = closing(css, at);
        if (close < 0 || close > to) break;
        const start = i + /^(?:\s|\/\*[\s\S]*?\*\/)*/.exec(css.slice(i, at))![0].length;
        const prelude = css.slice(start, at).trim();
        if (prelude.startsWith('@')) {
            // Match: the at-rule's name. Groups: [1]=the name
            const name = /^@([\w-]+)/.exec(prelude)?.[1].toLowerCase() ?? '';
            if (GROUPS.has(name)) {
                const body = css.slice(at + 1, close);
                const inner = withoutDead(css, at + 1, close, parent, names);
                if (inner !== body) {
                    out += css.slice(copied, start);
                    if (!(CONDITIONAL.has(name) && inner.trim() === '')) out += css.slice(start, at + 1) + inner + '}';
                    copied = close + 1;
                }
            }
        } else if (prelude !== '') {
            const own = splitTop(prelude, ',').map((selector) => selectorVerdict(selector.trim(), names)).reduce(best);
            const judged = worst(parent, own);
            if (judged.verdict === 'dead') {
                out += css.slice(copied, start);
                copied = close + 1;
            } else {
                const inner = withoutDead(css, at + 1, close, judged, names);
                if (inner !== css.slice(at + 1, close)) {
                    out += css.slice(copied, at + 1) + inner + '}';
                    copied = close + 1;
                }
            }
        }
        i = close + 1;
    }
    return out + css.slice(copied, to);
}

/**
 * `css` without its dead rules, and how many went. A media, supports or container block left with
 * nothing in it goes too; a layer's block stays, since an empty one still declares the layer's place.
 */
export function withoutDeadRules(css: string, names: WritableNames): { css: string; removed: number } {
    const removed = judgeRules(css, names).filter((rule) => rule.verdict === 'dead').length;
    return removed ? { css: withoutDead(css, 0, css.length, NAMED, names), removed } : { css, removed: 0 };
}

/** The rules of one verdict, counted by the name that decided them. */
export interface VerdictCount {
    rules: number;
    /** What the stylesheets weigh less, gzipped, with these rules out: each file compressed again whole. */
    gzipSaved: number;
    /** The names that decide the most characters of CSS, largest first. */
    names: { name: string; rules: number; characters: number }[];
}

export interface CssLiveness {
    stylesheets: number;
    rules: number;
    gzip: number;
    dead: VerdictCount;
    /** Counted on top of the dead ones: what would also go if no class came from the bare prefix. */
    held: VerdictCount;
    /** Whether the scripts build a class from the bare prefix at all. */
    barePrefix: boolean;
}

const gz = (text: string): number => gzipSync(text, { level: 9 }).length;

/**
 * What can be said of the rules of `stylesheets`, given the names the app's scripts and pages can write
 * (`writableNames` of their texts, joined). A rule inside another of the same verdict is counted with it.
 */
export function cssLiveness(stylesheets: readonly string[], names: WritableNames, top = 30): CssLiveness {
    const sizes = { all: 0, withoutDead: 0, withoutBoth: 0 };
    let rules = 0;
    const tally = { dead: new Map<string, { rules: number; characters: number }>(), held: new Map<string, { rules: number; characters: number }>() };
    const counted = { dead: 0, held: 0 };
    for (const css of stylesheets) {
        const judged = judgeRules(css, names);
        rules += judged.length;
        sizes.all += gz(css);
        sizes.withoutDead += gz(withoutRules(css, judged, new Set<Verdict>(['dead'])));
        sizes.withoutBoth += gz(withoutRules(css, judged, new Set<Verdict>(['dead', 'held'])));
        // The outermost rule of each verdict carries its characters; the ones inside it are counted.
        const open: Partial<Record<Verdict, number>> = {};
        for (const rule of judged) {
            if (rule.verdict === 'named') continue;
            counted[rule.verdict]++;
            const entry = tally[rule.verdict].get(rule.name ?? '') ?? { rules: 0, characters: 0 };
            entry.rules++;
            if (rule.start >= (open[rule.verdict] ?? 0)) { entry.characters += rule.end - rule.start; open[rule.verdict] = rule.end; }
            tally[rule.verdict].set(rule.name ?? '', entry);
        }
    }
    const largest = (map: Map<string, { rules: number; characters: number }>) =>
        [...map.entries()].map(([name, entry]) => ({ name, ...entry })).sort((a, b) => b.characters - a.characters || (a.name < b.name ? -1 : 1)).slice(0, top);
    return {
        stylesheets: stylesheets.length,
        rules,
        gzip: sizes.all,
        dead: { rules: counted.dead, gzipSaved: sizes.all - sizes.withoutDead, names: largest(tally.dead) },
        held: { rules: counted.held, gzipSaved: sizes.withoutDead - sizes.withoutBoth, names: largest(tally.held) },
        barePrefix: names.bare,
    };
}
