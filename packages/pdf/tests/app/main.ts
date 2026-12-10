// The page the browser suites drive. It hands them the engines, the fixture and the contract's own
// functions, and nothing else: what is measured is decided in the specs. `@pdxui/pdf/pdfjs` is the
// package's source under the dev server and its built `dist/` in the production build (see
// vite.config.ts beside this file).
import { createPdfjsEngine } from '@pdxui/pdf/pdfjs';
import { pdfPageText, searchPdf, type PdfEngine } from '@pdxui/ui/pdf-engine';
import { threePagesPdf } from '../fixtures/three-pages';

/** Every engine of the package, by the name the conformance suite is run with. */
const engines: Record<string, () => PdfEngine> = {
    pdfjs: () => createPdfjsEngine(),
};

declare global {
    interface Window {
        pdfTest: {
            engines: typeof engines;
            threePagesPdf: typeof threePagesPdf;
            pdfPageText: typeof pdfPageText;
            searchPdf: typeof searchPdf;
        };
    }
}

window.pdfTest = { engines, threePagesPdf, pdfPageText, searchPdf };
document.body.dataset.ready = 'true';
