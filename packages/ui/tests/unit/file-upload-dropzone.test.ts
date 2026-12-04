// pdx-file-upload takes a `dropzone` snippet for its drop area's content (#1623).
//
// The snippet replaces what the area shows — icon, label, hint — and nothing else: the area keeps its
// role, its keyboard and its drop handling, so a custom area is as accessible as the default one. It
// draws again with `dragging` true while a file is over the area, and with `disabled`.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/file-upload/pdx-file-upload.pdx';

type Upload = HTMLElement & { dropzone?: (dragging: boolean, disabled: boolean) => Node; disabled?: boolean };

/** A snippet that writes its arguments, so the test reads what the area was drawn with. */
function snippet(dragging: boolean, disabled: boolean): Node {
    const p = document.createElement('p');
    p.className = 'custom';
    p.textContent = `Drop your report${dragging ? ' now' : ''}${disabled ? ' (off)' : ''}`;
    return p;
}

async function mount(withSnippet = true, attrs: Record<string, string> = {}): Promise<Upload> {
    const el = document.createElement('pdx-file-upload') as Upload;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (withSnippet) el.dropzone = snippet;
    document.body.appendChild(el);
    await tick(20);
    return el;
}

const zone = (el: Element) => el.querySelector('[data-part="dropzone"]') as HTMLElement;

beforeEach(cleanup);

describe('the dropzone snippet', () => {
    it('draws the area\'s content instead of the default icon, label and hint', async () => {
        const el = await mount(true, { 'max-size': '1024' });
        const area = zone(el);
        expect(area.querySelector('.custom')?.textContent).toBe('Drop your report');
        expect(area.querySelector('.pdx-file-dropzone-label')).toBeNull();
        expect(area.querySelector('.pdx-file-dropzone-icon')).toBeNull();
        expect(area.querySelector('.pdx-file-dropzone-hint')).toBeNull();
    });

    it('keeps the area a button that opens the file dialog on Enter', async () => {
        const el = await mount();
        const area = zone(el);
        expect(area.getAttribute('role')).toBe('button');
        expect(area.getAttribute('tabindex')).toBe('0');
        const input = el.querySelector('input[type="file"]') as HTMLInputElement;
        const click = vi.spyOn(input, 'click').mockImplementation(() => {});
        area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        expect(click).toHaveBeenCalledTimes(1);
    });

    it('draws again with dragging true while a file is over the area, and false when it leaves', async () => {
        const el = await mount();
        const area = zone(el);
        area.dispatchEvent(new Event('dragover', { bubbles: true, cancelable: true }));
        await tick();
        expect(area.querySelector('.custom')?.textContent).toBe('Drop your report now');
        area.dispatchEvent(new Event('dragleave', { bubbles: true }));
        await tick();
        expect(area.querySelector('.custom')?.textContent).toBe('Drop your report');
    });

    it('draws with disabled, and draws again when it changes', async () => {
        const el = await mount(true, { disabled: '' });
        expect(zone(el).querySelector('.custom')?.textContent).toBe('Drop your report (off)');
        el.removeAttribute('disabled');
        await tick();
        expect(zone(el).querySelector('.custom')?.textContent).toBe('Drop your report');
    });

    it('control: with no snippet the area shows the default label', async () => {
        const el = await mount(false);
        expect(zone(el).querySelector('.pdx-file-dropzone-label')?.textContent).toBe('Drop files here or click to browse');
        expect(zone(el).querySelector('.custom')).toBeNull();
    });
});
