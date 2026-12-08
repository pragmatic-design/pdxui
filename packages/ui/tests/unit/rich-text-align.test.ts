// pdx-rich-text aligns a paragraph or a heading (#1698): start, centre, end, justify. The values are
// logical, so an alignment means the same in a right-to-left editor; pasted `left` and `right` are read
// by the direction of the text they come from.
import { describe, it, expect, afterEach } from 'vitest';
import { EditorView } from '../../src/rich-text/view/view';
import { StarterKit } from '../../src/rich-text/extensions/starter-kit';
import { createNode, createText } from '../../src/rich-text/model/node';
import { createSelection } from '../../src/rich-text/model/selection';
import { toHTML, fromHTML } from '../../src/rich-text/format/html';
import { serializeToClipboardHTML, parseClipboardHTML } from '../../src/rich-text/view/clipboard';
import { defaultSchema } from '../../src/rich-text/model/schema';
import { renderToolbar, parseToolbarConfig } from '../../src/rich-text/toolbar/toolbar';
import { sanitizeHTML } from '../../src/shared/sanitize';
import type { DocNode } from '../../src/rich-text/model/types';

const para = (t: string, attrs = {}): DocNode => createNode('paragraph', attrs, [createText(t)]);
const heading = (t: string, attrs = {}): DocNode => createNode('heading', { level: 2, ...attrs }, [createText(t)]);
const docOf = (...blocks: DocNode[]): DocNode => createNode('doc', {}, blocks);
const li = (t: string): DocNode => createNode('listItem', {}, [para(t)]);

function mount(doc: DocNode, anchor: number, head = anchor, dir?: 'rtl'): { view: EditorView; bar: HTMLElement } {
    const host = document.createElement('div');
    if (dir) host.setAttribute('dir', dir);
    document.body.appendChild(host);
    const element = document.createElement('div');
    host.appendChild(element);
    const view = new EditorView({ element, doc, extensions: [StarterKit], selection: createSelection(anchor, head) });
    const bar = document.createElement('div');
    host.appendChild(bar);
    renderToolbar(parseToolbarConfig('bold align'), view, bar);
    return { view, bar };
}
const aligns = (doc: DocNode): unknown[] => doc.content.map((n) => n.attrs.textAlign ?? null);
const key = (view: EditorView, k: string): void => {
    view.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key: k, ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }));
};

afterEach(() => { document.body.innerHTML = ''; });

describe('pdx-rich-text — aligning a paragraph', () => {
    it('centres the paragraph at the caret; the output HTML says so, and so does the page', () => {
        const { view } = mount(docOf(para('Hello'), para('World')), 2);
        expect(view.execCommand('alignCenter')).toBe(true);
        expect(aligns(view.state.doc)).toEqual(['center', null]);
        expect(toHTML(view.state.doc)).toBe('<p style="text-align:center">Hello</p>\n<p>World</p>');
        expect(view.contentDOM.querySelector('p')!.style.textAlign).toBe('center');
    });

    it('a selection over several blocks aligns every one, a list item\'s paragraph and a heading included', () => {
        // p(One) 0..5, ul 5..: li 6, p 7, «Two» 8..11; h2(Three) after the list.
        const doc = docOf(para('One'), createNode('bulletList', {}, [li('Two')]), heading('Three'));
        const { view } = mount(doc, 2, 18);
        expect(view.execCommand('alignEnd')).toBe(true);
        const [p, ul, h] = view.state.doc.content;
        expect(p.attrs.textAlign).toBe('end');
        expect(ul.content[0].content[0].attrs.textAlign).toBe('end');
        expect(h.attrs.textAlign).toBe('end');
        expect(h.attrs.level).toBe(2);
    });

    it('start is the default: it takes the alignment off, and writes no style', () => {
        const { view } = mount(docOf(para('Hello', { textAlign: 'justify' })), 2);
        view.execCommand('alignStart');
        expect(aligns(view.state.doc)).toEqual([null]);
        expect(toHTML(view.state.doc)).toBe('<p>Hello</p>');
    });

    it('Ctrl+Shift+L, E, R and J align start, centre, end and justify', () => {
        const { view } = mount(docOf(para('Hello')), 2);
        key(view, 'E'); expect(aligns(view.state.doc)).toEqual(['center']);
        key(view, 'R'); expect(aligns(view.state.doc)).toEqual(['end']);
        key(view, 'J'); expect(aligns(view.state.doc)).toEqual(['justify']);
        key(view, 'L'); expect(aligns(view.state.doc)).toEqual([null]);
    });

    it('a code block cannot be aligned: the command says so', () => {
        const { view } = mount(docOf(createNode('codeBlock', { language: '' }, [createText('x = 1')])), 2);
        expect(view.canExecCommand('alignCenter')).toBe(false);
    });

    it('a heading keeps its alignment when its level changes, and Enter carries it to the next paragraph', () => {
        const { view } = mount(docOf(heading('Title', { textAlign: 'center' })), 3);
        view.execCommand('setHeading3');
        expect(view.state.doc.content[0].attrs).toEqual({ level: 3, textAlign: 'center' });
        view.dispatch(view.createTransaction().setSelection(createSelection(6, 6)));
        // What Enter runs (view.ts, insertParagraph): happy-dom's beforeinput has no getTargetRanges.
        view.dispatch(view.createTransaction().split());
        expect(view.state.doc.content).toHaveLength(2);
        expect(view.state.doc.content[1].type).toBe('paragraph');
        expect(view.state.doc.content[1].attrs.textAlign).toBe('center');
    });
});

