// The page the browser suites drive. It hands them the engines, the fixture, the contract's own
// functions and a way to show the fixture in pdx-pdf-viewer, and nothing else: what is measured is
// decided in the specs. `@pdxui/pdf/pdfjs` is the package's source under the dev server and its built
// `dist/` in the production build (see vite.config.ts beside this file); `@pdxui/ui` resolves the same
// way through its export conditions.
import { printPdf } from '@pdxui/pdf/export';
import { createPdfjsEngine } from '@pdxui/pdf/pdfjs';
import { pdfPageText, searchPdf, type PdfEngine } from '@pdxui/ui/pdf-engine';
import '@pdxui/design/base';
import '@pdxui/ui/pdf-viewer';
import { OUTLINE, threePagesPdf } from '../fixtures/three-pages';

/** Every engine of the package, by the name the conformance suite is run with. */
const engines: Record<string, () => PdfEngine> = {
    pdfjs: () => createPdfjsEngine(),
};

/**
 * The fixture in a pdx-pdf-viewer `height` pixels high, with the given attributes; resolves when it
 * has opened the document. One engine for the page: the viewers share its worker.
 */
let shared: PdfEngine | null = null;
function viewer(height: number, attrs: Record<string, string> = {}): Promise<HTMLElement> {
    const el = document.createElement('pdx-pdf-viewer') as HTMLElement & { engine: PdfEngine; src: Uint8Array };
    el.style.blockSize = `${height}px`;
    el.style.inlineSize = '800px';
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    const opened = new Promise<HTMLElement>((resolve, reject) => {
        el.addEventListener('pdx-load', () => resolve(el), { once: true });
        el.addEventListener('pdx-error', (e) => reject((e as CustomEvent).detail.error), { once: true });
    });
    el.engine = (shared ??= createPdfjsEngine());
    el.src = threePagesPdf();
    document.body.appendChild(el);
    return opened;
}

declare global {
    interface Window {
        pdfTest: {
            printPdf: typeof printPdf;
            engines: typeof engines;
            threePagesPdf: typeof threePagesPdf;
            OUTLINE: typeof OUTLINE;
            pdfPageText: typeof pdfPageText;
            searchPdf: typeof searchPdf;
            viewer: typeof viewer;
        };
    }
}

window.pdfTest = { printPdf, engines, threePagesPdf, OUTLINE, pdfPageText, searchPdf, viewer };
document.body.dataset.ready = 'true';
