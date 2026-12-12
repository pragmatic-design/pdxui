// pdx-file-upload's `edit` (#1861) loads pdx-dialog and pdx-image-editor only when an image is to be
// edited. A file of its own: the registry is shared by the tests of a file, and the other edit tests
// load both.
import { it, expect, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/file-upload/pdx-file-upload.pdx';

type Upload = HTMLElement & { value: File[]; addFiles(files: File[]): void };

afterEach(cleanup);

it('does not import the editor until an image is edited', async () => {
    const el = document.createElement('pdx-file-upload') as Upload;
    el.setAttribute('edit', '');
    el.setAttribute('multiple', '');
    document.body.appendChild(el);
    await tick(20);
    el.addFiles([new File(['t'], 'notes.txt', { type: 'text/plain' })]);
    await tick(20);
    expect(el.value.map((f) => f.name)).toEqual(['notes.txt']);
    expect(customElements.get('pdx-image-editor')).toBeUndefined();
    expect(customElements.get('pdx-dialog')).toBeUndefined();

    el.addFiles([new File(['p'], 'photo.jpg', { type: 'image/jpeg' })]);
    await vi.waitFor(() => expect(customElements.get('pdx-image-editor')).toBeDefined(), { timeout: 4000 });
    expect(customElements.get('pdx-dialog')).toBeDefined();
    expect(el.value.map((f) => f.name)).toEqual(['notes.txt']);
});
