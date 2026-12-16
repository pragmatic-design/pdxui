/**
 * A generated theme's type scale holds the 12px floor (#1918). `tokens.css` keeps `--pdx-text-xs` at
 * 0.75rem; a theme made with `typeScale` emits its own steps, and dividing 16px by the ratio twice
 * gave 10.24px with a major third and 6.1px with the golden ratio.
 */
import { describe, it, expect } from 'vitest';
import { createTheme } from '@pdxui/design/engine';
import type { LanguageId } from '@pdxui/design/engine';

const RATIOS = ['minor-third', 'major-third', 'perfect-fourth', 'golden'] as const;
const STEPS = ['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl'] as const;
const px = (rem: string) => parseFloat(rem) * 16;

describe('a generated type scale', () => {
    for (const typeScale of RATIOS) {
        it(`${typeScale}: no step under 12px, and each step at least the one before`, () => {
            const { tokens } = createTheme({ name: 'x', brandColor: '#6442d6', language: 'neutral' as LanguageId, typeScale });
            const steps = STEPS.map((s) => tokens[`--pdx-text-${s}`] as string);
            expect(steps.every((v) => /rem$/.test(v)), steps.join(', ')).toBe(true);
            const under = STEPS.map((s, i) => [s, steps[i]] as const).filter(([, v]) => px(v) < 12).map(([s, v]) => `${s} ${v}`);
            expect(under).toEqual([]);
            for (let i = 1; i < steps.length; i++) expect(px(steps[i])).toBeGreaterThanOrEqual(px(steps[i - 1]));
        });
    }

    it('control — without typeScale the theme emits no step: tokens.css\'s scale applies', () => {
        const { tokens } = createTheme({ name: 'x', brandColor: '#6442d6', language: 'neutral' as LanguageId });
        expect(STEPS.filter((s) => `--pdx-text-${s}` in tokens)).toEqual([]);
    });
});
