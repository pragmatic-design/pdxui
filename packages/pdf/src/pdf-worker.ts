// The module worker pdf.js parses documents in. `createPdfjsEngine` starts it with
// `new Worker(new URL('./pdf-worker.js', import.meta.url), { type: 'module' })`, the form a bundler
// recognises and builds as a worker chunk of its own; pdf.js's worker module sets itself up on import.
import 'pdfjs-dist/build/pdf.worker.min.mjs';
