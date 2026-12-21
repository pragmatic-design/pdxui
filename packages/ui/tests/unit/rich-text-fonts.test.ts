// pdx-rich-text's font size, font family and line height (#1863): a closed list tied to the theme's
// tokens, never a free CSS value. Text is small or large (`--pdx-text-sm` / `-lg`) and in the heading
// or the monospace font; a paragraph or heading is tight, normal or loose. Each is an attribute the
// editor writes for itself and reads back; a paste maps its sizes and families to the nearest entry.
import { describe, it, expect, afterEach } from 'vitest';
import { EditorView } from '../../src/rich-text/view/view';
import { StarterKit } from '../../src/rich-text/extensions/starter-kit';
import { createNode, createText } from '../../src/rich-text/model/node';
import { createMark } from '../../src/rich-text/model/mark';
import { createSelection } from '../../src/rich-text/model/selection';
import { toHTML, fromHTML } from '../../src/rich-text/format/html';
import { parseClipboardHTML } from '../../src/rich-text/view/clipboard';
import { defaultSchema } from '../../src/rich-text/model/schema';
import { renderToolbar, parseToolbarConfig, updateToolbarState } from '../../src/rich-text/toolbar/toolbar';
import { TOOLBAR_PRESETS } from '../../src/rich-text/toolbar/toolbar-items';
import type { DocNode } from '../../src/rich-text/model/types';

const paste = (html: string): DocNode[] => parseClipboardHTML(html, defaultSchema, { paste: true });
const roundTrip = (html: string): string => toHTML(fromHTML(html, defaultSchema).content);

function mount(doc: DocNode, anchor: number, head: number, toolbar: string): { view: EditorView; bar: HTMLElement } {
    const element = document.createElement('div');
    document.body.appendChild(element);
    const view = new EditorView({ element, doc, extensions: [StarterKit], selection: createSelection(anchor, head) });
    const bar = document.createElement('div');
    document.body.appendChild(bar);
    renderToolbar(parseToolbarConfig(toolbar), view, bar);
    updateToolbarState(bar, view.state);
    return { view, bar };
}
const menuItems = (): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>('[role="menu"] [role^="menuitem"]'));
const describeItems = (): string[] => menuItems().map((e) =>
    `${e.getAttribute('aria-checked') === 'true' ? '(x) ' : '( ) '}${e.textContent?.trim()}`);
const press = (el: Element): void => {
    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 1 }));
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
};
const pick = (bar: HTMLElement, menu: string, item: string): void => {
    press(bar.querySelector(`[data-menu="${menu}"]`)!);
    menuItems().find((e) => e.textContent?.trim() === item)!.click();
};

afterEach(() => { document.body.innerHTML = ''; });

