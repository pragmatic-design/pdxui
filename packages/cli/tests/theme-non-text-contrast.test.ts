/**
 * Non-text contrast in every SHIPPED theme, in both schemes (WCAG 1.4.11): the boundaries and marks
 * a reader needs to see a control or an object, read from the theme files as
 * theme-contrast-shipped.test.ts reads the labels and the text, with the same assumption (no theme
 * declares tokens per scheme; that file asserts it).
 *
 * Grounds are composited as the browser does: glass's surface and inset are translucent.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseColorToken, wcagContrast, resolveColorToken, compositeOver } from '@pdxui/design/engine';

const DESIGN = join(__dirname, '..', '..', 'design', 'src');
const THEMES = join(DESIGN, 'themes');

/** Every `--pdx-*` declaration in a file, LAST one winning as the cascade does. */
function declarations(file: string): Map<string, string> {
    const out = new Map<string, string>();
    for (const m of readFileSync(file, 'utf8').matchAll(/^\s*(--pdx-[a-z0-9-]+)\s*:\s*([^;]+);/gm)) {
        out.set(m[1], m[2].trim());
    }
    return out;
}

const themeFiles = readdirSync(THEMES).filter(f => f.endsWith('.css'));
const base = declarations(join(DESIGN, 'tokens.css'));

type Color = NonNullable<ReturnType<typeof parseColorToken>>;

/** The grounds a control sits on, composited: the page, a card, and an inset well on either. */
function grounds(tokens: Map<string, string>, scheme: 'light' | 'dark'): Record<string, Color> {
    const read = (name: string) => {
        const c = resolveColorToken(tokens, name, scheme);
        if (!c) throw new Error(`${name} could not be resolved`);
        return c;
    };
    const canvas = parseColorToken(scheme === 'light' ? 'white' : 'oklch(0.2 0 0)', scheme)!;
    const bg = compositeOver(read('--pdx-color-bg'), canvas);
    const surface = compositeOver(read('--pdx-color-surface'), bg);
    return {
        bg, surface,
        'inset on bg': compositeOver(read('--pdx-color-inset'), bg),
        'inset on surface': compositeOver(read('--pdx-color-inset'), surface),
    };
}

describe('non-text contrast: the shipped themes are found', () => {
    it('finds the themes and the base tokens', () => {
        // A wrong path would make every assertion below pass by iterating nothing.
        expect(themeFiles.length, 'no theme files found').toBeGreaterThanOrEqual(13);
        expect(base.size, 'tokens.css yielded no declarations').toBeGreaterThan(100);
    });
});

/**
 * A control's boundary (#1511): an unchecked checkbox or radio, a switch's off track, a text field's
 * frame. They measured 1.27–2.6:1 against the page with `--pdx-color-border`, a decorative colour;
 * WCAG 1.4.11 asks 3:1 for what identifies a control.
 */
describe('every shipped theme draws its control boundaries at 3:1 on every ground', () => {
    for (const file of themeFiles) {
        const theme = file.replace('.css', '');
        const tokens = new Map([...base, ...declarations(join(THEMES, file))]);
        for (const scheme of ['light', 'dark'] as const) {
            it(`${theme} · ${scheme}`, () => {
                const line = resolveColorToken(tokens, '--pdx-color-border-control', scheme);
                expect(line, `${theme}/${scheme}: --pdx-color-border-control could not be resolved`).toBeTruthy();
                const weak = Object.entries(grounds(tokens, scheme))
                    .map(([where, ground]) => [where, wcagContrast(compositeOver(line!, ground), ground)] as const)
                    .filter(([, ratio]) => ratio < 3)
                    .map(([where, ratio]) => `on ${where}: ${ratio.toFixed(2)}`);
                expect(weak, `${theme}/${scheme}: control boundary below 3:1`).toEqual([]);
            });
        }
    }
});

/**
 * A skeleton shows where content will appear (#1501): visible, never as heavy as the content. It was
 * the inset colour, 1.06:1 against the page in neutral. Held between 1.25:1 and 1.6:1 on the page and
 * on a card; a range, not a floor, because a skeleton at 3:1 reads as content.
 */
describe('every shipped theme draws its skeleton between 1.25:1 and 1.6:1', () => {
    for (const file of themeFiles) {
        const theme = file.replace('.css', '');
        const tokens = new Map([...base, ...declarations(join(THEMES, file))]);
        for (const scheme of ['light', 'dark'] as const) {
            it(`${theme} · ${scheme}`, () => {
                const fill = resolveColorToken(tokens, '--pdx-skeleton-bg', scheme);
                expect(fill, `${theme}/${scheme}: --pdx-skeleton-bg could not be resolved`).toBeTruthy();
                const { bg, surface } = grounds(tokens, scheme);
                const off = Object.entries({ bg, surface })
                    .map(([where, ground]) => [where, wcagContrast(compositeOver(fill!, ground), ground)] as const)
                    .filter(([, ratio]) => ratio < 1.25 || ratio > 1.6)
                    .map(([where, ratio]) => `on ${where}: ${ratio.toFixed(2)}`);
                expect(off, `${theme}/${scheme}: skeleton outside 1.25–1.6:1`).toEqual([]);
            });
        }
    }
});
