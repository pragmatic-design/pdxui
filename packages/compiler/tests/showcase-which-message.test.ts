// The Feedback page says which of the four message patterns to use, and the pages of two of them
// point to it (#1936).
//
// A solid banner, a tinted alert, a bordered callout and a toast all say "something happened", and
// no page said when to use which. The Feedback page now opens with a "Which message" table: a
// banner is page-wide, an alert or a callout inline, a toast transient. The banner and toast pages
// link to it, and the table's links lead to pages that exist.

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const PAGES = join(__dirname, '..', 'demo', 'showcase-new', 'pages');
const read = (name: string) => readFileSync(join(PAGES, name), 'utf8');

/** The section of the Feedback page headed "Which message", or '' when there is none. */
function whichMessage(): string {
    // Match: a <section> whose heading is "Which message", up to its closing tag. Groups: [1]=the section
    const m = /<section[^>]*>\s*<h2[^>]*>Which message<\/h2>([\s\S]*?)<\/section>/.exec(read('design-feedback.pdx'));
    return m ? m[1] : '';
}

/** Every route a showcase page declares with `@page`. */
function routes(): Set<string> {
    const out = new Set<string>();
    for (const name of readdirSync(PAGES)) {
        if (!name.endsWith('.pdx')) continue;
        // Match: `@page '/route';`. Groups: [1]=the route
        const m = /@page\s+'([^']+)'/.exec(read(name));
        if (m) out.add(m[1]);
    }
    return out;
}

describe('the Feedback page says which message to use (#1936)', () => {
    it('a "Which message" section names the four patterns, each with where it belongs', () => {
        const section = whichMessage();
        expect(section, 'no "Which message" section on the Feedback page').not.toBe('');
        for (const pattern of ['.pdx-banner', '.pdx-alert', '.pdx-callout', '.pdx-toast']) {
            expect(section, pattern).toContain(`<code>${pattern}</code>`);
        }
        for (const where of ['Page-wide', 'Inline', 'Transient']) expect(section, where).toContain(where);
    });

    it('the banner and toast pages link to it', () => {
        for (const page of ['design-banner.pdx', 'design-toast.pdx']) {
            expect(read(page), page).toContain('href="/design/feedback"');
        }
    });

    it('every link in the table leads to a page that exists', () => {
        const known = routes();
        const links = [...whichMessage().matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
        expect(links.length, 'the premise: the table links to the banner and toast pages').toBeGreaterThan(0);
        for (const href of links) expect(known.has(href), href).toBe(true);
    });
});
