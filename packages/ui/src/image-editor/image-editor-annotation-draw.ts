// pdx-image-editor's annotations on a canvas (#1858): the preview and the export draw them here, through
// `editTransform` (or the preview's view after it), so an annotation turns, flips and scales with the
// image and stays on what it marks. They are drawn after the colour, so a filter does not tint them.
//
// An image annotation needs its picture decoded before a synchronous draw: the preview takes it from a
// cache that loads it and asks for a redraw, the export waits for every one first.

import type { ImageAnnotation, ImageImageAnnotation, ImageTextAnnotation } from './image-editor-edits';
import type { Transform } from './image-editor-geometry';

/** The decoded picture of an image annotation's `src`, or null while it is not. */
export type AnnotationImages = (src: string) => CanvasImageSource | null;

const LINE_HEIGHT = 1.25;

const fontOf = (a: Pick<ImageTextAnnotation, 'fontSize' | 'fontFamily' | 'bold'>): string =>
    `${a.bold ? 'bold ' : ''}${a.fontSize}px ${a.fontFamily}`;

let measurer: CanvasRenderingContext2D | null | undefined;

/** The box a text needs, in the edit frame's pixels: its widest line, and its lines' height. */
export function textSize(a: Pick<ImageTextAnnotation, 'text' | 'fontSize' | 'fontFamily' | 'bold'>): { width: number; height: number } {
    const lines = (a.text || ' ').split('\n');
    if (measurer === undefined) measurer = document.createElement('canvas').getContext('2d');
    let widest = 0;
    for (const line of lines) {
        // Without a 2D context (a test's DOM), an average glyph of 0.6 em stands in.
        let w = line.length * a.fontSize * 0.6;
        if (measurer) {
            measurer.font = fontOf(a);
            w = measurer.measureText(line).width;
        }
        widest = Math.max(widest, w);
    }
    return { width: Math.ceil(Math.max(widest, a.fontSize)), height: Math.ceil(lines.length * a.fontSize * LINE_HEIGHT) };
}

function drawArrowHead(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, length: number): void {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const half = length * 0.6;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - length * Math.cos(angle) + half * Math.sin(angle), y2 - length * Math.sin(angle) - half * Math.cos(angle));
    ctx.lineTo(x2 - length * Math.cos(angle) - half * Math.sin(angle), y2 - length * Math.sin(angle) + half * Math.cos(angle));
    ctx.closePath();
    ctx.fill();
}

function drawOne(ctx: CanvasRenderingContext2D, a: ImageAnnotation, images: AnnotationImages): void {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    switch (a.kind) {
        case 'line':
        case 'arrow': {
            ctx.strokeStyle = a.stroke;
            ctx.fillStyle = a.stroke;
            ctx.lineWidth = a.strokeWidth;
            const head = a.kind === 'arrow' ? a.strokeWidth * 3 : 0;
            const length = Math.hypot(a.x2 - a.x1, a.y2 - a.y1);
            // The shaft stops under the head, so its round cap does not show past the point.
            const k = length > head ? (length - head * 0.8) / length : 0;
            ctx.beginPath();
            ctx.moveTo(a.x1, a.y1);
            ctx.lineTo(a.x1 + (a.x2 - a.x1) * (head ? k : 1), a.y1 + (a.y2 - a.y1) * (head ? k : 1));
            if (a.strokeWidth > 0) ctx.stroke();
            if (head) drawArrowHead(ctx, a.x1, a.y1, a.x2, a.y2, head);
            return;
        }
        case 'pen': {
            if (a.points.length < 2 || a.strokeWidth <= 0) return;
            ctx.strokeStyle = a.stroke;
            ctx.lineWidth = a.strokeWidth;
            ctx.beginPath();
            ctx.moveTo(a.points[0], a.points[1]);
            // A single point is a dot: a segment of no length with a round cap.
            if (a.points.length === 2) ctx.lineTo(a.points[0], a.points[1]);
            for (let i = 2; i < a.points.length; i += 2) ctx.lineTo(a.points[i], a.points[i + 1]);
            ctx.stroke();
            return;
        }
    }
    // A box: drawn about its centre, turned.
    ctx.translate(a.x + a.width / 2, a.y + a.height / 2);
    ctx.rotate((a.rotation * Math.PI) / 180);
    const x = -a.width / 2, y = -a.height / 2;
    switch (a.kind) {
        case 'rect':
        case 'ellipse':
            ctx.beginPath();
            if (a.kind === 'rect') ctx.rect(x, y, a.width, a.height);
            else ctx.ellipse(0, 0, a.width / 2, a.height / 2, 0, 0, Math.PI * 2);
            if (a.fill) { ctx.fillStyle = a.fill; ctx.fill(); }
            if (a.strokeWidth > 0) { ctx.strokeStyle = a.stroke; ctx.lineWidth = a.strokeWidth; ctx.stroke(); }
            return;
        case 'text': {
            ctx.font = fontOf(a);
            ctx.fillStyle = a.color;
            ctx.textBaseline = 'top';
            const lines = a.text.split('\n');
            lines.forEach((line, i) => ctx.fillText(line, x, y + i * a.fontSize * LINE_HEIGHT + a.fontSize * (LINE_HEIGHT - 1) / 2));
            return;
        }
        case 'image': {
            const picture = images(a.src);
            if (!picture) return;
            ctx.drawImage(picture, x, y, a.width, a.height);
        }
    }
}

/** Draw `list` in order, the last on top, through `t` (the edit frame to the canvas). */
export function drawAnnotations(ctx: CanvasRenderingContext2D, list: readonly ImageAnnotation[], t: Transform, images: AnnotationImages): void {
    for (const a of list) {
        if (a.hidden) continue;
        ctx.save();
        if (a.opacity !== undefined) ctx.globalAlpha = a.opacity;
        ctx.setTransform(...t);
        drawOne(ctx, a, images);
        ctx.restore();
    }
}

function picture(src: string): HTMLImageElement {
    const img = new Image();
    // A picture of another origin taints the canvas unless it is sent with CORS: the export then fails.
    if (!src.startsWith('data:') && !src.startsWith('blob:')) img.crossOrigin = 'anonymous';
    img.src = src;
    return img;
}

/**
 * The pictures of the preview: each `src` loaded once, `loaded` called when one is ready to draw. One
 * that cannot be read stays undrawn in the preview; the export says why (loadAnnotationImages).
 */
export function createImageCache(loaded: () => void): AnnotationImages {
    const cache = new Map<string, { img: HTMLImageElement; ready: boolean }>();
    return (src) => {
        let entry = cache.get(src);
        if (!entry) {
            const img = picture(src);
            const made = { img, ready: false };
            entry = made;
            cache.set(src, made);
            img.addEventListener('load', () => { made.ready = true; loaded(); }, { once: true });
        }
        return entry.ready ? entry.img : null;
    };
}

/** Every picture the export needs, decoded; a picture that cannot be read fails the export. */
export async function loadAnnotationImages(list: readonly ImageAnnotation[]): Promise<AnnotationImages> {
    const sources = [...new Set(list.filter((a): a is ImageImageAnnotation => a.kind === 'image' && !a.hidden).map((a) => a.src))];
    const decoded = new Map<string, HTMLImageElement>();
    await Promise.all(sources.map(async (src) => {
        const img = picture(src);
        await img.decode();
        decoded.set(src, img);
    }));
    return (src) => decoded.get(src) ?? null;
}
