// pdx-pdf-viewer's thumbnails: one button per page in the side panel, its page drawn small, the page
// shown marked `aria-current`. Like the pages, a thumbnail is drawn when it comes near the panel's
// viewport and gives its canvas back when it goes far, so a long document holds a few dozen.
// One tab stop for the list: the arrows, Home and End move between the pages, Enter goes to one.
import type { PdfDocument, PdfPageSize, PdfRotation } from '../shared/pdf-engine';
import { rotatedSize } from './pdf-viewer-zoom';

/** A thumbnail's width in CSS pixels; its height follows the page. */
export const THUMB_WIDTH = 112;

export interface ThumbsOptions {
    /** The panel's list the buttons go in; its own scroll area. */
    list: HTMLElement;
    doc: PdfDocument;
    /** Page 1's size, every thumbnail's until its page's own is known. */
    firstSize: PdfPageSize;
    /** A page's accessible name. */
    label: (n: number) => string;
    /** A thumbnail activated. */
    go: (n: number) => void;
}

export interface Thumbs {
    /** Marks page `n` as the one shown and keeps its thumbnail in the panel's view. */
    setCurrent(n: number): void;
    /** Draws the thumbnails turned like the pages. */
    rotate(rotation: PdfRotation): void;
    destroy(): void;
}

interface Thumb {
    button: HTMLButtonElement;
    paper: HTMLElement;
    canvas: HTMLCanvasElement | null;
    drawn: PdfRotation | null;
    turn: number;
    near: boolean;
}

export function createThumbs(o: ThumbsOptions): Thumbs {
    const { list, doc } = o;
    const sizes = new Map<number, PdfPageSize>([[1, o.firstSize]]);
    const thumbs: Thumb[] = [];
    let rotation: PdfRotation = 0;
    let current = 1;
    let alive = true;

    const sizeOf = (n: number) => sizes.get(n) ?? o.firstSize;

    function place(n: number): void {
        const shown = rotatedSize(sizeOf(n), rotation);
        thumbs[n - 1].paper.style.height = `${(THUMB_WIDTH * shown.height) / shown.width}px`;
    }

    function release(t: Thumb): void {
        t.turn++;
        t.drawn = null;
        t.canvas?.remove();
        t.canvas = null;
    }

    async function draw(n: number): Promise<void> {
        const t = thumbs[n - 1];
        if (t.drawn === rotation) return;
        const turn = ++t.turn;
        const at = rotation;
        t.drawn = at;
        try {
            if (!sizes.has(n)) {
                sizes.set(n, await doc.pageSize(n));
                if (!alive || turn !== t.turn) return;
                place(n);
            }
            const canvas = document.createElement('canvas');
            canvas.setAttribute('aria-hidden', 'true');
            canvas.className = 'pdx-pdf-viewer-thumb-canvas';
            const shown = rotatedSize(sizeOf(n), at);
            await doc.render(n, canvas, { scale: THUMB_WIDTH / shown.width, rotation: at, pixelRatio: window.devicePixelRatio || 1 });
            if (!alive || turn !== t.turn) return;
            if (t.canvas) t.canvas.replaceWith(canvas);
            else t.paper.appendChild(canvas);
            t.canvas = canvas;
        } catch {
            // A thumbnail that cannot be drawn stays a blank page: the page itself says why, when shown.
            if (turn === t.turn) t.drawn = null;
        }
    }

    const watcher = new IntersectionObserver((entries) => {
        for (const e of entries) {
            const n = Number((e.target as HTMLElement).dataset.page);
            const t = thumbs[n - 1];
            if (!t) continue;
            t.near = e.isIntersecting;
            if (t.near) void draw(n);
            else release(t);
        }
    }, { root: list, rootMargin: '100% 0px' });

    function focusThumb(n: number): void {
        const to = Math.min(thumbs.length, Math.max(1, n));
        for (const t of thumbs) t.button.tabIndex = -1;
        thumbs[to - 1].button.tabIndex = 0;
        thumbs[to - 1].button.focus();
    }

    function onKey(e: KeyboardEvent): void {
        const at = Number((e.target as HTMLElement).closest<HTMLElement>('[data-page]')?.dataset.page);
        if (!at) return;
        const to: Record<string, number> = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 1, End: thumbs.length };
        if (!(e.key in to)) return;
        e.preventDefault();
        focusThumb(to[e.key]);
    }

    function onClick(e: MouseEvent): void {
        const n = Number((e.target as HTMLElement).closest<HTMLElement>('[data-page]')?.dataset.page);
        if (n) o.go(n);
    }

    const frag = document.createDocumentFragment();
    for (let n = 1; n <= doc.pageCount; n++) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'pdx-pdf-viewer-thumb';
        button.setAttribute('data-part', 'thumbnail');
        button.dataset.page = String(n);
        button.setAttribute('aria-label', o.label(n));
        button.tabIndex = n === 1 ? 0 : -1;
        const paper = document.createElement('span');
        paper.className = 'pdx-pdf-viewer-thumb-paper';
        const number = document.createElement('span');
        number.className = 'pdx-pdf-viewer-thumb-number';
        number.setAttribute('aria-hidden', 'true');
        number.textContent = String(n);
        button.append(paper, number);
        frag.appendChild(button);
        thumbs.push({ button, paper, canvas: null, drawn: null, turn: 0, near: false });
    }
    list.replaceChildren(frag);
    for (let n = 1; n <= thumbs.length; n++) place(n);
    for (const t of thumbs) watcher.observe(t.button);
    list.addEventListener('keydown', onKey);
    list.addEventListener('click', onClick);

    return {
        setCurrent(n) {
            const before = thumbs[current - 1];
            const t = thumbs[n - 1];
            if (!t) return;
            before?.button.removeAttribute('aria-current');
            t.button.setAttribute('aria-current', 'page');
            current = n;
            // The tab stop follows the page shown, unless the keyboard is in the list.
            if (!list.contains(document.activeElement)) {
                for (const x of thumbs) x.button.tabIndex = -1;
                t.button.tabIndex = 0;
            }
            // Kept in the panel's view, scrolling the panel only (the list is its offset parent).
            const top = t.button.offsetTop;
            const bottom = top + t.button.offsetHeight;
            if (top < list.scrollTop) list.scrollTop = top;
            else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
        },
        rotate(next) {
            rotation = next;
            for (let n = 1; n <= thumbs.length; n++) place(n);
            for (let n = 1; n <= thumbs.length; n++) if (thumbs[n - 1].near) void draw(n);
        },
        destroy() {
            alive = false;
            watcher.disconnect();
            list.removeEventListener('keydown', onKey);
            list.removeEventListener('click', onClick);
            for (const t of thumbs) release(t);
            list.replaceChildren();
        },
    };
}
