/**
 * The focus colour a GENERATED theme emits, and the gate on it (#1912). The shipped themes are held
 * by `theme-contrast-shipped.test.ts`; this holds the engine: a theme an app generates from one brand
 * colour must reach WCAG 2.4.11's 3:1 in both schemes too, and `validate()` must say when it does not.
 */
import { describe, it, expect } from 'vitest';
import { createTheme, validateTokenContrast, getLanguageIds } from '@pdxui/design/engine';

const BRANDS = ['#2563eb', '#16a34a', '#f59e0b', '#e11d48', '#334155', '#facc15', '#0f172a'];

describe('a generated theme gets a focus colour visible in both schemes', () => {
    it('has languages to generate in', () => {
        // An empty list would make every case below pass by iterating nothing.
        expect(getLanguageIds().length).toBeGreaterThan(5);
    });

    // Every design language: each brings its own surfaces, and the ring must clear all of them.
    for (const language of getLanguageIds()) {
        for (const brand of BRANDS) {
            it(`${language} · brand ${brand}`, () => {
                const theme = createTheme({ name: 'focus', brandColor: brand, language });
                // One value per scheme. A language that draws focus in the text colour (Fluent) emits
                // a reference to it, which is checked as what it names.
                const focus = theme.tokens['--pdx-color-focus'];
                const ref = /^var\((--pdx-[\w-]+)\)$/.exec(focus)?.[1];
                expect(ref ? theme.tokens[ref] : focus, focus).toMatch(/^light-dark\(/);
                const focusIssues = theme.validate().filter((i) => i.code.startsWith('CONTRAST_FOCUS'));
                expect(focusIssues).toEqual([]);
            });
        }
    }

    it('keeps an explicit focus colour\'s hue and chroma, moving only its lightness', () => {
        const theme = createTheme({ name: 'focus', brandColor: '#2563eb', focusColor: 'oklch(0.78 0.18 85)', language: 'material' });
        const m = theme.tokens['--pdx-color-focus'].match(/^light-dark\(oklch\(([\d.]+) ([\d.]+) (\d+)\), oklch\(([\d.]+) ([\d.]+) (\d+)\)\)$/);
        expect(m, theme.tokens['--pdx-color-focus']).not.toBeNull();
        const [, lL, lC, lH, dL, dC, dH] = m!.map(Number);
        // A light gold fails on the light page and is moved darker there; on the dark page it passes as it is.
        expect(lL).toBeLessThan(0.78);
        expect(dL).toBe(0.78);
        expect([lC, lH, dC, dH]).toEqual([0.18, 85, 0.18, 85]);
    });
});

describe('validate() reports a focus colour under 3:1', () => {
    it('flags one value for both schemes that fails the dark page', () => {
        const tokens = { ...createTheme({ name: 'focus', brandColor: '#2563eb', language: 'material' }).tokens, '--pdx-color-focus': 'oklch(0.40 0.04 260)' };
        const codes = validateTokenContrast(tokens).filter((i) => i.code.startsWith('CONTRAST_FOCUS')).map((i) => i.code);
        expect(codes).toContain('CONTRAST_FOCUS_ON_BG');
        expect(validateTokenContrast(tokens).find((i) => i.code === 'CONTRAST_FOCUS_ON_BG')?.message).toMatch(/dark mode/);
    });
});
