/**
 * Tones: the primary that stands out on its page, and the levels a dialog and a popup sit on (#1913).
 *
 * The primary is the fill of the main action, and of every on state — a checked radio, a switch, a
 * slider's fill: against the page and against a card it clears WCAG 1.4.11's 3:1, and it stands out
 * more than the secondary beside it. Neutral's charcoal had one value for both schemes,
 * 1.78:1 on the dark page against the secondary's 3.50.
 *
 * In dark a shadow barely reads, so the levels separate by tone. A dialog or a drawer
 * (`--pdx-color-overlay`) is a step lighter than a card; a popup that opens from a control
 * (`--pdx-color-raised`: a select, a menu, a date picker) a step lighter again, because it opens
 * from inside a dialog as often as from a card. In light both are white, and the shadow does the
 * work. Both are DERIVED from the theme's surface, so a theme that sets its surface gets its levels.
 *
 * These strings are the source: `tokens.css` declares exactly them (a test holds the two in
 * lockstep), and the gates — the engine's `validate()` and the shipped-theme test — read them.
 */
import type { OKLCH, ThemeIssue } from './types.js';
import { wcagContrast, parseColorToken, resolveColorToken, compositeOver, PRIMARY_MIN_ON_BG } from './color.js';

export { PRIMARY_MIN_ON_BG };

/** How far above `surface` each level sits in dark, in OKLCH lightness; the gate asks at least `minStep` between levels. */
export const ELEVATION = { overlayStep: 0.03, raisedStep: 0.06, minStep: 0.02 } as const;

/**
 * The tones `tokens.css` derives, as it writes them: the two levels, and the secondary — the tonal
 * version of the primary, which a generated theme does not emit and the primary is measured against.
 */
export function derivedToneTokens(): Record<string, string> {
    const level = (step: number) => `light-dark(white, oklch(from var(--pdx-color-surface) calc(l + ${step}) c h))`;
    return {
        '--pdx-color-overlay': level(ELEVATION.overlayStep),
        '--pdx-color-raised': level(ELEVATION.raisedStep),
        '--pdx-color-secondary': 'light-dark(oklch(from var(--pdx-color-primary) 0.92 min(c, 0.05) h), oklch(from var(--pdx-color-primary) 0.32 min(c, 0.06) h))',
    };
}

/** Both criteria, in both schemes, on a token map that already holds the derived tones. */
export function toneIssues(tokens: Readonly<Record<string, string>>): ThemeIssue[] {
    const out: ThemeIssue[] = [];
    for (const scheme of ['light', 'dark'] as const) {
        const read = (name: string) => resolveColorToken(tokens, name, scheme);
        const bgTok = read('--pdx-color-bg');
        if (!bgTok) continue;
        const canvas = parseColorToken(scheme === 'light' ? 'white' : 'oklch(0.2 0 0)', scheme)!;
        const bg = compositeOver(bgTok, canvas);
        const on = (name: string): OKLCH | null => { const c = read(name); return c ? compositeOver(c, bg) : null; };

        const primary = on('--pdx-color-primary');
        const secondary = on('--pdx-color-secondary');
        if (primary) {
            const ratio = wcagContrast(primary, bg);
            if (ratio < PRIMARY_MIN_ON_BG) {
                out.push({
                    level: 'error', code: 'PRIMARY_ON_BG',
                    message: `The primary is ${ratio.toFixed(2)}:1 on the page in ${scheme} mode — below WCAG 1.4.11 (${PRIMARY_MIN_ON_BG}:1).`,
                    fix: 'Declare --pdx-color-primary with light-dark(), and move that scheme\'s lightness away from the page.',
                });
            }
            // A control sits on a card as often as on the page: a slider's fill, a checked radio.
            const surfaceTok = read('--pdx-color-surface');
            if (surfaceTok) {
                const card = compositeOver(surfaceTok, bg);
                const onCard = wcagContrast(compositeOver(read('--pdx-color-primary')!, card), card);
                if (onCard < PRIMARY_MIN_ON_BG) {
                    out.push({
                        level: 'error', code: 'PRIMARY_ON_SURFACE',
                        message: `The primary is ${onCard.toFixed(2)}:1 on a card in ${scheme} mode — below WCAG 1.4.11 (${PRIMARY_MIN_ON_BG}:1).`,
                        fix: 'Move that scheme\'s primary lightness further from the surface.',
                    });
                }
            }
            const other = secondary ? wcagContrast(secondary, bg) : 0;
            if (secondary && ratio <= other) {
                out.push({
                    level: 'error', code: 'PRIMARY_BELOW_SECONDARY',
                    message: `The primary (${ratio.toFixed(2)}:1 on the page) stands out less than the secondary (${other.toFixed(2)}:1) in ${scheme} mode.`,
                    fix: 'Move the primary further from the page than the secondary, or the secondary closer to it.',
                });
            }
        }

        const surface = on('--pdx-color-surface'), overlay = on('--pdx-color-overlay'), raised = on('--pdx-color-raised');
        if (!surface || !overlay || !raised) continue;
        const levels = `surface ${surface.l.toFixed(3)}, overlay ${overlay.l.toFixed(3)}, raised ${raised.l.toFixed(3)}`;
        // Dark: each level a step above the one below it. Light: no level darker than the surface.
        const holds = scheme === 'dark'
            ? { ELEVATION_OVERLAY: overlay.l - surface.l >= ELEVATION.minStep, ELEVATION_RAISED: raised.l - overlay.l >= ELEVATION.minStep }
            : { ELEVATION_OVERLAY: overlay.l >= surface.l, ELEVATION_RAISED: raised.l >= surface.l };
        for (const [code, ok] of Object.entries(holds)) {
            if (ok) continue;
            out.push({
                level: 'error', code,
                message: scheme === 'dark'
                    ? `In dark mode each level sits a step (${ELEVATION.minStep}) lighter than the one below it: ${levels}.`
                    : `In light mode no level is darker than the surface: ${levels}.`,
                fix: 'Leave --pdx-color-overlay and --pdx-color-raised to tokens.css, which derive them from --pdx-color-surface.',
            });
        }
    }
    return out;
}