describe('pdx-rich-text — alignment in and out', () => {
    it('pasted text-align:right is end in a left-to-right editor, start in a right-to-left one', () => {
        expect(parseClipboardHTML('<p style="text-align:right">x</p>', defaultSchema)[0].attrs.textAlign).toBe('end');
        expect(parseClipboardHTML('<p style="text-align:right">x</p>', defaultSchema, { dir: 'rtl' })[0].attrs.textAlign).toBeUndefined();
        expect(parseClipboardHTML('<p style="text-align:left">x</p>', defaultSchema, { dir: 'rtl' })[0].attrs.textAlign).toBe('end');
    });

    it('the text\'s own dir decides before the editor\'s', () => {
        const [p] = parseClipboardHTML('<div dir="rtl"><p style="text-align:left">x</p></div>', defaultSchema);
        expect(p.attrs.textAlign).toBe('end');
    });

    it('center, justify and the logical values are read on paragraphs and headings; anything else is not', () => {
        const nodes = parseClipboardHTML('<h2 style="text-align:center">a</h2><p style="text-align: justify">b</p>'
            + '<p style="text-align:end">c</p><p style="text-align:-webkit-center">d</p>', defaultSchema);
        expect(nodes.map((n) => n.attrs.textAlign)).toEqual(['center', 'justify', 'end', undefined]);
    });

    it('the HTML value round-trips, and a copy carries the alignment', () => {
        const html = '<h2 style="text-align:end">a</h2>\n<p style="text-align:justify">b</p>';
        expect(toHTML(fromHTML(html))).toBe(html);
        expect(serializeToClipboardHTML(fromHTML(html).content)).toBe(html.replace('\n', ''));
    });

    it('the sanitizer keeps text-align on a block, only with a value it knows, and nothing else of the style', () => {
        const out = sanitizeHTML('<p style="text-align:center; position:fixed">a</p><span style="text-align:center">b</span>'
            + '<p style="text-align:url(x)">c</p>', { alignment: true });
        expect(out).toBe('<p style="text-align: center">a</p><span>b</span><p>c</p>');
        // Without the option, a style goes as before.
        expect(sanitizeHTML('<p style="text-align:center">a</p>')).toBe('<p>a</p>');
    });
});

describe('pdx-rich-text — the align button', () => {
    const menuItems = (): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>('[role="menuitemradio"]'));

    it('opens a menu of four choices, the current one checked', () => {
        const { bar } = mount(docOf(para('Hello', { textAlign: 'center' })), 2);
        bar.querySelector<HTMLButtonElement>('[data-menu="align"]')!.click();
        const items = menuItems();
        expect(items.map((i) => i.textContent?.trim())).toEqual(['Align left', 'Align center', 'Align right', 'Align full']);
        expect(items.map((i) => i.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false', 'false']);
    });

    it('in a right-to-left editor the start is the right side, and is named so', () => {
        const { bar } = mount(docOf(para('Hello')), 2, 2, 'rtl');
        bar.querySelector<HTMLButtonElement>('[data-menu="align"]')!.click();
        const items = menuItems();
        expect(items.map((i) => i.textContent?.trim())).toEqual(['Align right', 'Align center', 'Align left', 'Align full']);
        expect(items[0].getAttribute('aria-checked')).toBe('true');
    });

    it('a choice aligns the paragraph', () => {
        const { view, bar } = mount(docOf(para('Hello')), 2);
        bar.querySelector<HTMLButtonElement>('[data-menu="align"]')!.click();
        menuItems()[3].click();
        expect(aligns(view.state.doc)).toEqual(['justify']);
    });
});
