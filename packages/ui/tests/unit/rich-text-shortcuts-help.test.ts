// pdx-rich-text lists its keyboard shortcuts (#1871): a dialog opened by Alt+0 and by the `shortcuts`
// toolbar item, built from the keymaps of the extensions the editor has when it opens — never from a
// hand-written list — and the toolbar's names read their shortcut from the same keymaps.
//
// The focus trap and the keyboard inside the dialog are measured in a browser: rich-text.manifest.ts,
// the `rich-text-shortcuts` scenario.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getComponentStrings } from '@pdxui/core';
import '../../src/rich-text/pdx-rich-text.pdx';
import { createEditorState } from '../../src/rich-text/state/state';
import { StarterKit } from '../../src/rich-text/extensions/starter-kit';
import { Bold, Italic, Strike } from '../../src/rich-text/extensions/marks';
import { Paragraph } from '../../src/rich-text/extensions/nodes';
import { toggleMark } from '../../src/rich-text/commands/base';
import { shortcut, type Extension } from '../../src/rich-text/state/plugin';
import { shortcutRows } from '../../src/rich-text/view/shortcuts';
import { keyString, formatKey } from '../../src/rich-text/view/keys';

const settle = (ms = 100): Promise<void> => new Promise(r => setTimeout(r, ms));

type Editor = HTMLElement & {
    setHTML(markup: string): void;
    extensions: Extension[];
    editor: { state: { selection: { anchor: number; head: number } }; contentDOM: HTMLElement };
};

async function mountEditor(attrs: Record<string, string> = {}, extensions?: Extension[]): Promise<Editor> {
    const el = document.createElement('pdx-rich-text') as Editor;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (extensions) el.extensions = extensions;
    document.body.appendChild(el);
    await settle();
    await settle();
    return el;
}

const content = (el: HTMLElement): HTMLElement => el.querySelector<HTMLElement>('[role="textbox"]')!;
const buttonName = (el: HTMLElement, selector: string): string | null =>
    el.querySelector(`.pdx-rt-toolbar-btn${selector}`)?.getAttribute('aria-label') ?? null;

function keydown(target: HTMLElement, init: KeyboardEventInit): void {
    target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
}

/** The open dialog's rows as `name → keys`. */
function dialogRows(): Map<string, string[]> {
    const rows = new Map<string, string[]>();
    for (const dt of document.querySelectorAll('pdx-dialog .pdx-rt-shortcuts dt')) {
        const dd = dt.nextElementSibling!;
        rows.set(dt.textContent!.trim(), Array.from(dd.querySelectorAll('kbd')).map(k => k.textContent!.trim()));
    }
    return rows;
}

