/**
 * The tones of a generated theme (#1913): the primary stands out on the page of both schemes, more
 * than the secondary, and a dialog and a popup sit a step above a card in dark. The shipped themes
 * are measured in `theme-contrast-shipped.test.ts`; this holds the engine and the strings it shares
 * with `tokens.css`.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createTheme, getLanguageIds, validateTokenContrast, derivedToneTokens } from '@pdxui/design/engine';
import type { LanguageId } from '@pdxui/design/engine';

const TOKENS_CSS = readFileSync(join(__dirname, '..', '..', 'design', 'src', 'tokens.css'), 'utf8');
const TONE_CODES = /^(PRIMARY_ON_BG|PRIMARY_ON_SURFACE|PRIMARY_BELOW_SECONDARY|ELEVATION_OVERLAY|ELEVATION_RAISED)$/;

describe('tokens.css declares the derived tones the engine measures', () => {
    for (const [name, value] of Object.entries(derivedToneTokens())) {
        it(name, () => {
            const declared = TOKENS_CSS.match(new RegExp(`^\\s*${name}\\s*:\\s*([^;]+);`, 'm'))?.[1].trim();
            expect(declared, `${name} is not declared in tokens.css`).toBeDefined();
            expect(declared).toBe(value);
        });
    }
});

describe('every generated theme keeps its primary out front and its levels apart', () => {
    const LANGUAGES = getLanguageIds().filter((id) => id !== 'custom') as LanguageId[];
    // A light brand on the light page and a near-black one on the dark page are the cases the
    // criterion is about: the engine has to move them, not keep them.
    const BRANDS = ['#6442d6', '#E8590C', '#00A86B', '#ffee00', '#111111', '#0f766e'];

    for (const language of LANGUAGES) {
        it(language, () => {
            const found: string[] = [];
            for (const brandColor of BRANDS) {
                for (const i of createTheme({ name: 'probe', brandColor, language }).validate()) {
                    if (TONE_CODES.test(i.code)) found.push(`${brandColor} ${i.code}: ${i.message}`);
                }
            }
            expect(found).toEqual([]);
        });
    }

    it('catches a primary the page swallows, and one the secondary outshines', () => {
        const tokens = { ...createTheme({ name: 'x', brandColor: '#6442d6', language: 'neutral' as LanguageId }).tokens };
        expect(validateTokenContrast(tokens).map((i) => i.code).filter((c) => TONE_CODES.test(c))).toEqual([]);
        // Neutral's charcoal of before, one value for both schemes.
        tokens['--pdx-color-primary'] = 'oklch(0.35 0.02 260)';
        tokens['--pdx-color-secondary'] = 'light-dark(oklch(0.92 0.02 260), oklch(0.51 0.01 260))';
        const codes = validateTokenContrast(tokens).map((i) => i.code);
        expect(codes).toContain('PRIMARY_ON_BG');
        expect(codes).toContain('PRIMARY_BELOW_SECONDARY');
    });

    it('catches a primary a card swallows', () => {
        const tokens = { ...createTheme({ name: 'x', brandColor: '#6442d6', language: 'neutral' as LanguageId }).tokens };
        // A dark card as light as the primary: the page still lets it out.
        tokens['--pdx-color-surface'] = 'light-dark(white, oklch(0.55 0.01 290))';
        expect(validateTokenContrast(tokens).map((i) => i.code)).toContain('PRIMARY_ON_SURFACE');
    });

    it('catches a dialog at the card\'s tone, and a popup below the dialog', () => {
        const tokens = { ...createTheme({ name: 'x', brandColor: '#6442d6', language: 'neutral' as LanguageId }).tokens };
        tokens['--pdx-color-overlay'] = 'var(--pdx-color-surface)';
        expect(validateTokenContrast(tokens).map((i) => i.code)).toContain('ELEVATION_OVERLAY');
        const other = { ...createTheme({ name: 'y', brandColor: '#6442d6', language: 'neutral' as LanguageId }).tokens };
        other['--pdx-color-raised'] = 'var(--pdx-color-overlay)';
        expect(validateTokenContrast(other).map((i) => i.code)).toContain('ELEVATION_RAISED');
    });
});
