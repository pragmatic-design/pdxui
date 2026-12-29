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

it('cut clears only after its own successful write, even on a repeated value', async () => {
    stubClipboard();
    const onClear = vi.fn(), onError = vi.fn();
    const clipboard = useClipboard({ onError });
    await clipboard.copy('keep this');
    vi.mocked(navigator.clipboard.writeText).mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'));
    await clipboard.cut('keep this', onClear);
    expect.soft(onClear).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledOnce();
    await clipboard.cut('keep this', onClear);
    expect(onClear).toHaveBeenCalledOnce();
});

it('reports missing clipboard access for copy, cut and paste without losing data', async () => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
    const onError = vi.fn(), clear = vi.fn();
    const clipboard = useClipboard({ onError });
    expect.soft(clipboard.isSupported).toBe(false);
    await clipboard.copy('a');
    await clipboard.cut('a', clear);
    expect(await clipboard.paste()).toBe('');
    expect.soft(clear).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(3);
});

it('paste reports read denial separately from a successful write', async () => {
    stubClipboard();
    const failure = new DOMException('Denied', 'NotAllowedError');
    const onError = vi.fn(), onPaste = vi.fn();
    Object.assign(navigator.clipboard, { readText: vi.fn().mockRejectedValueOnce(failure).mockResolvedValue('new') });
    const clipboard = useClipboard({ onError, onPaste });
    await clipboard.copy('old');
    expect(await clipboard.paste()).toBe('');
    expect(onError).toHaveBeenCalledWith(failure);
    expect(onPaste).not.toHaveBeenCalled();
    expect(await clipboard.paste()).toBe('new');
    expect(onPaste).toHaveBeenCalledWith('new');
});

it('pending stays set while another clipboard request is in flight', async () => {
    stubClipboard();
    let finish!: () => void;
    vi.mocked(navigator.clipboard.writeText).mockReturnValueOnce(new Promise<void>(resolve => { finish = resolve; }));
    const clipboard = useClipboard();
    const first = clipboard.copy('one');
    await clipboard.copy('two');
    expect.soft(clipboard.isPending()).toBe(true);
    finish();
    await first;
    expect(clipboard.isPending()).toBe(false);
});
