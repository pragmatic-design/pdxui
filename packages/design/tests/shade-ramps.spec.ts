import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import { createTheme } from '../src/engine/index';

// A ramp is its role's colour, lighter or darker (#1928).
//
// The ramps took only a hue from the theme, `--pdx-hue-*`, with a chroma of their own: neutral's
// charcoal primary had a saturated blue ramp, and its grey secondary a red one, since neutral set no
// secondary hue. Every step of a role's ramp now has that role's hue, and a chroma in proportion to
// the role's, so a low-chroma role gets a low-chroma ramp; step 500 has the role's chroma.
//
// Measured in Chromium, every theme in both schemes and a generated theme: a colour written
// `oklch(from <token> l c h)` computes to its resolved oklch(), which is read back as numbers.

const HARNESS = '/demo/test-harness.html';
const THEMES = readdirSync(fileURLToPath(new URL('../src/themes/', import.meta.url)))
    .filter((f) => f.endsWith('.css'))
    .map((f) => f.replace(/\.css$/, ''));
const ROLES = ['primary', 'secondary', 'accent', 'danger', 'warning', 'success', 'info'] as const;
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const;
const GENERATED = 'generated-ramps';
const GENERATED_CSS = createTheme({ name: GENERATED, brandColor: '#0f766e', language: 'neutral' }).toCSS();

/** Below this chroma a hue says nothing: an achromatic colour's hue is noise. */
const HUE_FROM_C = 0.03;
/** How far a step's hue may sit from its role's, in degrees. */
const HUE_TOLERANCE = 4;

function hueGap(a: number, b: number): number {
    const d = Math.abs(a - b) % 360;
    return d > 180 ? 360 - d : d;
}

for (const theme of [...THEMES, GENERATED]) {
    for (const scheme of ['light', 'dark']) {
        test(`shade ramps follow their role: ${theme} · ${scheme}`, async ({ page }) => {
            await page.goto(HARNESS);
            if (theme === GENERATED) await page.addStyleTag({ content: `@layer pdx.themes { ${GENERATED_CSS} }` });
            const read = await page.evaluate(([theme, scheme, roles, steps]) => {
                const html = document.documentElement;
                html.setAttribute('pdx-theme', theme);
                html.setAttribute('pdx-scheme', scheme);
                const probe = document.createElement('i');
                document.body.appendChild(probe);
                const lch = (token: string): [number, number, number] | string => {
                    probe.style.color = `oklch(from var(${token}) l c h)`;
                    const value = getComputedStyle(probe).color;
                    const m = /oklch\(([\d.]+%?) ([\d.]+) ([\d.]+|none)/.exec(value);
                    if (!m) return value;
                    const l = m[1].endsWith('%') ? parseFloat(m[1]) / 100 : parseFloat(m[1]);
                    return [l, parseFloat(m[2]), m[3] === 'none' ? 0 : parseFloat(m[3])];
                };
                const out: Record<string, { role: [number, number, number] | string; steps: ([number, number, number] | string)[] }> = {};
                for (const r of roles) {
                    out[r] = { role: lch(`--pdx-color-${r}`), steps: steps.map((s) => lch(`--pdx-${r}-${s}`)) };
                }
                probe.remove();
                return out;
            }, [theme, scheme, ROLES, STEPS] as const);

            const wrong: string[] = [];
            for (const r of ROLES) {
                const { role, steps } = read[r];
                if (typeof role === 'string') { wrong.push(`--pdx-color-${r} did not resolve: ${role}`); continue; }
                const [, roleC, roleH] = role;
                steps.forEach((step, i) => {
                    const name = `--pdx-${r}-${STEPS[i]}`;
                    if (typeof step === 'string') { wrong.push(`${name} did not resolve: ${step}`); return; }
                    const [l, c, h] = step;
                    if (roleC >= HUE_FROM_C && c >= HUE_FROM_C && hueGap(h, roleH) > HUE_TOLERANCE) {
                        wrong.push(`${name} has hue ${h.toFixed(0)}, ${r} has ${roleH.toFixed(0)}`);
                    }
                    if (c > roleC * 1.25 + 0.01) {
                        wrong.push(`${name} has chroma ${c.toFixed(3)}, more than ${r}'s ${roleC.toFixed(3)} allows`);
                    }
                    if (STEPS[i] === 500 && Math.abs(c - roleC) > 0.02) {
                        wrong.push(`${name} has chroma ${c.toFixed(3)}, ${r} has ${roleC.toFixed(3)}`);
                    }
                    const prev = steps[i - 1];
                    if (i > 0 && typeof prev !== 'string' && !(l < prev[0])) {
                        wrong.push(`${name} is not darker than the step before it (${l.toFixed(2)})`);
                    }
                });
            }
            expect(wrong, `${theme} · ${scheme}`).toEqual([]);
        });
    }
}
