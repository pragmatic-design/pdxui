// pdx-rich-text mentions a person and inserts a mail-merge variable (#1699): two inline atoms, which
// the caret passes over and Backspace takes whole, written to HTML and read back from it. Typing `@`
// opens pdx-mention's suggestion list under the caret, `{{` the variables'; the toolbar's `variable`
// menu inserts one too.
import { describe, it, expect, afterEach, vi } from 'vitest';
import '../../src/rich-text/pdx-rich-text.pdx';
import { EditorView } from '../../src/rich-text/view/view';
import { StarterKit } from '../../src/rich-text/extensions/starter-kit';
import { createNode, createText, readableText } from '../../src/rich-text/model/node';
import { createSelection } from '../../src/rich-text/model/selection';
import { toHTML, fromHTML } from '../../src/rich-text/format/html';
import { toMarkdown } from '../../src/rich-text/format/markdown';
import { parseClipboardHTML } from '../../src/rich-text/view/clipboard';
import { defaultSchema } from '../../src/rich-text/model/schema';
import { renderToolbar, parseToolbarConfig } from '../../src/rich-text/toolbar/toolbar';
import { mentionNode, variableNode } from '../../src/rich-text/extensions/inline-atoms';
import { sanitizeHTML } from '../../src/shared/sanitize';
import type { DocNode } from '../../src/rich-text/model/types';

const docOf = (...blocks: DocNode[]): DocNode => createNode('doc', {}, blocks);
const p = (...content: DocNode[]): DocNode => createNode('paragraph', {}, content);
const t = (s: string): DocNode => createText(s);

function mount(doc: DocNode, anchor: number): EditorView {
    const element = document.createElement('div');
    document.body.appendChild(element);
    return new EditorView({ element, doc, extensions: [StarterKit], selection: createSelection(anchor) });
}

function keydown(target: HTMLElement, key: string): KeyboardEvent {
    const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    target.dispatchEvent(e);
    return e;
}

function input(target: HTMLElement, inputType: string, data: string | null = null): void {
    const e = new InputEvent('beforeinput', { inputType, data, bubbles: true, cancelable: true });
    // Chromium's InputEvent has getTargetRanges(); happy-dom's does not.
    Object.defineProperty(e, 'getTargetRanges', { value: () => [] });
    target.dispatchEvent(e);
}

/** What a browser sends for each typed character: keydown, then beforeinput insertText. */
function type(target: HTMLElement, text: string): void {
    for (const ch of text) {
        keydown(target, ch);
        input(target, 'insertText', ch);
    }
}

type RichText = HTMLElement & {
    mentionSource: unknown;
    variables: unknown;
    output: string;
    toolbar: string;
    value: unknown;
    getHTML(): string;
    setHTML(html: string): void;
    getText(): string;
    editor: EditorView;
};

async function make(setup: (el: RichText) => void): Promise<RichText> {
    const el = document.createElement('pdx-rich-text') as RichText;
    setup(el);
    document.body.appendChild(el);
    for (let i = 0; i < 20 && !el.querySelector('.pdx-rt-content'); i++) await new Promise(r => requestAnimationFrame(r));
    if (!el.querySelector('.pdx-rt-content')) throw new Error('pdx-rich-text never built its editing area');
    return el;
}

const content = (el: RichText): HTMLElement => el.querySelector<HTMLElement>('.pdx-rt-content')!;
const options = (): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>('.pdx-rt-suggestions [role="option"]'));
const listShown = (): boolean => {
    const list = document.querySelector<HTMLElement>('.pdx-rt-suggestions');
    return !!list && list.style.display !== 'none';
};
const inline = (el: RichText): string[] => el.editor.state.doc.content[0].content.map(n => n.text ?? n.type);

const PEOPLE = [{ id: 'u1', label: 'Mara Rossi' }, { id: 'u2', label: 'Marco Bianchi' }, { id: 'u3', label: 'Luca Verdi' }];

afterEach(() => { document.body.innerHTML = ''; document.getSelection()?.removeAllRanges(); });

describe('pdx-rich-text — text beside an inline node', () => {
    it('text typed right after an inline node in the middle of a paragraph lands there', () => {
        // p: «a» 1..2, br at 2, «b» 3..4. The caret after the break, before «b».
        const view = mount(docOf(p(t('a'), createNode('hardBreak'), t('b'))), 3);
        const tr = view.createTransaction();
        tr.insertText('X');
        view.dispatch(tr);
        expect(view.state.doc.content[0].content.map((n) => n.text ?? n.type)).toEqual(['a', 'hardBreak', 'Xb']);
    });
});

