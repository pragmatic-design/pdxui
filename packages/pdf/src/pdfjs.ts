import type { PdfDocument, PdfEngine, PdfRenderOptions, PdfSource, PdfTextRun } from '@pdxui/ui/pdf-engine';
// Types only: erased from the emitted module, which reaches pdf.js through `import()` alone.
import type { PDFDocumentLoadingTask, PDFDocumentProxy, PDFWorker } from 'pdfjs-dist';
import { pdfjsRun, type PdfjsTextItem, type PdfjsTextStyle } from './pdfjs-runs.js';
import { pdfjsOutline } from './pdfjs-outline.js';

type Pdfjs = typeof import('pdfjs-dist');

/** How the pdf.js engine is built. Every option has a default that works in a Vite app. */
export interface PdfjsEngineOptions {
    /**
     * Makes the worker pdf.js parses in. The default is `./pdf-worker.js` beside this module, a
     * module worker that imports pdf.js's own: a bundler builds it as a chunk of its own.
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
 * The pdf.js engine, an implementation of `@pdxui/ui/pdf-engine`'s contract. `pdfjs-dist` is an
 * optional peer dependency of `@pdxui/pdf`: install it beside it, and nothing of it is loaded until
 * the first `load()`.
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
            return wrap(task, await task.promise);
        },
    };
}

function wrap(task: PDFDocumentLoadingTask, doc: PDFDocumentProxy): PdfDocument {
    const runs = new Map<number, Promise<PdfTextRun[]>>();
    const page = (n: number) => {
        if (!Number.isInteger(n) || n < 1 || n > doc.numPages) {
            return Promise.reject(new RangeError(`page ${n} is not in 1…${doc.numPages}`));
        }
        return doc.getPage(n);
    };

    return {
        pageCount: doc.numPages,
        async pageSize(n) {
            const vp = (await page(n)).getViewport({ scale: 1 });
            return { width: vp.width, height: vp.height };
        },
        async render(n, canvas, o: PdfRenderOptions) {
            const p = await page(n);
            const vp = p.getViewport({ scale: o.scale, rotation: (p.rotate + (o.rotation ?? 0)) % 360 });
            const ratio = o.pixelRatio ?? 1;
            canvas.width = Math.floor(vp.width * ratio);
            canvas.height = Math.floor(vp.height * ratio);
            canvas.style.width = `${vp.width}px`;
            canvas.style.height = `${vp.height}px`;
            await p.render({ canvas, viewport: vp, transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0] }).promise;
        },
        textRuns(n) {
            let r = runs.get(n);
            if (!r) {
                r = page(n).then(async (p) => {
                    const content = await p.getTextContent();
                    const viewport = p.getViewport({ scale: 1 }).transform;
                    const styles = content.styles as Record<string, PdfjsTextStyle>;
                    // Marked-content entries carry no text: only the items with a string are runs.
                    return content.items
                        .filter((it): it is PdfjsTextItem & typeof it => 'str' in it)
                        .map((it) => pdfjsRun(it, styles[it.fontName], viewport));
                });
                runs.set(n, r);
            }
            return r;
        },
        outline: () => pdfjsOutline(doc),
        // The task owns the document; the worker is the engine's and stays for the next one.
        destroy: () => task.destroy(),
    };
}
