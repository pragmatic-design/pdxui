// A paste into pdx-rich-text lands at the caret and keeps its formatting (#1845). The parser tests
// (rich-text-paste.test.ts) call parseClipboardHTML directly; these dispatch a paste into an
// EditorView and read the document afterwards, which is where the insertion went wrong: a single
// pasted paragraph lost its marks, and pasted blocks went after the caret's block instead of
// splitting it.
import { describe, it, expect, afterEach } from 'vitest';
import { EditorView } from '../../src/rich-text/view/view';
import { StarterKit } from '../../src/rich-text/extensions/starter-kit';
import { createNode, createText } from '../../src/rich-text/model/node';
import { createMark } from '../../src/rich-text/model/mark';
import { createSelection } from '../../src/rich-text/model/selection';
import { toJSON } from '../../src/rich-text/format/json';
import type { DocNode, Selection } from '../../src/rich-text/model/types';

const para = (...content: DocNode[]): DocNode => createNode('paragraph', {}, content);
const heading = (level: number, ...content: DocNode[]): DocNode => createNode('heading', { level }, content);
const docOf = (...blocks: DocNode[]): DocNode => createNode('doc', {}, blocks);
const text = (t: string): DocNode => createText(t);
const bold = (t: string): DocNode => createText(t, [createMark('bold')]);
const italic = (t: string): DocNode => createText(t, [createMark('italic')]);

function mount(doc: DocNode, selection: Selection): EditorView {
    const element = document.createElement('div');
    document.body.appendChild(element);
    const view = new EditorView({ element, doc, selection, extensions: [StarterKit] as never });
    view.focus();
    return view;
}

function paste(view: EditorView, data: { html?: string; text?: string }): ClipboardEvent {
    const clipboardData = new DataTransfer();
    if (data.html !== undefined) clipboardData.setData('text/html', data.html);
    if (data.text !== undefined) clipboardData.setData('text/plain', data.text);
    const e = new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true });
    view.contentDOM.dispatchEvent(e);
    return e;
}

/** The document as JSON, to compare with an expected tree built the same way. */
const json = (doc: DocNode) => toJSON(doc);

afterEach(() => {
    document.body.innerHTML = '';
});

describe('pdx-rich-text — a paste lands at the caret', () => {
    it('one pasted paragraph is inline content: inserted at the caret with its marks, the block not split', () => {
        // «a|b»: the caret is after «a», at 2 (the paragraph opens at 0, its text starts at 1).
        const view = mount(docOf(para(text('ab'))), createSelection(2));
        paste(view, { html: '<p><b>x</b></p>', text: 'x' });
        expect(json(view.state.doc)).toEqual(json(docOf(para(text('a'), bold('x'), text('b')))));
        expect(view.state.selection, 'the caret after the pasted text').toMatchObject({ anchor: 3, head: 3 });
    });

    it('inline markup with no block around it, as Chromium puts a web page\'s bold word on the clipboard, is inline content', () => {
        const view = mount(docOf(para(text('ab'))), createSelection(2));
        paste(view, { html: '<html><head></head><body><b>x</b> y</body></html>', text: 'x y' });
        expect(json(view.state.doc)).toEqual(json(docOf(para(text('a'), bold('x'), text(' yb')))));
        expect(view.state.selection).toMatchObject({ anchor: 5, head: 5 });
    });

    it('two pasted paragraphs split the block: the first joins the text before, the second the text after', () => {
        // «Hello |world»: the caret at 7.
        const view = mount(docOf(para(text('Hello world'))), createSelection(7));
        paste(view, { html: '<p>one</p><p>two</p>', text: 'one\n\ntwo' });
        expect(json(view.state.doc)).toEqual(json(docOf(para(text('Hello one')), para(text('twoworld')))));
        // «Hello one» is 0..11, «two» starts at 12: the caret is after «two», at 15.
        expect(view.state.selection, 'the caret at the end of the pasted content').toMatchObject({ anchor: 15, head: 15 });
    });

    it('a paste replaces the selected word', () => {
        // «world» is 7..12.
        const view = mount(docOf(para(text('Hello world'))), { anchor: 7, head: 12, type: 'text' });
        paste(view, { html: '<p><i>there</i></p>', text: 'there' });
        expect(json(view.state.doc)).toEqual(json(docOf(para(text('Hello '), italic('there')))));
    });

    it('a selection replaced by two paragraphs leaves nothing of the selected word', () => {
        const view = mount(docOf(para(text('Hello big world'))), { anchor: 7, head: 10, type: 'text' });
        paste(view, { html: '<p>one</p><p>two</p>', text: 'one\n\ntwo' });
        expect(json(view.state.doc)).toEqual(json(docOf(para(text('Hello one')), para(text('two world')))));
    });

    it('a pasted list in the middle of a paragraph sits between its two halves', () => {
        const view = mount(docOf(para(text('Hello world'))), createSelection(7));
        paste(view, { html: '<ul><li>item</li></ul>', text: 'item' });
        const list = createNode('bulletList', {}, [createNode('listItem', {}, [para(text('item'))])]);
        expect(json(view.state.doc)).toEqual(json(docOf(para(text('Hello ')), list, para(text('world')))));
    });

    it('the block the caret is in keeps its type for the text before, the last pasted block takes the text after', () => {
        const view = mount(docOf(heading(2, text('Hello world'))), createSelection(7));
        paste(view, { html: '<p>one</p><p>two</p>', text: 'one\n\ntwo' });
        expect(json(view.state.doc)).toEqual(json(docOf(heading(2, text('Hello one')), para(text('twoworld')))));
    });

    it('a paste at the end of the last block joins its first paragraph to it, and the block before is untouched', () => {
        const view = mount(docOf(para(text('first')), para(text('last'))), createSelection(12));
        paste(view, { html: '<p>A</p><p>B</p>', text: 'A\n\nB' });
        expect(json(view.state.doc)).toEqual(json(docOf(para(text('first')), para(text('lastA')), para(text('B')))));
    });

    it('a paste inside a list item splits that item\'s paragraph, the list around it kept', () => {
        const item = (t: string) => createNode('listItem', {}, [para(text(t))]);
        const items = (...ps: DocNode[]) => createNode('bulletList', {}, [createNode('listItem', {}, ps)]);
        // bulletList 0, listItem 1, paragraph 2, «ab» 3..5: «a|b» is 4.
        const view = mount(docOf(createNode('bulletList', {}, [item('ab')])), createSelection(4));
        paste(view, { html: '<p>one</p><p><b>two</b></p>', text: 'one\n\ntwo' });
        expect(json(view.state.doc)).toEqual(json(docOf(items(para(text('aone')), para(bold('two'), text('b'))))));
    });

    it('a paste at the start of a block keeps the pasted first block as it is', () => {
        const view = mount(docOf(para(text('world'))), createSelection(1));
        paste(view, { html: '<h2>Title</h2><p>x</p>', text: 'Title\n\nx' });
        expect(json(view.state.doc)).toEqual(json(docOf(heading(2, text('Title')), para(text('xworld')))));
    });

    it('a paste is one undo step', () => {
        const before = docOf(para(text('Hello world')));
        const view = mount(before, createSelection(7));
        paste(view, { html: '<p>one</p><p>two</p>', text: 'one\n\ntwo' });
        view.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }));
        expect(json(view.state.doc)).toEqual(json(before));
    });
});
