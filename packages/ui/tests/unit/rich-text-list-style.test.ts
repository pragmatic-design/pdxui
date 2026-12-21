// pdx-rich-text's list styles and start number (#1856): a bullet list is discs, circles or squares, a
// numbered list decimal, letters or roman numerals, written as the HTML `type` attribute every browser
// draws; a numbered list starts where the user says. Pasted lists keep their style: Google Docs writes
// it as `list-style-type` on each item, Word as the marker text of each paragraph.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { EditorView } from '../../src/rich-text/view/view';
import { StarterKit } from '../../src/rich-text/extensions/starter-kit';
import { createNode, createText } from '../../src/rich-text/model/node';
import { createSelection } from '../../src/rich-text/model/selection';
import { toHTML, fromHTML } from '../../src/rich-text/format/html';
import { parseClipboardHTML } from '../../src/rich-text/view/clipboard';
import { defaultSchema } from '../../src/rich-text/model/schema';
import { renderToolbar, parseToolbarConfig, updateToolbarState } from '../../src/rich-text/toolbar/toolbar';
import type { DocNode } from '../../src/rich-text/model/types';

const para = (t: string): DocNode => createNode('paragraph', {}, [createText(t)]);
const item = (t: string): DocNode => createNode('listItem', {}, [para(t)]);
const bullets = (attrs: Record<string, unknown>, ...texts: string[]): DocNode => createNode('bulletList', attrs, texts.map(item));
const numbers = (attrs: Record<string, unknown>, ...texts: string[]): DocNode => createNode('orderedList', attrs, texts.map(item));
const docOf = (...blocks: DocNode[]): DocNode => createNode('doc', {}, blocks);
const paste = (html: string): DocNode[] => parseClipboardHTML(html, defaultSchema, { paste: true });

function mount(doc: DocNode, anchor: number, toolbar = 'list'): { view: EditorView; bar: HTMLElement } {
    const element = document.createElement('div');
    document.body.appendChild(element);
    const view = new EditorView({ element, doc, extensions: [StarterKit], selection: createSelection(anchor, anchor) });
    const bar = document.createElement('div');
    document.body.appendChild(bar);
    renderToolbar(parseToolbarConfig(toolbar), view, bar);
    updateToolbarState(bar, view.state);
    return { view, bar };
}
const menuItems = (): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>('[role="menu"] [role^="menuitem"]'));
const describeItems = (): string[] => menuItems().map((e) =>
    `${e.getAttribute('role') === 'menuitemradio' ? (e.getAttribute('aria-checked') === 'true' ? '(x) ' : '( ) ') : ''}${e.textContent?.trim()}`);
const press = (el: Element): void => {
    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 1 }));
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
};

afterEach(() => { document.body.innerHTML = ''; });

describe('pdx-rich-text — list styles in the HTML', () => {
    it.each([
        ['bulletList', 'circle', '<ul type="circle">'],
        ['bulletList', 'square', '<ul type="square">'],
        ['orderedList', 'lower-alpha', '<ol type="a">'],
        ['orderedList', 'upper-alpha', '<ol type="A">'],
        ['orderedList', 'lower-roman', '<ol type="i">'],
        ['orderedList', 'upper-roman', '<ol type="I">'],
    ])('%s %s is written as %s and read back', (kind, listStyle, open) => {
        const list = createNode(kind, { listStyle }, [item('One')]);
        const html = toHTML([list]);
        expect(html.startsWith(open), html).toBe(true);
        const [back] = fromHTML(html, defaultSchema).content;
        expect(back.type).toBe(kind);
        expect(back.attrs.listStyle).toBe(listStyle);
    });

    it('the default style writes no type and reads back as none', () => {
        expect(toHTML([bullets({}, 'a'), numbers({ start: 1 }, 'b')])).toBe('<ul><li><p>a</p></li></ul>\n<ol><li><p>b</p></li></ol>');
        const [ul, ol] = fromHTML('<ul type="disc"><li>a</li></ul><ol type="1"><li>b</li></ol>', defaultSchema).content;
        expect(ul.attrs.listStyle).toBeUndefined();
        expect(ol.attrs.listStyle).toBeUndefined();
    });

    it('a numbered list that starts at 5 round-trips, with its style', () => {
        const html = toHTML([numbers({ start: 5, listStyle: 'lower-roman' }, 'Five')]);
        expect(html).toBe('<ol start="5" type="i"><li><p>Five</p></li></ol>');
        const [back] = fromHTML(html, defaultSchema).content;
        expect(back.attrs).toEqual({ start: 5, listStyle: 'lower-roman' });
    });

    it('a type that is not the kind\'s is not a style', () => {
        const [ul, ol] = fromHTML('<ul type="a"><li>a</li></ul><ol type="square"><li>b</li></ol>', defaultSchema).content;
        expect(ul.attrs.listStyle).toBeUndefined();
        expect(ol.attrs.listStyle).toBeUndefined();
    });

    it('the editor draws the style', () => {
        const { view } = mount(docOf(numbers({ listStyle: 'upper-alpha' }, 'One'), bullets({ listStyle: 'square' }, 'Two')), 3);
        const [ol, ul] = Array.from(view.dom.querySelectorAll<HTMLElement>('ol, ul'));
        expect(ol.style.listStyleType).toBe('upper-alpha');
        expect(ul.style.listStyleType).toBe('square');
    });
});

