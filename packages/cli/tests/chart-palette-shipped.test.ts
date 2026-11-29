/**
 * pdx-chart's categorical palette, `--pdx-chart-1` … `--pdx-chart-8`, in every SHIPPED theme and both
 * schemes (#1520).
 *
 * The chart drew its series in the theme's semantic colours: the first in the primary, which stays
 * dark in both schemes for its white label (Neutral dark: 1.66:1 on the card), the third in the
 * success green, the fifth in the danger red. A categorical palette is told apart by hue and
 * lightness and means nothing; it is measured here:
 *   - every entry is at least 3:1 against `surface` and `inset` (WCAG 1.4.11, the parts of a graphic
 *     needed to understand it), a translucent surface composited over the page's background;
 *   - consecutive entries differ by at least 0.10 in OKLab, and by at least 0.05 under a simulation of
 *     deuteranopia and of protanopia (Machado et al. 2009, severity 1). 0.02 is about a just
 *     noticeable difference in OKLab; the two thresholds are this test's choice, stated here.
 *
 * It reads the CSS as theme-contrast-shipped.test.ts does, the same assumption asserted there: no
 * theme declares tokens per scheme, so the last declaration of a token in a file is the one that wins.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { wcagContrast, resolveColorToken, compositeOver } from '@pdxui/design/engine';

const DESIGN = join(__dirname, '..', '..', 'design', 'src');
const THEMES = join(DESIGN, 'themes');
const ENTRIES = 8;
const NON_TEXT = 3;
const MIN_DE = 0.10;
const MIN_DE_CVD = 0.05;

type OKLCH = { l: number; c: number; h: number; alpha?: number };

/** Every `--pdx-*` declaration in a file, LAST one winning as the cascade does. */
function declarations(file: string): Map<string, string> {
    const out = new Map<string, string>();
    for (const m of readFileSync(file, 'utf8').matchAll(/^\s*(--pdx-[a-z0-9-]+)\s*:\s*([^;]+);/gm)) {
        out.set(m[1], m[2].trim());
    }
    return out;
}

// ─── OKLab ↔ linear sRGB (Ottosson), and colour-vision simulation ─────────

function toLab({ l, c, h }: OKLCH): [number, number, number] {
    const r = (h * Math.PI) / 180;
    return [l, c * Math.cos(r), c * Math.sin(r)];
}

function labToLinear([L, a, b]: [number, number, number]): [number, number, number] {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
    return [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
    ];
}

function linearToLab([r, g, b]: [number, number, number]): [number, number, number] {
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
        0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
    ];
}

/** Machado, Oliveira & Fernandes (2009), severity 1.0, applied in linear sRGB. */
const CVD = {
    deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
    protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
} as const;

function simulate(lab: [number, number, number], m: readonly (readonly number[])[]): [number, number, number] {
    const rgb = labToLinear(lab).map((v) => Math.max(0, Math.min(1, v))) as [number, number, number];
    const out = m.map((row) => Math.max(0, Math.min(1, row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2]))) as [number, number, number];
    return linearToLab(out);
}

const dist = (a: [number, number, number], b: [number, number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// ─────────────────────────────────────────────────────────────────────────

const themeFiles = readdirSync(THEMES).filter((f) => f.endsWith('.css'));
const base = declarations(join(DESIGN, 'tokens.css'));

describe('the chart palette, in every shipped theme', () => {
    it('finds the themes, and tokens.css declares the eight entries', () => {
        expect(themeFiles.length).toBeGreaterThanOrEqual(13);
        for (let n = 1; n <= ENTRIES; n++) expect(base.has(`--pdx-chart-${n}`), `--pdx-chart-${n}`).toBe(true);
    });

    for (const file of themeFiles) {
        const theme = file.replace('.css', '');
        const tokens = new Map([...base, ...declarations(join(THEMES, file))]);

        for (const scheme of ['light', 'dark'] as const) {
            it(`${theme} · ${scheme}`, () => {
                const bg = resolveColorToken(tokens, '--pdx-color-bg', scheme);
                const grounds = (['--pdx-color-surface', '--pdx-color-inset'] as const).map((t) => {
                    const c = resolveColorToken(tokens, t, scheme);
                    return [t, c && bg ? compositeOver(c, bg) : c] as const;
                });
                const entries: OKLCH[] = [];
                const unreadable: string[] = [];
                const failures: string[] = [];
                for (let n = 1; n <= ENTRIES; n++) {
                    const c = resolveColorToken(tokens, `--pdx-chart-${n}`, scheme);
                    if (!c) { unreadable.push(`--pdx-chart-${n}`); continue; }
                    entries.push(c);
                    for (const [name, ground] of grounds) {
                        if (!ground) { unreadable.push(name); continue; }
                        const ratio = wcagContrast(c, ground);
                        if (ratio < NON_TEXT) failures.push(`--pdx-chart-${n} on ${name}: ${ratio.toFixed(2)}:1`);
                    }
                }
                expect(unreadable, `${theme}/${scheme}: not resolved, so not checked`).toEqual([]);
                expect(failures, `${theme}/${scheme}: below ${NON_TEXT}:1`).toEqual([]);

                const close: string[] = [];
                for (let i = 1; i < entries.length; i++) {
                    const a = toLab(entries[i - 1]), b = toLab(entries[i]);
                    const d = dist(a, b);
                    if (d < MIN_DE) close.push(`${i} → ${i + 1}: ΔE ${d.toFixed(3)}`);
                    for (const [kind, m] of Object.entries(CVD)) {
                        const dv = dist(simulate(a, m), simulate(b, m));
                        if (dv < MIN_DE_CVD) close.push(`${i} → ${i + 1} (${kind}): ΔE ${dv.toFixed(3)}`);
                    }
                }
                expect(close, `${theme}/${scheme}: consecutive entries too close`).toEqual([]);
            });
        }
    }
});
