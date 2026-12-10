/**
 * The engine a PDF viewer draws with. `@pdxui/pdf` speaks to an engine only through these types, so
 * pdf.js is one adapter (`@pdxui/pdf/pdfjs`) and another engine (PDFium in WebAssembly) can be a
 * second one without the viewer changing.
 *
 * Pages are numbered from 1, as a PDF reader numbers them. Sizes are in PDF points (1/72 inch), with
 * the page's own `/Rotate` already applied: what a reader sees at 100%.
 */

/** Where a document comes from: a URL, or its bytes. */
export type PdfSource = string | URL | ArrayBuffer | Uint8Array | Blob;

/** A page's size in PDF points, the page's own rotation applied. */
export interface PdfPageSize {
    width: number;
    height: number;
}

/** A rotation the viewer adds on top of the page's own, clockwise. */
export type PdfRotation = 0 | 90 | 180 | 270;

/** How to draw a page: `scale` 1 is one CSS pixel per point. */
export interface PdfRenderOptions {
    scale: number;
    rotation?: PdfRotation;
    /** Device pixels per CSS pixel; the canvas is drawn this much denser. Default 1. */
    pixelRatio?: number;
}

/** One occurrence of a search, in the page's text as `text(page)` returns it. */
export interface PdfMatch {
    page: number;
    /** Offset of the first character in the page's text. */
    index: number;
    length: number;
}

/** A loaded document. Release it with `destroy()`: an engine holds a worker and the bytes. */
export interface PdfDocument {
    readonly pageCount: number;
    /** Page `n`'s size; rejects for a page outside 1…pageCount. */
    pageSize(n: number): Promise<PdfPageSize>;
    /**
     * Draws page `n` into `canvas`, sizing it: `width` and `height` are the device pixels, and
     * `style.width`/`style.height` the CSS size, `scale` × the page's points.
     */
    render(n: number, canvas: HTMLCanvasElement, options: PdfRenderOptions): Promise<void>;
    /** Page `n`'s text, its runs joined in reading order. Absent when the engine reads no text. */
    text?(n: number): Promise<string>;
    /**
     * Lays page `n`'s text over its canvas, in `container`, as transparent runs a reader can select
     * and a screen reader can read. Same `scale` and `rotation` as `render`.
     */
    textLayer?(n: number, container: HTMLElement, options: PdfRenderOptions): Promise<void>;
    /** Every occurrence of `query`, case and accents ignored, in page order. */
    search?(query: string): Promise<PdfMatch[]>;
    destroy(): Promise<void>;
}

/** What loads documents. */
export interface PdfEngine {
    load(source: PdfSource): Promise<PdfDocument>;
}
