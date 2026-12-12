// What pdx-image-editor draws (#1713): the source read and decoded upright, the preview on the
// stage's canvas, and the export at full size. Both go through the same transforms
// (image-editor-geometry.ts), so the preview is the export at another scale.

import { signal, type ReadonlySignal } from '@pdxui/core';
import type { ImageAnnotation, ImageEdits, ImageFilterPreset, ImageRedaction } from './image-editor-edits';
import { editTransform, multiplyTransform, outputSize, sourceTransform, type OutputLimits, type Size, type Transform } from './image-editor-geometry';
import { colourCanvas, drawVignette, hasColour, type Proxy } from './image-editor-colour';
import { drawAnnotations, loadAnnotationImages, type AnnotationImages } from './image-editor-annotation-draw';
import { drawRedactions } from './image-editor-redaction-draw';
import type { View } from './image-editor-viewport';

export type ImageEditorSource = string | Blob | File;

export type ImageEditorType = '' | 'image/png' | 'image/jpeg' | 'image/webp';

export interface Decoded {
    bitmap: ImageBitmap;
    /** The source's MIME type, as its blob says it; '' when it says none. */
    type: string;
}

/**
 * Read a source into a bitmap, stood upright by its EXIF orientation. A URL goes through `fetch`, so
 * a cross-origin image without CORS headers fails here, as the canvas would refuse to export it.
 */
export async function decodeSource(src: ImageEditorSource): Promise<Decoded> {
    let blob: Blob;
    if (typeof src === 'string') {
        const res = await fetch(src);
        if (!res.ok) throw new Error(`The image at ${src} answered ${res.status}.`);
        blob = await res.blob();
    } else {
        blob = src;
    }
    const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
    return { bitmap, type: blob.type };
}

export interface ImageSource {
    /** The image open, upright; null before it is read, after a failure, or with no source. */
    bitmap: ReadonlySignal<ImageBitmap | null>;
    /** Its MIME type. */
    type(): string;
    loading: ReadonlySignal<boolean>;
    /** Why the last source could not be read; null when it was, or is being read. */
    failure: ReadonlySignal<unknown>;
    /**
     * Read `src`, releasing the image open; a function is called for the source first (a file provider's
     * download). A read that ends after a newer one is dropped.
     */
    open(src: ImageEditorSource | (() => Promise<ImageEditorSource>) | null): void;
    release(): void;
}

/** The image an editor shows: read from its `src`, one at a time. */
export function createImageSource(o: { loaded(d: Decoded): void; failed(error: unknown): void }): ImageSource {
    const bitmap = signal<ImageBitmap | null>(null);
    const loading = signal(false);
    const failure = signal<unknown>(null);
    let type = '';
    let turn = 0;

    function release(): void {
        turn++;
        const open = bitmap.peek();
        bitmap.set(null);
        failure.set(null);
        loading.set(false);
        open?.close();
    }

    return {
        bitmap, loading, failure, release,
        type: () => type,
        open(src) {
            release();
            if (src === null || src === '') return;
            const now = turn;
            loading.set(true);
            const read = typeof src === 'function' ? src().then(decodeSource) : decodeSource(src);
            read.then((d) => {
                if (now !== turn) { d.bitmap.close(); return; }
                loading.set(false);
                type = d.type;
                bitmap.set(d.bitmap);
                o.loaded(d);
            }, (error: unknown) => {
                if (now !== turn) return;
                loading.set(false);
                failure.set(error);
                o.failed(error);
            });
        },
    };
}

const EXPORTED = ['image/png', 'image/jpeg', 'image/webp'];

/** The type asked, or the source's when none is, or PNG when the source's is none the canvas writes. */
export function outputType(asked: string, sourceType: string): string {
    if (EXPORTED.includes(asked)) return asked;
    return EXPORTED.includes(sourceType) ? sourceType : 'image/png';
}

function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.imageSmoothingQuality = 'high';
    return ctx;
}

/** What the preview draws besides the edits. */
export interface PreviewExtras {
    /** The source in colour at a smaller scale, drawn in its place when the edit has colour (image-editor-colour.ts). */
    proxy?: Proxy | null;
    /** The annotations as a gesture has them now; the edits' own when not given. */
    annotations?: readonly ImageAnnotation[];
    /** The image annotations' pictures. */
    images?: AnnotationImages;
    /** The redactions as a gesture has them now; the edits' own when not given. */
    redactions?: readonly ImageRedaction[];
    /** The colour of `fill` regions. */
    redactFill?: string;
}

