import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/file-preview/pdx-file-preview.pdx';
import type { FileEntry, FileProvider } from '../../src/shared/file-provider';
import { createMemoryFileProvider } from '../../src/shared/memory-file-provider';

type Pane = HTMLElement & { file: File | null; entry: FileEntry; provider: FileProvider };
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('uses an object URL for a local video larger than the transport limit', async () => {
    const pane = document.createElement('pdx-file-preview') as Pane;
    const file = new File(['video'], 'session.mp4', { type: 'video/mp4' });
    Object.defineProperty(file, 'size', { value: 50 * 1024 * 1024 });
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:local');
    pane.file = file;
    document.body.appendChild(pane);
    await tick();
    expect(create).toHaveBeenCalledWith(file);
    expect(pane.querySelector('video')?.getAttribute('src')).toBe('blob:local');
});

it('switches local files by identity even when their name, date and length match', async () => {
    const pane = document.createElement('pdx-file-preview') as Pane;
    const make = (text: string) => new File([text], 'notes.txt', { type: 'text/plain', lastModified: 1 });
    pane.file = make('First');
    document.body.appendChild(pane);
    await tick();
    expect(pane.querySelector('pre')?.textContent).toBe('First');
    pane.file = make('Final');
    await tick();
    expect(pane.querySelector('pre')?.textContent).toBe('Final');
    pane.file = null;
    await tick();
    expect(pane.querySelector('pre')).toBeNull();
});

it('recovers from a transport failure in place and never retries after permission is revoked', async () => {
    const pane = document.createElement('pdx-file-preview') as Pane;
    const provider = createMemoryFileProvider({ entries: [{ path: '/draft.txt', content: 'draft', mime: 'text/plain' }] });
    const read = vi.spyOn(provider, 'download').mockRejectedValueOnce(new Error('offline'));
    pane.provider = provider;
    pane.entry = await provider.stat('/draft.txt');
    const onError = vi.fn();
    pane.addEventListener('pdx-preview-error', onError);
    document.body.appendChild(pane);
    await tick();
    const button = () => pane.querySelector('button')!;
    button().click();
    await tick();
    expect(onError).toHaveBeenCalledOnce();
    expect(pane.querySelector('[role=status]')).toBeTruthy();
    button().click();
    await tick();
    expect(pane.querySelector('pre')?.textContent).toBe('draft');
    pane.entry = { ...pane.entry, permissions: { read: false, write: false, delete: false } };
    await tick();
    expect(button()).toBeNull();
    expect(pane.querySelector('pre')).toBeNull();
    expect(read).toHaveBeenCalledTimes(2);
});

it.each([
    ['data.json', 'application/json'], ['table.csv', 'text/csv; charset=utf-8'],
    ['notes.md', ''], ['main.ts', 'application/octet-stream'], ['feed.xml', 'application/xml'],
    ['config.yml', 'application/yaml'], ['theme.css', 'text/css'], ['app.js', 'text/javascript'],
])('shows %s as literal text with no active elements', async (name, type) => {
    const pane = document.createElement('pdx-file-preview') as Pane;
    pane.file = new File(['<b>literal</b>'], name, { type });
    document.body.appendChild(pane);
    await tick();
    expect(pane.querySelector('pre')?.textContent).toBe('<b>literal</b>');
    expect(pane.querySelector('b')).toBeNull();
});

it('limits lines, rejects binary content and respects a conflicting MIME type', async () => {
    const pane = document.createElement('pdx-file-preview') as Pane;
    const reasons: string[] = [];
    pane.addEventListener('pdx-preview-error', e => reasons.push((e as CustomEvent).detail.reason));
    document.body.appendChild(pane);
    for (const data of ['\n'.repeat(2048), 'a\0b', 'x'.repeat(65537)]) {
        pane.file = new File([data], 'notes.csv', { type: 'text/csv' });
        await tick();
        expect(pane.querySelector('pre')).toBeNull();
    }
    expect(reasons).toEqual(['limit', 'format', 'limit']);
    pane.file = new File(['x'], 'notes.csv', { type: 'application/zip' });
    await tick();
    expect(pane.querySelector('pre')).toBeNull();
});

it('reads remote code only on request, checking the byte limit again after download', async () => {
    const pane = document.createElement('pdx-file-preview') as Pane;
    const provider = createMemoryFileProvider({ entries: [{ path: '/draft.json', content: '{}', mime: 'application/json' }] });
    const read = vi.spyOn(provider, 'download').mockResolvedValueOnce(new Blob(['x'.repeat(65537)]));
    pane.provider = provider;
    pane.entry = await provider.stat('/draft.json');
    document.body.appendChild(pane);
    await tick();
    expect(read).not.toHaveBeenCalled();
    pane.querySelector('button')!.click();
    await tick();
    expect(read).toHaveBeenCalledWith('/draft.json', expect.objectContaining({ maxBytes: 65536 }));
    expect(pane.querySelector('pre')).toBeNull();
    expect(pane.querySelector('[role=status]')).toBeTruthy();
});
