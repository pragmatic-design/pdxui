// pdx-rich-text asks for a link and an image in popovers anchored to the selection (#1697). They were
// window.prompt: unstyled, untranslatable chrome, no validation, no way to edit a link, and blocked in
// some embedded browsers.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { EditorView } from '../../src/rich-text/view/view';
import { StarterKit } from '../../src/rich-text/extensions/starter-kit';
import { createNode, createText } from '../../src/rich-text/model/node';
import { createMark } from '../../src/rich-text/model/mark';
import { createSelection, selFrom, selTo } from '../../src/rich-text/model/selection';
import { toHTML, fromHTML } from '../../src/rich-text/format/html';
import { renderToolbar, parseToolbarConfig } from '../../src/rich-text/toolbar/toolbar';
import { openImagePopover } from '../../src/rich-text/view/image-popover';
import type { DocNode } from '../../src/rich-text/model/types';

function mount(doc: DocNode, anchor: number, head = anchor): { view: EditorView; bar: HTMLElement } {
    const element = document.createElement('div');
    document.body.appendChild(element);
    const view = new EditorView({ element, doc, extensions: [StarterKit], selection: createSelection(anchor, head) });
    const bar = document.createElement('div');
    document.body.appendChild(bar);
    renderToolbar(parseToolbarConfig('bold link image'), view, bar);
    view.focus();
    return { view, bar };
}
const para = (...content: DocNode[]): DocNode => createNode('paragraph', {}, content);
const docOf = (...blocks: DocNode[]): DocNode => createNode('doc', {}, blocks);
const helloWorld = (): DocNode => docOf(para(createText('Hello world')));
// «Hello » then «world» linked to a.example.
const linked = (): DocNode => docOf(para(createText('Hello '),
    createText('world', [createMark('link', { href: 'https://a.example/', title: '', target: '' })])));

const ctrlK = (view: EditorView): void => {
    view.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true }));
};
/** The open popover's form, once it is there: the popovers are loaded on their first opening. */
const form = (kind: 'link' | 'image'): Promise<HTMLFormElement> => vi.waitFor(() => {
    const f = document.querySelector<HTMLFormElement>(`.pdx-rt-${kind}-form`);
    if (!f || !f.isConnected) throw new Error(`the ${kind} popover is not open`);
    return f;
});
const field = (f: HTMLElement, name: string): HTMLInputElement => f.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
const type = (input: HTMLInputElement, value: string): void => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
};
const submit = (f: HTMLFormElement): void => {
    f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
};
const linksIn = (view: EditorView) => view.state.doc.content[0].content
    .filter((n) => n.marks.some((m) => m.type === 'link'))
    .map((n) => ({ text: n.text, attrs: n.marks.find((m) => m.type === 'link')!.attrs }));
const closed = (kind: 'link' | 'image'): Promise<void> => vi.waitFor(() => {
    if (document.querySelector(`.pdx-rt-${kind}-form`)) throw new Error(`the ${kind} popover is still open`);
});

afterEach(() => {
    document.body.innerHTML = '';
});

