import type { PdfDocument, PdfEngine, PdfRenderOptions, PdfSource, PdfTextRun } from '@pdxui/ui/pdf-engine';
// Types only: erased from the emitted module, which reaches pdf.js through `import()` alone.
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import { pdfjsRun, type PdfjsTextItem, type PdfjsTextStyle } from './pdfjs-runs.js';
import { pdfjsOutline } from './pdfjs-outline.js';

type Pdfjs = typeof import('pdfjs-dist');

/** How the pdf.js engine is built. Every option has a default that works in a Vite app. */
export interface PdfjsEngineOptions {
    /**
     * Returns a fresh worker for each open document. The default is `./pdf-worker.js` beside this module, a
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
    let lib: Promise<Pdfjs> | undefined;
    // Concurrent first opens share the script-load outcome only. Once the first
    // worker has answered, each document can parse independently.
    let startup: Promise<void> | undefined;

    function connect(pdfjs: Pdfjs) {
        const port = (options.worker ?? defaultWorker)();
        // With an external port pdf.js cannot report a
        // failed worker script through the document's loading promise.
        const worker = pdfjs.PDFWorker.create({ port });
        let failure: Error | undefined;
        const pending = new Set<(error: Error) => void>();
        function failed(event: Event) {
            close(new Error(event instanceof ErrorEvent && event.message || 'PDF worker failed'));
        }
        function close(error = new Error('PDF document closed')) {
            if (failure) return;
            port.removeEventListener('error', failed);
            port.removeEventListener('messageerror', failed);
            failure = error;
            for (const reject of pending) reject(error);
            pending.clear();
            worker.destroy();
            port.terminate();
        }
        port.addEventListener('error', failed);
        port.addEventListener('messageerror', failed);
        // Track only operations currently waiting for the worker. A shared
        // rejection promise would hold every completed page until shutdown.
        function read<T>(run: () => Promise<T>): Promise<T> {
            if (failure) return Promise.reject(failure);
            return new Promise<T>((resolve, reject) => {
                const done = (error: Error) => { pending.delete(done); reject(error); };
                pending.add(done);
                try {
                    void run().then(value => { pending.delete(done); resolve(value); }, done);
                } catch (error) {
                    pending.delete(done);
                    reject(error);
                }
            });
        }
        return { port, worker, read, close, failed: () => failure };
    }

    return {
        async load(source) {
            const params = await toParams(source);
            lib ??= (options.load ?? (() => import('pdfjs-dist')))().catch(error => {
                lib = undefined;
                throw error;
            });
            const pdfjs = await lib;
            if (startup) await startup;
            const { port, worker, read, close, failed } = connect(pdfjs);
            try {
                const task = pdfjs.getDocument({ ...params, worker });
                if (!startup) {
                    startup = read(() => new Promise<void>(resolve => {
                        port.addEventListener('message', () => resolve(), { once: true });
                        // A custom loader may settle without posting messages.
                        void task.promise.then(() => resolve(), () => resolve());
                    })).catch(error => {
                        startup = undefined;
                        throw error;
                    });
                    // Observe the task immediately, even if the script fails.
                    const [, doc] = await Promise.all([startup, read(() => task.promise)]);
                    return wrap(task, doc, read, failed, close);
                }
                return wrap(task, await read(() => task.promise), read, failed, close);
            } catch (error) {
                close();
                throw error;
            }
        },
    };
}

function wrap(
    task: PDFDocumentLoadingTask,
    doc: PDFDocumentProxy,
    read: <T>(run: () => Promise<T>) => Promise<T>,
    failed: () => Error | undefined,
    close: () => void,
): PdfDocument {
    const runs = new Map<number, Promise<PdfTextRun[]>>();
    const page = (n: number) => {
        if (!Number.isInteger(n) || n < 1 || n > doc.numPages) {
            return Promise.reject(new RangeError(`page ${n} is not in 1…${doc.numPages}`));
        }
        return read(() => doc.getPage(n));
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
            await read(() => p.render({ canvas, viewport: vp, transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0] }).promise);
        },
        textRuns(n) {
            let r = runs.get(n);
            if (!r) {
                r = page(n).then(async (p) => {
                    const content = await read(() => p.getTextContent());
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
        outline: () => read(() => pdfjsOutline(doc)),
        // Release the worker only after pdf.js has acknowledged cleanup.
        async destroy() {
            runs.clear();
            // A terminated worker can never acknowledge pdf.js's destroy request.
            if (failed()) return;
            try {
                await read(() => task.destroy());
            } catch (error) {
                if (error !== failed()) throw error;
            } finally {
                close();
            }
        },
    };
}
