// pdx-pdf-viewer (#1714) over a fake engine: opening, the page boxes and their names, the toolbar's
// states, going to a page, zoom and rotation as models, the keys, failures, and a document released
// when another replaces it. happy-dom lays nothing out, so the observers are stubbed (every page near,
// an 800 × 600 viewport); where pages land and what they draw is measured in a browser, with pdf.js, in
// packages/pdf/tests/viewer.spec.ts.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/pdf-viewer/pdx-pdf-viewer.pdx';
import type { PdfDocument, PdfEngine, PdfRenderOptions, PdfTextRun } from '../../src/shared/pdf-engine';

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const settle = async () => { await tick(10); await frame(); await frame(); await tick(); };

type Viewer = HTMLElement & Record<string, any>;

interface Fake extends PdfEngine {
    loads: unknown[];
    destroyed: number;
    renders: Array<{ n: number } & PdfRenderOptions>;
    fail?: boolean;
}

const SIZES = [{ width: 600, height: 800 }, { width: 800, height: 600 }, { width: 600, height: 800 }];
const RUNS: PdfTextRun[] = [{ text: 'Hello', x: 10, y: 20, width: 50, fontSize: 12, angle: 0, endOfLine: true }];

function fakeEngine(pages = 3): Fake {
    const engine: Fake = {
        loads: [], destroyed: 0, renders: [],
        async load(source) {
            engine.loads.push(source);
            if (engine.fail) throw new Error('not a PDF');
            const doc: PdfDocument = {
                pageCount: pages,
                async pageSize(n) {
                    if (n < 1 || n > pages) throw new RangeError(String(n));
                    return SIZES[(n - 1) % SIZES.length];
                },
                async render(n, canvas, o) {
                    engine.renders.push({ n, ...o });
                    const s = SIZES[(n - 1) % SIZES.length];
                    canvas.width = s.width * o.scale;
                    canvas.height = s.height * o.scale;
                },
                textRuns: async () => RUNS,
                destroy: async () => { engine.destroyed++; },
            };
            return doc;
        },
    };
    return engine;
}

beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', class {
        constructor(private readonly cb: IntersectionObserverCallback) {}
        observe(target: Element) {
            queueMicrotask(() => this.cb([{ target, isIntersecting: true } as unknown as IntersectionObserverEntry], this as unknown as IntersectionObserver));
        }
        disconnect() {}
        unobserve() {}
        takeRecords() { return []; }
    });
    vi.stubGlobal('ResizeObserver', class {
        constructor(private readonly cb: ResizeObserverCallback) {}
        observe() { queueMicrotask(() => this.cb([], this as unknown as ResizeObserver)); }
        disconnect() {}
        unobserve() {}
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

async function mount(engine: PdfEngine | null = fakeEngine(), attrs: Record<string, string> = { src: '/doc.pdf' }): Promise<Viewer> {
    const el = document.createElement('pdx-pdf-viewer') as Viewer;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.engine = engine;
    document.body.appendChild(el);
    await settle();
    return el;
}

const part = (el: Element, name: string) => el.querySelector(`[data-part="${name}"]`) as HTMLElement;
const pages = (el: Element) => [...el.querySelectorAll('[data-part="page"]')] as HTMLElement[];

function key(el: Element, k: string, init: KeyboardEventInit = {}): void {
    part(el, 'pages').dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));
}

describe('pdx-pdf-viewer: opening', () => {
    it('loads the source through the engine, announces the page count, and lays out a named box per page', async () => {
        const engine = fakeEngine();
        const loaded: number[] = [];
        const el = document.createElement('pdx-pdf-viewer') as Viewer;
        el.addEventListener('pdx-load', (e) => loaded.push((e as CustomEvent).detail.pageCount));
        el.setAttribute('src', '/doc.pdf');
        el.engine = engine;
        document.body.appendChild(el);
        await settle();
        expect(engine.loads).toEqual(['/doc.pdf']);
        expect(loaded).toEqual([3]);
        expect(pages(el).map((p) => p.getAttribute('aria-label'))).toEqual(['Page 1 of 3', 'Page 2 of 3', 'Page 3 of 3']);
        expect(pages(el).every((p) => p.getAttribute('role') === 'group')).toBe(true);
        expect(part(el, 'pageCount').textContent).toBe('of 3');
        expect(part(el, 'pages').getAttribute('aria-label')).toBe('PDF document');
    });

    it('fits the width by default: 800 wide, less the padding, over page 1\'s 600 points', async () => {
        const engine = fakeEngine();
        const el = await mount(engine);
        // happy-dom computes no padding: the whole 800 px.
        expect(pages(el)[0].style.width).toBe('800px');
        expect(engine.renders[0].scale).toBeCloseTo(800 / 600);
    });

    it('draws a page near the viewport into a canvas the screen reader skips, and its text over it', async () => {
        const el = await mount();
        const first = pages(el)[0];
        expect(first.querySelector('canvas')!.getAttribute('aria-hidden')).toBe('true');
        expect(part(first, 'text').textContent).toBe('Hello');
        expect(first.hasAttribute('data-loading')).toBe(false);
    });

    it('a document that will not open is said once, in an alert, and the error is an event', async () => {
        const engine = fakeEngine();
        engine.fail = true;
        const errors: unknown[] = [];
        const el = document.createElement('pdx-pdf-viewer') as Viewer;
        el.addEventListener('pdx-error', (e) => errors.push((e as CustomEvent).detail.error));
        el.setAttribute('src', '/broken.pdf');
        el.engine = engine;
        document.body.appendChild(el);
        await settle();
        expect(errors).toHaveLength(1);
        expect(part(el, 'error').getAttribute('role')).toBe('alert');
        expect(el.hasAttribute('data-failed') || el.matches(':state(failed)') || part(el, 'error') !== null).toBe(true);
        expect(pages(el)).toHaveLength(0);
    });

    it('without an engine or a source nothing is loaded, and the tools are off', async () => {
        const el = await mount(null);
        expect(pages(el)).toHaveLength(0);
        expect((part(el, 'next') as HTMLButtonElement).disabled).toBe(true);
        expect((part(el, 'zoomInButton') as HTMLButtonElement).disabled).toBe(true);
    });

    it('a new source releases the document open before, and the new one replaces its pages', async () => {
        const engine = fakeEngine();
        const el = await mount(engine);
        el.src = '/other.pdf';
        await settle();
        expect(engine.loads).toEqual(['/doc.pdf', '/other.pdf']);
        expect(engine.destroyed).toBe(1);
        expect(pages(el)).toHaveLength(3);
    });

    it('removing the viewer releases its document', async () => {
        const engine = fakeEngine();
        const el = await mount(engine);
        el.remove();
        await settle();
        expect(engine.destroyed).toBe(1);
    });
});

