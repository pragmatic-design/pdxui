// pdx-file-upload takes files pasted from the clipboard (#1704): a paste with files in it goes the way
// a drop goes — accept, size and count limits, pdx-select — and an image pasted with no name of its
// own gets one.

import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/file-upload/pdx-file-upload.pdx';

type Upload = HTMLElement & { addFiles(files: File[]): void };

interface Events { selected: string[][]; errors: string[] }

async function mount(attrs: Record<string, string> = {}): Promise<{ el: Upload; events: Events }> {
    const el = document.createElement('pdx-file-upload') as Upload;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    const events: Events = { selected: [], errors: [] };
    el.addEventListener('pdx-select', (e) => {
        events.selected.push(((e as CustomEvent).detail as { files: File[] }).files.map(f => f.name));
    });
    el.addEventListener('pdx-error', (e) => {
        const d = (e as CustomEvent).detail as { file: File; error: string };
        events.errors.push(`${d.file.name}: ${d.error}`);
    });
    document.body.appendChild(el);
    await tick(20);
    return { el, events };
}

/** A paste on `target` carrying these files, as the browser dispatches it: it bubbles. */
function paste(target: Element, files: File[]): Event {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { files, types: files.length ? ['Files'] : ['text/plain'] } });
    target.dispatchEvent(event);
    return event;
}

const file = (name: string, type = 'text/plain') => new File(['abcd'], name, { type });
const dropzone = (el: Element) => el.querySelector('.pdx-file-dropzone') as HTMLElement;
const names = (el: Element) => [...el.querySelectorAll('.pdx-file-item .pdx-file-name')].map(n => n.textContent);

beforeEach(cleanup);

describe('pasting files', () => {
    it('a paste with two files on the drop zone emits pdx-select with both', async () => {
        const { el, events } = await mount({ multiple: '' });
        const event = paste(dropzone(el), [file('a.txt'), file('b.txt')]);
        await tick();
        expect(events.selected).toEqual([['a.txt', 'b.txt']]);
        expect(names(el)).toEqual(['a.txt', 'b.txt']);
        // The files are the upload's: the page does not paste them anywhere else.
        expect(event.defaultPrevented).toBe(true);
    });

    it('respects accept, as a drop does', async () => {
        const { el, events } = await mount({ multiple: '', accept: 'image/*' });
        paste(dropzone(el), [file('shot.png', 'image/png'), file('notes.txt')]);
        await tick();
        expect(events.selected).toEqual([['shot.png']]);
        expect(events.errors).toEqual(['notes.txt: File type not accepted']);
    });

    it('a paste anywhere in the component counts: a file row has the focus', async () => {
        const { el, events } = await mount({ multiple: '' });
        el.addFiles([file('first.txt')]);
        await tick();
        paste(el.querySelector('.pdx-file-item')!, [file('second.txt')]);
        await tick();
        expect(events.selected).toEqual([['first.txt'], ['second.txt']]);
    });

    it('names an image pasted with no name pasted-<date>-<time>.<ext>', async () => {
        const { el } = await mount();
        paste(dropzone(el), [new File(['png'], '', { type: 'image/png' })]);
        await tick();
        expect(names(el)[0]).toMatch(/^pasted-\d{8}-\d{6}\.png$/);
    });

    it('names a screenshot the browser called image.png the same way, so two pastes do not share a name', async () => {
        const { el } = await mount({ multiple: '' });
        paste(dropzone(el), [new File(['png'], 'image.png', { type: 'image/png' })]);
        await tick();
        expect(names(el)[0]).toMatch(/^pasted-\d{8}-\d{6}\.png$/);
    });

    it('control — a pasted file with a name of its own keeps it', async () => {
        const { el } = await mount();
        paste(dropzone(el), [new File(['png'], 'diagram.png', { type: 'image/png' })]);
        await tick();
        expect(names(el)).toEqual(['diagram.png']);
    });

    it('a paste with no file in it is left to the page', async () => {
        const { el, events } = await mount();
        const event = paste(dropzone(el), []);
        await tick();
        expect(events.selected).toEqual([]);
        expect(event.defaultPrevented).toBe(false);
    });

    it('pasteable="false" ignores pastes', async () => {
        const { el, events } = await mount({ pasteable: 'false' });
        const event = paste(dropzone(el), [file('a.txt')]);
        await tick();
        expect(events.selected).toEqual([]);
        expect(event.defaultPrevented).toBe(false);
    });

    it('disabled ignores pastes', async () => {
        const { el, events } = await mount({ disabled: '' });
        paste(dropzone(el), [file('a.txt')]);
        await tick();
        expect(events.selected).toEqual([]);
    });
});
