// Drawing a treemap laid out by treemap.ts (#1676): each top-level node in its palette colour, its
// descendants in lighter steps of it, a gap of the background between rectangles, and a name where it
// fits — in a parent's header strip, or inside a leaf; elsewhere the tooltip says it.

import type { ChartTheme } from '../core/types';
import type { CanvasRenderer } from '../core/renderer';
import type { TreemapMark } from './treemap';
import { parseRgb, mixRgb, rgbString, mostReadableOn } from '../core/color';

/** How much lighter each level below the shown one is: a mix towards the background. */
const LIGHTER_PER_LEVEL = 0.3;
/** The furthest a descendant is mixed towards the background looking for a fill its label reads on. */
const LIGHTEST = 0.85;

/** The text colours a label may take, the one that reads best on a fill. */
const inks = (theme: ChartTheme) => ['#ffffff', theme.textColor, theme.bgColor];

/**
 * A mark's fill: its top-level ancestor's palette colour, lighter by its level. A step that leaves a
 * mid tone — no ink at 4.5:1 on it, so its name could not be drawn — goes lighter still, up to a cap:
 * a mid brown a third of the way to white reads with neither white nor dark text.
 */
export function treemapColour(m: TreemapMark, theme: ChartTheme): string {
    const base = theme.palette[m.top % theme.palette.length];
    if (m.level <= 1) return base;
    const a = parseRgb(base);
    const b = parseRgb(theme.bgColor);
    if (!a || !b) return base;
    let t = LIGHTER_PER_LEVEL * (m.level - 1);
    let fill = rgbString(mixRgb(a, b, t));
    while (t < LIGHTEST && (mostReadableOn(fill, inks(theme))?.ratio ?? 0) < 4.5) {
        t = Math.min(LIGHTEST, t + 0.1);
        fill = rgbString(mixRgb(a, b, t));
    }
    return fill;
}

/** Draw `layout`, faded in by `animProgress`. `header` is the strip a parent's nested children leave for its name. */
export function drawTreemap(r: CanvasRenderer, layout: readonly TreemapMark[], theme: ChartTheme, header: number, animProgress = 1): void {
    const c = r.ctx;
    const font = `${theme.fontSize}px ${theme.fontFamily}`;
    // The parents drawn with their children inside: their name goes in the header strip.
    const nests = new Set(layout.filter(m => m.level > 1).map(m => JSON.stringify(m.node.path.slice(0, -1))));
    c.globalAlpha = animProgress;
    for (const m of layout) {
        const { x, y, width, height } = m.rect;
        const fill = treemapColour(m, theme);
        c.fillStyle = fill;
        c.fillRect(x, y, width, height);
        c.strokeStyle = theme.bgColor;
        c.lineWidth = 1;
        c.strokeRect(x + 0.5, y + 0.5, Math.max(0, width - 1), Math.max(0, height - 1));
        if (animProgress < 0.8) continue;
        // A name only where it fits, in whichever ink reads on the fill: a parent drawn with its
        // children carries it in its header strip, a leaf inside it, at the top left.
        const ink = mostReadableOn(fill, inks(theme));
        const roomy = r.measureText(m.node.name, font) + 12 <= width && theme.fontSize + 8 <= (nests.has(JSON.stringify(m.node.path)) ? header : height);
        if (ink && ink.ratio >= 4.5 && roomy) {
            c.globalAlpha = 1;
            r.text(m.node.name, x + 6, y + 4, ink.color, font, 'left', 'top');
            c.globalAlpha = animProgress;
        }
    }
    c.globalAlpha = 1;
}