describe('pdx-rich-text fonts — in the HTML', () => {
    it.each([
        '<p>a <span data-pdx-size="large">big</span> b</p>',
        '<p>a <span data-pdx-size="small">tiny</span> b</p>',
        '<p>a <span data-pdx-font="mono">code</span> b</p>',
        '<p>a <span data-pdx-font="heading">display</span> b</p>',
        '<p data-pdx-leading="tight">x</p>',
        '<p data-pdx-leading="normal">x</p>',
        '<p data-pdx-leading="loose">x</p>',
        '<h2 data-pdx-leading="loose">x</h2>',
    ])('%s round-trips', (html) => {
        expect(roundTrip(html)).toBe(html);
    });

    it('the values are marks and a block attribute in the model', () => {
        const [p] = fromHTML('<p data-pdx-leading="loose"><span data-pdx-size="large"><span data-pdx-font="mono">x</span></span></p>', defaultSchema).content;
        expect(p.attrs.lineHeight).toBe('loose');
        expect(p.content[0].marks?.map((m) => [m.type, m.attrs])).toEqual([['fontSize', { size: 'large' }], ['fontFamily', { family: 'mono' }]]);
    });

    it('a value outside the list is dropped', () => {
        expect(roundTrip('<p>a <span data-pdx-size="huge">b</span> <span data-pdx-font="comic">c</span></p><p data-pdx-leading="3">d</p>'))
            .toBe('<p>a b c</p>\n<p>d</p>');
        // A value the model holds outside the list is not written either.
        const odd = createNode('paragraph', { lineHeight: 'huge' }, [createText('x', [createMark('fontSize', { size: 'huge' })])]);
        expect(toHTML([odd])).toBe('<p>x</p>');
    });

    it('the editor draws each value with the attribute the stylesheet selects', () => {
        const doc = createNode('doc', {}, [createNode('paragraph', { lineHeight: 'tight' }, [
            createText('x', [createMark('fontSize', { size: 'small' }), createMark('fontFamily', { family: 'heading' })])])]);
        const { view } = mount(doc, 1, 1, 'bold');
        expect(view.contentDOM.querySelector('p')!.dataset.pdxLeading).toBe('tight');
        expect(view.contentDOM.querySelector('[data-pdx-size="small"]')).not.toBeNull();
        expect(view.contentDOM.querySelector('[data-pdx-font="heading"]')).not.toBeNull();
    });
});

describe('pdx-rich-text fonts — in a paste', () => {
    it('text at 14pt in a paste at 11pt is large, the rest has no size', () => {
        expect(toHTML(paste('<p><span style="font-size:11pt">Most of the text is here</span> <span style="font-size:14pt">big</span></p>')))
            .toBe('<p>Most of the text is here <span data-pdx-size="large">big</span></p>');
    });

    it('text at 9pt in a paste at 11pt is small; 12pt is no mark', () => {
        expect(toHTML(paste('<p style="font-size:11pt">Most of the text is here <span style="font-size:9pt">tiny</span> <span style="font-size:12pt">near</span></p>')))
            .toBe('<p>Most of the text is here <span data-pdx-size="small">tiny</span> near</p>');
    });

    it('sizes in px and em compare with the paste\'s normal the same', () => {
        expect(toHTML(paste('<p style="font-size:16px">Most of the text is here <span style="font-size:1.5em">big</span></p>')))
            .toBe('<p>Most of the text is here <span data-pdx-size="large">big</span></p>');
    });

    it('a subscript\'s or superscript\'s size is its look, not a mark: Google Docs writes 0.6em on it', () => {
        expect(toHTML(paste('<p style="font-size:11pt">H<span style="font-size:0.6em;vertical-align:sub;">2</span>O and m'
            + '<sup style="font-size:8pt">2</sup></p>')))
            .toBe('<p>H<sub>2</sub>O and m<sup>2</sup></p>');
    });

    it('a heading\'s size is the heading\'s, not a mark', () => {
        expect(toHTML(paste('<h1 style="font-size:20pt">Title</h1><p style="font-size:11pt">The body of the text</p>')))
            .toBe('<h1>Title</h1>\n<p>The body of the text</p>');
    });

    it('a monospace family is mono; any other family is dropped', () => {
        expect(toHTML(paste('<p><span style="font-family:Consolas, monospace">code</span> <span style="font-family:Calibri, sans-serif">body</span>'
            + ' <span style="font-family:&quot;JetBrains Mono&quot;">jb</span> <font face="Courier New">cn</font></p>')))
            .toBe('<p><span data-pdx-font="mono">code</span> body <span data-pdx-font="mono">jb</span> <span data-pdx-font="mono">cn</span></p>');
    });

    it('a line height in a paste is dropped', () => {
        expect(toHTML(paste('<p style="line-height:107%">x</p>'))).toBe('<p>x</p>');
    });
});

