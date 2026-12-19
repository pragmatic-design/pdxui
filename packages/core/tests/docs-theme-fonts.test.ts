// The theming page's font table says, per theme, the families its tokens name.
//
// No font ships with @pdxui/design, so that table is how an app learns what to load. It is read here
// against the theme sources and the base tokens: a theme that changes a family changes the table, or
// this fails.

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

const repo = join(__dirname, '..', '..', '..');
const design = join(repo, 'packages', 'design');
const page = readFileSync(join(repo, 'packages', 'site', 'content', 'docs', 'theming.md'), 'utf-8');

const TOKENS = ['sans', 'heading', 'mono'] as const;

/** The first family of each font token declared in a stylesheet: `'Inter', system-ui` → `Inter`. */
function firstFamilies(css: string): Partial<Record<(typeof TOKENS)[number], string>> {
    const out: Partial<Record<(typeof TOKENS)[number], string>> = {};
    for (const token of TOKENS) {
        const m = css.match(new RegExp(`--pdx-font-${token}\\s*:\\s*([^;,]+)`));
        if (m) out[token] = m[1].trim().replace(/^['"]|['"]$/g, '');
    }
    return out;
}

/** The table's cells for a theme: the row whose first cell names it in backticks. */
function rowOf(theme: string): string[] | undefined {
    const line = page.split('\n').find((l) => l.startsWith('|') && l.split('|')[1]?.includes(`\`${theme}\``));
    return line?.split('|').slice(1, -1).map((c) => c.trim());
}

const base = firstFamilies(readFileSync(join(design, 'src', 'tokens.css'), 'utf-8'));
const themes = readdirSync(join(design, 'theme-sources')).filter((f) => f.endsWith('.css')).map((f) => f.slice(0, -4));

describe('the theming page names the fonts each theme asks for', () => {
    it('reads the base tokens and thirteen themes', () => {
        expect(base).toEqual({ sans: 'Inter', heading: 'Manrope', mono: 'JetBrains Mono' });
        expect(themes.length).toBe(13);
    });

    for (const theme of themes) {
        it(theme, () => {
            const own = firstFamilies(readFileSync(join(design, 'theme-sources', `${theme}.css`), 'utf-8'));
            const row = rowOf(theme);
            expect(row, `no row for ${theme} in the font table`).toBeDefined();
            TOKENS.forEach((token, i) => {
                const family = own[token] ?? base[token]!;
                expect(row![i + 1], `${theme}'s ${token} family`).toContain(family);
            });
        });
    }
});
