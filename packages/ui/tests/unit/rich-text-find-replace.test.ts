// pdx-rich-text's find and replace (#1864). The search runs over the model's text, so a word split
// between a bold and a plain run is one match; Replace all is one transaction and one undo step; and
// the panel opens on Ctrl+F only while the focus is in the editor, leaving the browser its own find
// everywhere else.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { EditorView } from '../../src/rich-text/view/view';
import { StarterKit, MinimalKit } from '../../src/rich-text/extensions/starter-kit';
import { findMatches, replaceAll, replaceMatch } from '../../src/rich-text/extensions/find-replace';
import { createNode, createText } from '../../src/rich-text/model/node';
import { createMark } from '../../src/rich-text/model/mark';
import { createSelection } from '../../src/rich-text/model/selection';
import { toJSON } from '../../src/rich-text/format/json';
import { renderToolbar, parseToolbarConfig } from '../../src/rich-text/toolbar/toolbar';
import type { DocNode } from '../../src/rich-text/model/types';
import type { EditorTransaction } from '../../src/rich-text/state/state';

const para = (...content: DocNode[]): DocNode => createNode('paragraph', {}, content);
const docOf = (...blocks: DocNode[]): DocNode => createNode('doc', {}, blocks);
const bold = (text: string): DocNode => createText(text, [createMark('bold')]);

// «The Hel» with «Hel» bold, then «lo world, hello again, othello.»: «Hello» spans two runs.
const story = (): DocNode => docOf(
    para(createText('The '), bold('Hel'), createText('lo world, hello again, othello.')),
    para(createText('Say hello.')),
);

function mount(doc: DocNode, options: { readonly?: boolean; extensions?: unknown[] } = {}): EditorView {
    const element = document.createElement('div');
    document.body.appendChild(element);
    const view = new EditorView({
        element, doc, selection: createSelection(1),
        extensions: (options.extensions ?? [StarterKit]) as never,
    });
    if (options.readonly) view.contentDOM.removeAttribute('contenteditable');
    view.focus();
    return view;
}

const key = (target: EventTarget, k: string, init: KeyboardEventInit = {}): KeyboardEvent => {
    const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(e);
    return e;
};
const panelOf = (view: EditorView): Promise<HTMLElement> => vi.waitFor(() => {
    const p = view.dom.querySelector<HTMLElement>('.pdx-rt-find');
    if (!p || p.hidden) throw new Error('the find panel is not open');
    return p;
});
const searchField = (panel: HTMLElement) => panel.querySelector<HTMLInputElement>('[name="find"]')!;
const replaceField = (panel: HTMLElement) => panel.querySelector<HTMLInputElement>('[name="replace"]')!;
const type = (input: HTMLInputElement, value: string): void => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
};
const count = (panel: HTMLElement) => panel.querySelector('[role="status"]')!.textContent;
const plain = (view: EditorView) => view.state.doc.content.map((b) => b.content.map((n) => n.text ?? '').join(''));

afterEach(() => {
    document.body.innerHTML = '';
});

describe('pdx-rich-text — find', () => {
    it('finds a word that spans a bold and a plain run, with match case and whole word honoured', () => {
        const doc = story();
        // Case-insensitive by default: «Hello» (two runs), «hello», «othello», and the second block's «hello».
        const all = findMatches(doc, 'hello');
        expect(all).toHaveLength(4);
        // «The » is 1..5, so «Hello» is 5..10 — one match across the bold «Hel» and the plain «lo».
        expect(all[0]).toEqual({ from: 5, to: 10 });
        expect(findMatches(doc, 'hello', { wholeWord: true })).toHaveLength(3);
        expect(findMatches(doc, 'hello', { matchCase: true })).toHaveLength(3);
        expect(findMatches(doc, 'Hello', { matchCase: true, wholeWord: true })).toEqual([{ from: 5, to: 10 }]);
        expect(findMatches(doc, '')).toEqual([]);
    });

    it('does not match across blocks or through an inline atom', () => {
        const doc = docOf(
            para(createText('wor')),
            para(createText('ld and mo'), createNode('mention', { id: 'u1', label: 'x', trigger: '@' }, []), createText('re')),
        );
        expect(findMatches(doc, 'world')).toEqual([]);
        expect(findMatches(doc, 'more')).toEqual([]);
        expect(findMatches(doc, 're')).toHaveLength(1);
    });

    it('treats the query as text, not as a pattern', () => {
        const doc = docOf(para(createText('a.c abc (x)')));
        expect(findMatches(doc, 'a.c')).toEqual([{ from: 1, to: 4 }]);
        expect(findMatches(doc, '(x)')).toEqual([{ from: 9, to: 12 }]);
    });
});

