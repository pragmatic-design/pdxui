// useClipboard().copy(text, html) writes both flavours in one item (#1671): a spreadsheet or a mail
// editor pastes the HTML, a plain field the text. Without ClipboardItem, the text alone.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { useClipboard } from '../src/component/clipboard';

class FakeClipboardItem {
    constructor(public items: Record<string, Blob>) {}
}

function stubClipboard() {
    const calls = { write: [] as Record<string, string>[], writeText: [] as string[] };
    Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
            write: vi.fn(async (items: FakeClipboardItem[]) => {
                const out: Record<string, string> = {};
                for (const [type, blob] of Object.entries(items[0].items)) out[type] = await blob.text();
                calls.write.push(out);
            }),
            writeText: vi.fn(async (text: string) => { calls.writeText.push(text); }),
        },
    });
    return calls;
}

afterEach(() => { delete (globalThis as Record<string, unknown>).ClipboardItem; });

describe('useClipboard copy with html (#1671)', () => {
    it('writes text/plain and text/html in one item', async () => {
        (globalThis as Record<string, unknown>).ClipboardItem = FakeClipboardItem;
        const calls = stubClipboard();
        await useClipboard().copy('a\tb', '<table><tr><td>a</td><td>b</td></tr></table>');
        expect(calls.write).toEqual([{ 'text/plain': 'a\tb', 'text/html': '<table><tr><td>a</td><td>b</td></tr></table>' }]);
        expect(calls.writeText).toEqual([]);
    });

    it('falls back to the text where the browser has no ClipboardItem', async () => {
        const calls = stubClipboard();
        await useClipboard().copy('a\tb', '<table></table>');
        expect(calls.writeText).toEqual(['a\tb']);
        expect(calls.write).toEqual([]);
    });

    it('without html, writes the text as before', async () => {
        (globalThis as Record<string, unknown>).ClipboardItem = FakeClipboardItem;
        const calls = stubClipboard();
        await useClipboard().copy('plain');
        expect(calls.writeText).toEqual(['plain']);
    });
});
