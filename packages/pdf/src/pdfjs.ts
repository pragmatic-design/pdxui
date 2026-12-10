import type { PdfDocument, PdfEngine, PdfRenderOptions, PdfSource } from './engine.js';
import { searchPages } from './search.js';
// Types only: erased from the emitted module, which reaches pdf.js through `import()` alone.
import type { PDFDocumentLoadingTask, PDFDocumentProxy, PDFWorker } from 'pdfjs-dist';

type Pdfjs = typeof import('pdfjs-dist');

/** How the pdf.js adapter is built. Every option has a default that works in a Vite app. */
export interface PdfjsEngineOptions {
    /**
     * Makes the worker pdf.js parses in. The default is `./pdf-worker.js` beside this module, a
     * module worker that imports pdf.js's own: Vite bundles it as a worker of its own chunk.
     */
    worker?: () => Worker;
    /** Loads pdf.js. The default is `import('pdfjs-dist')`, so an app that never opens a PDF never downloads it. */
    load?: () => Promise<Pdfjs>;
}

function defaultWorker(): Worker {
    return new Worker(new URL('./pdf-worker.js', import.meta.url), { type: 'module' });
}

/** pdf.js takes a URL, or bytes it may transfer to its worker: the caller's buffer is copied first. */
async function toParams(source: PdfSource): Promise<{ url: string } | { data: Uint8Array }> {
    if (typeof source === 'string') return { url: source };
    if (source instanceof URL) return { url: source.href };
    if (source instanceof Blob) return { data: new Uint8Array(await source.arrayBuffer()) };
    return { data: new Uint8Array(source instanceof Uint8Array ? source : new Uint8Array(source)).slice() };
}

/**
 * The pdf.js engine. `pdfjs-dist` is an optional peer dependency of `@pdxui/pdf`: install it beside
 * it, and nothing of it is loaded until the first `load()`.
 */
export function createPdfjsEngine(options: PdfjsEngineOptions = {}): PdfEngine {
    let lib: Promise<{ pdfjs: Pdfjs; worker: PDFWorker }> | undefined;
    const ready = () => (lib ??= (options.load ?? (() => import('pdfjs-dist')))().then((pdfjs) => ({
        pdfjs,
        // One worker per engine, shared by the documents it opens. `create`, not the constructor,
        // whose declared parameter types (generated from JSDoc) refuse a port.
        worker: pdfjs.PDFWorker.create({ port: (options.worker ?? defaultWorker)() }),
    })));

    return {
        async load(source) {
            const { pdfjs, worker } = await ready();
            const task = pdfjs.getDocument({ ...(await toParams(source)), worker });
            return wrap(pdfjs, task, await task.promise);
        },
    };
}

function wrap(pdfjs: Pdfjs, task: PDFDocumentLoadingTask, doc: PDFDocumentProxy): PdfDocument {
    const texts = new Map<number, Promise<string>>();
    const page = (n: number) => {
        if (!Number.isInteger(n) || n < 1 || n > doc.numPages) {
            return Promise.reject(new RangeError(`page ${n} is not in 1…${doc.numPages}`));
        }
        return doc.getPage(n);
    };
    const viewport = async (n: number, o: PdfRenderOptions) => {
        const p = await page(n);
        return { p, vp: p.getViewport({ scale: o.scale, rotation: (p.rotate + (o.rotation ?? 0)) % 360 }) };
    };
    const text = (n: number): Promise<string> => {
        let t = texts.get(n);
        if (!t) {
            t = page(n).then((p) => p.getTextContent()).then((c) => c.items
                .map((it) => ('str' in it ? it.str + (it.hasEOL ? '\n' : '') : ''))
                .join(''));
            texts.set(n, t);
        }
        return t;
    };

    return {
        pageCount: doc.numPages,
        async pageSize(n) {
            const vp = (await page(n)).getViewport({ scale: 1 });
            return { width: vp.width, height: vp.height };
        },
        async render(n, canvas, o) {
            const { p, vp } = await viewport(n, o);
            const ratio = o.pixelRatio ?? 1;
            canvas.width = Math.floor(vp.width * ratio);
            canvas.height = Math.floor(vp.height * ratio);
            canvas.style.width = `${vp.width}px`;
            canvas.style.height = `${vp.height}px`;
            await p.render({ canvas, viewport: vp, transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0] }).promise;
        },
        text,
        async textLayer(n, container, o) {
            const { p, vp } = await viewport(n, o);
            container.replaceChildren();
            // pdf.js sizes its runs from this variable; the viewer's stylesheet positions the layer.
            container.style.setProperty('--scale-factor', String(o.scale));
            await new pdfjs.TextLayer({ textContentSource: await p.getTextContent(), container, viewport: vp }).render();
        },
        search: (query) => searchPages(doc.numPages, text, query),
        // The task owns the document; the worker is the engine's and stays for the next one.
        destroy: () => task.destroy(),
    };
}