describe('pdx-rich-text — replace', () => {
    it('Replace keeps the marks of the first character it replaces', () => {
        const view = mount(story());
        const [first] = findMatches(view.state.doc, 'hello');
        replaceMatch(first, 'Howdy')(view.state, (tr) => view.dispatch(tr as EditorTransaction));
        const runs = view.state.doc.content[0].content;
        expect(runs.map((n) => [n.text, n.marks.map((m) => m.type)])).toEqual([
            ['The ', []], ['Howdy', ['bold']], [' world, hello again, othello.', []],
        ]);
    });

    it('Replace all changes every match in one transaction, and one Ctrl+Z restores them all', () => {
        const view = mount(story());
        const before = toJSON(view.state.doc);
        const dispatch = vi.spyOn(view, 'dispatch');
        replaceAll(findMatches(view.state.doc, 'hello'), 'bye')(view.state, (tr) => view.dispatch(tr as EditorTransaction));
        expect(dispatch).toHaveBeenCalledTimes(1);
        expect(plain(view)).toEqual(['The bye world, bye again, otbye.', 'Say bye.']);
        key(view.contentDOM, 'z', { ctrlKey: true });
        expect(toJSON(view.state.doc)).toEqual(before);
    });

    it('a Replace all right after typing is an undo step of its own, not merged into the typing', () => {
        const view = mount(story());
        view.dispatch(view.createTransaction().insertText('X', 1));
        const typed = toJSON(view.state.doc);
        replaceAll(findMatches(view.state.doc, 'hello'), 'bye')(view.state, (tr) => view.dispatch(tr as EditorTransaction));
        key(view.contentDOM, 'z', { ctrlKey: true });
        expect(toJSON(view.state.doc), 'the typing stays').toEqual(typed);
    });
});

describe('pdx-rich-text — the find panel', () => {
    it('opens on Ctrl+F with the focus in the editor, with the search field focused', async () => {
        const view = mount(story());
        const e = key(view.contentDOM, 'f', { ctrlKey: true });
        expect(e.defaultPrevented).toBe(true);
        const panel = await panelOf(view);
        expect(view.dom.contains(panel)).toBe(true);
        await vi.waitFor(() => expect(document.activeElement).toBe(searchField(panel)));
    });

    it('does not take Ctrl+F when the focus is elsewhere on the page, nor without the extension', async () => {
        const view = mount(story());
        const outside = document.createElement('input');
        document.body.appendChild(outside);
        outside.focus();
        const e = key(outside, 'f', { ctrlKey: true });
        expect(e.defaultPrevented).toBe(false);

        const bare = mount(story(), { extensions: [MinimalKit] });
        const e2 = key(bare.contentDOM, 'f', { ctrlKey: true });
        expect(e2.defaultPrevented).toBe(false);
        await new Promise((r) => setTimeout(r, 50));
        expect(view.dom.querySelector('.pdx-rt-find')).toBeNull();
        expect(bare.dom.querySelector('.pdx-rt-find')).toBeNull();
    });

    it('counts the matches, moves with Enter and Shift+Enter, and Escape puts the caret back', async () => {
        const view = mount(story());
        key(view.contentDOM, 'f', { ctrlKey: true });
        const panel = await panelOf(view);
        const field = searchField(panel);
        type(field, 'hello');
        expect(count(panel)).toBe('1 of 4');
        key(field, 'Enter');
        expect(count(panel)).toBe('2 of 4');
        key(field, 'Enter', { shiftKey: true });
        key(field, 'Enter', { shiftKey: true });
        expect(count(panel), 'Shift+Enter wraps to the last').toBe('4 of 4');
        type(field, 'nowhere');
        expect(count(panel)).toBe('No results');
        key(field, 'Escape');
        expect(panel.isConnected && !panel.hidden).toBe(false);
        expect(document.activeElement).toBe(view.contentDOM);
        expect(view.state.selection).toMatchObject({ anchor: 1, head: 1 });
    });

    it('Ctrl+H opens it with replace; Replace and Replace all edit, and the count follows', async () => {
        const view = mount(story());
        key(view.contentDOM, 'h', { ctrlKey: true });
        const panel = await panelOf(view);
        type(searchField(panel), 'hello');
        expect(replaceField(panel).closest('[hidden]')).toBeNull();
        type(replaceField(panel), 'bye');
        panel.querySelector<HTMLButtonElement>('[data-action="replace"]')!.click();
        expect(plain(view)[0]).toBe('The bye world, hello again, othello.');
        expect(count(panel)).toBe('1 of 3');
        panel.querySelector<HTMLButtonElement>('[data-action="replaceAll"]')!.click();
        expect(plain(view)).toEqual(['The bye world, bye again, otbye.', 'Say bye.']);
        expect(count(panel)).toBe('No results');
    });

    it('offers no replace in a read-only editor', async () => {
        const view = mount(story(), { readonly: true });
        const bar = document.createElement('div');
        document.body.appendChild(bar);
        renderToolbar(parseToolbarConfig('find'), view, bar);
        bar.querySelector<HTMLButtonElement>('[data-panel="find"]')!.click();
        const panel = await panelOf(view);
        expect(panel.querySelector('[name="replace"]')).toBeNull();
        expect(panel.querySelector('[data-action="toggleReplace"]')).toBeNull();
        type(searchField(panel), 'hello');
        expect(count(panel)).toBe('1 of 4');
    });
});
