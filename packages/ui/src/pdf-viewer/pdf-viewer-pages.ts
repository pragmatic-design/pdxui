// pdx-pdf-viewer's pages: one box per page in the scroll area, each the page's size at the current
// scale and rotation, and only the pages near the viewport drawn. A page that scrolls far away gives
// its canvas and its text layer back, so a long document holds a few pages' pixels, not all of them.
import type { PdfDocument, PdfPageSize, PdfRotation, PdfTextRun } from '../shared/pdf-engine';
import { rotatedSize } from './pdf-viewer-zoom';
import { drawTextLayer, layerTransform, type PdfMark } from './pdf-viewer-text';

export interface PagesOptions {
    /** The scroll area the page boxes go in. */
    scroller: HTMLElement;
    doc: PdfDocument;
    /** Page 1's size, which every page is drawn at until its own is known. */
    firstSize: PdfPageSize;
    /** A page's accessible name. */
    label: (n: number) => string;
    /** A page that could not be drawn. */
    failed: (error: unknown) => void;
    /** Page `n`'s box took a new size: a layer over it lays itself out again. */
    placed?: (n: number) => void;
}

interface PageBox {
    el: HTMLElement;
    canvas: HTMLCanvasElement | null;
    text: HTMLElement;
    /** Its text runs and the scale its layer is drawn at, while it holds a drawing: marks redraw from them. */
    runs: PdfTextRun[] | null;
    scale: number;
    /** The (scale, rotation) it was last drawn at, or '' when it holds no drawing. */
    drawn: string;
    /** Bumped by every draw and release: a draw that finishes after a newer one leaves nothing. */
    turn: number;
    near: boolean;
}

export interface Pages {
    /** Lays every page out at `scale` and `rotation`, and draws again the pages near the viewport. */
    layout(scale: number, rotation: PdfRotation): void;
    /** The pages' offsets from the top of the scroll area, in order. */
    tops(): number[];
    /** Page `n`'s size, the page's own rotation applied: its own when known, page 1's until then. */
    size(n: number): PdfPageSize;
    /** Scrolls page `n`'s top to the top of the scroll area, below its padding. */
    scrollTo(n: number): void;
    /** The box of page `n`, or null. */
    box(n: number): HTMLElement | null;
    /** The scale and the turn the pages are laid out at. */
    view(): { scale: number; rotation: PdfRotation };
    /**
     * Marks a search's matches, by page, in the text layers drawn and in those drawn later. With
     * `reveal`, that page is scrolled to and its current match brought to the middle of the viewport,
     * as soon as the page is drawn.
     */
    mark(byPage: ReadonlyMap<number, PdfMark[]>, reveal: number | null): void;
    destroy(): void;
}