describe('pdx-rich-text — list styles in a paste', () => {
    it('a Google Docs list with list-style-type: lower-alpha on its items pastes as lower-alpha', () => {
        const [list] = paste('<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1"><ol style="margin-top:0;margin-bottom:0;padding-inline-start:48px;">'
            + '<li dir="ltr" style="list-style-type:lower-alpha;font-size:11pt;" aria-level="1"><p dir="ltr" role="presentation"><span>One</span></p></li>'
            + '<li dir="ltr" style="list-style-type:lower-alpha;font-size:11pt;" aria-level="1"><p dir="ltr" role="presentation"><span>Two</span></p></li></ol></b>');
        expect(list.type).toBe('orderedList');
        expect(list.attrs.listStyle).toBe('lower-alpha');
    });

    it('a pasted list keeps upper-roman written on the list, and lower-latin is lower-alpha', () => {
        const [roman, latin] = paste('<ol style="list-style-type: upper-roman"><li>a</li></ol><ol><li style="list-style-type: lower-latin">b</li></ol>');
        expect(roman.attrs.listStyle).toBe('upper-roman');
        expect(latin.attrs.listStyle).toBe('lower-alpha');
    });

    it('a Word list with a. markers pastes as lower-alpha, and one from c. starts at 3', () => {
        const word = (marker: string, text: string) =>
            `<p class=MsoListParagraph style="mso-list:l0 level1 lfo1"><span style="mso-list:Ignore">${marker}<span>&nbsp;&nbsp; </span></span>${text}</p>`;
        const [list] = paste(word('a.', 'One') + word('b.', 'Two'));
        expect(list.type).toBe('orderedList');
        expect(list.attrs.listStyle).toBe('lower-alpha');
        const [fromC] = paste(word('c)', 'Three'));
        expect(fromC.attrs).toEqual({ start: 3, listStyle: 'lower-alpha' });
    });

    it.each([
        ['I.', 'orderedList', 'upper-roman', 1],
        ['iv.', 'orderedList', 'lower-roman', 4],
        ['A.', 'orderedList', 'upper-alpha', 1],
        ['o', 'bulletList', 'circle', undefined],
        ['§', 'bulletList', 'square', undefined],
        ['·', 'bulletList', undefined, undefined],
    ])('a Word marker %s is a %s %s', (marker, kind, listStyle, start) => {
        const [list] = paste(`<p class=MsoListParagraph style="mso-list:l0 level1 lfo1"><span style="mso-list:Ignore">${marker}<span>&nbsp; </span></span>Item</p>`);
        expect(list.type).toBe(kind);
        expect(list.attrs.listStyle).toBe(listStyle);
        if (start !== undefined) expect(list.attrs.start).toBe(start);
    });
});