describe('pdx-rich-text — mentioning a person', () => {
    it('@ma lists the two people whose name holds it; Enter inserts the mention, then a space', async () => {
        const added = vi.fn();
        const el = await make((e) => { e.mentionSource = PEOPLE; e.addEventListener('pdx-mention-add', added); });
        const area = content(el);
        type(area, 'Hi @ma');
        // The first trigger imports the controller. Wait for the cold module before
        // testing the list update, which may itself use an async source.
        await import('../../src/rich-text/view/suggestion-controller.js');
        await vi.waitFor(() => expect(options().map(o => o.textContent)).toEqual(['Mara Rossi', 'Marco Bianchi']));
        // The text keeps the focus, and points at the active option.
        expect(area.getAttribute('aria-activedescendant')).toBe(options()[0].id);
        expect(area.getAttribute('aria-controls')).toBe(document.querySelector('.pdx-rt-suggestions')!.id);

        keydown(area, 'ArrowDown');
        await vi.waitFor(() => expect(options()[1].getAttribute('aria-selected')).toBe('true'));
        expect(area.getAttribute('aria-activedescendant')).toBe(options()[1].id);

        const enter = keydown(area, 'Enter');
        expect(enter.defaultPrevented).toBe(true);
        expect(inline(el)).toEqual(['Hi ', 'mention', ' ']);
        expect(el.editor.state.doc.content[0].content[1].attrs).toEqual({ id: 'u2', label: 'Marco Bianchi', trigger: '@' });
        expect(added).toHaveBeenCalledWith(expect.objectContaining({ detail: { id: 'u2', label: 'Marco Bianchi' } }));
        await vi.waitFor(() => expect(listShown()).toBe(false));
        expect(area.hasAttribute('aria-activedescendant')).toBe(false);
        // The chip on the page: its text, and no caret inside it.
        const chip = area.querySelector<HTMLElement>('.pdx-rt-mention')!;
        expect(chip.textContent).toBe('@Marco Bianchi');
        expect(chip.contentEditable).toBe('false');
        expect(chip.dataset.mention).toBe('u2');
        // Typing goes on after it.
        type(area, 'ok');
        expect(inline(el)).toEqual(['Hi ', 'mention', ' ok']);
    });

    it('a function source searches with what is typed, and its answer fills the list', async () => {
        const search = vi.fn(async (q: string) => PEOPLE.filter(x => x.label.toLowerCase().startsWith(q)));
        const el = await make((e) => { e.mentionSource = search; });
        type(content(el), '@lu');
        await vi.waitFor(() => expect(options().map(o => o.textContent)).toEqual(['Luca Verdi']));
        expect(search).toHaveBeenLastCalledWith('lu');
    });

    it('Backspace after a mention removes it whole', async () => {
        const el = await make((e) => { e.mentionSource = PEOPLE; });
        // p: «Hi » 1..4, mention at 4, « » 5..6: the caret right after the chip.
        el.editor.dispatch(el.editor.createTransaction().setMeta('replaceDoc', docOf(p(t('Hi '), mentionNode('u1', 'Mara Rossi'), t(' ')))));
        el.editor.dispatch(el.editor.createTransaction().setSelection(createSelection(5)));
        input(content(el), 'deleteContentBackward');
        expect(inline(el)).toEqual(['Hi  ']);
    });

    it('Escape closes the list, which stays closed while typing the same mention', async () => {
        const el = await make((e) => { e.mentionSource = PEOPLE; });
        const area = content(el);
        type(area, '@m');
        await vi.waitFor(() => expect(listShown()).toBe(true));
        expect(keydown(area, 'Escape').defaultPrevented).toBe(true);
        await vi.waitFor(() => expect(listShown()).toBe(false));
        type(area, 'a');
        await new Promise(r => setTimeout(r, 0));
        expect(listShown()).toBe(false);
        // Enter is the editor's again: a new paragraph, no mention.
        expect(keydown(area, 'Enter').defaultPrevented).toBe(false);
    });

    it('without a mention source, @ is text and opens nothing', async () => {
        const el = await make(() => {});
        type(content(el), '@ma');
        await new Promise(r => setTimeout(r, 0));
        expect(document.querySelector('.pdx-rt-suggestions')).toBeNull();
        expect(inline(el)).toEqual(['@ma']);
    });

    it('an @ inside a word is not a trigger: an address stays text', async () => {
        const el = await make((e) => { e.mentionSource = PEOPLE; });
        type(content(el), 'mail@ma');
        await new Promise(r => setTimeout(r, 0));
        expect(listShown()).toBe(false);
    });

    it('the HTML round-trips: a span with the id, read back into the same mention', () => {
        const doc = docOf(p(t('Ask '), mentionNode('u1', 'Mara Rossi'), t(' now')));
        expect(toHTML(doc.content)).toBe('<p>Ask <span data-mention="u1">@Mara Rossi</span> now</p>');
        const back = fromHTML(toHTML(doc.content));
        expect(back.content[0].content.map(n => n.text ?? n.type)).toEqual(['Ask ', 'mention', ' now']);
        expect(back.content[0].content[1].attrs).toEqual({ id: 'u1', label: 'Mara Rossi', trigger: '@' });
        // And through the component, as output="html".
        expect(toMarkdown(doc)).toContain('Ask @Mara Rossi now');
        expect(readableText(doc)).toBe('Ask @Mara Rossi now');
    });
});

