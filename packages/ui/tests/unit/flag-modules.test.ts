// The flags pdx-flag draws (#1091) are generated from flag-icons by scripts/gen-flags.mjs: one module
// per region, and the loader map written from them. Generated files drift when someone edits them; this
// holds the map to the modules and each module to a plain drawing, as `gen-flags.mjs --check` does.

import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-expect-error — an .mjs script without types: the test reads its exports.
import { loaderText, crispStripes, darkEdge } from '../../scripts/gen-flags.mjs';

const FLAG_DIR = join(__dirname, '..', '..', 'src', 'flag');
const modules = readdirSync(join(FLAG_DIR, 'flags')).filter((f) => f.endsWith('.ts'));

describe('the flag modules', () => {
    it('the loader map lists exactly the modules there are', () => {
        expect(readFileSync(join(FLAG_DIR, 'flag-loaders.ts'), 'utf8')).toBe(loaderText(modules.map((f) => f.slice(0, -3))));
    });

    it('every module is a region of two letters, and its flag a plain SVG drawing', () => {
        expect(modules.length).toBeGreaterThan(200);
        for (const f of modules) {
            expect(f, f).toMatch(/^[a-z]{2}\.ts$/);
            const svg = JSON.parse(readFileSync(join(FLAG_DIR, 'flags', f), 'utf8').match(/export default (".*");/)![1]) as string;
            expect(svg.startsWith('<svg'), f).toBe(true);
            expect(/<script|\son\w+=|<foreignObject/i.test(svg), f).toBe(false);
            // Stretched to the width pdx-flag gives it (a whole number of device pixels a stripe),
            // not letterboxed: that width is four thirds of the height to a pixel or so.
            expect(/^<svg[^>]*\spreserveAspectRatio="none"/.test(svg), f).toBe(true);
        }
    });

    // A stripe's edge falls inside a device pixel at most sizes (Italy at 20px on a 1.5 screen: 13⅓
    // pixels a stripe), and an anti-aliased edge between two stripes is a seam of a third colour, a
    // light line between the green and the white that a dark page shows. A shape of straight horizontal
    // and vertical lines is drawn on whole pixels instead; anything else keeps its anti-aliasing.
    it('the straight horizontal and vertical shapes of a flag are drawn on whole pixels', () => {
        const it = JSON.parse(readFileSync(join(FLAG_DIR, 'flags', 'it.ts'), 'utf8').match(/export default (".*");/)![1]) as string;
        expect(it.match(/shape-rendering="crispEdges"/g)).toHaveLength(3);
    });

    // A dark page draws no ring round a flag, and a near-black edge (Germany's top stripe, Belgium's
    // left one) melts into it: those flags, and only those, say so, for the dark scheme to ring them.
    it('a flag with a near-black edge says so; one without does not', () => {
        const exportsOf = (r: string) => readFileSync(join(FLAG_DIR, 'flags', `${r}.ts`), 'utf8');
        for (const r of ['de', 'be', 'ee', 'ug']) expect(exportsOf(r), r).toContain('export const darkEdge = true;');
        for (const r of ['it', 'fr', 'es', 'jp', 'gb', 'us', 'eu']) expect(exportsOf(r), r).not.toContain('darkEdge');
    });

    it('reads the edge from the shape painted last over it, inside a group\'s fill', () => {
        expect(darkEdge('<svg viewBox="0 0 640 480"><path fill="#000" d="M0 0h640v160H0z"/><path fill="red" d="M0 160h640v320H0z"/></svg>')).toBe(true);
        expect(darkEdge('<svg viewBox="0 0 640 480"><path fill="#000" d="M0 0h640v480H0z"/><path fill="#fff" d="M0 0h640v480H0z"/></svg>')).toBe(false);
        expect(darkEdge('<svg viewBox="0 0 640 480"><g fill="#000001"><rect width="213" height="480"/></g></svg>')).toBe(true);
        expect(darkEdge('<svg viewBox="0 0 640 480"><path fill="#012169" d="M0 0h640v480H0z"/></svg>')).toBe(false);
        expect(darkEdge('<svg viewBox="0 0 640 480"><path fill="#000" d="M100 100h100v100H100z"/></svg>')).toBe(false);
        // A group's moves and scales are applied (Uganda's stripes are drawn scaled); a rotation is not read.
        expect(darkEdge('<svg viewBox="0 0 640 480"><g transform="translate(0 240)scale(2)"><path fill="#000" d="M0 0h320v120H0z"/></g></svg>')).toBe(true);
        expect(darkEdge('<svg viewBox="0 0 640 480"><g transform="translate(0 480)scale(2)"><path fill="#000" d="M0 0h320v120H0z"/></g></svg>')).toBe(false);
        expect(darkEdge('<svg viewBox="0 0 640 480"><g transform="rotate(90)"><path fill="#000" d="M0 0h640v480H0z"/></g></svg>')).toBe(false);
        // A clip path's shape is not painted, and has no fill: it reads as black, and must not be read.
        expect(darkEdge('<svg viewBox="0 0 640 480"><defs><clipPath id="a"><path d="M0 0h640v480H0z"/></clipPath></defs><path fill="#fff" d="M0 0h640v480H0z"/></svg>')).toBe(false);
        expect(darkEdge('<svg viewBox="0 0 640 480"><path fill="#fff" d="M0 0h640v480H0z"/><defs><clipPath id="a"><path d="M0 0h640v480H0z"/></clipPath></defs></svg>')).toBe(false);
    });

    it('marks a straight shape, not a slanted or curved one, nor one a transform may turn', () => {
        expect(crispStripes('<svg><path fill="#fff" d="M0 0h640v480H0z"/></svg>'))
            .toBe('<svg><path shape-rendering="crispEdges" fill="#fff" d="M0 0h640v480H0z"/></svg>');
        expect(crispStripes('<svg><rect width="640" height="160" fill="#000"/></svg>'))
            .toBe('<svg><rect shape-rendering="crispEdges" width="640" height="160" fill="#000"/></svg>');
        for (const kept of [
            '<svg><path d="M0 0l640 480H0z"/></svg>',
            '<svg><path d="M0 0c10 10 20 0 30 0z"/></svg>',
            '<svg><circle cx="10" cy="10" r="5"/></svg>',
            '<svg><g transform="rotate(45)"><path d="M0 0h10v10H0z"/></g></svg>',
            '<svg><path transform="rotate(45)" d="M0 0h10v10H0z"/></svg>',
            '<svg><rect width="10" height="10" rx="2"/></svg>',
            // Drawn again elsewhere, perhaps turned (Europe's stars are one point used five times).
            '<svg><defs><path id="p" d="M0 0h1v1H0z"/></defs><use href="#p" transform="rotate(72)"/></svg>',
            '<svg><g id="s"><path d="M0 0h1v1H0z"/></g><use xlink:href="#s" transform="rotate(72)"/></svg>',
            '<svg><clipPath id="c"><path d="M0 0h1v1H0z"/></clipPath><g clip-path="url(#c)"></g></svg>',
        ]) expect(crispStripes(kept), kept).toBe(kept);
        // Outside the transformed group, a straight shape is marked again.
        expect(crispStripes('<svg><g transform="rotate(45)"><path d="M0 0h1z"/></g><path d="M0 0h1z"/></svg>'))
            .toBe('<svg><g transform="rotate(45)"><path d="M0 0h1z"/></g><path shape-rendering="crispEdges" d="M0 0h1z"/></svg>');
    });
});
