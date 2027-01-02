// Ctrl+C on pdx-data-grid writes two forms of the same rows, tab-separated text and an
// HTML table. The formula guard must be the same in both, and a negative number is not a formula.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/data-grid/pdx-data-grid.pdx';

type Grid = HTMLElement & Record<string, any>;

const ROWS = [
    { id: 1, note: '=1+1', balance: -5 },
    { id: 2, note: 'plain', balance: 20 },
];
const COLS = [
    { field: 'note', header: 'Note' },
    { field: 'balance', header: 'Balance', type: 'number' },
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

async function copyBothRows(): Promise<Record<string, string>> {
    const el = document.createElement('pdx-data-grid') as Grid;
    el.columns = COLS;
    el.data = ROWS;
    el.selection = 'multiple';
    document.body.appendChild(el);
    await tick(40);
    await tick(20);
    el.setSelectedIds([1, 2]);
    await tick(20);
    const target = el.querySelector('.pdx-dg-row[data-row-id="1"] [data-field="note"]') as HTMLElement;
    target.focus();
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', ctrlKey: true, bubbles: true }));
    await vi.waitFor(() => expect(written).not.toBeNull());
    return written!;
}

describe('the two forms of a copied grid', () => {
    it('control: the text form guards the formula', async () => {
        const w = await copyBothRows();
        expect(w['text/plain'].split('\n')[1].split('\t')[0]).toBe(`'=1+1`);
    });

    it('text form: a negative number is pasted as the number', async () => {
        const w = await copyBothRows();
        expect(w['text/plain'].split('\n')[1].split('\t')[1]).toBe('-5');
    });

    it('html form: the formula is not a live cell', async () => {
        const w = await copyBothRows();
        expect(w['text/html']).toContain('<td>20</td>');
        expect(w['text/html']).not.toContain('<td>=1+1</td>');
    });
});
