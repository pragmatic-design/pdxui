// pdx-image-editor's redactions on a canvas (#1859): the last pass of the preview and of the export,
// after the geometry, the colour, the vignette and the annotations, so nothing drawn after it can
// uncover what it hides. A region is mapped through `editTransform` (#1852), which only turns by
// quarters, flips and scales: it stays an axis-aligned rect, and stays on its content when the image
// turns. `fill` paints it; `pixelate` replaces it with blocks of its average colour. There is no blur:
// a light blur can be partly undone, and a redaction must destroy the pixels it covers.

import type { ImageRedaction } from './image-editor-edits';
import { mapRect, type Transform } from './image-editor-geometry';
import { pixelate } from './image-editor-pixels';

/** The pixelate block of a region of `width` × `height` output pixels, in output pixels. */
export const redactionBlock = (width: number, height: number): number => Math.max(8, Math.ceil(Math.max(width, height) / 12));

/**
 * Apply `list` to the canvas under `ctx`, each region mapped by `t` from the edit frame to the canvas.
 * `perOutput` is the canvas pixels per output pixel (1 for the export, the view's scale for the
 * preview), so a block covers the same share of the image at any zoom. A region is widened to whole
 * pixels: a half-covered edge pixel is covered.
 */
export function drawRedactions(ctx: CanvasRenderingContext2D, list: readonly ImageRedaction[], t: Transform, fill: string, perOutput = 1): void {
    const { width, height } = ctx.canvas;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    for (const r of list) {
        const m = mapRect(r, t);
        const x0 = Math.floor(m.x), y0 = Math.floor(m.y);
        const x1 = Math.ceil(m.x + m.width), y1 = Math.ceil(m.y + m.height);
        // On the canvas only: a region partly outside it is cut, off it entirely skipped.
        const cx0 = Math.max(0, x0), cy0 = Math.max(0, y0), cx1 = Math.min(width, x1), cy1 = Math.min(height, y1);
        if (cx1 <= cx0 || cy1 <= cy0) continue;
        if (r.mode === 'pixelate') {
            const block = redactionBlock((x1 - x0) / perOutput, (y1 - y0) / perOutput) * perOutput;
            const data = ctx.getImageData(cx0, cy0, cx1 - cx0, cy1 - cy0);
            pixelate(data.data, data.width, data.height, { x: 0, y: 0, width: data.width, height: data.height }, block);
            ctx.putImageData(data, cx0, cy0);
        } else {
            ctx.fillStyle = fill;
            ctx.fillRect(cx0, cy0, cx1 - cx0, cy1 - cy0);
        }
    }
    ctx.restore();
}