describe('pdx-rich-text keyboard shortcuts — built from the keymaps (#1871)', () => {
    beforeEach(() => { document.body.innerHTML = ''; });

    it('every key of StarterKit\'s keymap has a row, and every row a name the library registers', () => {
        const state = createEditorState({ extensions: [StarterKit] });
        const keys = Object.keys(state.keymap);
        expect(keys.length, 'nothing to list: the kit has no keymap').toBeGreaterThan(20);
        const rows = shortcutRows(state.keymap);
        const listed = new Set(rows.flatMap(r => r.keys));
        expect(keys.filter(k => !listed.has(k)), 'keys the dialog would not list').toEqual([]);
        const strings = getComponentStrings('rich-text')();
        expect(rows.filter(r => !strings[r.label]).map(r => r.label), 'rows without a registered name').toEqual([]);
        expect(new Set(rows.map(r => r.group))).toEqual(new Set(['text', 'blocks', 'lists', 'editing']));
    });

    it('removing an extension removes its rows', () => {
        const labels = (exts: Extension[]): string[] =>
            shortcutRows(createEditorState({ extensions: [Paragraph, ...exts] }).keymap).map(r => r.label);
        expect(labels([Bold, Italic, Strike])).toEqual(['bold', 'italic', 'strike']);
        expect(labels([Bold, Italic])).toEqual(['bold', 'italic']);
    });

    it('a key extensions share is listed under each: Tab indents a list item, moves to the next cell and inserts a suggestion', async () => {
        const el = await mountEditor({ toolbar: 'bold' });
        (el as unknown as { mentionSource: unknown }).mentionSource = [{ id: 'a', label: 'Ada' }];
        await settle();
        const rows = shortcutRows((el.editor as unknown as { state: { keymap: Record<string, never> } }).state.keymap);
        const tab = rows.filter(r => r.keys.includes('Tab')).map(r => r.label).sort();
        expect(tab).toEqual(['indent', 'nextCell', 'suggestionInsert']);
    });

    it('Alt+0 in the text opens the dialog, grouped, with the keys written for the platform', async () => {
        const el = await mountEditor({ toolbar: 'bold' });
        content(el).focus();
        keydown(content(el), { key: '0', code: 'Digit0', altKey: true });
        // The dialog's module is imported on first use: wait for it, not for a fixed time.
        const dialog = await vi.waitFor(() => {
            const d = document.querySelector<HTMLElement & { open: boolean }>('pdx-dialog');
            expect(d, 'Alt+0 opened no dialog').toBeTruthy();
            expect(d!.open).toBe(true);
            expect(d!.querySelector('.pdx-rt-shortcuts h3'), 'the dialog has no content yet').toBeTruthy();
            return d!;
        });
        expect(dialog!.querySelector('[role="dialog"]')!.getAttribute('aria-label')).toBe('Keyboard shortcuts');
        const groups = Array.from(dialog!.querySelectorAll('.pdx-rt-shortcuts h3')).map(h => h.textContent!.trim());
        expect(groups).toEqual(['Text', 'Blocks', 'Lists', 'Editing']);
        const rows = dialogRows();
        expect(rows.get('Bold')).toEqual(['Ctrl+B']);
        expect(rows.get('Redo')).toEqual(['Ctrl+Y', 'Ctrl+Shift+Z']);
        expect(rows.get('Heading 4')).toEqual(['Ctrl+Alt+4']);
        expect(rows.get('Bullet list')).toEqual(['Ctrl+Shift+8']);
        expect(rows.get('Link')).toEqual(['Ctrl+K']);
        expect(rows.get('Find')).toEqual(['Ctrl+F']);
        expect(rows.get('Keyboard shortcuts')).toEqual(['Alt+0']);
        for (const [name, keys] of rows) expect(keys.length, `${name} has no keys`).toBeGreaterThan(0);
    });

    it('closing the dialog gives the text its focus back at the same selection', async () => {
        const el = await mountEditor({ toolbar: 'bold' });
        el.setHTML('<p>Hello world</p>');
        await settle();
        content(el).focus();
        const view = el.editor as unknown as { state: { selection: { anchor: number; head: number } }; dispatch(tr: unknown): void };
        const { createTransaction } = await import('../../src/rich-text/state/state');
        const { createSelection } = await import('../../src/rich-text/model/selection');
        view.dispatch(createTransaction(view.state as never).setSelection(createSelection(3, 7)));
        keydown(content(el), { key: '0', code: 'Digit0', altKey: true });
        const close = await vi.waitFor(() => {
            const c = document.querySelector<HTMLButtonElement>('pdx-dialog [data-part="close"]');
            expect(c, 'the dialog has no close button').toBeTruthy();
            return c!;
        });
        close.click();
        await vi.waitFor(() => {
            expect(document.querySelector('pdx-dialog'), 'the closed dialog is left in the page').toBeNull();
            expect(document.activeElement).toBe(content(el));
        });
        expect([view.state.selection.anchor, view.state.selection.head]).toEqual([3, 7]);
    });

    it('the `shortcuts` toolbar item opens it too, and is in the full preset', async () => {
        const el = await mountEditor({ toolbar: 'full' });
        const btn = el.querySelector<HTMLButtonElement>('.pdx-rt-toolbar-btn[data-command="showShortcuts"]');
        expect(btn, 'no shortcuts button in the full toolbar').toBeTruthy();
        expect(btn!.getAttribute('aria-label')).toBe('Keyboard shortcuts (Alt+0)');
        btn!.click();
        await vi.waitFor(() => expect(document.querySelector('pdx-dialog .pdx-rt-shortcuts')).toBeTruthy());
    });
});

