// pdx-pdf-viewer (#1714) over a fake engine: opening, the page boxes and their names, the toolbar's
// states, going to a page, zoom and rotation as models, the keys, failures, and a document released
// when another replaces it. happy-dom lays nothing out, so the observers are stubbed (every page near,
// an 800 × 600 viewport); where pages land and what they draw is measured in a browser, with pdf.js, in
// packages/pdf/tests/viewer.spec.ts.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/pdf-viewer/pdx-pdf-viewer.pdx';
import type { PdfDocument, PdfEngine, PdfOutlineItem, PdfRenderOptions, PdfTextRun } from '../../src/shared/pdf-engine';

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const settle = async () => { await tick(10); await frame(); await frame(); await tick(); };

type Viewer = HTMLElement & Record<string, any>;

interface Fake extends PdfEngine {
    loads: unknown[];
    destroyed: number;
    renders: Array<{ n: number } & PdfRenderOptions>;
    fail?: boolean;
    /** The outline the document gives; without it the engine reads none. */
    outline?: PdfOutlineItem[];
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
                ...(engine.outline ? { outline: async () => engine.outline! } : {}),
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
            queueMicrotask(() => this.cb([{ target, isIntersecting: !target.closest('[hidden]') } as unknown as IntersectionObserverEntry], this as unknown as IntersectionObserver));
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

const OUTLINE: PdfOutlineItem[] = [
    { title: 'Introduction', page: 1, children: [] },
    { title: 'Figures', page: 2, children: [{ title: 'The square', page: 3, children: [] }] },
    { title: 'Website', page: null, children: [] },
];

const thumbs = (el: Element) => [...el.querySelectorAll('[data-part="thumbnail"]')] as HTMLButtonElement[];

describe('pdx-pdf-viewer: the side panel', () => {
    it('is closed by default; its button opens it on the thumbnails and writes the panel model', async () => {
        const el = await mount();
        expect(part(el, 'sidePanel').hidden).toBe(true);
        expect(part(el, 'panelButton').getAttribute('aria-expanded')).toBe('false');
        const seen: string[] = [];
        el.addEventListener('panel-change', (e) => seen.push((e as CustomEvent).detail.value));
        part(el, 'panelButton').click();
        await settle();
        expect(part(el, 'sidePanel').hidden).toBe(false);
        expect(part(el, 'panelButton').getAttribute('aria-expanded')).toBe('true');
        expect(el.panel).toBe('thumbnails');
        expect(seen).toEqual(['thumbnails']);
        part(el, 'panelButton').click();
        await settle();
        expect(el.panel).toBe('');
        expect(part(el, 'sidePanel').hidden).toBe(true);
    });

    it('a thumbnail per page, named and drawn small; the page shown is current, and a click goes to its page', async () => {
        const engine = fakeEngine();
        const el = await mount(engine, { src: '/doc.pdf', panel: 'thumbnails' });
        expect(thumbs(el).map((t) => t.getAttribute('aria-label'))).toEqual(['Page 1 of 3', 'Page 2 of 3', 'Page 3 of 3']);
        expect(thumbs(el)[0].getAttribute('aria-current')).toBe('page');
        expect(thumbs(el).map((t) => t.tabIndex)).toEqual([0, -1, -1]);
        // Drawn 112 CSS pixels wide: page 2 is 800 points wide.
        expect(engine.renders.some((r) => r.n === 2 && Math.abs(r.scale - 112 / 800) < 1e-9)).toBe(true);
        expect(thumbs(el)[1].querySelector('canvas')!.getAttribute('aria-hidden')).toBe('true');
        thumbs(el)[2].click();
        await settle();
        expect(el.page).toBe(3);
        expect(thumbs(el).map((t) => t.getAttribute('aria-current'))).toEqual([null, null, 'page']);
    });

    it('the arrows, Home and End move between the thumbnails, one tab stop for them all', async () => {
        const el = await mount(fakeEngine(), { src: '/doc.pdf', panel: 'thumbnails' });
        thumbs(el)[0].focus();
        thumbs(el)[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
        expect(document.activeElement).toBe(thumbs(el)[1]);
        thumbs(el)[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }));
        expect(document.activeElement).toBe(thumbs(el)[2]);
        expect(thumbs(el).map((t) => t.tabIndex)).toEqual([-1, -1, 0]);
    });

    it('the outline: its entries in a tree; one goes to its page, an entry without a page goes nowhere', async () => {
        const engine = fakeEngine();
        engine.outline = OUTLINE;
        const el = await mount(engine, { src: '/doc.pdf', panel: 'outline' });
        expect((part(el, 'outlineButton') as HTMLButtonElement).disabled).toBe(false);
        expect(part(el, 'outlineButton').getAttribute('aria-pressed')).toBe('true');
        const tree = part(el, 'outline');
        expect(tree.getAttribute('aria-label') ?? tree.querySelector('[role="tree"]')!.getAttribute('aria-label')).toBe('Outline');
        const labels = [...tree.querySelectorAll('[role="treeitem"]')].map((r) => r.getAttribute('aria-level') + ':' + r.textContent!.trim());
        expect(labels).toEqual(['1:Introduction', '1:Figures', '2:The square', '1:Website']);
        (tree.querySelectorAll('[role="treeitem"]')[2] as HTMLElement).click();
        await settle();
        expect(el.page).toBe(3);
        (tree.querySelectorAll('[role="treeitem"]')[3] as HTMLElement).click();
        await settle();
        expect(el.page).toBe(3);
    });

    it('a document without an outline turns the outline view off, and the panel shows the thumbnails', async () => {
        const el = await mount(fakeEngine(), { src: '/doc.pdf', panel: 'outline' });
        expect((part(el, 'outlineButton') as HTMLButtonElement).disabled).toBe(true);
        expect(part(el, 'thumbnailsButton').getAttribute('aria-pressed')).toBe('true');
        expect(part(el, 'outline')).toBeNull();
        expect(thumbs(el)).toHaveLength(3);
    });
});

