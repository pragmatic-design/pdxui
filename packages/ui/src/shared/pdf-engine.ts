// ── The PDF engine (#1714) ─────────────────────────────────────────
// What pdx-pdf-viewer needs from whatever reads and draws a PDF. The viewer owns this contract and an
// engine implements it: `@pdxui/pdf/pdfjs` today, an engine of our own later. Nothing here names an
// engine, and the viewer only ever speaks to these types, so changing engine is changing one prop.
//
// What an engine gives is DATA: the page drawn into a canvas, and its text as runs with their
// position. The text layer, the search highlights, the selection and what a screen reader reads are
// drawn by the viewer from those runs, the same for every engine.
//
// Pages are numbered from 1, as a reader numbers them. Lengths are PDF points (1/72 inch), in the
// page as a reader sees it: its own `/Rotate` applied, origin at the top left, y downwards.
//
// Every engine passes the conformance suite, `packages/pdf/tests/conformance.ts`.

/** The printable grid view. Only visible column titles and formatted cells leave the grid. */
export interface PdfTable {
    columns: readonly string[];
    rows: readonly (readonly string[])[];
}

/** Return a PDF to download, or complete the print or save action in the adapter itself. */
export type GridPdfExport = (table: PdfTable, signal: AbortSignal) => Blob | void | Promise<Blob | void>;

/** Where a document comes from: a URL, or its bytes. */
export type PdfSource = string | URL | ArrayBuffer | Uint8Array | Blob;

/** A page's size in points, the page's own rotation applied. */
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
    /** Device pixels per CSS pixel: the canvas gets that many more pixels, at the same CSS size. */
    pixelRatio?: number;
}

/**
 * One run of text on a page, at rotation 0. (x, y) is its box's top left corner, in points from the
 * page's top left, and the box turns about that corner by `angle`: the run's own direction, clockwise
 * in degrees (0 for ordinary text, 90 for text set downwards). `width` is measured along it.
 */
export interface PdfTextRun {
    text: string;
    x: number;
    y: number;
    width: number;
    /** The font's size in points, which is also the box's height. */
    fontSize: number;
    angle: number;
    /** The run ends a line: text joined from the runs takes a line break after it. */
    endOfLine: boolean;
}

/** One occurrence of a search, in the page's text as `pdfPageText` joins it. */
export interface PdfMatch {
    page: number;
    /** Offset of its first character in the page's text. */
    index: number;
    length: number;
}

/**
 * One entry of a document's outline, its bookmarks: a title, the page it goes to, and the entries
 * under it. `page` is null for an entry that goes to no page of the document (a web link, or a
 * destination the engine could not resolve).
 */
export interface PdfOutlineItem {
    title: string;
    page: number | null;
    children: PdfOutlineItem[];
}

/**
 * A loaded document. Drawing a page is the one thing every engine does; reading its text, searching
 * and reading the outline are capabilities an engine may lack, and the viewer works with what there
 * is. Release it with `destroy()`.
 */
export interface PdfDocument {
    readonly pageCount: number;
    /** Page `n`'s size; rejects with a RangeError for a page outside 1…pageCount. */
    pageSize(n: number): Promise<PdfPageSize>;
    /**
     * Draws page `n` into `canvas` and sizes it: `width`/`height` in device pixels, `style.width` and
     * `style.height` in CSS pixels, `scale` × the page's points.
     */
    render(n: number, canvas: HTMLCanvasElement, options: PdfRenderOptions): Promise<void>;
    /** Page `n`'s text runs, in reading order. Absent when the engine reads no text. */
    textRuns?(n: number): Promise<PdfTextRun[]>;
    /**
     * A search of the engine's own. Without it the viewer searches the text the runs make, with
     * `searchPdf`; with it, the matches must point into that same text.
     */
    search?(query: string): Promise<PdfMatch[]>;
    /** The document's outline, in its order; empty for a document without one. Absent when the engine reads none. */
    outline?(): Promise<PdfOutlineItem[]>;
    destroy(): Promise<void>;
}

/** What loads documents. */
export interface PdfEngine {
    load(source: PdfSource): Promise<PdfDocument>;
}

/** A page's text, joined from its runs: a line break after a run that ends a line. */
export function pdfPageText(runs: readonly PdfTextRun[]): string {
    let out = '';
    for (const r of runs) out += r.text + (r.endOfLine ? '\n' : '');
    return out;
}

/**
 * Folds `text` for matching (lower case, accents dropped, compatibility forms opened) and keeps, for
 * each folded character, the offset of the character it came from, so a match found in the folded
 * text points into the original.
 */
export function foldPdfText(text: string): { folded: string; origin: number[] } {
    let folded = '';
    const origin: number[] = [];
    for (let i = 0; i < text.length; i++) {
        // NFKD splits diacritics off as combining marks ("è" → "e" + U+0300), dropped here, and opens
        // the compatibility forms a PDF's text is full of: the "ﬁ" ligature becomes "fi".
        const f = text[i].normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
        for (const ch of f) {
            folded += ch;
            origin.push(i);
        }
    }
    return { folded, origin };
}

/** Every occurrence of `query` in `text`, case and accents ignored, as offsets into `text`. */
export function findPdfText(text: string, query: string, page: number): PdfMatch[] {
    const q = foldPdfText(query).folded;
    if (q.trim() === '') return [];
    const { folded, origin } = foldPdfText(text);
    const out: PdfMatch[] = [];
    for (let at = folded.indexOf(q); at !== -1; at = folded.indexOf(q, at + q.length)) {
        const start = origin[at];
        const end = origin[at + q.length - 1] + 1;
        out.push({ page, index: start, length: end - start });
    }
    return out;
}

/**
 * The search of a document: the engine's own when it has one, else every page's runs read in order
 * and searched with `findPdfText`. A document with neither finds nothing.
 */
export async function searchPdf(doc: PdfDocument, query: string): Promise<PdfMatch[]> {
    if (doc.search) return doc.search(query);
    const runs = doc.textRuns?.bind(doc);
    if (!runs) return [];
    const out: PdfMatch[] = [];
    for (let n = 1; n <= doc.pageCount; n++) out.push(...findPdfText(pdfPageText(await runs(n)), query, n));
    return out;
}
