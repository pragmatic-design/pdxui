import { afterEach, expect, it, vi } from 'vitest';
import { copyToClipboard } from '../../src/chart/core/export';

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

function fixture(supported = true) {
    const canvas = document.createElement('canvas');
    const write = vi.fn(async ([item]: { data: Record<string, Promise<Blob>> }[]) => {
        await item!.data['image/png'];
    });
    vi.stubGlobal('navigator', { clipboard: { write } });
    vi.stubGlobal('ClipboardItem', class {
        constructor(public data: Record<string, Promise<Blob>>) {}
        static supports(type: string) { return supported && type === 'image/png'; }
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
        Object.assign(Object.create(null), { fillRect: vi.fn(), drawImage: vi.fn() }),
    );
    const encode = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(cb => { if (!supported) cb(null); });
    return { canvas, write, encode };
}

it('starts the clipboard write in the original gesture even with asynchronous PNG encoding', async () => {
    const { canvas, write, encode } = fixture();
    const copied = copyToClipboard({ canvas });
    expect(write).toHaveBeenCalledOnce();
    encode.mock.calls[0]![0](new Blob(['png'], { type: 'image/png' }));
    expect(await copied).toBe(true);
});

it('does no encoding for unsupported formats or a cancelled request', async () => {
    const { canvas, write, encode } = fixture(false);
    expect(await copyToClipboard({ canvas })).toBe(false);
    expect(encode).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
    const available = fixture();
    expect(await copyToClipboard({ canvas }, AbortSignal.abort())).toBe(false);
    expect(available.write).not.toHaveBeenCalled();
});

it('rejects the pending data on cancellation or encoding failure and handles denial', async () => {
    const { canvas, write, encode } = fixture();
    const controller = new AbortController();
    const copied = copyToClipboard({ canvas }, controller.signal);
    controller.abort();
    encode.mock.calls[0]![0](new Blob());
    expect(await copied).toBe(false);
    const failed = copyToClipboard({ canvas });
    encode.mock.calls[1]![0](null);
    expect(await failed).toBe(false);
    write.mockRejectedValueOnce(new Error('Permission denied'));
    const denied = copyToClipboard({ canvas });
    encode.mock.calls[2]![0](null);
    expect(await denied).toBe(false);
});