describe('pdx-rich-text — the link popover', () => {
    it('Ctrl+K on a selection opens it: a named dialog, the URL field focused, the text pre-filled', async () => {
        const { view } = mount(helloWorld(), 7, 12);
        ctrlK(view);
        const f = await form('link');
        const dialog = f.closest('[role="dialog"]')!;
        // Named after its title, which pdx-popover points aria-labelledby at.
        await vi.waitFor(() => expect(document.getElementById(dialog.getAttribute('aria-labelledby') ?? '')?.textContent).toBe('Link'));
        await vi.waitFor(() => expect(document.activeElement).toBe(field(f, 'href')));
        expect(field(f, 'text').value).toBe('world');
        expect(f.querySelector('.pdx-rt-link-remove'), 'a new link has nothing to remove').toBeNull();
    });

    it('Apply writes the link on the selection, with a safe href, and gives the focus back', async () => {
        const { view } = mount(helloWorld(), 7, 12);
        ctrlK(view);
        const f = await form('link');
        type(field(f, 'href'), 'https://example.com/docs');
        submit(f);
        await closed('link');
        expect(linksIn(view)).toEqual([{ text: 'world', attrs: expect.objectContaining({ href: 'https://example.com/docs', target: '' }) }]);
        expect(document.activeElement).toBe(view.contentDOM);
    });

    it('javascript: is refused: the field says why, nothing is written, the popover stays', async () => {
        const { view } = mount(helloWorld(), 7, 12);
        ctrlK(view);
        const f = await form('link');
        type(field(f, 'href'), 'javascript:alert(1)');
        submit(f);
        expect(field(f, 'href').getAttribute('aria-invalid')).toBe('true');
        const error = document.getElementById(field(f, 'href').getAttribute('aria-describedby')!);
        expect(error?.textContent).toBe('Enter a valid address');
        expect(linksIn(view)).toEqual([]);
        expect(f.isConnected).toBe(true);
    });

    it('in an existing link it opens pre-filled, and Apply changes that link, not a new range', async () => {
        const { view } = mount(linked(), 9); // the caret inside «world»
        ctrlK(view);
        const f = await form('link');
        expect(field(f, 'href').value).toBe('https://a.example/');
        expect(field(f, 'text').value).toBe('world');
        type(field(f, 'href'), 'https://b.example/');
        submit(f);
        await closed('link');
        expect(linksIn(view)).toEqual([{ text: 'world', attrs: expect.objectContaining({ href: 'https://b.example/' }) }]);
    });

    it('Remove takes the link off the whole of it', async () => {
        const { view } = mount(linked(), 9);
        ctrlK(view);
        const f = await form('link');
        f.querySelector<HTMLButtonElement>('.pdx-rt-link-remove')!.click();
        await closed('link');
        expect(linksIn(view)).toEqual([]);
        expect(view.state.doc.content[0].content.map((n) => n.text).join('')).toBe('Hello world');
    });

    it('Escape cancels: nothing written, the focus back in the editor at the same selection', async () => {
        const { view } = mount(helloWorld(), 7, 12);
        ctrlK(view);
        const f = await form('link');
        type(field(f, 'href'), 'https://example.com/');
        field(f, 'href').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await closed('link');
        expect(linksIn(view)).toEqual([]);
        expect(document.activeElement).toBe(view.contentDOM);
        expect([selFrom(view.state.selection), selTo(view.state.selection)]).toEqual([7, 12]);
    });

    it('the text field replaces the linked text; open in a new tab writes target and rel', async () => {
        const { view } = mount(helloWorld(), 7, 12);
        ctrlK(view);
        const f = await form('link');
        type(field(f, 'href'), 'https://example.com/');
        type(field(f, 'text'), 'the site');
        field(f, 'newTab').checked = true;
        submit(f);
        await closed('link');
        expect(linksIn(view)).toEqual([{ text: 'the site', attrs: expect.objectContaining({ target: '_blank' }) }]);
        expect(toHTML(view.state.doc.content)).toContain('<a href="https://example.com/" target="_blank" rel="noopener noreferrer">the site</a>');
    });

    it('at a caret it inserts the text as a link; with no text, the address is the text', async () => {
        const { view } = mount(helloWorld(), 6); // after «Hello»
        ctrlK(view);
        const f = await form('link');
        type(field(f, 'href'), 'https://example.com/');
        submit(f);
        await closed('link');
        expect(linksIn(view)).toEqual([{ text: 'https://example.com/', attrs: expect.objectContaining({ href: 'https://example.com/' }) }]);
    });

    it('the toolbar\'s link button opens the same popover', async () => {
        const { bar } = mount(helloWorld(), 7, 12);
        bar.querySelector<HTMLButtonElement>('[data-panel="link"]')!.click();
        const f = await form('link');
        expect(field(f, 'text').value).toBe('world');
    });
});

