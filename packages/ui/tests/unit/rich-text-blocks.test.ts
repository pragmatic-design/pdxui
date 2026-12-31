// pdx-rich-text's block formatting (#1855): the heading menu offers every level the model has and the
// way back to a paragraph; the code-block button turns a block into code and back, and picks the
// code's language; a paragraph or heading indents outside a list as well as in one.
import { describe, it, expect, afterEach } from 'vitest';
import { EditorView } from '../../src/rich-text/view/view';
import { StarterKit } from '../../src/rich-text/extensions/starter-kit';
import { createNode, createText } from '../../src/rich-text/model/node';
import { createSelection } from '../../src/rich-text/model/selection';
import { toHTML, fromHTML } from '../../src/rich-text/format/html';
import { renderToolbar, parseToolbarConfig, updateToolbarState } from '../../src/rich-text/toolbar/toolbar';
import { sanitizeHTML } from '../../src/shared/sanitize';
import type { DocNode, Mark } from '../../src/rich-text/model/types';

const bold: Mark = { type: 'bold', attrs: {} };
const para = (t: string, attrs = {}, marks: Mark[] = []): DocNode => createNode('paragraph', attrs, [createText(t, marks)]);
const heading = (t: string, level: number, attrs = {}): DocNode => createNode('heading', { level, ...attrs }, [createText(t)]);
const code = (t: string, language = ''): DocNode => createNode('codeBlock', { language }, [createText(t)]);
const docOf = (...blocks: DocNode[]): DocNode => createNode('doc', {}, blocks);
const li = (t: string): DocNode => createNode('listItem', {}, [para(t)]);

function mount(doc: DocNode, anchor: number, toolbar = 'heading codeblock indent outdent'): { view: EditorView; bar: HTMLElement } {
    const element = document.createElement('div');
    document.body.appendChild(element);
    const view = new EditorView({ element, doc, extensions: [StarterKit], selection: createSelection(anchor, anchor) });
    const bar = document.createElement('div');
    document.body.appendChild(bar);
    renderToolbar(parseToolbarConfig(toolbar), view, bar);
    return { view, bar };
}
const radios = (): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>('[role="menuitemradio"]'));
const texts = (els: HTMLElement[]): string[] => els.map((e) => e.textContent?.trim() ?? '');
const checked = (els: HTMLElement[]): number => els.findIndex((e) => e.getAttribute('aria-checked') === 'true');
const blocks = (view: EditorView): { type: string; text: string }[] =>
    view.state.doc.content.map((n) => ({ type: n.type, text: n.content.map((c) => c.text ?? '').join('') }));

afterEach(() => { document.body.innerHTML = ''; });

describe('pdx-rich-text — the heading menu', () => {
    it('offers Paragraph and H1–H6 as one choice among them, the current level checked', () => {
        const { bar } = mount(docOf(heading('Title', 2)), 2);
        bar.querySelector<HTMLButtonElement>('[data-menu="heading"]')!.click();
        const items = radios();
        expect(texts(items)).toEqual(['Paragraph', 'Heading 1', 'Heading 2', 'Heading 3', 'Heading 4', 'Heading 5', 'Heading 6']);
        expect(checked(items)).toBe(2);
    });

    it('in a paragraph, Paragraph is the checked one', () => {
        const { bar } = mount(docOf(para('Text')), 2);
        bar.querySelector<HTMLButtonElement>('[data-menu="heading"]')!.click();
        expect(checked(radios())).toBe(0);
    });

    it('Paragraph turns an H2 back into a paragraph, its alignment and indent kept', () => {
        const { view, bar } = mount(docOf(heading('Title', 2, { textAlign: 'center', indent: 2 })), 2);
        bar.querySelector<HTMLButtonElement>('[data-menu="heading"]')!.click();
        radios()[0].click();
        expect(view.state.doc.content[0].type).toBe('paragraph');
        expect(view.state.doc.content[0].attrs).toEqual({ textAlign: 'center', indent: 2 });
    });

    it('Heading 5 makes an H5 from a paragraph', () => {
        const { view, bar } = mount(docOf(para('Text')), 2);
        bar.querySelector<HTMLButtonElement>('[data-menu="heading"]')!.click();
        radios()[5].click();
        expect(view.state.doc.content[0].attrs.level).toBe(5);
    });
});

