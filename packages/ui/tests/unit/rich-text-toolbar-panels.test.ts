// The toolbar's new buttons (#1696): a table button with an 8×8 size grid, and the row and column
// operations once the caret is in a table; text and highlight colour panels with the theme's swatches;
// subscript, superscript, indent, outdent and clear formatting. A button whose command cannot run says
// so with aria-disabled and stays focusable; aria-pressed belongs to the buttons that toggle a mark.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { EditorView } from '../../src/rich-text/view/view';
import { StarterKit } from '../../src/rich-text/extensions/starter-kit';
import { createNode, createText } from '../../src/rich-text/model/node';
import { createSelection } from '../../src/rich-text/model/selection';
import { parseToolbarConfig, renderToolbar, updateToolbarState, TOOLBAR_PRESETS } from '../../src/rich-text/toolbar/toolbar';
import type { DocNode } from '../../src/rich-text/model/types';

const para = (t: string): DocNode => createNode('paragraph', {}, [createText(t)]);
const docOf = (...children: DocNode[]): DocNode => createNode('doc', {}, children);
const list = (...items: string[]): DocNode =>
    createNode('bulletList', {}, items.map((t) => createNode('listItem', {}, [para(t)])));

function mount(doc: DocNode, anchor: number, head = anchor, toolbar = 'full'): { view: EditorView; bar: HTMLElement } {
    const element = document.createElement('div');
    const bar = document.createElement('div');
    document.body.append(bar, element);
    const view = new EditorView({
        element, doc, extensions: [StarterKit], selection: createSelection(anchor, head),
        onUpdate: (state) => updateToolbarState(bar, state),
    });
    renderToolbar(parseToolbarConfig(toolbar), view, bar);
    return { view, bar };
}

const byName = (bar: HTMLElement, name: string): HTMLButtonElement => {
    const found = Array.from(bar.querySelectorAll<HTMLButtonElement>('.pdx-rt-toolbar-btn'))
        .find((b) => b.getAttribute('aria-label')?.startsWith(name));
    if (!found) throw new Error(`no toolbar button named ${name}`);
    return found;
};
const press = (el: Element, key: string): void => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
};
const panel = (): HTMLElement | null => document.querySelector<HTMLElement>('.pdx-rt-panel');
/** Click `button` and wait for what it opens: the panels are loaded on their first opening. */
const openFrom = (button: HTMLElement, selector = '.pdx-rt-panel'): Promise<HTMLElement> => {
    button.click();
    return vi.waitFor(() => {
        const opened = document.querySelector<HTMLElement>(selector);
        if (!opened) throw new Error(`${selector} is not open`);
        return opened;
    });
};

afterEach(() => {
    document.body.innerHTML = '';
    document.documentElement.removeAttribute('style');
});

describe('pdx-rich-text toolbar — the new buttons and the presets', () => {
    it('full has every new button; standard has table, colours and clear formatting', () => {
        const names = (preset: string): string[] => parseToolbarConfig(TOOLBAR_PRESETS[preset]).flat().map((i) => i.name);
        expect(names('full')).toEqual(expect.arrayContaining(['table', 'textColor', 'highlightColor', 'subscript', 'superscript', 'indent', 'outdent', 'clearFormatting']));
        expect(names('standard')).toEqual(expect.arrayContaining(['table', 'textColor', 'highlightColor', 'clearFormatting']));
        expect(names('standard')).not.toContain('subscript');
    });

    it('each new button is named from the strings', () => {
        const { bar } = mount(docOf(para('Hello')), 1);
        for (const name of ['Table', 'Text color', 'Highlight color', 'Subscript', 'Superscript', 'Increase indent', 'Decrease indent', 'Clear formatting']) {
            expect(byName(bar, name).title).toBe(name);
        }
    });
});

describe('pdx-rich-text toolbar — aria-disabled and aria-pressed', () => {
    // Since #1855 a paragraph indents outside a list too: indent can run there, and outdent cannot
    // until the paragraph is indented.
    it('outside a list at no indent, outdent is aria-disabled and still focusable; a press runs nothing', () => {
        const { view, bar } = mount(docOf(para('Hello')), 1);
        expect(byName(bar, 'Increase indent').hasAttribute('aria-disabled')).toBe(false);
        const outdent = byName(bar, 'Decrease indent');
        expect(outdent.getAttribute('aria-disabled')).toBe('true');
        expect(outdent.disabled, 'a disabled button leaves the arrow keys\' path').toBe(false);
        const exec = vi.spyOn(view, 'execCommand');
        outdent.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 1 }));
        outdent.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
        expect(exec).not.toHaveBeenCalled();
    });

    it('the control: on the second item of a list, indent can run and does', () => {
        // ul > li(p(one)), li(p(two)): the caret in «two».
        const { view, bar } = mount(docOf(list('one', 'two')), 10);
        const indent = byName(bar, 'Increase indent');
        expect(indent.hasAttribute('aria-disabled')).toBe(false);
        indent.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 1 }));
        const outer = view.state.doc.content[0];
        expect(outer.content).toHaveLength(1);
        expect(outer.content[0].content[1].type, 'the second item went under the first').toBe('bulletList');
    });

    it('aria-pressed is on the buttons that toggle a mark, and only on them', () => {
        const { view, bar } = mount(docOf(para('H2O')), 2, 3);
        expect(byName(bar, 'Subscript').getAttribute('aria-pressed')).toBe('false');
        expect(byName(bar, 'Undo').hasAttribute('aria-pressed')).toBe(false);
        expect(byName(bar, 'Clear formatting').hasAttribute('aria-pressed')).toBe(false);
        byName(bar, 'Subscript').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 1 }));
        expect(view.state.doc.content[0].content[1].marks[0].type).toBe('subscript');
        expect(byName(bar, 'Subscript').getAttribute('aria-pressed')).toBe('true');
    });
});