const noImages: AnnotationImages = () => null;

/**
 * On the next frame, size `canvas` to `size` in device pixels and `draw` on it with the device pixel
 * ratio; returns what cancels a frame not drawn yet, so a preview asked again replaces it.
 */
export function previewNextFrame(canvas: HTMLCanvasElement, size: Size, draw: (dpr: number) => void): () => void {
    const id = requestAnimationFrame(() => {
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.round(size.width * dpr);
        canvas.height = Math.round(size.height * dpr);
        draw(dpr);
    });
    return () => cancelAnimationFrame(id);
}

/**
 * Draw the preview: `edits` (what the tool shows of them) at `view` on a canvas the stage's size
 * times `dpr`. `content` is the size the edits' output has before any limit.
 */
export function drawPreview(canvas: HTMLCanvasElement, bitmap: ImageBitmap, edits: ImageEdits, content: Size, view: View, dpr: number, extras: PreviewExtras = {}): void {
    const { proxy = null, annotations = edits.annotations, images = noImages, redactions = edits.redactions, redactFill = '#000' } = extras;
    const ctx = context(canvas);
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const source = { width: bitmap.width, height: bitmap.height };
    const place: Transform = [dpr * view.scale, 0, 0, dpr * view.scale, dpr * view.x, dpr * view.y];
    const toStage = multiplyTransform(place, sourceTransform(source, edits, content));
    if (proxy) {
        // The proxy's pixel is 1 / scale of the source's: the same transform, after scaling back.
        ctx.setTransform(...multiplyTransform(toStage, [1 / proxy.scale, 0, 0, 1 / proxy.scale, 0, 0]));
        ctx.drawImage(proxy.canvas, 0, 0);
    } else {
        ctx.setTransform(...toStage);
        ctx.drawImage(bitmap, 0, 0);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const scale = dpr * view.scale;
    drawVignette(ctx, { x: dpr * view.x, y: dpr * view.y, width: content.width * scale, height: content.height * scale }, edits.adjust.vignette ?? 0);
    const toCanvas = multiplyTransform(place, editTransform(source, edits, content));
    if (annotations.length) drawAnnotations(ctx, annotations, toCanvas, images);
    if (redactions.length) drawRedactions(ctx, redactions, toCanvas, redactFill, scale);
}

/**
 * The output at its full size, on a canvas of its own, with its colour (`presets` names the edit's),
 * its annotations (`images` their pictures, decoded), and last its redactions (`redactFill` the colour
 * of `fill` regions).
 */
export function renderOutput(bitmap: ImageBitmap, edits: ImageEdits, limits: OutputLimits, presets: readonly ImageFilterPreset[] = [], images: AnnotationImages = noImages, redactFill = '#000'): HTMLCanvasElement {
    const source = { width: bitmap.width, height: bitmap.height };
    const out = outputSize(source, edits, limits);
    const canvas = document.createElement('canvas');
    canvas.width = out.width;
    canvas.height = out.height;
    const ctx = context(canvas);
    if (!ctx) throw new Error('This browser gives no 2D canvas to draw the image on.');
    ctx.setTransform(...sourceTransform(source, edits, out));
    ctx.drawImage(bitmap, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (hasColour(edits)) {
        // The source's longer side in output pixels: what the blur's share is taken of.
        const natural = outputSize(source, { ...edits, resize: null });
        const side = Math.max(source.width, source.height) * (out.width / natural.width);
        colourCanvas(canvas, edits, presets, side);
    }
    drawVignette(ctx, { x: 0, y: 0, width: out.width, height: out.height }, edits.adjust.vignette ?? 0);
    const toOutput = editTransform(source, edits, out);
    if (edits.annotations.length) drawAnnotations(ctx, edits.annotations, toOutput, images);
    if (edits.redactions.length) drawRedactions(ctx, edits.redactions, toOutput, redactFill);
    return canvas;
}

/**
 * The output as a file. The blob's own `type` is the truth: a browser that cannot write the type
 * asked (WebP in some) gives back a PNG.
 */
export async function exportBlob(bitmap: ImageBitmap, edits: ImageEdits, limits: OutputLimits, type: string, quality: number, presets: readonly ImageFilterPreset[] = [], redactFill = '#000'): Promise<Blob> {
    const canvas = renderOutput(bitmap, edits, limits, presets, await loadAnnotationImages(edits.annotations), redactFill);
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (blob) resolve(blob);
            else reject(new Error('The image could not be encoded.'));
        }, type, quality);
    });
}
