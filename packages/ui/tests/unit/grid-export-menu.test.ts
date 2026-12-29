// CSV, Excel and an optional PDF adapter share a snapshot of the view at the export gesture.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/data-grid/pdx-data-grid.pdx';
// The writing is a chunk loaded on the click (#1975): a test waits for the same load the menu does.
import { exportPart } from '../../src/data-grid/grid-parts';

type Grid = HTMLElement & Record<string, any>;

const COLS = [{ field: 'name', header: 'Name' }, { field: 'hours', header: 'Hours' }];
const DATA = [{ id: 1, name: 'Ada', hours: 7.5 }, { id: 2, name: 'Grace', hours: 3 }];

let saved: { name: string; blob: Blob }[] = [];
let lastBlob: Blob | null = null;

beforeEach(() => {
    cleanup();
    saved = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b: Blob | MediaSource) => { lastBlob = b as Blob; return 'blob:test'; });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
        saved.push({ name: this.download, blob: lastBlob! });
    });
});
afterEach(() => vi.restoreAllMocks());

async function mountGrid(config: Record<string, unknown> = {}): Promise<Grid> {
    const el = document.createElement('pdx-data-grid') as Grid;
    el.setAttribute('show-toolbar', '');
    el.columns = COLS;
    el.data = DATA;
    Object.assign(el, config);
    document.body.appendChild(el);
    await el.whenReady();
    await tick(20);
    return el;
}

function openExport(el: Grid): HTMLElement[] {
    (el.querySelector('[data-grid-export]') as HTMLElement).click();
    return [...document.querySelectorAll<HTMLElement>('[role="menu"] [role="menuitem"]')];
}

describe('the grid toolbar export', () => {
    it('opens a menu that offers CSV and Excel', async () => {
        const el = await mountGrid();
        const button = el.querySelector('[data-grid-export]') as HTMLElement;
        expect(button.getAttribute('aria-haspopup'), 'the button does not say it opens a menu').toBe('menu');
        const items = openExport(el);
        expect(items.map((i) => i.textContent?.trim())).toEqual(['CSV (.csv)', 'Excel (.xlsx)']);
        expect(saved, 'opening the menu exported something').toEqual([]);
    });

    it('captures the selection before reading remote rows, even if the user ticks a different row', async () => {
        const el = await mountGrid({ selection: 'multiple' });
        el.setSelectedIds([1]);
        let finish!: (rows: typeof DATA) => void;
        const read = vi.fn(() => new Promise<typeof DATA>(resolve => { finish = resolve; }));
        el.grid.source.getAllRows = read;
        openExport(el)[0].click();
        await vi.waitFor(() => expect(read).toHaveBeenCalledOnce());
        el.setSelectedIds([2]);
        finish(DATA);
        await vi.waitFor(() => expect(saved).toHaveLength(1));
        const text = await saved[0].blob.text();
        expect(text).toContain('Ada');
        expect(text).not.toContain('Grace');
    });

    it('does not save or announce the result of a read after disconnect', async () => {
        const el = await mountGrid();
        let finish!: (rows: typeof DATA) => void;
        const read = vi.fn(() => new Promise<typeof DATA>(resolve => { finish = resolve; }));
        el.grid.source.getAllRows = read;
        const announced = vi.fn();
        el.addEventListener('pdx-grid-export', announced);
        openExport(el)[0].click();
        await vi.waitFor(() => expect(read).toHaveBeenCalledOnce());
        el.remove();
        await tick(4);
        finish(DATA);
        await tick(3);
        expect(saved).toHaveLength(0);
        expect(announced).not.toHaveBeenCalled();
    });

    it('offers PDF only with an adapter, sending visible formatted cells and no raw data', async () => {
        const pdfExport = vi.fn(() => new Blob(['%PDF-1.7'], { type: 'application/pdf' }));
        const el = await mountGrid({
            pdfExport, selection: 'multiple',
            columns: [
                { field: 'name', header: 'Person', format: (v: string) => v.toUpperCase() },
                { field: 'hours', header: 'Hours', hidden: true },
                { field: 'customer.city', header: 'City' },
            ],
            data: DATA.map(row => ({ ...row, customer: { city: 'Rome', private: 'secret' } })),
        });
        el.setSelectedIds([2]);
        const published = vi.fn();
        el.addEventListener('pdx-grid-export', (e: Event) => published((e as CustomEvent).detail));
        const items = openExport(el);
        expect(items.map(i => i.textContent?.trim())).toEqual(['CSV (.csv)', 'Excel (.xlsx)', 'PDF']);
        expect(pdfExport).not.toHaveBeenCalled();
        items[2].click();
        await vi.waitFor(() => expect(saved).toHaveLength(1));
        expect(pdfExport).toHaveBeenCalledWith(
            { columns: ['Person', 'City'], rows: [['GRACE', 'Rome']] }, expect.any(AbortSignal),
        );
        expect(saved[0].name).toMatch(/^export-\d{4}-\d{2}-\d{2}\.pdf$/);
        expect(saved[0].blob.type).toBe('application/pdf');
        expect(published).toHaveBeenCalledWith({ rows: 1, columns: 2, format: 'pdf' });
    });

    it('uses the same PDF adapter from a custom toolbar and drops late downloads after removal', async () => {
        let finish!: (pdf: Blob) => void;
        let active!: AbortSignal;
        const pdfExport = vi.fn((_table: unknown, signal: AbortSignal) => {
            active = signal;
            return new Promise<Blob>(resolve => { finish = resolve; });
        });
        const el = await mountGrid({ pdfExport, showToolbar: false });
        const first = el.exportPdf();
        await vi.waitFor(() => expect(pdfExport).toHaveBeenCalledOnce());
        el.remove();
        await tick(4);
        expect(active.aborted).toBe(true);
        finish(new Blob(['%PDF-1.7'], { type: 'application/pdf' }));
        await first;
        expect(saved).toEqual([]);
    });

    it('reports a print action without downloading a second copy', async () => {
        const pdfExport = vi.fn();
        const el = await mountGrid({ pdfExport });
        const published = vi.fn();
        el.addEventListener('pdx-grid-export', (e: Event) => published((e as CustomEvent).detail));
        await el.exportPdf();
        expect(pdfExport).toHaveBeenCalledOnce();
        expect(saved).toHaveLength(0);
        expect(published).toHaveBeenCalledWith({ rows: 2, columns: 2, format: 'pdf' });
    });

    it('Excel saves a .xlsx of the xlsx type', async () => {
        const el = await mountGrid();
        openExport(el)[1].click();
        await exportPart.load();
        await tick(20);
        expect(saved).toHaveLength(1);
        expect(saved[0].name).toMatch(/^export-\d{4}-\d{2}-\d{2}\.xlsx$/);
        expect(saved[0].blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    });

    it('control — CSV still saves the CSV it always did', async () => {
        const el = await mountGrid();
        openExport(el)[0].click();
        await exportPart.load();
        await tick(20);
        expect(saved).toHaveLength(1);
        expect(saved[0].name).toMatch(/\.csv$/);
        expect(saved[0].blob.type).toBe('text/csv;charset=utf-8');
        expect(await saved[0].blob.text()).toContain('Ada');
    });
});