describe('pdx-rich-text fonts — the toolbar', () => {
    const doc = (): DocNode => createNode('doc', {}, [createNode('paragraph', {}, [createText('hello world')])]);

    it('the three menus are in the full preset only', () => {
        for (const name of ['fontSize', 'fontFamily', 'lineHeight']) {
            expect(TOOLBAR_PRESETS.full.split(/\s+/)).toContain(name);
            expect(TOOLBAR_PRESETS.standard.split(/\s+/)).not.toContain(name);
        }
    });

    it('Font size offers Small, Normal and Large, the current one checked; Large and Normal set and clear it', () => {
        const { view, bar } = mount(doc(), 1, 6, 'fontSize');
        press(bar.querySelector('[data-menu="fontSize"]')!);
        expect(describeItems()).toEqual(['( ) Small', '(x) Normal', '( ) Large']);
        menuItems()[2].click();
        expect(toHTML(view.state.doc.content)).toBe('<p><span data-pdx-size="large">hello</span> world</p>');
        updateToolbarState(bar, view.state);
        press(bar.querySelector('[data-menu="fontSize"]')!);
        expect(describeItems()).toEqual(['( ) Small', '( ) Normal', '(x) Large']);
        menuItems()[1].click();
        expect(toHTML(view.state.doc.content)).toBe('<p>hello world</p>');
    });

    it('Small over Large replaces it: text has one size', () => {
        const { view, bar } = mount(doc(), 1, 6, 'fontSize');
        pick(bar, 'fontSize', 'Large');
        pick(bar, 'fontSize', 'Small');
        expect(toHTML(view.state.doc.content)).toBe('<p><span data-pdx-size="small">hello</span> world</p>');
    });

    it('Normal clears every size in a selection that holds two', () => {
        const { view, bar } = mount(doc(), 1, 6, 'fontSize');
        pick(bar, 'fontSize', 'Large');
        view.dispatch(view.createTransaction().setSelection(createSelection(7, 12)));
        pick(bar, 'fontSize', 'Small');
        view.dispatch(view.createTransaction().setSelection(createSelection(1, 12)));
        pick(bar, 'fontSize', 'Normal');
        expect(toHTML(view.state.doc.content)).toBe('<p>hello world</p>');
    });

    it('Font sets the heading or the monospace font, and Default takes it off', () => {
        const { view, bar } = mount(doc(), 1, 6, 'fontFamily');
        press(bar.querySelector('[data-menu="fontFamily"]')!);
        expect(describeItems()).toEqual(['(x) Default', '( ) Heading', '( ) Monospace']);
        menuItems()[2].click();
        expect(toHTML(view.state.doc.content)).toBe('<p><span data-pdx-font="mono">hello</span> world</p>');
        pick(bar, 'fontFamily', 'Default');
        expect(toHTML(view.state.doc.content)).toBe('<p>hello world</p>');
    });

    it('Line height sets the paragraph\'s, and Default takes it off', () => {
        const { view, bar } = mount(doc(), 3, 3, 'lineHeight');
        press(bar.querySelector('[data-menu="lineHeight"]')!);
        expect(describeItems()).toEqual(['(x) Default', '( ) Tight', '( ) Normal', '( ) Loose']);
        menuItems()[3].click();
        expect(toHTML(view.state.doc.content)).toBe('<p data-pdx-leading="loose">hello world</p>');
        updateToolbarState(bar, view.state);
        press(bar.querySelector('[data-menu="lineHeight"]')!);
        expect(describeItems()).toEqual(['( ) Default', '( ) Tight', '( ) Normal', '(x) Loose']);
        menuItems()[0].click();
        expect(toHTML(view.state.doc.content)).toBe('<p>hello world</p>');
    });

    it('a paragraph made a heading keeps its line height', () => {
        const { view, bar } = mount(doc(), 3, 3, 'lineHeight');
        pick(bar, 'lineHeight', 'Tight');
        expect(view.execCommand('setHeading2')).toBe(true);
        expect(toHTML(view.state.doc.content)).toBe('<h2 data-pdx-leading="tight">hello world</h2>');
    });
});
