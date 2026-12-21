// pdx-rich-text embeds a video from an allow-list of providers (#1872). The node holds the provider and
// the video's id; the view builds the iframe from the allow-list; the value carries a plain link marked
// `data-pdx-embed`, never an iframe, and an iframe in a value never becomes an embed.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { parseEmbedUrl } from '../../src/rich-text/extensions/embed-url';
import { insertEmbedBlock } from '../../src/rich-text/commands/embed';
import type { EditorHandle } from '../../src/rich-text/view/editor-popover';
import { EditorView } from '../../src/rich-text/view/view';
import { StarterKit } from '../../src/rich-text/extensions/starter-kit';
import { createNode, createText } from '../../src/rich-text/model/node';
import { createSelection } from '../../src/rich-text/model/selection';
import { toHTML, fromHTML } from '../../src/rich-text/format/html';
import { toMarkdown } from '../../src/rich-text/format/markdown';
import { fromMarkdown } from '../../src/rich-text/format/markdown-parse';
import { parseClipboardHTML } from '../../src/rich-text/view/clipboard';
import { defaultSchema } from '../../src/rich-text/model/schema';
import { renderToolbar, parseToolbarConfig } from '../../src/rich-text/toolbar/toolbar';
import { TOOLBAR_PRESETS } from '../../src/rich-text/toolbar/toolbar-items';
import type { DocNode } from '../../src/rich-text/model/types';

const ID = 'dQw4w9WgXcQ';
const para = (...content: DocNode[]): DocNode => createNode('paragraph', {}, content);
const docOf = (...blocks: DocNode[]): DocNode => createNode('doc', {}, blocks);
const embed = (provider: string, id: string): DocNode => createNode('embed', { provider, id });
const types = (doc: DocNode): string[] => doc.content.map((n) => n.type);

afterEach(() => {
    document.body.innerHTML = '';
});

describe('the allow-list of video providers', () => {
    it.each([
        [`https://www.youtube.com/watch?v=${ID}`, 'youtube', ID],
        [`https://youtube.com/watch?v=${ID}&t=42s`, 'youtube', ID],
        [`https://m.youtube.com/watch?v=${ID}`, 'youtube', ID],
        [`https://youtu.be/${ID}?si=share`, 'youtube', ID],
        [`https://www.youtube.com/shorts/${ID}`, 'youtube', ID],
        [`https://www.youtube.com/embed/${ID}`, 'youtube', ID],
        [`https://www.youtube-nocookie.com/embed/${ID}`, 'youtube', ID],
        [`  https://www.youtube.com/watch?v=${ID}  `, 'youtube', ID],
        ['https://vimeo.com/76979871', 'vimeo', '76979871'],
        ['https://www.vimeo.com/76979871', 'vimeo', '76979871'],
        ['https://player.vimeo.com/video/76979871', 'vimeo', '76979871'],
    ])('%s is %s %s', (url, provider, id) => {
        expect(parseEmbedUrl(url)).toEqual({ provider, id });
    });

    it.each([
        `https://evil.example/watch?v=${ID}`,
        `https://youtube.com.evil.example/watch?v=${ID}`,
        `https://evilyoutube.com/watch?v=${ID}`,
        `javascript:alert(1)//www.youtube.com/watch?v=${ID}`,
        `ftp://www.youtube.com/watch?v=${ID}`,
        'https://www.youtube.com/watch?v=short',
        `https://www.youtube.com/watch?v=${ID}x`,
        `https://youtu.be/${ID}/extra`,
        'https://www.youtube.com/watch',
        'https://vimeo.com/abc',
        'https://vimeo.com/channels/staffpicks',
        'not a url',
        '',
    ])('%s is refused', (url) => {
        expect(parseEmbedUrl(url)).toBeNull();
    });
});

