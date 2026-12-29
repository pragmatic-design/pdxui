// Ctrl+C on pdx-data-grid copies what the reader sees (#1671): the selected rows, else the focused
// cell, as tab-separated text (what a spreadsheet pastes as cells) and as an HTML table, the values
// formatted as the cells show them.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/data-grid/pdx-data-grid.pdx';

type Grid = HTMLElement & Record<string, any>;

const ROWS = [
    { id: 1, name: 'Ada', status: 'open', total: 1200.5 },
    { id: 2, name: 'Grace', status: 'closed', total: 80 },
    { id: 3, name: 'Kat\tJ', status: 'open', total: 0 },
];
const WORDS: Record<string, string> = { open: 'Open', closed: 'Closed' };
const COLS = [
    { field: 'name', header: 'Name' },
    { field: 'status', header: 'Status', format: (v: unknown) => WORDS[String(v)] ?? String(v) },
    { field: 'total', header: 'Total', type: 'number' },
];

let written: Record<string, string> | null = null;

class FakeClipboardItem {
    constructor(public items: Record<string, Blob>) {}
}

beforeEach(() => {
    cleanup();
    written = null;
    (globalThis as any).ClipboardItem = FakeClipboardItem;
    Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
            write: vi.fn(async (items: FakeClipboardItem[]) => {
                written = {};
                for (const [type, blob] of Object.entries(items[0].items)) written[type] = await blob.text();
            }),
            writeText: vi.fn(async (text: string) => { written = { 'text/plain': text }; }),
        },
    });
});
afterEach(() => { delete (globalThis as any).ClipboardItem; });

async function mount(props: Record<string, unknown> = {}): Promise<Grid> {
    const el = document.createElement('pdx-data-grid') as Grid;
    el.columns = COLS;
    el.data = ROWS;
    for (const [k, v] of Object.entries(props)) el[k] = v;
    document.body.appendChild(el);
    await tick(40);
    await tick(20);
    return el;
}

const cell = (el: Element, id: number, field: string) =>
    el.querySelector(`.pdx-dg-row[data-row-id="${id}"] [data-field="${field}"]`) as HTMLElement;

function ctrlC(target: HTMLElement): void {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', ctrlKey: true, bubbles: true }));
}

async function flush() { for (let i = 0; i < 5; i++) await Promise.resolve(); await tick(10); }

async function startDelayedCopy(el: Grid) {
    let release!: () => void;
    vi.spyOn(el.grid.source, 'getAllRows').mockImplementation(() =>
        new Promise(resolve => { release = () => resolve(ROWS); }));
    const target = cell(el, 1, 'name');
    target.focus();
    ctrlC(target);
    await vi.waitFor(() => expect(release).toBeTypeOf('function'));
    return release;
}

describe('pdx-data-grid Ctrl+C (#1671)', () => {
    it('copies the selected rows with a header, in visible column order, formatted, as TSV and HTML', async () => {
        const el = await mount({ selection: 'multiple' });
        const events: unknown[] = [];
        el.addEventListener('pdx-copy', (e) => events.push((e as CustomEvent).detail));
        el.setSelectedIds([2, 1]);
        await tick(20);
        const target = cell(el, 1, 'name');
        target.focus();
        ctrlC(target);
        await flush();
        expect(written!['text/plain']).toBe('Name\tStatus\tTotal\nAda\tOpen\t1200.5\nGrace\tClosed\t80');
        expect(written!['text/html']).toContain('<th>Status</th>');
        expect(written!['text/html']).toContain('<td>Closed</td>');
        expect(events).toEqual([{ rows: 2, columns: 3 }]);
    });

    it('reports a denied copy without announcing success and lets a retry succeed', async () => {
        const el = await mount();
        const copied = vi.fn(), failed = vi.fn();
        el.addEventListener('pdx-copy', copied);
        el.addEventListener('pdx-copy-error', failed);
        const denied = new DOMException('Denied', 'NotAllowedError');
        vi.mocked(navigator.clipboard.write).mockRejectedValueOnce(denied);
        const target = cell(el, 2, 'status');
        target.focus();
        ctrlC(target);
        await flush();
        expect(copied).not.toHaveBeenCalled();
        expect(failed).toHaveBeenCalledOnce();
        expect(failed.mock.calls[0][0].detail.error).toBe(denied);
        ctrlC(target);
        await flush();
        expect(copied).toHaveBeenCalledOnce();
        expect(failed).toHaveBeenCalledOnce();
    });

    it('does not copy rows after the grid waiting for them has been removed', async () => {
        const el = await mount({ selection: 'multiple' });
        el.setSelectedIds([1]);
        await tick(20);
        const release = await startDelayedCopy(el);
        el.remove();
        await flush();
        release();
        await flush();
        expect(written).toBeNull();
    });

    it('copies the selection at the shortcut even if selection changes while loading', async () => {
        const el = await mount({ selection: 'multiple' });
        el.setSelectedIds([1]);
        await tick(20);
        const release = await startDelayedCopy(el);
        el.setSelectedIds([2]);
        release();
        await flush();
        expect(written!['text/plain']).toBe('Name\tStatus\tTotal\nAda\tOpen\t1200.5');
    });

    it('with no selection, copies the focused cell alone, as the cell shows it', async () => {
        const el = await mount();
        const target = cell(el, 2, 'status');
        target.focus();
        ctrlC(target);
        await flush();
        expect(written!['text/plain']).toBe('Closed');
    });

    it('quotes a value holding a tab, so the paste keeps its columns', async () => {
        const el = await mount();
        const target = cell(el, 3, 'name');
        target.focus();
        ctrlC(target);
        await flush();
        expect(written!['text/plain']).toBe('"Kat\tJ"');
    });

    it('a hidden column is not copied', async () => {
        const el = await mount({ selection: 'multiple' });
        el.grid.toggleColumn('status');
        el.setSelectedIds([1]);
        await tick(40);
        const target = cell(el, 1, 'name');
        target.focus();
        ctrlC(target);
        await flush();
        expect(written!['text/plain']).toBe('Name\tTotal\nAda\t1200.5');
    });

    it('copyable=false leaves the keystroke to the browser', async () => {
        const el = await mount({ copyable: false });
        const target = cell(el, 2, 'status');
        target.focus();
        ctrlC(target);
        await flush();
        expect(written).toBeNull();
    });
});