describe('pdx-rich-text — the list menu', () => {
    it('outside a list it offers the kinds only', () => {
        const { bar } = mount(docOf(para('Text')), 1);
        press(bar.querySelector('[data-menu="list"]')!);
        expect(describeItems()).toEqual(['Bullet list', 'Ordered list', 'Task list']);
    });

    it('in a numbered list it adds the numbering styles, the current one checked, and Start at…', () => {
        const { view, bar } = mount(docOf(numbers({}, 'One', 'Two')), 3);
        press(bar.querySelector('[data-menu="list"]')!);
        expect(describeItems()).toEqual(['Bullet list', 'Ordered list', 'Task list',
            '(x) 1, 2, 3', '( ) a, b, c', '( ) A, B, C', '( ) i, ii, iii', '( ) I, II, III', 'Start at…']);
        menuItems()[6].click();
        expect(view.state.doc.content[0].attrs.listStyle).toBe('lower-roman');
        expect(view.state.doc.content[0].type).toBe('orderedList');
    });

    it('in a bullet list it adds the bullet styles; Disc takes the style off', () => {
        const { view, bar } = mount(docOf(bullets({ listStyle: 'square' }, 'One')), 3);
        press(bar.querySelector('[data-menu="list"]')!);
        expect(describeItems()).toEqual(['Bullet list', 'Ordered list', 'Task list', '( ) Disc', '( ) Circle', '(x) Square']);
        menuItems()[3].click();
        expect(view.state.doc.content[0].attrs.listStyle).toBeUndefined();
        expect(toHTML(view.state.doc.content)).toBe('<ul><li><p>One</p></li></ul>');
    });

    it('the style is the innermost list\'s', () => {
        const nested = createNode('listItem', {}, [para('Outer'), numbers({}, 'Inner')]);
        // ol > li > (p "Outer" (1..6), ol > li > p "Inner"): the caret in «Inner».
        const { view, bar } = mount(docOf(createNode('bulletList', {}, [nested])), 12);
        press(bar.querySelector('[data-menu="list"]')!);
        menuItems()[4].click(); // a, b, c
        const outer = view.state.doc.content[0];
        expect(outer.attrs.listStyle).toBeUndefined();
        expect(outer.content[0].content[1].attrs.listStyle).toBe('lower-alpha');
    });

    it('Start at… asks for the number and restarts the list there', async () => {
        const { view, bar } = mount(docOf(numbers({ start: 1 }, 'One')), 3);
        press(bar.querySelector('[data-menu="list"]')!);
        menuItems().find((e) => e.textContent?.trim() === 'Start at…')!.click();
        // The popover is loaded on its first opening.
        const form = await vi.waitFor(() => {
            const found = document.querySelector<HTMLFormElement>('.pdx-rt-list-start-form');
            if (!found) throw new Error('the Start at popover is not open');
            return found;
        });
        const field = form.querySelector<HTMLInputElement>('[name="start"]')!;
        expect(field.value).toBe('1');
        const submit = (value: string): void => {
            field.value = value;
            field.dispatchEvent(new Event('input', { bubbles: true }));
            form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        };
        submit('0');
        expect(form.querySelector('.pdx-rt-popover-error')?.textContent, 'a start below 1 was accepted').toBe('Enter a whole number from 1.');
        expect(view.state.doc.content[0].attrs.start).toBe(1);
        submit('2.5');
        expect(view.state.doc.content[0].attrs.start).toBe(1);
        submit('5');
        expect(view.state.doc.content[0].attrs.start).toBe(5);
        expect(toHTML(view.state.doc.content)).toBe('<ol start="5"><li><p>One</p></li></ol>');
    });

    it('the listStyle button is unavailable outside a list and offers the same styles in one', () => {
        const { view, bar } = mount(docOf(para('Text'), bullets({}, 'One')), 1, 'listStyle');
        const btn = bar.querySelector<HTMLElement>('[data-menu="listStyle"]')!;
        expect(btn.getAttribute('aria-label')).toBe('List style');
        expect(btn.getAttribute('aria-disabled')).toBe('true');
        press(btn);
        expect(menuItems()).toEqual([]);
        view.dispatch(view.createTransaction().setSelection(createSelection(9, 9)));
        updateToolbarState(bar, view.state);
        expect(btn.hasAttribute('aria-disabled')).toBe(false);
        press(btn);
        expect(describeItems()).toEqual(['(x) Disc', '( ) Circle', '( ) Square']);
    });
});
