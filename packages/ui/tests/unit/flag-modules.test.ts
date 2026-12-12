// The flags pdx-flag draws (#1091) are generated from flag-icons by scripts/gen-flags.mjs: one module
// per region, and the loader map written from them. Generated files drift when someone edits them; this
// holds the map to the modules and each module to a plain drawing, as `gen-flags.mjs --check` does.

import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-expect-error — an .mjs script without types: the test reads its exports.
import { loaderText, crispStripes } from '../../scripts/gen-flags.mjs';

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

    // Every flag has its ring since #1876, so no module marks a dark edge any more (#1880): each holds
    // its drawing and nothing else, and the loader map promises nothing else.
    it('a flag module exports its drawing and no dark-edge mark', () => {
        for (const f of readdirSync(join(FLAG_DIR, 'flags')).filter((n) => n.endsWith('.ts'))) {
            expect(readFileSync(join(FLAG_DIR, 'flags', f), 'utf8'), f).not.toContain('darkEdge');
        }
        expect(readFileSync(join(FLAG_DIR, 'flag-loaders.ts'), 'utf8')).not.toContain('darkEdge');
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