describe('pdx-rich-text — the image popover', () => {
    const openImage = async (): Promise<{ view: EditorView; f: HTMLFormElement }> => {
        const { view, bar } = mount(helloWorld(), 3);
        bar.querySelector<HTMLButtonElement>('[data-panel="image"]')!.click();
        return { view, f: await form('image') };
    };
    const images = (view: EditorView) => view.state.doc.content.filter((n) => n.type === 'image').map((n) => n.attrs);

    it('an empty alt is refused unless the image is marked decorative', async () => {
        const { view, f } = await openImage();
        type(field(f, 'src'), 'https://example.com/cat.png');
        submit(f);
        expect(field(f, 'alt').getAttribute('aria-invalid')).toBe('true');
        expect(images(view)).toEqual([]);

        field(f, 'decorative').checked = true;
        field(f, 'decorative').dispatchEvent(new Event('change', { bubbles: true }));
        submit(f);
        await closed('image');
        expect(images(view)).toEqual([expect.objectContaining({ src: 'https://example.com/cat.png', alt: '' })]);
        expect(toHTML(view.state.doc.content)).toContain('<img src="https://example.com/cat.png" alt="" />');
    });

    it('the URL, the alt text and a width are written; a script URL is refused', async () => {
        const { view, f } = await openImage();
        type(field(f, 'src'), 'javascript:alert(1)');
        type(field(f, 'alt'), 'A cat');
        submit(f);
        expect(field(f, 'src').getAttribute('aria-invalid')).toBe('true');
        expect(images(view)).toEqual([]);

        type(field(f, 'src'), 'https://example.com/cat.png');
        type(field(f, 'width'), '320');
        submit(f);
        await closed('image');
        expect(images(view)).toEqual([expect.objectContaining({ src: 'https://example.com/cat.png', alt: 'A cat', width: 320 })]);
    });

    it('with no other source there is no tab list; a source given to it is a second tab', async () => {
        const { f } = await openImage();
        expect(f.closest('[role="dialog"]')!.querySelector('[role="tablist"]')).toBeNull();
        f.querySelector<HTMLButtonElement>('.pdx-rt-popover-cancel')?.click();

        const element = document.createElement('div');
        document.body.appendChild(element);
        const view = new EditorView({ element, doc: helloWorld(), extensions: [StarterKit], selection: createSelection(3) });
        const render = vi.fn((panel: HTMLElement, insert: (attrs: { src: string; alt: string }) => void) => {
            const pick = document.createElement('button');
            pick.type = 'button';
            pick.className = 'pick';
            pick.addEventListener('click', () => insert({ src: 'https://files.example/dog.png', alt: 'A dog' }));
            panel.appendChild(pick);
        });
        openImagePopover(view, { sources: [{ label: () => 'Library', render }] });
        const tabs = await vi.waitFor(() => {
            const list = document.querySelector('.pdx-rt-image-popover [role="tablist"]');
            if (!list) throw new Error('no tab list');
            return Array.from(list.querySelectorAll('[role="tab"]'));
        });
        expect(tabs.map((t) => t.textContent)).toEqual(['From URL', 'Library']);
        (tabs[1] as HTMLElement).click();
        expect(render).toHaveBeenCalledOnce();
        document.querySelector<HTMLButtonElement>('.pick')!.click();
        await closed('image');
        expect(view.state.doc.content.some((n) => n.type === 'image' && n.attrs.src === 'https://files.example/dog.png')).toBe(true);
    });
});

describe('pdx-rich-text — what the popovers write survives a reload of the value', () => {
    const roundTrip = (html: string): string => toHTML(fromHTML(html).content);

    it('a link that opens in a new tab keeps it, with rel; any other target is dropped', () => {
        expect(roundTrip('<p><a href="https://example.com/" target="_blank">site</a></p>'))
            .toContain('<a href="https://example.com/" target="_blank" rel="noopener noreferrer">site</a>');
        expect(roundTrip('<p><a href="https://example.com/" target="other">site</a></p>'))
            .toContain('<a href="https://example.com/">site</a>');
    });

    it('a decorative image keeps alt=""; an image with no alt gets none', () => {
        expect(roundTrip('<img src="https://example.com/a.png" alt="">')).toContain('<img src="https://example.com/a.png" alt="" />');
        expect(roundTrip('<img src="https://example.com/a.png">')).toContain('<img src="https://example.com/a.png" />');
    });
});

describe('pdx-rich-text — no browser prompt is left', () => {
    it('nothing under rich-text calls window.prompt', () => {
        const root = join(__dirname, '../../src/rich-text');
        const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
            const path = join(dir, name);
            return statSync(path).isDirectory() ? files(path) : [path];
        });
        const callers = files(root).filter((f) => /\bprompt\s*(\?\.)?\s*\(/.test(readFileSync(f, 'utf8')));
        expect(callers).toEqual([]);
    });
});
