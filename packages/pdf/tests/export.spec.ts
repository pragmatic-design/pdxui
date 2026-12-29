import { test, expect } from '@playwright/test';
import { renderPdf } from '../src/chromium';

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
});

for (const landscape of [false, true]) {
    test(`searchable ${landscape ? 'Letter landscape' : 'A4 portrait'} report repeats headers and preserves RTL cells`, async ({ page, browser }) => {
        const ids = Array.from({ length: 200 }, (_, i) => 'PDX' + (1000 + i));
        const contexts = browser.contexts().length;
        const bytes = await renderPdf({
            title: 'Bookings', subtitle: 'December 2026', footer: 'Finance', lang: 'he', dir: 'rtl',
            paper: landscape ? 'Letter' : 'A4', orientation: landscape ? 'landscape' : 'portrait',
            columns: ['Code', 'Client', 'Amount', 'Status'], align: ['start', 'start', 'end', 'start'],
            rows: ids.map(id => [id, 'דנה', '42.00', 'Paid']),
            columnsPerPage: landscape ? 3 : 4, repeatColumns: 1,
        }, browser);
        expect(browser.contexts()).toHaveLength(contexts);
        expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe('%PDF-');
        const sheets = await page.evaluate(async data => {
            const { engines, pdfPageText } = window.pdfTest;
            const doc = await engines.pdfjs().load(new Uint8Array(data));
            try {
                const pages = [];
                for (let i = 1; i <= doc.pageCount; i++) {
                    pages.push({ text: pdfPageText(await doc.textRuns!(i)), size: await doc.pageSize(i) });
                }
                return pages;
            } finally {
                await doc.destroy();
            }
        }, Array.from(bytes));
        expect(sheets.length).toBeGreaterThan(3);
        for (const { text, size } of sheets) {
            expect(text).toContain('Code');
            expect(text).toMatch(/PDX\d{4}/);
            expect(size.width).toBeCloseTo(landscape ? 792 : 595, 0);
            expect(size.height).toBeCloseTo(landscape ? 612 : 842, 0);
        }
        const text = sheets.map(s => s.text).join('\n');
        expect(text.match(/PDX\d{4}/g)).toEqual(landscape ? ids.concat(ids) : ids);
        expect(text.match(/דנה/g)).toHaveLength(ids.length);
        expect(text.match(/Finance/g)).toHaveLength(landscape ? 2 : 1);
        expect(text.match(/Paid/g)).toHaveLength(ids.length);
    });
}

test('prints only the report and disposes its frame on afterprint', async ({ page }) => {
    const printed = await page.evaluate(async () => {
        let captured = '';
        // Observe what the system dialog receives. A headless browser has no print dialog.
        const loaded = (event: Event) => {
            if (!(event.target instanceof HTMLIFrameElement)) return;
            const win = event.target.contentWindow!;
            win.print = () => {
                captured = win.document.body.innerText;
                win.dispatchEvent(new Event('afterprint'));
            };
        };
        document.addEventListener('load', loaded, true);
        try {
            await window.pdfTest.printPdf({ title: 'Invoices', columns: ['Invoice'], rows: [['INV-123']] });
            return captured;
        } finally {
            document.removeEventListener('load', loaded, true);
        }
    });
    expect(printed).toContain('INV-123');
    await expect(page.locator('iframe')).toHaveCount(0);
});