describe('an embed in the value', () => {
    const link = `https://www.youtube.com/watch?v=${ID}`;
    const html = `<p><a href="${link}" data-pdx-embed="youtube:${ID}">${link}</a></p>`;

    it('is written as a plain link, never an iframe, and read back as an embed', () => {
        const doc = docOf(para(createText('before')), embed('youtube', ID), para(createText('after')));
        const out = toHTML(doc.content);
        expect(out).toBe(`<p>before</p>\n${html}\n<p>after</p>`);
        expect(out).not.toContain('iframe');
        expect(fromHTML(out)).toEqual(doc);
    });

    it('a Vimeo video the same way', () => {
        const doc = docOf(embed('vimeo', '76979871'));
        expect(toHTML(doc.content)).toBe('<p><a href="https://vimeo.com/76979871" data-pdx-embed="vimeo:76979871">https://vimeo.com/76979871</a></p>');
        expect(fromHTML(toHTML(doc.content))).toEqual(doc);
    });

    it('an iframe in a loaded or pasted value is removed and never becomes an embed', () => {
        const value = `<iframe src="https://www.youtube.com/embed/${ID}"></iframe><p>x</p>`;
        const loaded = fromHTML(value);
        expect(types(loaded)).toEqual(['paragraph']);
        expect(toHTML(loaded.content)).not.toContain('iframe');
        const pasted = parseClipboardHTML(value, defaultSchema, { paste: true });
        expect(pasted.map((n) => n.type)).toEqual(['paragraph']);
    });

    it('a link whose id is not the provider\'s is a plain link', () => {
        const doc = fromHTML('<p><a href="https://www.youtube.com/watch?v=abc" data-pdx-embed="youtube:abc">watch</a></p>');
        expect(types(doc)).toEqual(['paragraph']);
        expect(doc.content[0].content[0].marks.map((m) => m.type)).toEqual(['link']);
    });

    it('a provider not on the list, or a link not alone in its paragraph, is a plain link', () => {
        expect(types(fromHTML('<p><a href="https://example.com/v/x" data-pdx-embed="dailymotion:x2abc">v</a></p>'))).toEqual(['paragraph']);
        expect(types(fromHTML(`<p>see <a href="${link}" data-pdx-embed="youtube:${ID}">${link}</a></p>`))).toEqual(['paragraph']);
    });

    it('a node made by hand with an id that is not the provider\'s writes nothing', () => {
        expect(toHTML([embed('youtube', '"><script>x</script>')])).toBe('');
        expect(toHTML([embed('dailymotion', 'x2abc')])).toBe('');
    });

    it('Markdown writes it as its link and reads it back as a link', () => {
        const md = toMarkdown(docOf(embed('youtube', ID)));
        expect(md).toBe(`[${link}](${link})\n`);
        const back = fromMarkdown(md);
        expect(types(back)).toEqual(['paragraph']);
        expect(back.content[0].content[0].marks[0].attrs.href).toBe(link);
    });
});

function mount(doc: DocNode, anchor = 1): { view: EditorView; bar: HTMLElement } {
    const element = document.createElement('div');
    document.body.appendChild(element);
    const view = new EditorView({ element, doc, extensions: [StarterKit], selection: createSelection(anchor) });
    const bar = document.createElement('div');
    document.body.appendChild(bar);
    renderToolbar(parseToolbarConfig('bold video'), view, bar);
    view.focus();
    return { view, bar };
}

/** The player of the n-th video, once its chunk has filled the frame. */
const player = (view: EditorView): Promise<HTMLIFrameElement> => vi.waitFor(() => {
    const frame = view.contentDOM.querySelector<HTMLIFrameElement>('.pdx-rt-embed iframe');
    if (!frame) throw new Error('no player yet');
    return frame;
});

