// pdx-pdf-viewer's unit suites share this: a fake engine, and happy-dom's missing layout stood in for
// (every page near, an 800 × 600 viewport). Where pages land and what they draw is measured in a
// browser, with pdf.js, in packages/pdf/tests/viewer.spec.ts.
import { beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/pdf-viewer/pdx-pdf-viewer.pdx';
import type { PdfDocument, PdfEngine, PdfOutlineItem, PdfRenderOptions, PdfTextRun } from '../../src/shared/pdf-engine';

export const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
export const settle = async () => { await tick(10); await frame(); await frame(); await tick(); };

export type Viewer = HTMLElement & Record<string, any>;

export interface Fake extends PdfEngine {
    loads: unknown[];
    destroyed: number;
    renders: Array<{ n: number } & PdfRenderOptions>;
    fail?: boolean;
    /** The outline the document gives; without it the engine reads none. */
    outline?: PdfOutlineItem[];
}

export const SIZES = [{ width: 600, height: 800 }, { width: 800, height: 600 }, { width: 600, height: 800 }];
const RUNS: PdfTextRun[] = [{ text: 'Hello', x: 10, y: 20, width: 50, fontSize: 12, angle: 0, endOfLine: true }];

export function fakeEngine(pages = 3): Fake {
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

/** Stubs the observers and the viewport for every test of the suite that calls it. */
export function useFakeLayout(): void {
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
}

export async function mount(engine: PdfEngine | null = fakeEngine(), attrs: Record<string, string> = { src: '/doc.pdf' }): Promise<Viewer> {
    const el = document.createElement('pdx-pdf-viewer') as Viewer;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.engine = engine;
    document.body.appendChild(el);
    await settle();
    return el;
}

export const part = (el: Element, name: string) => el.querySelector(`[data-part="${name}"]`) as HTMLElement;
