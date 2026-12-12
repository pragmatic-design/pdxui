/**
 * The four statuses are told apart by hue (#1914). Info, success, warning and danger each sit at
 * least 45° from the others in OKLCH, in every shipped theme and in both schemes, and in a theme the
 * engine generates. Neutral's info button was teal, 15° from success, when it was painted with the
 * accent; and a warning 30° from danger reads as the same orange-red.
 *
 * Read from the CSS like `theme-contrast-shipped.test.ts`, on the same assumption that file asserts:
 * no theme declares tokens per scheme, so the last declaration wins and `light-dark()` picks the scheme.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createTheme, deltaE, resolveColorToken } from '@pdxui/design/engine';

const DESIGN = join(__dirname, '..', '..', 'design', 'src');
const THEMES = join(DESIGN, 'themes');
const STATUSES = ['info', 'success', 'warning', 'danger'] as const;
const MIN_DEGREES = 45;

function declarations(file: string): Map<string, string> {
    const out = new Map<string, string>();
    for (const m of readFileSync(file, 'utf8').matchAll(/^\s*(--pdx-[a-z0-9-]+)\s*:\s*([^;]+);/gm)) {
        out.set(m[1], m[2].trim());
    }
    return out;
}

/** Every pair of statuses closer than the minimum, as `a/b: n°`; and the tokens that could not be read. */
function closePairs(tokens: Map<string, string>, scheme: 'light' | 'dark'): { close: string[]; unreadable: string[] } {
    const hue = new Map<string, number>();
    const unreadable: string[] = [];
    for (const s of STATUSES) {
        const c = resolveColorToken(tokens, `--pdx-color-${s}`, scheme);
        if (c) hue.set(s, c.h); else unreadable.push(s);
    }
    const close: string[] = [];
    for (let i = 0; i < STATUSES.length; i++) {
        for (let j = i + 1; j < STATUSES.length; j++) {
            const a = STATUSES[i], b = STATUSES[j];
            if (!hue.has(a) || !hue.has(b)) continue;
            const d = deltaE(hue.get(a)!, hue.get(b)!);
            if (d < MIN_DEGREES) close.push(`${a} ${Math.round(hue.get(a)!)}° / ${b} ${Math.round(hue.get(b)!)}°: ${Math.round(d)}°`);
        }
    }
    return { close, unreadable };
}

const themeFiles = readdirSync(THEMES).filter(f => f.endsWith('.css'));
const base = declarations(join(DESIGN, 'tokens.css'));

describe(`the status colours are at least ${MIN_DEGREES}° apart`, () => {
    it('finds the themes', () => {
        expect(themeFiles.length, 'no theme files found').toBeGreaterThanOrEqual(13);
    });

    for (const file of themeFiles) {
        const theme = file.replace('.css', '');
        const tokens = new Map([...base, ...declarations(join(THEMES, file))]);
        for (const scheme of ['light', 'dark'] as const) {
            it(`${theme} · ${scheme}`, () => {
                const { close, unreadable } = closePairs(tokens, scheme);
                expect(unreadable, 'status colours this could not read, so did not check').toEqual([]);
                expect(close).toEqual([]);
            });
        }
    }

    it('in a generated theme', () => {
        const generated = createTheme({ name: 'hues', brandColor: '#2563eb', language: 'material' }).tokens;
        const tokens = new Map([...base, ...Object.entries(generated)]);
        for (const scheme of ['light', 'dark'] as const) {
            const { close, unreadable } = closePairs(tokens, scheme);
            expect(unreadable, scheme).toEqual([]);
            expect(close, scheme).toEqual([]);
        }
    });
});
