// No control draws its icon as a text character (#1507).
//
// About fifty controls in thirty components did: `×` and `✕` for close, `‹ ›` for previous and next,
// `▲ ▼` for the steppers, `◉` for the password eye, `☰` and `≡`, `⋯`, `✓`. A fallback font drew them, so their
// size, weight and baseline changed with the operating system; the same action had two marks; and no
// theme could style them. They are the SVG glyphs of `shared/glyph-data.ts` now. A typographic ellipsis
// that is text (`…` in the pagination's and the breadcrumb's gaps) is not an icon and stays.
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const SRC = join(__dirname, '..', '..', 'src');
const GLYPHS = '◉○●▸▾▶▲▼›‹✓✗✕×⋯☰≡';

/** Every source file under packages/ui/src. */
function sources(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) return sources(p);
        return /\.(pdx|ts)$/.test(name) ? [p] : [];
    });
}

// A control's text set to one glyph: `x.textContent = '×'`, or a choice of two
// (`x.textContent = open ? '▼' : '▶'`), `>×</button>`, or a template expression that yields one
// (`{{ visible ? '○' : '◉' }}`).
const SET_TEXT = new RegExp(`textContent\\s*=\\s*[^;]*['"\`][${GLYPHS}]['"\`]`);
const ELEMENT_TEXT = new RegExp(`>\\s*[${GLYPHS}]\\s*<`);
const EXPRESSION = new RegExp(`\\{\\{[^}]*['"\`][${GLYPHS}]['"\`][^}]*\\}\\}`);

describe('no control draws its icon as a text glyph', () => {
    const files = sources(SRC);

    it('finds the sources', () => {
        // A wrong path would pass by scanning nothing.
        expect(files.length).toBeGreaterThan(100);
    });

    it('has no control whose text is a glyph character', () => {
        const hits: string[] = [];
        for (const file of files) {
            readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
                if (/^\s*(\/\/|\*)/.test(line)) return;
                if (SET_TEXT.test(line) || ELEMENT_TEXT.test(line) || EXPRESSION.test(line)) {
                    hits.push(`${relative(SRC, file)}:${i + 1}: ${line.trim().slice(0, 100)}`);
                }
            });
        }
        expect(hits).toEqual([]);
    });
});
