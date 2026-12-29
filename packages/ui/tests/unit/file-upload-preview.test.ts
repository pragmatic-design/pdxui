import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/file-upload/pdx-file-upload.pdx';

type Zone = HTMLElement & { value: File[]; showPreview: boolean };
const buttons = (el: Zone) => el.querySelectorAll<HTMLButtonElement>('[data-part="previewToggle"]');
const panel = (el: Zone) => el.querySelector('[data-part="preview"]');

async function zone(...files: File[]) {
    const el = document.createElement('pdx-file-upload') as Zone;
    el.value = files;
    document.body.appendChild(el);
    await tick();
    expect(buttons(el)).toHaveLength(0);
    el.showPreview = true;
    await tick();
    expect(buttons(el)).toHaveLength(files.length);
    return el;
}
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

it('opens one local file at a time without uploading, reuses image URLs and follows the exact row', async () => {
    const image = new File(['picture'], 'cover.png', { type: 'image/png' });
    const note = new File(['<b>draft</b>'], 'plan.txt', { type: 'text/plain' });
    const read = vi.spyOn(note, 'text');
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:local-image');
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    const el = await zone(image, note, note);
    const upload = vi.fn();
    el.addEventListener('pdx-upload', upload);
    expect(read).not.toHaveBeenCalled();
    expect(panel(el)).toBeNull();
    buttons(el)[0].click();
    await vi.waitFor(() => expect(panel(el)?.querySelector('img')?.getAttribute('src')).toBe('blob:local-image'));
    expect(create).toHaveBeenCalledTimes(1);
    buttons(el)[2].click();
    await vi.waitFor(() => expect(panel(el)?.querySelector('pre')?.textContent).toBe('<b>draft</b>'));
    expect(panel(el)?.querySelector('b')).toBeNull();
    expect(el.querySelectorAll('[data-part="preview"]')).toHaveLength(1);
    expect(buttons(el)[1].getAttribute('aria-expanded')).toBe('false');
    expect(buttons(el)[2].getAttribute('aria-expanded')).toBe('true');
    expect(revoke).not.toHaveBeenCalled();
    el.value = [image, note];
    await tick();
    expect(panel(el)).toBeNull();
    expect(upload).not.toHaveBeenCalled();
    el.remove();
    expect(revoke).toHaveBeenCalledWith('blob:local-image');
});

it('enforces text limits before reading and drops an outdated read on collapse', async () => {
    const big = new File(['a'.repeat(65537)], 'large.txt', { type: 'text/plain' });
    const slow = new File(['draft'], 'draft.txt', { type: 'text/plain' });
    const read = vi.spyOn(big, 'text');
    let done!: (s: string) => void;
    const pending = vi.spyOn(slow, 'text').mockReturnValue(new Promise(resolve => { done = resolve; }));
    const el = await zone(big, slow);
    buttons(el)[0].click();
    await vi.waitFor(() => expect(panel(el)?.querySelector('[data-part="previewError"]')).toBeTruthy());
    expect(read).not.toHaveBeenCalled();
    buttons(el)[1].click();
    await vi.waitFor(() => expect(pending).toHaveBeenCalledOnce());
    buttons(el)[1].click();
    done('late text');
    await tick();
    expect(el.textContent).not.toContain('late text');
    expect(panel(el)).toBeNull();
});
