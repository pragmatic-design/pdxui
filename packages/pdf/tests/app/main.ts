// The page the browser suite drives. It hands the suite the engine and the fixture, and nothing else:
// what is measured is decided in the spec. `@pdxui/pdf/pdfjs` is the package's source under the dev
// server and its built `dist/` in the production build (see vite.config.ts beside this file).
import { createPdfjsEngine } from '@pdxui/pdf/pdfjs';
import { threePagesPdf } from '../fixtures/three-pages';

declare global {
    interface Window {
        pdfTest: { createPdfjsEngine: typeof createPdfjsEngine; threePagesPdf: typeof threePagesPdf };
    }
}

window.pdfTest = { createPdfjsEngine, threePagesPdf };
document.body.dataset.ready = 'true';
