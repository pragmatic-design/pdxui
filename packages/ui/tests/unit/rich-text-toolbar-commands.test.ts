// pdx-rich-text's model held tables, text and highlight colours, subscript, superscript and nested
// lists, and no command made one (#1696): a user could not insert a table or colour a word; only
// pasted content carried them. These are the commands the toolbar's new buttons run.
import { describe, it, expect, afterEach } from 'vitest';
import { EditorView } from '../../src/rich-text/view/view';
import { StarterKit } from '../../src/rich-text/extensions/starter-kit';
import { createNode, createText, isText } from '../../src/rich-text/model/node';
import { createMark } from '../../src/rich-text/model/mark';
import { createSelection } from '../../src/rich-text/model/selection';
import { parseClipboardHTML } from '../../src/rich-text/view/clipboard';
import { toHTML } from '../../src/rich-text/format/html';
import { insertTable } from '../../src/rich-text/table/table-commands';
import { setTextColor, setHighlight } from '../../src/rich-text/extensions/marks';
import type { DocNode } from '../../src/rich-text/model/types';
import type { CommandFn } from '../../src/rich-text/state/plugin';

const text = (t: string, ...marks: string[]): DocNode => createText(t, marks.map((m) => createMark(m)));
const para = (...children: DocNode[]): DocNode => createNode('paragraph', {}, children);
const docOf = (...children: DocNode[]): DocNode => createNode('doc', {}, children);
const item = (t: string): DocNode => createNode('listItem', {}, [para(text(t))]);

/** The tree as a string: `table(tr(th(p()),th(p())),tr(td(p()),td(p())))`. */
function shape(node: DocNode): string {
    if (isText(node)) return node.text ?? '';
    const name = node.type === 'tableCell' ? (node.attrs.header ? 'th' : 'td')
        : ({ tableRow: 'tr', paragraph: 'p', heading: 'h', blockquote: 'quote', bulletList: 'ul', listItem: 'li' } as Record<string, string>)[node.type] ?? node.type;
    const inner = node.content.map(shape).join(',');
    return node.type === 'doc' ? inner : `${name}(${inner})`;
}

function viewWith(doc: DocNode, anchor: number, head = anchor): EditorView {
    const element = document.createElement('div');
    document.body.appendChild(element);
    return new EditorView({ element, doc, extensions: [StarterKit], selection: createSelection(anchor, head) });
}

const run = (view: EditorView, command: CommandFn): boolean => command(view.state, (tr) => view.dispatch(tr as never));
const html = (view: EditorView): string => toHTML(view.state.doc.content);

afterEach(() => { document.body.innerHTML = ''; document.getSelection()?.removeAllRanges(); });

describe('pdx-rich-text — tables', () => {
    it('inserts a 3×2 table after the paragraph at the caret, its first row a header, the caret in its first cell', () => {
        const view = viewWith(docOf(para(text('Intro'))), 3);
        expect(run(view, insertTable(3, 2))).toBe(true);
        expect(shape(view.state.doc)).toBe(
            'p(Intro),table(tr(th(p()),th(p())),tr(td(p()),td(p())),tr(td(p()),td(p()))),p()');
        // Typing lands in the first cell, not after the table.
        view.dispatch(view.createTransaction().insertText('A'));
        expect(shape(view.state.doc)).toContain('table(tr(th(p(A)),th(p()))');
    });

    it('adds a row below the caret\'s row and deletes the caret\'s column', () => {
        const view = viewWith(docOf(para(text('Intro'))), 3);
        run(view, insertTable(3, 2));
        expect(view.execCommand('addRowAfter')).toBe(true);
        expect(view.state.doc.content[1].content).toHaveLength(4);
        expect(view.execCommand('deleteColumn')).toBe(true);
        expect(shape(view.state.doc.content[1])).toBe('table(tr(th(p())),tr(td(p())),tr(td(p())),tr(td(p())))');
    });

    it('adds a row above and a column before, deletes a row, toggles the header row, deletes the table', () => {
        const view = viewWith(docOf(para(text('Intro'))), 3);
        run(view, insertTable(2, 2));
        view.execCommand('addRowBefore');
        expect(view.state.doc.content[1].content).toHaveLength(3);
        view.execCommand('addColumnBefore');
        expect(view.state.doc.content[1].content[0].content).toHaveLength(3);
        view.execCommand('deleteRow');
        expect(view.state.doc.content[1].content).toHaveLength(2);
        view.execCommand('toggleHeaderRow');
        const firstRow = view.state.doc.content[1].content[0];
        const header = firstRow.content.every((c) => c.attrs.header);
        view.execCommand('toggleHeaderRow');
        expect(view.state.doc.content[1].content[0].content.every((c) => c.attrs.header)).toBe(!header);
        expect(view.execCommand('deleteTable')).toBe(true);
        expect(shape(view.state.doc)).toBe('p(Intro),p()');
    });

    it('the control: outside a table no table command applies, and the last row or column is not deleted', () => {
        const view = viewWith(docOf(para(text('Intro'))), 3);
        for (const name of ['addRowAfter', 'addRowBefore', 'addColumnAfter', 'addColumnBefore', 'deleteRow', 'deleteColumn', 'deleteTable', 'toggleHeaderRow']) {
            expect(view.canExecCommand(name), name).toBe(false);
        }
        run(view, insertTable(1, 1));
        expect(view.canExecCommand('deleteRow')).toBe(false);
        expect(view.canExecCommand('deleteColumn')).toBe(false);
        // No table inside a table.
        expect(insertTable(2, 2)(view.state)).toBe(false);
    });
});

