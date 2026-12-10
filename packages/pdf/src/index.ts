// The engine contract and what every engine shares. An engine is its own entry
// (`@pdxui/pdf/pdfjs`), so importing this one loads no engine.
export type { PdfDocument, PdfEngine, PdfMatch, PdfPageSize, PdfRenderOptions, PdfRotation, PdfSource } from './engine.js';
export { findInText, foldText, searchPages } from './search.js';