describe('the drawn embed', () => {
    it('is an iframe built from the allow-list, sandboxed, lazy, titled by its provider', async () => {
        const { view } = mount(docOf(para(createText('a')), embed('youtube', ID)));
        // The 16:9 frame is there at once; the player comes with its chunk.
        expect(view.contentDOM.querySelector('.pdx-rt-embed .pdx-rt-embed-frame')).not.toBeNull();
        const frame = await player(view);
        expect(frame.getAttribute('src')).toBe(`https://www.youtube-nocookie.com/embed/${ID}`);
        expect(frame.getAttribute('sandbox')).toBe('allow-scripts allow-same-origin');
        expect(frame.getAttribute('referrerpolicy')).toBe('strict-origin-when-cross-origin');
        expect(frame.getAttribute('allow')).toBe('fullscreen; picture-in-picture');
        expect(frame.getAttribute('loading')).toBe('lazy');
        expect(frame.getAttribute('title')).toBe('YouTube video');
        expect(frame.closest('.pdx-rt-embed')!.getAttribute('contenteditable')).toBe('false');
    });

    it('a Vimeo player', async () => {
        const { view } = mount(docOf(embed('vimeo', '76979871')));
        const frame = await player(view);
        expect(frame.getAttribute('src')).toBe('https://player.vimeo.com/video/76979871');
        expect(frame.getAttribute('title')).toBe('Vimeo video');
    });

    it('a node with an id that is not the provider\'s draws no iframe', async () => {
        const { view } = mount(docOf(embed('youtube', 'javascript:alert(1)'), embed('youtube', ID)));
        // Once the valid one beside it has its player, the chunk has run for both.
        await player(view);
        expect(view.contentDOM.querySelectorAll('iframe')).toHaveLength(1);
        expect(view.contentDOM.querySelector('.pdx-rt-embed:not([data-provider]) iframe')).toBeNull();
    });

    it('its remove button takes it out of the document', async () => {
        const { view } = mount(docOf(para(createText('a')), embed('youtube', ID)));
        await player(view);
        const remove = view.contentDOM.querySelector<HTMLButtonElement>('.pdx-rt-embed-del')!;
        expect(remove.getAttribute('aria-label')).toBe('Remove video');
        remove.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
        expect(types(view.state.doc)).toEqual(['paragraph']);
    });
});

describe('inserting a video', () => {
    it('insertEmbedBlock puts the embed after the block at the selection; an unknown host inserts nothing', () => {
        const { view } = mount(docOf(para(createText('a')), para(createText('b'))));
        const editor: EditorHandle = view;
        const run = (url: string): boolean => insertEmbedBlock(url)(editor.state, (tr) => editor.dispatch(tr));
        expect(run(`https://evil.example/watch?v=${ID}`)).toBe(false);
        expect(types(view.state.doc)).toEqual(['paragraph', 'paragraph']);
        expect(run(`https://youtu.be/${ID}`)).toBe(true);
        expect(types(view.state.doc)).toEqual(['paragraph', 'embed', 'paragraph']);
        expect(view.state.doc.content[1].attrs).toEqual({ provider: 'youtube', id: ID });
    });

    const form = (): Promise<HTMLFormElement> => vi.waitFor(() => {
        const f = document.querySelector<HTMLFormElement>('.pdx-rt-video-form');
        if (!f || !f.isConnected) throw new Error('the video popover is not open');
        return f;
    });
    const type = (input: HTMLInputElement, value: string): void => {
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const submit = (f: HTMLFormElement): void => {
        f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    };

    it('the toolbar\'s video button opens a popover: the provider is recognised as typed, an unknown host is refused', async () => {
        const { view, bar } = mount(docOf(para(createText('a'))));
        const button = bar.querySelector<HTMLButtonElement>('[data-panel="video"]')!;
        expect(button.getAttribute('aria-label')).toBe('Insert video');
        button.click();
        const f = await form();
        const url = f.querySelector<HTMLInputElement>('[name="url"]')!;
        const provider = f.querySelector<HTMLElement>('.pdx-rt-video-provider')!;

        type(url, `https://evil.example/watch?v=${ID}`);
        expect(url.getAttribute('aria-invalid')).toBe('true');
        submit(f);
        expect(types(view.state.doc)).toEqual(['paragraph']);

        type(url, 'https://vimeo.com/76979871');
        expect(url.getAttribute('aria-invalid')).not.toBe('true');
        expect(provider.textContent).toBe('Vimeo video');
        submit(f);
        await vi.waitFor(() => expect(document.querySelector('.pdx-rt-video-form')).toBeNull());
        expect(types(view.state.doc)).toEqual(['paragraph', 'embed']);
    });

    it('is in the full preset, and not the standard one', () => {
        expect(TOOLBAR_PRESETS.full.split(/\s+/)).toContain('video');
        expect(TOOLBAR_PRESETS.standard.split(/\s+/)).not.toContain('video');
    });
});
