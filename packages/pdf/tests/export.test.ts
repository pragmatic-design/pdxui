import { describe, expect, it, vi } from 'vitest';
import { gridPdf, pdfHtml, pdfTable, printPdf, type PdfReport } from '../src/export';
import { renderPdf } from '../src/chromium';

const report: PdfReport = {
    title: 'Bookings', subtitle: 'December 2026', lang: 'he', dir: 'rtl',
    columns: ['Code', 'Client', 'Amount'], rows: [['ID-21', 'דנה', '42.00']],
};
const parse = (data: PdfReport) => new DOMParser().parseFromString(pdfHtml(data), 'text/html');

describe('portable table', () => {
    it('projects only selected values, formatting at the boundary without losing false or zero', () => {
        const rows = [{ internal: 'private', cost: 0, paid: false, customer: { name: 'Ada' } }];
        expect(pdfTable(rows, [
            { header: 'Customer', value: row => row.customer.name },
            { header: 'Amount', value: row => row.cost },
            { header: 'Paid', value: row => row.paid },
            { header: 'Note', value: () => null },
        ])).toEqual({ columns: ['Customer', 'Amount', 'Paid', 'Note'], rows: [['Ada', '0', 'false', '']] });
    });

    it('dispatches the exact report and signal to a custom renderer, with no browser call', async () => {
        const render = vi.fn(async () => new Blob(['%PDF-1.7'], { type: 'application/pdf' }));
        const { columns, rows, ...options } = report;
        const signal = new AbortController().signal;
        const writer = gridPdf(options, render);
        const blob = await writer({ columns, rows }, signal);
        expect(blob?.type).toBe('application/pdf');
        expect(render).toHaveBeenCalledWith(report, signal);
        expect(document.querySelector('iframe')).toBeNull();
    });

    it('handles a wide table in horizontal bands with repeated identity columns and no duplicate data columns', () => {
        const doc = parse({ ...report, columns: ['ID', 'A', 'B', 'C', 'D', 'E'], rows: [['1','a','b','c','d','e']],
            columnsPerPage: 3, repeatColumns: 1 });
        const bands = Array.from(doc.querySelectorAll('table'));
        expect(bands.map(table => Array.from(table.querySelectorAll('th'), th => th.textContent))).toEqual([
            ['ID','A','B'], ['ID','C','D'], ['ID','E'],
        ]);
        expect(bands.map(table => Array.from(table.querySelectorAll('td'), td => td.textContent))).toEqual([
            ['1','a','b'], ['1','c','d'], ['1','e'],
        ]);
    });

    it('sets language, bidi isolation, paper size, font, semantic headers and numeric alignment', () => {
        const doc = parse({ ...report, orientation: 'landscape', paper: 'Letter', font: 'Georgia', align: ['start','start','end'] });
        expect(doc.documentElement.lang).toBe('he');
        expect(doc.documentElement.dir).toBe('rtl');
        expect(doc.querySelector('style')?.textContent).toContain('Letter landscape');
        expect(doc.querySelector('style')?.textContent).toContain('Georgia');
        expect(doc.querySelector('h1')?.textContent).toBe('Bookings');
        expect(doc.querySelectorAll('thead th[scope=col]')).toHaveLength(3);
        expect(doc.querySelector('td:last-child')?.classList.contains('end')).toBe(true);
        expect(doc.querySelector('td bdi')?.textContent).toBe('ID-21');
    });

    it('renders all untrusted text literally, even if a cell resembles a tag or formula', () => {
        const attack = '</style><img src="https://invalid.example/x"><script>1</script>&';
        const doc = parse({ ...report, title: attack, subtitle: attack, footer: attack, columns: [attack], rows: [[attack], ['=2+2']] });
        expect(doc.querySelectorAll('script,img,link,iframe')).toHaveLength(0);
        for (const selector of ['title','h1','th','td','footer']) expect(doc.querySelector(selector)?.textContent).toBe(attack);
        const cells = doc.querySelectorAll('tbody td:not([colspan])');
        expect(Array.from(cells, cell => cell.textContent)).toEqual([attack, '=2+2']);
        expect(cells[1].closest('tbody')).toBe(doc.querySelector('footer')?.closest('tbody'));
        expect(doc.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content')).toContain("default-src 'none'");
    });

    it('shows an explicit empty message and keeps the schema', () => {
        const doc = parse({ ...report, rows: [], empty: 'No reservations' });
        expect(doc.querySelectorAll('th')).toHaveLength(3);
        expect(doc.querySelector('tbody td')?.textContent).toBe('No reservations');
    });

    it.each([
        { columns: [] }, { rows: [['too short']] }, { rows: [['1','2','3','secret']] },
        { font: 'X; src:url(https://invalid.example)' }, { lang: 'he" onclick="bad' },
        { dir: 'rtl"><img>' }, { paper: 'A4;}' }, { orientation: 'portrait;}' },
        { columnsPerPage: 0 }, { columnsPerPage: 2, repeatColumns: 2 },
        { columnsPerPage: 2.5 }, { repeatColumns: -1 }, { align: ['" onmouseover="bad'] },
    ])('refuses invalid layouts or dimensions: %j', invalid => {
        expect(() => pdfHtml({ ...report, ...invalid } as PdfReport)).toThrow();
    });

    it('never sends an aborted action to an adapter or a print frame', async () => {
        const cancel = new AbortController();
        const render = vi.fn();
        cancel.abort();
        await expect(gridPdf({ title: 'Test' }, render)(report, cancel.signal)).rejects.toMatchObject({ name: 'AbortError' });
        await expect(printPdf(report, cancel.signal)).rejects.toMatchObject({ name: 'AbortError' });
        expect(render).not.toHaveBeenCalled();
        expect(document.querySelector('iframe')).toBeNull();
    });
});

describe('Chromium adapter', () => {
    it('prints only a fresh page with scripts disabled, CSS paper settings, and document tags', async () => {
        const page = { setContent: vi.fn(), pdf: vi.fn(async () => new Uint8Array([37,80,68,70])), close: vi.fn() };
        const browser = { newPage: vi.fn(async () => page) };
        const bytes = await renderPdf(report, browser);
        expect(browser.newPage).toHaveBeenCalledWith({ javaScriptEnabled: false });
        expect(page.setContent.mock.calls[0]?.[0]).toContain('ID-21');
        expect(page.pdf).toHaveBeenCalledWith(expect.objectContaining({ tagged: true, preferCSSPageSize: true }));
        expect(bytes).toEqual(new Uint8Array([37,80,68,70]));
        expect(page.close).toHaveBeenCalledOnce();
    });

    it('keeps bytes or the original rendering failure when page cleanup rejects', async () => {
        const bytes = new Uint8Array([37, 80, 68, 70]);
        const failure = new Error('render failed');
        const page = { setContent: vi.fn(), pdf: vi.fn().mockResolvedValueOnce(bytes).mockRejectedValueOnce(failure),
            close: vi.fn().mockRejectedValue(new Error('context gone')) };
        const browser = { newPage: async () => page };
        await expect(renderPdf(report, browser)).resolves.toBe(bytes);
        await expect(renderPdf(report, browser)).rejects.toBe(failure);
        expect(page.close).toHaveBeenCalledTimes(2);
    });

    it('does not inject an English empty state into a localized print document', () => {
        const doc = parse({ ...report, rows: [] });
        expect(doc.querySelector('tbody')?.textContent).not.toContain('No data');
        expect(doc.querySelector('style')?.textContent).toContain('var(--paper-ink)');
        const neutral = parse({ ...report, lang: undefined });
        expect(neutral.documentElement.lang).toBe('und');
        expect(neutral.querySelector('style')?.textContent).toContain('CanvasText');
        expect(doc.documentElement.lang).toBe('he');
    });

    it('always closes on engine error and rejects before opening a page on invalid input', async () => {
        const page = { setContent: vi.fn(), pdf: vi.fn().mockRejectedValue(new Error('engine')), close: vi.fn() };
        const browser = { newPage: vi.fn(async () => page) };
        await expect(renderPdf({ ...report, columns: [] }, browser)).rejects.toThrow();
        expect(browser.newPage).not.toHaveBeenCalled();
        await expect(renderPdf(report, browser)).rejects.toThrow('engine');
        expect(page.close).toHaveBeenCalledOnce();
    });

    it('closes the page as soon as the request is aborted during rendering', async () => {
        const controller = new AbortController();
        let finish!: (bytes: Uint8Array) => void;
        const page = { setContent: vi.fn(), pdf: vi.fn(() => new Promise<Uint8Array>(resolve => { finish = resolve; })), close: vi.fn() };
        const pending = renderPdf(report, { newPage: async () => page }, controller.signal);
        await vi.waitFor(() => expect(page.pdf).toHaveBeenCalledOnce());
        controller.abort();
        expect(page.close).toHaveBeenCalledOnce();
        finish(new Uint8Array());
        await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
        expect(page.close).toHaveBeenCalledOnce();
    });
});
