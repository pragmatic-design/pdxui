import { pdfHtml, type PdfReport } from './report.js';

export async function printReport(report: PdfReport, signal?: AbortSignal): Promise<void> {
    signal?.throwIfAborted();
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-same-origin allow-modals');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = 'position:fixed;inset:0 auto auto -200vw;width:100vw;height:100vh;border:0';
    frame.srcdoc = pdfHtml(report);
    return new Promise<void>((resolve, reject) => {
        function cleanup() {
            clearTimeout(timeout);
            signal?.removeEventListener('abort', abort);
            frame.remove();
        }
        function fail(reason: unknown) {
            cleanup();
            reject(reason);
        }
        const abort = () => fail(signal?.reason);
        let timeout = setTimeout(() => fail(new Error('Print document did not load')), 30000);
        signal?.addEventListener('abort', abort, { once: true });
        frame.onerror = () => fail(new Error('Print document unavailable'));
        frame.onload = async () => {
            try {
                const win = frame.contentWindow;
                if (!win) throw new Error('Print frame unavailable');
                await win.document.fonts.ready;
                if (!frame.isConnected) return;
                clearTimeout(timeout);
                // Some browsers return before the dialog closes. Keep the document alive until
                // afterprint, with a bounded lifetime for engines that omit that event.
                timeout = setTimeout(cleanup, 120000);
                win.addEventListener('afterprint', cleanup, { once: true });
                win.print();
                resolve();
            } catch (error) {
                fail(error);
            }
        };
        document.body.append(frame);
    });
}
