import { engineConformance } from './conformance';

// pdf.js against the engine contract, in both projects of the config: the source under the dev
// server, `dist/` in a production build.
engineConformance('pdfjs');