describe('pdx-rich-text — colours', () => {
    // «Hello world»: the text starts at 1, «world» is [7, 12).
    it('colours a word, recolours it with one colour only, and takes the colour off', () => {
        const view = viewWith(docOf(para(text('Hello world'))), 7, 12);
        expect(run(view, setTextColor('rgb(200, 0, 0)'))).toBe(true);
        expect(html(view)).toBe('<p>Hello <span style="color:rgb(200, 0, 0)">world</span></p>');
        run(view, setTextColor('rgb(0, 0, 200)'));
        expect(html(view)).toBe('<p>Hello <span style="color:rgb(0, 0, 200)">world</span></p>');
        expect(view.execCommand('unsetTextColor')).toBe(true);
        expect(html(view)).toBe('<p>Hello world</p>');
    });

    it('highlights a word in a colour, and takes the highlight off', () => {
        const view = viewWith(docOf(para(text('Hello world'))), 7, 12);
        run(view, setHighlight('rgb(255, 240, 180)'));
        expect(html(view)).toContain('background-color:rgb(255, 240, 180)');
        expect(view.execCommand('unsetHighlight')).toBe(true);
        expect(html(view)).toBe('<p>Hello world</p>');
    });

    // The component's value is this HTML: a colour the serialiser left out was gone at the next load.
    it('a colour survives the value: written as a style, read back as the same mark', () => {
        const view = viewWith(docOf(para(text('Hello world'))), 7, 12);
        run(view, setTextColor('rgb(200, 0, 0)'));
        const back = parseClipboardHTML(html(view), view.state.schema);
        const marks = back[0].content.flatMap((n) => n.marks);
        expect(marks).toEqual([createMark('textColor', { color: 'rgb(200, 0, 0)' })]);

        const highlighted = viewWith(docOf(para(text('Hello world'))), 7, 12);
        run(highlighted, setHighlight('rgb(255, 240, 180)'));
        const again = parseClipboardHTML(html(highlighted), view.state.schema);
        expect(again[0].content.flatMap((n) => n.marks)).toEqual([createMark('highlight', { color: 'rgb(255, 240, 180)' })]);
    });

    it('the control: the black and the transparent every pasted run carries are not a colour', () => {
        const back = parseClipboardHTML('<p><span style="color:#000000;background-color:transparent">plain</span></p>', viewWith(docOf(para(text('x'))), 1).state.schema);
        expect(back[0].content.flatMap((n) => n.marks)).toEqual([]);
    });

    it('at a caret the colour is for what is typed next', () => {
        const view = viewWith(docOf(para(text('Hello'))), 6);
        run(view, setTextColor('rgb(200, 0, 0)'));
        view.dispatch(view.createTransaction().insertText('!'));
        expect(html(view)).toBe('<p>Hello<span style="color:rgb(200, 0, 0)">!</span></p>');
    });
});

describe('pdx-rich-text — subscript, superscript, indent', () => {
    it('subscript and superscript toggle on a selection, and one replaces the other', () => {
        const view = viewWith(docOf(para(text('H2O'))), 2, 3);
        view.execCommand('toggleSubscript');
        expect(html(view)).toBe('<p>H<sub>2</sub>O</p>');
        view.execCommand('toggleSuperscript');
        expect(html(view)).toBe('<p>H<sup>2</sup>O</p>');
        view.execCommand('toggleSuperscript');
        expect(html(view)).toBe('<p>H2O</p>');
    });

    it('indent nests a list item into the one above, outdent brings it back', () => {
        // ul(a, b): b's text starts at 8.
        const view = viewWith(docOf(createNode('bulletList', {}, [item('a'), item('b')])), 8);
        expect(view.execCommand('sinkListItem')).toBe(true);
        expect(shape(view.state.doc)).toBe('ul(li(p(a),ul(li(p(b)))))');
        expect(view.execCommand('liftListItem')).toBe(true);
        expect(shape(view.state.doc)).toBe('ul(li(p(a)),li(p(b)))');
    });
});

// rangeHasMark read every position one high: it counted an open tag on the doc, which has none. A
// selection after plain text was read as not all marked, and toggling the mark off added it again.
describe('pdx-rich-text — a mark toggles off on a selection after plain text', () => {
    it('bold on «world» comes off with the same command', () => {
        const view = viewWith(docOf(para(text('Hello '), text('world', 'bold'))), 7, 12);
        expect(html(view)).toBe('<p>Hello <strong>world</strong></p>');
        view.execCommand('toggleBold');
        expect(html(view)).toBe('<p>Hello world</p>');
    });

    it('the control: a selection with plain text in it is made bold', () => {
        const view = viewWith(docOf(para(text('Hello '), text('world', 'bold'))), 5, 12);
        view.execCommand('toggleBold');
        expect(html(view)).toBe('<p>Hell<strong>o world</strong></p>');
    });
});

describe('pdx-rich-text — clear formatting', () => {
    it('leaves plain paragraphs: no mark, no heading, no quote', () => {
        const doc = docOf(
            createNode('heading', { level: 1 }, [text('Title', 'bold')]),
            createNode('blockquote', {}, [para(text('quoted', 'italic'), text(' red', 'textColor'))]),
        );
        const view = viewWith(doc, 0, 20);
        expect(view.execCommand('clearFormatting')).toBe(true);
        expect(shape(view.state.doc)).toBe('p(Title),p(quoted red)');
        expect(html(view)).toBe('<p>Title</p>\n<p>quoted red</p>');
    });

    it('clears only the marks inside the selection', () => {
        // «bold rest», all bold: «bold» is [1, 5).
        const view = viewWith(docOf(para(text('bold rest', 'bold'))), 1, 5);
        view.execCommand('clearFormatting');
        expect(html(view)).toBe('<p>bold<strong> rest</strong></p>');
    });
});