describe('pdx-rich-text — mail-merge variables', () => {
    const VARS = [{ key: 'customer.name', label: 'Name', group: 'Customer' }, { key: 'order.total', label: 'Total', group: 'Order' }];

    it('the toolbar menu inserts a variable, written {{customer.name}} and read back into a chip', async () => {
        const element = document.createElement('div');
        document.body.appendChild(element);
        const view = new EditorView({ element, doc: docOf(p(t('Dear '))), extensions: [StarterKit], selection: createSelection(6) });
        const bar = document.createElement('div');
        document.body.appendChild(bar);
        renderToolbar(parseToolbarConfig('bold variable'), view, bar, {
            variables: () => VARS.map(v => ({ value: v.key, label: v.label, description: v.group })),
        });
        const button = bar.querySelector<HTMLElement>('[data-menu="variable"]')!;
        expect(button.getAttribute('aria-label')).toBe('Insert variable');
        expect(button.hasAttribute('aria-disabled')).toBe(false);
        button.click();
        const items = Array.from(document.querySelectorAll<HTMLElement>('[role="menu"] [role="menuitem"]'));
        expect(items.map(i => i.textContent)).toEqual(['Customer › Name', 'Order › Total']);
        items[0].click();

        const node = view.state.doc.content[0].content[1];
        expect(node.type).toBe('variable');
        expect(node.attrs.key).toBe('customer.name');
        expect(toHTML(view.state.doc.content)).toBe('<p>Dear <span data-variable="customer.name">{{customer.name}}</span></p>');
        const chip = view.contentDOM.querySelector<HTMLElement>('.pdx-rt-variable')!;
        expect(chip.textContent).toBe('{{customer.name}}');
        expect(chip.contentEditable).toBe('false');

        const back = parseClipboardHTML(toHTML(view.state.doc.content), defaultSchema);
        expect(back[0].content.map(n => n.text ?? n.type)).toEqual(['Dear ', 'variable']);
        expect(back[0].content[1].attrs).toEqual({ key: 'customer.name' });
    });

    it('with no variables the button cannot run, and says so', () => {
        const view = mount(docOf(p(t('x'))), 1);
        const bar = document.createElement('div');
        document.body.appendChild(bar);
        renderToolbar(parseToolbarConfig('variable'), view, bar);
        const button = bar.querySelector<HTMLElement>('[data-menu="variable"]')!;
        expect(button.getAttribute('aria-disabled')).toBe('true');
        button.click();
        expect(document.querySelector('[role="menu"]')).toBeNull();
    });

    it('variables set after the editor is built turn the toolbar button on, and an empty list off', async () => {
        const el = await make((e) => { e.toolbar = 'bold variable'; });
        const button = () => el.querySelector<HTMLElement>('[data-menu="variable"]')!;
        expect(button().getAttribute('aria-disabled')).toBe('true');
        el.variables = VARS;
        await vi.waitFor(() => expect(button().hasAttribute('aria-disabled')).toBe(false));
        el.variables = [];
        await vi.waitFor(() => expect(button().getAttribute('aria-disabled')).toBe('true'));
    });

    it('typing {{ opens the same variables, filtered; Enter inserts one', async () => {
        const el = await make((e) => { e.variables = VARS; });
        const area = content(el);
        type(area, 'Total: {{tot');
        await vi.waitFor(() => expect(options().map(o => o.querySelector('.pdx-mention-item-label')!.textContent)).toEqual(['Total']));
        expect(document.querySelector('.pdx-rt-suggestions')!.getAttribute('aria-label')).toBe('Variables');
        keydown(area, 'Enter');
        expect(inline(el)).toEqual(['Total: ', 'variable', ' ']);
        expect(el.getText()).toBe('Total: {{order.total}} ');
    });

    it('a variable written as markdown is its {{key}}', () => {
        expect(toMarkdown(docOf(p(t('Hi '), variableNode('customer.name'))))).toContain('Hi {{customer.name}}');
    });
});

describe('pdx-rich-text — the sanitizer keeps a mention and a variable only when asked, only on a span', () => {
    it('data-mention and data-variable survive with `mentions`, nowhere else', () => {
        const html = '<span data-mention="u1">@M</span><span data-variable="k">{{k}}</span><p data-mention="x">p</p>';
        expect(sanitizeHTML(html, { mentions: true }))
            .toBe('<span data-mention="u1">@M</span><span data-variable="k">{{k}}</span><p>p</p>');
        expect(sanitizeHTML(html)).toBe('<span>@M</span><span>{{k}}</span><p>p</p>');
    });
});