describe('pdx-pdf-viewer: find', () => {
    async function find(el: Viewer, text: string): Promise<HTMLInputElement> {
        const input = part(el, 'searchInput') as HTMLInputElement;
        input.value = text;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await settle();
        return input;
    }
    const marks = (el: Element) => [...el.querySelectorAll('[data-part="page"] mark')] as HTMLElement[];

    it('the find button opens a search field, focused; the matches are counted, marked, and the first is current', async () => {
        const el = await mount();
        expect(part(el, 'search')).toBeNull();
        part(el, 'searchButton').click();
        await settle();
        expect(part(el, 'searchButton').getAttribute('aria-pressed')).toBe('true');
        const input = part(el, 'searchInput') as HTMLInputElement;
        expect(document.activeElement).toBe(input);
        expect(input.getAttribute('aria-label')).toBe('Find in document');
        await find(el, 'hello');
        expect(part(el, 'searchCount').textContent).toBe('1 of 3');
        expect(marks(el).map((m) => [m.textContent, m.hasAttribute('data-current')])).toEqual([['Hello', true], ['Hello', false], ['Hello', false]]);
        expect(part(el, 'status').textContent).toBe('1 of 3');
    });

    it('Enter goes to the next match and Shift+Enter back, round the ends; the page follows', async () => {
        const el = await mount();
        part(el, 'searchButton').click();
        await settle();
        const input = await find(el, 'hello');
        const press = (init: KeyboardEventInit) => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...init }));
        press({}); await settle();
        expect(part(el, 'searchCount').textContent).toBe('2 of 3');
        expect(el.page).toBe(2);
        expect(marks(el).findIndex((m) => m.hasAttribute('data-current'))).toBe(1);
        press({ shiftKey: true }); await settle();
        press({ shiftKey: true }); await settle();
        expect(part(el, 'searchCount').textContent).toBe('3 of 3');
        expect(el.page).toBe(3);
        part(el, 'nextMatch').click(); await settle();
        expect(part(el, 'searchCount').textContent).toBe('1 of 3');
    });

    it('a word not in the document says so; Escape closes the field and takes the marks away', async () => {
        const el = await mount();
        part(el, 'searchButton').click();
        await settle();
        const input = await find(el, 'zephyr');
        expect(part(el, 'searchCount').textContent).toBe('No matches');
        expect((part(el, 'nextMatch') as HTMLButtonElement).disabled).toBe(true);
        await find(el, 'hello');
        expect(marks(el)).toHaveLength(3);
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await settle();
        expect(part(el, 'search')).toBeNull();
        expect(marks(el)).toHaveLength(0);
        expect(document.activeElement).toBe(part(el, 'pages'));
    });

    it('Ctrl+F on the pages opens the field, and find() searches from a script', async () => {
        const el = await mount();
        key(el, 'f', { ctrlKey: true });
        await settle();
        expect(document.activeElement).toBe(part(el, 'searchInput'));
        await el.find('hello');
        await settle();
        expect((part(el, 'searchInput') as HTMLInputElement).value).toBe('hello');
        expect(part(el, 'searchCount').textContent).toBe('1 of 3');
    });
});

describe('pdx-pdf-viewer: print and download', () => {
    it('without a document both are off', async () => {
        const el = await mount(null);
        expect((part(el, 'printButton') as HTMLButtonElement).disabled).toBe(true);
        expect((part(el, 'downloadButton') as HTMLButtonElement).disabled).toBe(true);
    });

    it('download saves the bytes under the URL\'s name, or the filename given', async () => {
        const blobs: Blob[] = [];
        vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => { blobs.push(b as Blob); return 'blob:doc'; });
        vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
        const names: string[] = [];
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { names.push(this.download); });
        const el = await mount(fakeEngine(), {});
        el.src = new Uint8Array([37, 80, 68, 70]);
        await settle();
        await el.download();
        el.setAttribute('filename', 'contract');
        await settle();
        await el.download();
        expect(names).toEqual(['document.pdf', 'contract.pdf']);
        expect(blobs.map((b) => [b.size, b.type])).toEqual([[4, 'application/pdf'], [4, 'application/pdf']]);
    });
});
