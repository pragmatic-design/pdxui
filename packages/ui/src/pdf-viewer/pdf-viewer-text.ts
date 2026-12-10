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

/**
 * Fills `layer` with the runs at `scale`. The layer is the page's size at rotation 0 and turned with
 * the page (see `layerTransform`), so a run's points need only the scale. A run that ends a line is
 * followed by a `<br>`, so copied text keeps its lines.
 */
export function drawTextLayer(layer: HTMLElement, runs: readonly PdfTextRun[], scale: number): void {
    const frag = document.createDocumentFragment();
    for (const run of runs) {
        if (run.text) {
            const span = document.createElement('span');
            span.textContent = run.text;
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
    }
    layer.replaceChildren(frag);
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
