import { pdfHtml, type PdfReport } from './report.js';

/** The application supplies a running Playwright Chromium browser and owns its lifetime. */
export interface PdfBrowser {
    newPage(options: { javaScriptEnabled: boolean }): Promise<{
        setContent(html: string): Promise<void>;
        pdf(options: { tagged: boolean; preferCSSPageSize: boolean; printBackground: boolean }): Promise<Uint8Array>;
        close(): Promise<void>;
    }>;
}

/** Server-side PDF bytes, with a fresh isolated page per report. */
export async function renderPdf(report: PdfReport, browser: PdfBrowser, signal?: AbortSignal): Promise<Uint8Array> {
    signal?.throwIfAborted();
    const html = pdfHtml(report);
    const page = await browser.newPage({ javaScriptEnabled: false });
    let closing: Promise<void> | undefined;
    async function release() {
        try {
            await page.close();
        } catch {
            // A disconnected context may already have destroyed the page.
            // Cleanup must preserve the rendered bytes, cancellation or engine failure.
            return;
        }
    }
    const close = () => closing ??= release();
    const abort = () => { void close(); };
    signal?.addEventListener('abort', abort, { once: true });
    try {
        signal?.throwIfAborted();
        await page.setContent(html);
        signal?.throwIfAborted();
        const bytes = await page.pdf({ tagged: true, preferCSSPageSize: true, printBackground: true });
        signal?.throwIfAborted();
        return bytes;
    } catch (error) {
        signal?.throwIfAborted();
        throw error;
    } finally {
        signal?.removeEventListener('abort', abort);
        await close();
    }
}
