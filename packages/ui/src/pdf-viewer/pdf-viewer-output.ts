// What leaves pdx-pdf-viewer: the document printed, and the document downloaded.
//
// Printing draws every page at print resolution into an image, puts the images in a sheet of their own
// at the end of the body, and asks the browser to print while a class on <html> hides the rest of the
// page (pdf-viewer.css, `@media print`). The engine draws; the browser lays out and prints, so it is
// the same for every engine. The sheet goes when the print dialog closes.
import type { PdfDocument, PdfSource } from '../shared/pdf-engine';

/** Dots per inch a page is printed at: sharp on paper, and a page's image stays a few hundred KB. */
export const PRINT_DPI = 150;

/** The class on <html> while a document is being printed. */
export const PRINTING_CLASS = 'pdx-pdf-printing';

/**
 * Draws every page of `doc` as the document has it into an image and prints them, one per sheet;
 * resolves when they are handed to the browser.
 */
export async function printPdf(doc: PdfDocument, current = () => true): Promise<void> {
    // A sheet a previous print left (its dialog never reported closing) goes first.
    document.querySelector('.pdx-pdf-print')?.remove();
    const sheet = document.createElement('div');
    sheet.className = 'pdx-pdf-print';
    sheet.setAttribute('aria-hidden', 'true');
    const urls: string[] = [];
    try {
        for (let n = 1; n <= doc.pageCount; n++) {
            const canvas = document.createElement('canvas');
            await doc.render(n, canvas, { scale: PRINT_DPI / 72 });
            const url = URL.createObjectURL(await toBlob(canvas));
            urls.push(url);
            // Released at once: the image holds the page now.
            canvas.width = 0;
            canvas.height = 0;
            const img = document.createElement('img');
            img.alt = '';
            img.src = url;
            await img.decode();
            if (!current()) {
                for (const url of urls) URL.revokeObjectURL(url);
                return;
            }
            sheet.appendChild(img);
        }
    } catch (error) {
        for (const url of urls) URL.revokeObjectURL(url);
        throw error;
    }
    const done = () => {
        sheet.remove();
        document.documentElement.classList.remove(PRINTING_CLASS);
        for (const url of urls) URL.revokeObjectURL(url);
    };
    document.body.appendChild(sheet);
    document.documentElement.classList.add(PRINTING_CLASS);
    window.addEventListener('afterprint', done, { once: true });
    window.print();
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('the page could not be turned into an image'))), 'image/png');
    });
}

/**
 * The name a download saves `source` under: `filename` when given, else a URL's last segment, else
 * «document.pdf». A name without the extension gets it.
 */
export function downloadName(source: PdfSource, filename: string): string {
    let name = filename.trim();
    if (!name && (typeof source === 'string' || source instanceof URL)) {
        const path = new URL(String(source), document.baseURI).pathname;
        name = decodeURIComponent(path.slice(path.lastIndexOf('/') + 1));
    }
    if (!name) name = 'document';
    return /\.pdf$/i.test(name) ? name : `${name}.pdf`;
}

/**
 * The document's bytes as a Blob. A URL is fetched again, so that a document from another origin
 * (which the engine could read, so CORS allows it) is saved, not opened in a tab.
 */
export async function sourceBlob(source: PdfSource): Promise<Blob> {
    if (source instanceof Blob) return source;
    if (typeof source === 'string' || source instanceof URL) {
        const res = await fetch(source);
        if (!res.ok) throw new Error(`the document could not be fetched: HTTP ${res.status}`);
        return res.blob();
    }
    // A copy, so the Blob owns its bytes whatever the caller's buffer becomes.
    const bytes = source instanceof Uint8Array ? source.slice() : new Uint8Array(source.slice(0));
    return new Blob([bytes], { type: 'application/pdf' });
}
