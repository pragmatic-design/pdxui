// A showcase demo colours text with a semantic colour's ink, never with its fill (#1516).
//
// A fill colour is tuned for a white label on it: as text it is too light on the light page and too
// dark on the dark one. `--pdx-color-warning` as a field's warning message read 2.15:1, and a
// `--pdx-color-primary` price, link or crumb read 1.66–1.78:1 in dark. Text in a semantic colour is its
// `-ink` token, or a field-message class (`.pdx-field-warning`). The fill stays right on a graphic: the
// spinner page colours spinners through `color`, which is the one place listed below.
//
// Matched: a `color:` declaration (not `border-color`, `background-color`…) reading a semantic fill,
// in a page's markup, its scripts and its `<style scoped>` alike.

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const REPO = join(__dirname, '..', '..', '..');
const PAGES = join(REPO, 'packages', 'compiler', 'demo', 'showcase-new', 'pages');

/** The files where the fill colours a graphic, not text, and why. */
const GRAPHIC: Record<string, string> = {
    'sections/comp-spinner/demo-comp-spinner-color-inheritance.pdx': 'the colour is inherited by a spinner, a graphic',
};

/** Every `.pdx` under `dir`, subfolders included. */
function pdxFiles(dir: string, out: string[] = []): string[] {
    for (const name of readdirSync(dir)) {
        const full = join(dir, name);
        if (statSync(full).isDirectory()) pdxFiles(full, out);
        else if (name.endsWith('.pdx')) out.push(full);
    }
    return out;
}

// Match: `color:` as the whole property (no `-` or letter before it) reading a semantic FILL — the
// colour name followed directly by `)`, so `-ink`, `-soft` and `-text` are not matched.
// Groups: [1]=the colour
const FILL_AS_TEXT = /(?<![\w-])color\s*:\s*var\(\s*--pdx-color-(primary|accent|danger|success|warning|info)\s*\)/g;

describe('a showcase demo colours text with an ink, not a fill (#1516)', () => {
    // The pages, and the shell around them (#1534: its table of contents drew the active entry in the
    // primary fill, Neutral's charcoal on the dark page).
    const files = [...pdxFiles(PAGES), join(PAGES, '..', 'app.pdx')];

    it('found the pages, and the pattern finds a fill used as text', () => {
        expect(files.length).toBeGreaterThan(100);
        expect('a { color: var(--pdx-color-warning) }'.match(FILL_AS_TEXT)).toHaveLength(1);
        expect('a { color: var(--pdx-color-warning-ink); border-color: var(--pdx-color-warning) }'.match(FILL_AS_TEXT)).toBeNull();
    });

    it('no page colours text with a semantic fill', () => {
        const found: string[] = [];
        for (const file of files) {
            const rel = relative(PAGES, file).split('\\').join('/');
            if (GRAPHIC[rel]) continue;
            readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
                if (FILL_AS_TEXT.test(line)) found.push(`${rel}:${i + 1}: ${line.trim().slice(0, 100)}`);
                FILL_AS_TEXT.lastIndex = 0;
            });
        }
        expect(found).toEqual([]);
    });

    it('the files listed as graphics still use the fill, so the list does not go stale', () => {
        for (const rel of Object.keys(GRAPHIC)) {
            expect(readFileSync(join(PAGES, rel), 'utf8'), rel).toMatch(FILL_AS_TEXT);
            FILL_AS_TEXT.lastIndex = 0;
        }
    });
});