describe('pdx-rich-text — code blocks', () => {
    it('toggleCodeBlock turns a paragraph into a code block holding its text, and back', () => {
        const { view } = mount(docOf(para('x = 1')), 2);
        expect(view.execCommand('toggleCodeBlock')).toBe(true);
        expect(blocks(view)).toEqual([{ type: 'codeBlock', text: 'x = 1' }]);
        expect(view.execCommand('toggleCodeBlock')).toBe(true);
        expect(blocks(view)).toEqual([{ type: 'paragraph', text: 'x = 1' }]);
        // No attribute the model does not declare is left behind.
        expect(view.state.doc.content[0].attrs).toEqual({});
    });

    it('a code block of two lines gives back two paragraphs', () => {
        const { view } = mount(docOf(code('a = 1\nb = 2')), 2);
        view.execCommand('toggleCodeBlock');
        expect(blocks(view)).toEqual([{ type: 'paragraph', text: 'a = 1' }, { type: 'paragraph', text: 'b = 2' }]);
    });

    it('a heading becomes code too, and the marks go: a code block has none', () => {
        const { view } = mount(docOf(para('loud', {}, [bold]), heading('Title', 2)), 2);
        view.execCommand('toggleCodeBlock');
        const [first] = view.state.doc.content;
        expect(first.type).toBe('codeBlock');
        expect(first.content[0].marks).toEqual([]);
    });

    it('outside a code block the button makes one; inside it, it opens the language menu', () => {
        const { view, bar } = mount(docOf(para('x = 1')), 2);
        const btn = bar.querySelector<HTMLButtonElement>('[data-command="toggleCodeBlock"]')!;
        const press = (): void => {
            btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 1 }));
            // The toolbar catches up with the new block between the press and the click, as it does
            // when the editor updates it on every change: the click must not open the menu of the
            // code block its own press has just made.
            updateToolbarState(bar, view.state);
            btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
        };
        press();
        expect(view.state.doc.content[0].type).toBe('codeBlock');
        expect(btn.getAttribute('aria-haspopup')).toBe('menu');
        expect(radios(), 'the press that made the block opened its menu').toEqual([]);
        press();
        expect(view.state.doc.content[0].type, 'a press in a code block toggled it').toBe('codeBlock');
        const items = radios();
        expect(texts(items)).toEqual(['Plain text', 'JavaScript', 'TypeScript', 'Python', 'Java', 'C#', 'Go', 'Rust', 'HTML', 'CSS', 'SQL', 'PDX']);
        expect(checked(items)).toBe(0);
        items[2].click();
        expect(view.state.doc.content[0].attrs.language).toBe('typescript');
        expect(view.state.doc.content[0].type).toBe('codeBlock');
    });

    it('the language menu checks the code\'s language, and Plain text takes it off', () => {
        const { view, bar } = mount(docOf(code('x', 'python')), 1);
        bar.querySelector<HTMLButtonElement>('[data-command="toggleCodeBlock"]')!.click();
        const items = radios();
        expect(texts(items)[checked(items)]).toBe('Python');
        items[0].click();
        expect(view.state.doc.content[0].attrs.language).toBe('');
    });
});

describe('pdx-rich-text — indent', () => {
    it('outside a list, indent is enabled and sets indent: 1; the HTML writes it and reads it back', () => {
        const { view, bar } = mount(docOf(para('Text'), para('Next')), 2);
        updateToolbarState(bar, view.state);
        expect(bar.querySelector('[data-command="indentBlock"]')!.getAttribute('aria-disabled')).toBeNull();
        expect(view.execCommand('indentBlock')).toBe(true);
        expect(view.state.doc.content.map((n) => n.attrs.indent ?? 0)).toEqual([1, 0]);
        const html = toHTML(view.state.doc.content);
        expect(html).toBe('<p data-pdx-indent="1">Text</p>\n<p>Next</p>');
        expect(fromHTML(html).content[0].attrs.indent).toBe(1);
    });

    it('outdent takes it back off, and at 0 it cannot run', () => {
        const { view } = mount(docOf(para('Text', { indent: 1 })), 2);
        expect(view.execCommand('outdentBlock')).toBe(true);
        expect(view.state.doc.content[0].attrs).toEqual({});
        expect(view.canExecCommand('outdentBlock')).toBe(false);
    });

    it('stops at 8', () => {
        const { view } = mount(docOf(heading('Title', 2, { indent: 7 })), 2);
        expect(view.execCommand('indentBlock')).toBe(true);
        expect(view.state.doc.content[0].attrs.indent).toBe(8);
        expect(view.canExecCommand('indentBlock')).toBe(false);
    });

    it('in a list, indent still moves the item one level in', () => {
        // ul 0.., li(One) 1..8, li(Two) 8..15: «Two» at 10.
        const { view } = mount(docOf(createNode('bulletList', {}, [li('One'), li('Two')])), 11);
        expect(view.execCommand('indentBlock')).toBe(true);
        const [first] = view.state.doc.content[0].content;
        expect(first.content.map((n) => n.type)).toEqual(['paragraph', 'bulletList']);
    });

    it('a heading keeps its indent when its level changes', () => {
        const { view } = mount(docOf(heading('Title', 2, { indent: 3 })), 2);
        view.execCommand('setHeading4');
        expect(view.state.doc.content[0].attrs).toEqual({ level: 4, indent: 3 });
    });

    it('the sanitizer keeps data-pdx-indent on a paragraph or heading, only 1 to 8', () => {
        const out = sanitizeHTML('<p data-pdx-indent="2">a</p><h3 data-pdx-indent="8">b</h3><p data-pdx-indent="9">c</p>'
            + '<div data-pdx-indent="1">d</div>', { editorAttributes: true });
        expect(out).toBe('<p data-pdx-indent="2">a</p><h3 data-pdx-indent="8">b</h3><p>c</p><div>d</div>');
    });
});