describe('pdx-rich-text toolbar — the table button', () => {
    it('outside a table it opens an 8×8 size grid; the arrows choose 3 × 2 and Enter inserts it', async () => {
        const { view, bar } = mount(docOf(para('Intro')), 3);
        const table = byName(bar, 'Table');
        expect(table.getAttribute('aria-haspopup')).toBe('dialog');
        const dialog = await openFrom(table);
        expect(dialog?.getAttribute('role')).toBe('dialog');
        expect(dialog?.getAttribute('aria-label')).toBe('Insert table');
        const cells = Array.from(dialog!.querySelectorAll<HTMLButtonElement>('.pdx-rt-size-cell'));
        expect(cells).toHaveLength(64);
        expect(cells[0].getAttribute('aria-label')).toBe('1 × 1');
        expect(document.activeElement).toBe(cells[0]);

        press(cells[0], 'ArrowDown');
        press(document.activeElement!, 'ArrowDown');
        press(document.activeElement!, 'ArrowRight');
        expect(document.activeElement?.getAttribute('aria-label')).toBe('3 × 2');
        expect(dialog!.querySelectorAll('.pdx-rt-size-cell.pdx-rt-size-on')).toHaveLength(6);
        press(document.activeElement!, 'Enter');

        expect(panel(), 'the panel closes once the table is in').toBeNull();
        const inserted = view.state.doc.content[1];
        expect(inserted.type).toBe('table');
        expect(inserted.content).toHaveLength(3);
        expect(inserted.content[0].content).toHaveLength(2);
    });

    it('Escape closes the grid and gives the focus back to the button; nothing is inserted', async () => {
        const { view, bar } = mount(docOf(para('Intro')), 3);
        const table = byName(bar, 'Table');
        await openFrom(table);
        press(document.activeElement!, 'Escape');
        expect(panel()).toBeNull();
        expect(document.activeElement).toBe(table);
        expect(table.getAttribute('aria-expanded')).toBe('false');
        expect(view.state.doc.content).toHaveLength(1);
    });

    it('inside a table it opens the row and column menu; a row that is the last cannot be deleted', async () => {
        const { view, bar } = mount(docOf(para('Intro')), 3);
        ((await openFrom(byName(bar, 'Table'))).querySelector('.pdx-rt-size-cell') as HTMLButtonElement).click(); // 1 × 1
        expect(byName(bar, 'Table').getAttribute('aria-haspopup')).toBe('menu');

        const menu = await openFrom(byName(bar, 'Table'), '[role="menu"]');
        const items = Array.from(menu.querySelectorAll('[role="menuitem"]'));
        expect(items.map((i) => i.textContent)).toEqual(['Insert row above', 'Insert row below', 'Insert column before',
            'Insert column after', 'Delete row', 'Delete column', 'Merge cells', 'Split cell', 'Header row',
            'Header column', 'Delete table']);
        expect(items[4].getAttribute('aria-disabled'), 'the only row').toBe('true');
        (items[1] as HTMLElement).click();
        expect(view.state.doc.content[1].content).toHaveLength(2);
    });
});

describe('pdx-rich-text toolbar — the colour panels', () => {
    it('a swatch takes the theme\'s colour for its role, resolved, and colours the selection with it', async () => {
        document.documentElement.style.setProperty('--pdx-color-danger-ink', 'rgb(180, 20, 20)');
        const { view, bar } = mount(docOf(para('Hello world')), 6, 11);
        const dialog = await openFrom(byName(bar, 'Text color'));
        expect(dialog.getAttribute('aria-label')).toBe('Text color');
        const danger = dialog.querySelector<HTMLButtonElement>('.pdx-rt-swatch[aria-label="Danger"]')!;
        expect(danger.dataset.color, 'the colour stored is the value, not the token').toBe('rgb(180, 20, 20)');
        danger.click();
        expect(panel()).toBeNull();
        const marks = view.state.doc.content[0].content.flatMap((n) => n.marks);
        expect(marks).toEqual([{ type: 'textColor', attrs: { color: 'rgb(180, 20, 20)' } }]);
    });

    it('the highlight panel uses the soft tints, and Remove color takes the colour off', async () => {
        document.documentElement.style.setProperty('--pdx-color-warning-soft', 'rgb(255, 240, 180)');
        const { view, bar } = mount(docOf(para('Hello world')), 6, 11);
        (await openFrom(byName(bar, 'Highlight color'))).querySelector<HTMLButtonElement>('.pdx-rt-swatch[aria-label="Warning"]')!.click();
        expect(view.state.doc.content[0].content.flatMap((n) => n.marks)).toEqual([{ type: 'highlight', attrs: { color: 'rgb(255, 240, 180)' } }]);
        (await openFrom(byName(bar, 'Highlight color'))).querySelector<HTMLButtonElement>('.pdx-rt-color-remove')!.click();
        expect(view.state.doc.content[0].content.flatMap((n) => n.marks)).toEqual([]);
    });

    it('the panel offers a custom colour through pdx-color-picker', async () => {
        const { bar } = mount(docOf(para('Hello world')), 6, 11);
        const picker = (await openFrom(byName(bar, 'Text color'))).querySelector('pdx-color-picker');
        expect(picker).not.toBeNull();
        expect(picker!.getAttribute('label')).toBe('Custom color');
    });
});
