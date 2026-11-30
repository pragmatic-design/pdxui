// A showcase page's intro is spaced from its first section as the sections are from each other (#1527).
//
// The space is the intro's own margin, from `.page > .intro` in showcase-shared.css. A page whose intro
// paragraph lacked the class had its first section heading flush against the text above it: the chart
// and rich-text pages, measured at 0px where two sections are 48px apart. The pages are not rendered in
// any gate (the site draws its own intro), so the rule is held on the source: the paragraph right after
// a page's <h1> carries `intro`.

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const REPO = join(__dirname, '..', '..', '..');
const PAGES = join(REPO, 'packages', 'compiler', 'demo', 'showcase-new', 'pages');

// Match: the page's <h1 …>…</h1> and the <p …> that follows it, with only whitespace between them.
// Groups: [1]=the paragraph's attributes
const INTRO = /<h1\b[^>]*>[\s\S]*?<\/h1>\s*<p\b([^>]*)>/;

/** The pages: the top-level `.pdx` files, each one route. */
const pages = readdirSync(PAGES).filter((n) => n.endsWith('.pdx'));

describe('a showcase page\'s intro paragraph carries .intro (#1527)', () => {
    it('found the pages, and the pattern reads the paragraph after the title', () => {
        expect(pages.length).toBeGreaterThan(100);
        expect('<h1 class="t">A</h1>\n  <p class="pdx-txt-body intro">x</p>'.match(INTRO)?.[1]).toContain('intro');
    });

    it('in the shell, the intro\'s bottom margin is the sections\' own, so the first gap is the others\'', () => {
        const css = readFileSync(join(REPO, 'packages', 'compiler', 'demo', 'showcase-new', 'showcase-shared.css'), 'utf8');
        // Groups: [1]=the value after `margin-bottom:` in the rule whose selector is given
        const marginOf = (selector: string) =>
            new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{[^}]*margin-bottom:\\s*([^;]+);`).exec(css)?.[1].trim();
        // The shell's rules are the ones that apply in the app: they outrank `.page section` (3rem against
        // the 4.5rem token), so the intro is held to the shell's section margin, not the token.
        const intro = marginOf('.app .content .page > .intro');
        expect(intro).toBeTruthy();
        expect(intro).toBe(marginOf('.app .content section'));
    });

    it('every page whose title is followed by a paragraph gives it the intro class', () => {
        const missing: string[] = [];
        for (const name of pages) {
            const m = readFileSync(join(PAGES, name), 'utf8').match(INTRO);
            if (!m) continue;
            const cls = /class="([^"]*)"/.exec(m[1])?.[1] ?? '';
            if (!cls.split(/\s+/).includes('intro')) missing.push(name);
        }
        expect(missing).toEqual([]);
    });
});