export function createPages(o: PagesOptions): Pages {
    const { scroller, doc } = o;
    const sizes = new Map<number, PdfPageSize>([[1, o.firstSize]]);
    const boxes: PageBox[] = [];
    let scale = 1;
    let rotation: PdfRotation = 0;
    let alive = true;
    let marks: ReadonlyMap<number, PdfMark[]> = new Map();
    /** The page whose current match waits to be shown once the page is drawn. */
    let revealing: number | null = null;

    const sizeOf = (n: number) => sizes.get(n) ?? o.firstSize;
    const key = () => `${scale}:${rotation}`;

    function place(n: number): void {
        const b = boxes[n - 1];
        const shown = rotatedSize(sizeOf(n), rotation);
        b.el.style.width = `${shown.width * scale}px`;
        b.el.style.height = `${shown.height * scale}px`;
        o.placed?.(n);
    }

    function release(b: PageBox): void {
        b.turn++;
        b.drawn = '';
        b.canvas?.remove();
        b.canvas = null;
        b.runs = null;
        b.text.replaceChildren();
    }

    function scrollTo(n: number): void {
        const b = boxes[Math.min(boxes.length, Math.max(1, n)) - 1];
        // Its top where the first page's is: below the area's own padding.
        if (b) scroller.scrollTop = b.el.offsetTop - (parseFloat(getComputedStyle(scroller).paddingTop) || 0);
    }

    /** The current match of page `n`, if its layer holds it, brought to the middle of the viewport. */
    function reveal(n: number): void {
        const mark = boxes[n - 1]?.text.querySelector('mark[data-current]');
        if (!mark) return;
        revealing = null;
        const at = mark.getBoundingClientRect();
        const view = scroller.getBoundingClientRect();
        scroller.scrollTop += at.top + at.height / 2 - (view.top + scroller.clientHeight / 2);
        // Sideways only when it is out of view: a zoomed page keeps its horizontal position otherwise.
        if (at.left < view.left || at.right > view.left + scroller.clientWidth) {
            scroller.scrollLeft += at.left + at.width / 2 - (view.left + scroller.clientWidth / 2);
        }
    }

    async function draw(n: number): Promise<void> {
        const b = boxes[n - 1];
        const want = key();
        if (b.drawn === want) return;
        const turn = ++b.turn;
        b.drawn = want;
        const at = { scale, rotation };
        try {
            // Its own size first, once: a page larger than page 1 grows before it is drawn.
            if (!sizes.has(n)) {
                sizes.set(n, await doc.pageSize(n));
                if (!alive || turn !== b.turn) return;
                place(n);
            }
            // A canvas of its own for each draw: an engine may refuse two draws into one canvas, and
            // the page keeps its old pixels until the new ones are ready.
            const canvas = document.createElement('canvas');
            canvas.setAttribute('aria-hidden', 'true');
            canvas.className = 'pdx-pdf-viewer-canvas';
            const runs = doc.textRuns ? doc.textRuns(n) : Promise.resolve([]);
            await doc.render(n, canvas, { ...at, pixelRatio: window.devicePixelRatio || 1 });
            if (!alive || turn !== b.turn) return;
            if (b.canvas) b.canvas.replaceWith(canvas);
            else b.el.prepend(canvas);
            b.canvas = canvas;
            const text = await runs;
            if (!alive || turn !== b.turn) return;
            const size = sizeOf(n);
            b.text.style.width = `${size.width * at.scale}px`;
            b.text.style.height = `${size.height * at.scale}px`;
            b.text.style.transform = layerTransform(at.rotation, size.width * at.scale, size.height * at.scale);
            b.runs = text;
            b.scale = at.scale;
            drawTextLayer(b.text, text, at.scale, marks.get(n));
            b.el.removeAttribute('data-loading');
            if (revealing === n) reveal(n);
        } catch (error) {
            if (!alive || turn !== b.turn) return;
            b.drawn = '';
            b.el.setAttribute('data-failed', '');
            o.failed(error);
        }
    }

    // A page is "near" while it is within a viewport's height of the visible area: drawn before it
    // shows, released after it has gone far.
    const watcher = new IntersectionObserver((entries) => {
        for (const e of entries) {
            const n = Number((e.target as HTMLElement).dataset.page);
            const b = boxes[n - 1];
            if (!b) continue;
            b.near = e.isIntersecting;
            if (b.near) void draw(n);
            else release(b);
        }
    }, { root: scroller, rootMargin: '100% 0px' });

    const frag = document.createDocumentFragment();
    for (let n = 1; n <= doc.pageCount; n++) {
        const el = document.createElement('div');
        el.className = 'pdx-pdf-viewer-page';
        el.setAttribute('data-part', 'page');
        el.dataset.page = String(n);
        el.setAttribute('role', 'group');
        el.setAttribute('aria-label', o.label(n));
        el.setAttribute('data-loading', '');
        const text = document.createElement('div');
        text.className = 'pdx-pdf-viewer-text';
        text.setAttribute('data-part', 'text');
        el.appendChild(text);
        boxes.push({ el, canvas: null, text, runs: null, scale: 1, drawn: '', turn: 0, near: false });
        frag.appendChild(el);
    }
    scroller.replaceChildren(frag);

    return {
        layout(nextScale, nextRotation) {
            scale = nextScale;
            rotation = nextRotation;
            for (let n = 1; n <= boxes.length; n++) place(n);
            for (let n = 1; n <= boxes.length; n++) {
                const b = boxes[n - 1];
                if (b.near) void draw(n);
                else if (b.drawn) release(b);
            }
            // Observed from the first layout on, so the first round of "near" is measured at its size;
            // observing a page again is a no-op.
            for (const b of boxes) watcher.observe(b.el);
        },
        // The scroll area is the pages' offset parent (pdf-viewer.css positions it).
        tops: () => boxes.map((b) => b.el.offsetTop),
        size: sizeOf,
        scrollTo,
        box: (n) => boxes[n - 1]?.el ?? null,
        view: () => ({ scale, rotation }),
        mark(byPage, page) {
            marks = byPage;
            for (const b of boxes) {
                if (b.runs) drawTextLayer(b.text, b.runs, b.scale, marks.get(Number(b.el.dataset.page)));
            }
            revealing = page;
            if (page === null) return;
            // Drawn: shown now. Not drawn: scrolled to, and shown when its layer is (see `draw`).
            if (boxes[page - 1]?.runs) reveal(page);
            else scrollTo(page);
        },
        destroy() {
            alive = false;
            watcher.disconnect();
            for (const b of boxes) release(b);
        },
    };
}
