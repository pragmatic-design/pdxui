// Tags that are legitimate with nothing to import — the evidence behind
// ComponentResolver.knownWithoutImport: element selectors the design system styles, and
// custom elements another @pdxui package defines (pdx-router-outlet, from @pdxui/router).
//
// The scanner of scripts/gen-no-import-tags.mjs, which writes its answer to
// no-import-tags.generated.ts: the resolver reads that list and walks nothing (#991). So the walk
// runs in the monorepo only — an installed app gets the list inside the compiler it installed.
//
// The same walk collects the attributes the CSS selects on a tag (#1957): `pdx-row[gap="md"]` reads
// `gap` whatever props the element declares, so a static `gap` on it is not an unknown prop.

import { readFileSync, existsSync, readdirSync, statSync } from 'fs';
import { join, dirname } from 'path';

/**
 * Walk the sibling @pdxui packages, from `start` (a directory inside the monorepo) up to its
 * `packages/` folder, collecting tags that need no import: element selectors in any CSS, and
 * `component('pdx-x')` / `define('pdx-x')` in any source.
 *
 * A package that cannot be read contributes nothing; the drift test compares the generated list
 * with this walk, so a package the walk misses is missed by both, and a warning is all it costs.
 */
export function scanNoImportTags(start: string): Set<string> {
    return scanDesignSources(start).tags;
}

/** What the walk finds: the tags that need no import, and the attributes the CSS selects on each tag. */
export interface DesignSources {
    tags: Set<string>;
    styledAttributes: Map<string, Set<string>>;
}

/** The walk of `scanNoImportTags`, with the attributes the CSS selects on each `pdx-` tag. */
export function scanDesignSources(start: string): DesignSources {
    const found: DesignSources = { tags: new Set(), styledAttributes: new Map() };
    let dir = start;
    for (let i = 0; i < 6; i++) {
        const root = join(dir, 'packages');
        if (existsSync(root)) {
            for (const entry of safeReaddir(root)) {
                const src = join(root, entry, 'src');
                if (existsSync(src)) collectNoImportTags(src, found, 0);
            }
            break;
        }
        dir = dirname(dir);
    }
    return found;
}

function safeReaddir(dir: string): string[] {
    try { return readdirSync(dir); } catch { return []; }
}

/** Recurse a source tree, at most a few levels, harvesting tag declarations. */
function collectNoImportTags(dir: string, out: DesignSources, depth: number): void {
    if (depth > 4) return;
    for (const name of safeReaddir(dir)) {
        const full = join(dir, name);
        // Declared without an initial value on purpose: every path that does not assign it
        // leaves the iteration, so a placeholder would be a value nothing can read.
        let isDir: boolean;
        try { isDir = statSync(full).isDirectory(); } catch { continue; }
        if (isDir) {
            if (name === 'node_modules' || name === 'dist') continue;
            collectNoImportTags(full, out, depth + 1);
            continue;
        }
        let text: string;
        try { text = readFileSync(full, 'utf-8'); } catch { continue; }

        if (name.endsWith('.css')) {
            // An ELEMENT selector — `pdx-split {`, or inside `:is(pdx-split, …)`. A tag that
            // merely APPEARS in a comment or a value is not a declaration, so the match must
            // be anchored to a selector position: start of line, or after `(`/`,` in :is().
            // The `(` of a pseudo-ELEMENT is not one: `::highlight(pdx-rt-find)` and
            // `::view-transition-group(x)` take a name, never a selector (#1864).
            // Comments go first: prose that names a tag after a comma and before a full stop,
            // "the bar, pdx-bulk-actions.", read as a selector and dropped the component's import
            // (#1957). Groups: [1]=the tag.
            const selectors = text.replace(/\/\*[\s\S]*?\*\//g, '');
            for (const m of selectors.matchAll(/(?:^|(?<!::[a-z-]+)\(|,)\s*(pdx-[a-z0-9-]+)\s*(?=[{,)[:.]|$)/gmi)) {
                out.tags.add(m[1].toLowerCase());
            }
            collectStyledAttributes(text, out.styledAttributes);
        } else if (name.endsWith('.ts') || name.endsWith('.js')) {
            for (const m of text.matchAll(/\b(?:component|define)\(\s*['"`](pdx-[a-z0-9-]+)['"`]/gi)) {
                out.tags.add(m[1].toLowerCase());
            }
        }
    }
}

/**
 * The attributes a stylesheet selects on `pdx-` tags: `pdx-row[gap="md"]`, and each tag of
 * `:is(pdx-stack, pdx-row)[gap]` or `:where(…)[gap]`. A class (`.pdx-row[x]`) or an id is no tag.
 */
export function collectStyledAttributes(css: string, out: Map<string, Set<string>>): void {
    const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
    // Match: a tag, or an `:is(…)` / `:where(…)` list, followed by one or more attribute selectors.
    // Groups: [1]=the tag [2]=the list [3]=the attribute selectors
    for (const m of text.matchAll(/(?:(?<![\w.#-])(pdx-[a-z0-9-]+)|:(?:is|where)\(([^()]*)\))((?:\[[^\]]+\])+)/gi)) {
        const tags = m[1] ? [m[1]] : m[2].split(',').map((t) => t.trim()).filter((t) => /^pdx-[a-z0-9-]+$/i.test(t));
        // Match: the name of each attribute selector. Groups: [1]=the name
        const names = [...m[3].matchAll(/\[\s*([a-z][a-z0-9-]*)/gi)].map((a) => a[1].toLowerCase());
        for (const tag of tags) {
            const key = tag.toLowerCase();
            const set = out.get(key) ?? new Set<string>();
            for (const name of names) set.add(name);
            out.set(key, set);
        }
    }
}
