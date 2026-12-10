// pdx-pdf-viewer's text layer: a page's runs as transparent spans laid over its canvas, each where the
// page sets its text and as wide. What is selected and copied, and what a screen reader reads, is this
// layer; the engine only gives the runs (`@pdxui/ui/pdf-engine`), so it is the same for every engine.
import type { PdfTextRun } from '../shared/pdf-engine';

/** The family the spans are measured and drawn in; its width is corrected run by run. */
const FAMILY = 'sans-serif';

let measurer: CanvasRenderingContext2D | null | undefined;
/** A 2D context to measure text with; null where there is none (a DOM without canvas). */
function measureContext(): CanvasRenderingContext2D | null {
    if (measurer === undefined) measurer = document.createElement('canvas').getContext('2d');
    return measurer;
}

/**
 * The horizontal stretch that makes `text`, drawn at `fontSize` CSS pixels in the layer's family, as
 * wide as `width`; 1 where it cannot be measured.
 */
export function stretchFor(text: string, fontSize: number, width: number): number {
    const ctx = measureContext();
    if (!ctx || width <= 0) return 1;
    ctx.font = `${fontSize}px ${FAMILY}`;
    const natural = ctx.measureText(text).width;
    return natural > 0 ? width / natural : 1;
}

/** A search's match on a page: offsets into its text as `pdfPageText` joins it, and whether it is the one the search is on. */
export interface PdfMark {
    index: number;
    length: number;
    current: boolean;
}

/** A piece of a run's text: plain, a match, or the match the search is on. */
export interface RunPiece {
    text: string;
    mark: 'match' | 'current' | null;
}

/**
 * Each run's text cut where the marks begin and end, in order. A run's offset in the page's text
 * counts the line break `pdfPageText` puts after a run that ends a line, so a match across two lines
 * is cut in both runs.
 */
export function markRuns(runs: readonly PdfTextRun[], marks: readonly PdfMark[]): RunPiece[][] {
    const sorted = [...marks].sort((a, b) => a.index - b.index);
    let at = 0;
    return runs.map((run) => {
        const start = at;
        const end = start + run.text.length;
        at = end + (run.endOfLine ? 1 : 0);
        const pieces: RunPiece[] = [];
        let pos = start;
        for (const m of sorted) {
            const from = Math.max(m.index, pos);
            const to = Math.min(m.index + m.length, end);
            if (to <= from) continue;
            if (from > pos) pieces.push({ text: run.text.slice(pos - start, from - start), mark: null });
            pieces.push({ text: run.text.slice(from - start, to - start), mark: m.current ? 'current' : 'match' });
            pos = to;
        }
        if (pos < end) pieces.push({ text: run.text.slice(pos - start), mark: null });
        return pieces;
    });
}

/**
 * Fills `layer` with the runs at `scale`, the `marks` of a search as `<mark>`s inside their runs. The
 * layer is the page's size at rotation 0 and turned with the page (see `layerTransform`), so a run's
 * points need only the scale. A run that ends a line is followed by a `<br>`, so copied text keeps
 * its lines.
 */
export function drawTextLayer(layer: HTMLElement, runs: readonly PdfTextRun[], scale: number, marks: readonly PdfMark[] = []): void {
    const frag = document.createDocumentFragment();
    const pieces = marks.length ? markRuns(runs, marks) : null;
    runs.forEach((run, i) => {
        if (run.text) {
            const span = document.createElement('span');
            fillRun(span, pieces?.[i] ?? null, run.text);
            const size = run.fontSize * scale;
            span.style.left = `${run.x * scale}px`;
            span.style.top = `${run.y * scale}px`;
            span.style.fontSize = `${size}px`;
            const stretch = stretchFor(run.text, size, run.width * scale);
            const turn = run.angle ? `rotate(${run.angle}deg) ` : '';
            const fit = Math.abs(stretch - 1) > 1e-3 ? `scaleX(${stretch})` : '';
            if (turn || fit) span.style.transform = (turn + fit).trim();
            frag.appendChild(span);
        }
        if (run.endOfLine) frag.appendChild(document.createElement('br'));
    });
    layer.replaceChildren(frag);
}

/** A run's span: its text, or its pieces with the matched ones in `<mark>`s. */
function fillRun(span: HTMLElement, pieces: RunPiece[] | null, text: string): void {
    if (!pieces || pieces.every((p) => !p.mark)) {
        span.textContent = text;
        return;
    }
    for (const p of pieces) {
        if (!p.mark) { span.append(p.text); continue; }
        const mark = document.createElement('mark');
        mark.className = 'pdx-pdf-viewer-match';
        if (p.mark === 'current') mark.setAttribute('data-current', '');
        mark.textContent = p.text;
        span.appendChild(mark);
    }
}

/**
 * The CSS transform that turns a layer of `width` × `height` CSS pixels (the page at rotation 0) by
 * `rotation` clockwise about its top left, then moves it back into the turned page's box.
 */
export function layerTransform(rotation: number, width: number, height: number): string {
    switch (rotation) {
        case 90: return `rotate(90deg) translateY(-${height}px)`;
        case 180: return `rotate(180deg) translate(-${width}px, -${height}px)`;
        case 270: return `rotate(270deg) translateX(-${width}px)`;
        default: return '';
    }
}