describe('pdx-pdf-viewer: pages, zoom and rotation', () => {
    it('going to a page writes the model and announces it; out of range is kept within the document', async () => {
        const el = await mount();
        const seen: number[] = [];
        el.addEventListener('page-change', (e) => seen.push((e as CustomEvent).detail.value));
        el.goToPage(3);
        await settle();
        expect(el.page).toBe(3);
        expect(part(el, 'status').textContent).toBe('Page 3 of 3');
        el.goToPage(99);
        await settle();
        expect(el.page).toBe(3);
        expect(seen).toEqual([3]);
        expect((part(el, 'next') as HTMLButtonElement).disabled).toBe(true);
        expect((part(el, 'previous') as HTMLButtonElement).disabled).toBe(false);
    });

    it('the page number field goes to the page typed', async () => {
        const el = await mount();
        const field = part(el, 'pageInput') as HTMLInputElement;
        field.value = '2';
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
        await settle();
        expect(el.page).toBe(2);
        // Past the end: the last page, and the field says 3, not what was typed.
        field.value = '99';
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
        await settle();
        expect([el.page, field.value]).toEqual([3, '3']);
        // Emptied: the page stays, and the field says it again.
        field.value = '';
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
        await settle();
        expect([el.page, field.value]).toEqual([3, '3']);
    });

    it('zoom in and out step from the scale shown, and write the zoom model', async () => {
        const engine = fakeEngine();
        const el = await mount(engine);
        // Fit width is 1.333: in goes to 1.5, out from there to 1.25.
        part(el, 'zoomInButton').click();
        await settle();
        expect(el.zoom).toBe(1.5);
        expect(pages(el)[0].style.width).toBe('900px');
        part(el, 'zoomOutButton').click();
        await settle();
        expect(el.zoom).toBe(1.25);
    });

    it('a zoom set as an attribute is read: a factor, or a fit', async () => {
        const el = await mount(fakeEngine(), { src: '/doc.pdf', zoom: '0.5' });
        expect(pages(el)[0].style.width).toBe('300px');
        el.setAttribute('zoom', 'fit-page');
        await settle();
        // 600 high over page 1's 800 points: 0.75.
        expect(pages(el)[0].style.height).toBe('600px');
    });

    it('rotation turns every page box, and the engine draws at that rotation', async () => {
        const engine = fakeEngine();
        const el = await mount(engine, { src: '/doc.pdf', zoom: '1' });
        part(el, 'rotateButton').click();
        await settle();
        expect(el.rotation).toBe(90);
        expect([pages(el)[0].style.width, pages(el)[0].style.height]).toEqual(['800px', '600px']);
        expect(engine.renders.at(-1)!.rotation).toBe(90);
    });

    it('the keys go through pages, zoom and turn; with Ctrl they are the browser\'s', async () => {
        const el = await mount(fakeEngine(), { src: '/doc.pdf', zoom: '1' });
        key(el, 'n'); await settle();
        expect(el.page).toBe(2);
        key(el, 'k'); await settle();
        expect(el.page).toBe(1);
        key(el, 'End'); await settle();
        expect(el.page).toBe(3);
        key(el, '+'); await settle();
        expect(el.zoom).toBe(1.25);
        key(el, '0'); await settle();
        expect(el.zoom).toBe('fit-width');
        key(el, 'R', { shiftKey: true }); await settle();
        expect(el.rotation).toBe(270);
        key(el, 'n', { ctrlKey: true }); await settle();
        expect(el.page).toBe(3);
    });
});