describe('pdx-rich-text toolbar names — their shortcut read from the keymaps (#1871)', () => {
    beforeEach(() => { document.body.innerHTML = ''; });

    it('the bold button still reads «Bold (Ctrl+B)», and the others with a shortcut say it', async () => {
        const el = await mountEditor({ toolbar: 'bold strike highlight | link | indent | undo redo | find' });
        expect(buttonName(el, '[data-command="toggleBold"]')).toBe('Bold (Ctrl+B)');
        expect(buttonName(el, '[data-command="toggleStrike"]')).toBe('Strikethrough (Ctrl+Shift+X)');
        expect(buttonName(el, '[data-command="toggleHighlight"]')).toBe('Highlight (Ctrl+Shift+H)');
        expect(buttonName(el, '[data-panel="link"]')).toBe('Link (Ctrl+K)');
        expect(buttonName(el, '[data-command="undo"]')).toBe('Undo (Ctrl+Z)');
        expect(buttonName(el, '[data-command="redo"]')).toBe('Redo (Ctrl+Y)');
        expect(buttonName(el, '[data-panel="find"]')).toBe('Find (Ctrl+F)');
        // Tab indents only in a list, and on a toolbar button it moves the focus: a key with no modifier
        // is not a button's shortcut.
        expect(buttonName(el, '[data-command="indentBlock"]')).toBe('Increase indent');
    });

    it('the name follows the keymap the editor has: bold bound to Ctrl+Q says so', async () => {
        const boldOnQ: Extension = { ...Bold, keymap: () => ({ 'Mod-q': shortcut('bold', 'text', toggleMark('bold')) }) };
        const el = await mountEditor({ toolbar: 'bold italic' }, [Paragraph, boldOnQ, Italic]);
        expect(buttonName(el, '[data-command="toggleBold"]')).toBe('Bold (Ctrl+Q)');
        expect(buttonName(el, '[data-command="toggleItalic"]')).toBe('Italic (Ctrl+I)');
    });
});

describe('the key of a key press, and how it is written (#1871)', () => {
    const ev = (init: KeyboardEventInit): KeyboardEvent => new KeyboardEvent('keydown', init);

    it('reads the digit from the key\'s code under Ctrl+Shift: Ctrl+Shift+8 types «*» on a US layout', () => {
        expect(keyString(ev({ key: '*', code: 'Digit8', ctrlKey: true, shiftKey: true }), false)).toBe('Mod-Shift-8');
        expect(keyString(ev({ key: '&', code: 'Digit7', ctrlKey: true, shiftKey: true }), false)).toBe('Mod-Shift-7');
        // The control: Shift alone types the character, and a binding never sees a digit.
        expect(keyString(ev({ key: '*', code: 'Digit8', shiftKey: true }), false)).toBe('Shift-*');
    });

    it('takes Cmd for Mod on an Apple platform, where Ctrl is a key of its own; Ctrl elsewhere', () => {
        expect(keyString(ev({ key: 'b', code: 'KeyB', metaKey: true }), true)).toBe('Mod-b');
        expect(keyString(ev({ key: 'b', code: 'KeyB', ctrlKey: true }), true)).toBe('Ctrl-b');
        expect(keyString(ev({ key: 'b', code: 'KeyB', ctrlKey: true }), false)).toBe('Mod-b');
        expect(keyString(ev({ key: 'b', code: 'KeyB', metaKey: true }), false)).toBe('Meta-b');
    });

    it('reads the key from its code under Option on a Mac, which types a character there', () => {
        expect(keyString(ev({ key: 'º', code: 'Digit0', altKey: true }), true)).toBe('Alt-0');
        expect(keyString(ev({ key: 'ƒ', code: 'KeyF', altKey: true, metaKey: true }), true)).toBe('Mod-Alt-f');
        // AltGr on Windows is Ctrl+Alt and types the character: AltGr+2 is «²» on a German layout.
        expect(keyString(ev({ key: '²', code: 'Digit2', altKey: true, ctrlKey: true }), false)).toBe('Mod-Alt-²');
    });

    it('Ctrl+Shift+8 in the text makes a bullet list, though the key types «*»', async () => {
        document.body.innerHTML = '';
        const el = await mountEditor({ toolbar: 'bold' });
        el.setHTML('<p>One</p>');
        await settle();
        content(el).focus();
        keydown(content(el), { key: '*', code: 'Digit8', ctrlKey: true, shiftKey: true });
        await settle();
        expect(content(el).querySelector('ul > li'), 'Ctrl+Shift+8 made no list').toBeTruthy();
    });

    it('writes a key for the platform', () => {
        expect(formatKey('Mod-Shift-z', false)).toBe('Ctrl+Shift+Z');
        expect(formatKey('Mod-Shift-z', true)).toBe('⌘⇧Z');
        expect(formatKey('Mod-Alt-4', true)).toBe('⌘⌥4');
        expect(formatKey('Alt-0', false)).toBe('Alt+0');
        expect(formatKey('ArrowDown', false)).toBe('↓');
        expect(formatKey('Escape', false)).toBe('Esc');
        expect(formatKey('Shift-Enter', false)).toBe('Shift+Enter');
    });
});
