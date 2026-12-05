// Drawing a sankey laid out by sankey.ts (#1674): each link a band in its source's colour, at reduced
// opacity, each node a bar in its own, its name beside it. The hover draws the flows of what it is on
// over the plot, stronger.

import type { ChartTheme } from '../core/types';
import type { CanvasRenderer } from '../core/renderer';
import type { SankeyGraph, SankeyHit, SankeyLink, SankeyNode } from './sankey';

const LINK_ALPHA = 0.35;
const LINK_ALPHA_DIM = 0.12;
const LINK_ALPHA_HOVER = 0.6;

/** A node's colour, from the categorical palette by its index: its bar, its links, its tooltip's dot. */
export const sankeyColour = (n: SankeyNode, palette: readonly string[]): string => palette[n.index % palette.length];
const colourOf = (n: SankeyNode, theme: ChartTheme) => sankeyColour(n, theme.palette);

/** A link's band: its top edge as a cubic from source to target, its bottom edge back. */
function bandPath(c: CanvasRenderingContext2D, l: SankeyLink): void {
    const x0 = l.source.x + l.source.width;
    const x1 = l.target.x;
    const xm = (x0 + x1) / 2;
    const h = l.width / 2;
    c.beginPath();
    c.moveTo(x0, l.y0 - h);
    c.bezierCurveTo(xm, l.y0 - h, xm, l.y1 - h, x1, l.y1 - h);
    c.lineTo(x1, l.y1 + h);
    c.bezierCurveTo(xm, l.y1 + h, xm, l.y0 + h, x0, l.y0 + h);
    c.closePath();
}

/**
 * Draw `layout`. While nodes are selected (`mark`), the others are dimmed and the links of the
 * selected stay stronger; in a multiple selection the selected nodes are outlined.
 */
export function drawSankey(
    r: CanvasRenderer, layout: SankeyGraph, theme: ChartTheme, animProgress = 1,
    mark?: { alpha(index: number): number; outlined(index: number): boolean; color: string },
): void {
    const c = r.ctx;
    for (const l of layout.links) {
        const kept = !mark || mark.alpha(l.source.index) === 1 || mark.alpha(l.target.index) === 1;
        c.globalAlpha = (kept ? LINK_ALPHA : LINK_ALPHA_DIM) * animProgress;
        c.fillStyle = colourOf(l.source, theme);
        bandPath(c, l);
        c.fill();
    }
    c.globalAlpha = 1;

    for (const n of layout.nodes) {
        c.globalAlpha = mark ? mark.alpha(n.index) : 1;
        c.fillStyle = colourOf(n, theme);
        c.fillRect(n.x, n.y, n.width, n.height);
        c.globalAlpha = 1;
        if (mark?.outlined(n.index)) {
            c.strokeStyle = mark.color;
            c.lineWidth = 2;
            c.strokeRect(n.x - 1, n.y - 1, n.width + 2, n.height + 2);
        }
    }
    if (animProgress > 0.8) drawNames(r, layout, theme);
}

/**
 * Each node's name beside it — to its left in the last column, to its right elsewhere — on a halo of
 * the background: a name lies over the bands, and reads on any of them, the hover's stronger ones too.
 */
function drawNames(r: CanvasRenderer, layout: SankeyGraph, theme: ChartTheme): void {
    const c = r.ctx;
    const font = `${theme.fontSize}px ${theme.fontFamily}`;
    const lastColumn = Math.max(...layout.nodes.map(n => n.column));
    c.lineWidth = 3;
    c.lineJoin = 'round';
    c.strokeStyle = theme.bgColor;
    for (const n of layout.nodes) {
        const right = n.column !== lastColumn || lastColumn === 0;
        const x = right ? n.x + n.width + 6 : n.x - 6;
        const y = n.y + n.height / 2;
        c.font = font;
        c.textAlign = right ? 'left' : 'right';
        c.textBaseline = 'middle';
        c.strokeText(n.name, x, y);
        r.text(n.name, x, y, theme.textColor, font, right ? 'left' : 'right', 'middle');
    }
}

/** The hover over a drawn sankey: the flows through the node, or the link, under the pointer, stronger. */
export function drawSankeyHover(r: CanvasRenderer, layout: SankeyGraph, hit: SankeyHit, theme: ChartTheme): void {
    const c = r.ctx;
    const links = hit.kind === 'link' ? [hit.link] : layout.links.filter(l => l.source === hit.node || l.target === hit.node);
    c.globalAlpha = LINK_ALPHA_HOVER;
    for (const l of links) {
        c.fillStyle = colourOf(l.source, theme);
        bandPath(c, l);
        c.fill();
    }
    c.globalAlpha = 1;
    if (hit.kind === 'node') {
        c.strokeStyle = theme.textColor;
        c.lineWidth = 1;
        c.strokeRect(hit.node.x - 0.5, hit.node.y - 0.5, hit.node.width + 1, hit.node.height + 1);
    }
    // The names again, over the stronger bands.
    drawNames(r, layout, theme);
}
