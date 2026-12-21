// pdx-rich-text's tables are edited as tables (#1862): a rectangle of cells is selected, merged and split
// back; Tab moves between cells and adds a row at the end; a column has a width, a cell a background,
// the first column can be headers. A paragraph always follows a table, so the keyboard can leave it.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { EditorView } from '../../src/rich-text/view/view';
import { StarterKit } from '../../src/rich-text/extensions/starter-kit';
import { createNode, createText, isText, nodeSize } from '../../src/rich-text/model/node';
import { createSelection } from '../../src/rich-text/model/selection';
import { toHTML, fromHTML } from '../../src/rich-text/format/html';
import { defaultSchema } from '../../src/rich-text/model/schema';
import { parseToolbarConfig, renderToolbar, updateToolbarState } from '../../src/rich-text/toolbar/toolbar';
import { setCellBackground, setColumnWidths, cellSelection } from '../../src/rich-text/table/table-commands';
import type { CommandFn } from '../../src/rich-text/state/plugin';
import type { DocNode } from '../../src/rich-text/model/types';

const para = (t: string): DocNode => createNode('paragraph', {}, [createText(t)]);
const cell = (t: string, attrs: Record<string, unknown> = {}): DocNode =>
    createNode('tableCell', { header: false, colspan: 1, rowspan: 1, ...attrs }, [para(t)]);
const row = (...cells: DocNode[]): DocNode => createNode('tableRow', {}, cells);
const table = (attrs: Record<string, unknown>, ...rows: DocNode[]): DocNode => createNode('table', attrs, rows);
const docOf = (...blocks: DocNode[]): DocNode => createNode('doc', {}, blocks);
/** A rows × cols table whose cells read `r0c0`, `r0c1`…, with a paragraph after it. */
const grid = (rows: number, cols: number): DocNode => docOf(table({}, ...Array.from({ length: rows }, (_, r) =>
    row(...Array.from({ length: cols }, (_, c) => cell(`r${r}c${c}`))))), para('after'));

/** The position where the text `needle` starts. */
function posOf(doc: DocNode, needle: string): number {
    let found = -1;
    const walk = (nodes: readonly DocNode[], base: number): void => {
        let offset = base;
        for (const n of nodes) {
            if (found >= 0) return;
            if (isText(n)) { if (n.text === needle) { found = offset; return; } } else walk(n.content, offset + 1);
            offset += nodeSize(n);
        }
    };
    walk(doc.content, 0);
    if (found < 0) throw new Error(`no text ${needle}`);
    return found;
}

/** The table as text: rows split by `/`, cells by `|`, a span written `[2x1]`, a header `*`. */
function shape(t: DocNode): string {
    return t.content.map((r) => r.content.map((c) => {
        const span = (c.attrs.colspan as number) > 1 || (c.attrs.rowspan as number) > 1 ? `[${c.attrs.colspan}x${c.attrs.rowspan}]` : '';
        const text = c.content.map((p) => p.content.map((x) => x.text ?? '').join('')).filter(Boolean).join('+');
        return `${c.attrs.header ? '*' : ''}${text}${span}`;
    }).join('|')).join(' / ');
}

function mount(doc: DocNode, anchor: number, head = anchor): EditorView {
    const element = document.createElement('div');
    document.body.appendChild(element);
    return new EditorView({ element, doc, extensions: [StarterKit], selection: createSelection(anchor, head) });
}
const run = (view: EditorView, command: CommandFn): boolean => command(view.state, (tr) => view.dispatch(tr as never));
const key = (view: EditorView, k: string, shiftKey = false): boolean => {
    const e = new KeyboardEvent('keydown', { key: k, shiftKey, bubbles: true, cancelable: true });
    view.contentDOM.dispatchEvent(e);
    return e.defaultPrevented;
};
/** The text of the cell the caret is in. */
const caretCell = (view: EditorView): string => {
    const at = view.state.selection.head;
    const doc = view.state.doc;
    let text = '';
    const walk = (nodes: readonly DocNode[], base: number): void => {
        let offset = base;
        for (const n of nodes) {
            const size = nodeSize(n);
            if (!isText(n) && at > offset && at < offset + size) {
                if (n.type === 'tableCell') text = n.content.map((p) => p.content.map((x) => x.text ?? '').join('')).join('+');
                walk(n.content, offset + 1);
            }
            offset += size;
        }
    };
    walk(doc.content, 0);
    return text;
};

afterEach(() => {
    document.body.innerHTML = '';
    document.documentElement.removeAttribute('style');
});

describe('pdx-rich-text tables — merge and split', () => {
    it('merging a 2×2 selection gives one cell spanning two by two; splitting it gives the four cells back', () => {
        const doc = grid(3, 3);
        const view = mount(doc, posOf(doc, 'r0c0'), posOf(doc, 'r1c1') + 2);
        expect(view.canExecCommand('mergeCells')).toBe(true);
        expect(view.execCommand('mergeCells')).toBe(true);
        expect(shape(view.state.doc.content[0])).toBe('r0c0+r0c1+r1c0+r1c1[2x2]|r0c2 / r1c2 / r2c0|r2c1|r2c2');
        // The caret is in the merged cell: split it.
        expect(caretCell(view)).toBe('r0c0+r0c1+r1c0+r1c1');
        expect(view.execCommand('splitCell')).toBe(true);
        expect(shape(view.state.doc.content[0])).toBe('r0c0+r0c1+r1c0+r1c1||r0c2 / ||r1c2 / r2c0|r2c1|r2c2');
    });

    it('the control: one cell does not merge, a cell that spans nothing does not split', () => {
        const doc = grid(2, 2);
        const view = mount(doc, posOf(doc, 'r0c0') + 1);
        expect(view.canExecCommand('mergeCells')).toBe(false);
        expect(view.canExecCommand('splitCell')).toBe(false);
        // Outside the table neither applies.
        const outside = mount(doc, posOf(doc, 'after'));
        expect(outside.canExecCommand('mergeCells')).toBe(false);
    });

    it('a selection that cuts a merged cell grows to hold all of it', () => {
        const doc = docOf(table({},
            row(cell('a', { colspan: 2 }), cell('b')),
            row(cell('c'), cell('d'), cell('e')),
            row(cell('f'), cell('g'), cell('h'))), para('after'));
        // From «d» up to «b»: the rectangle cuts «a», so it grows to its column, and then holds «c» and
        // «e» too. The merged cell is all of the two rows: the second, left with no cell, goes.
        const view = mount(doc, posOf(doc, 'd'), posOf(doc, 'b') + 1);
        view.execCommand('mergeCells');
        expect(shape(view.state.doc.content[0])).toBe('a+b+c+d+e[3x1] / f|g|h');
    });

    it('empty cells add no empty paragraphs to the merged one', () => {
        const doc = docOf(table({}, row(cell('a'), cell('')), row(cell(''), cell('d'))), para('after'));
        const view = mount(doc, posOf(doc, 'a'), posOf(doc, 'd') + 1);
        view.execCommand('mergeCells');
        expect(view.state.doc.content[0].content[0].content[0].content).toHaveLength(2);
    });

    it('the selected cells are announced with aria-selected, and only while selected', async () => {
        const doc = grid(2, 2);
        const view = mount(doc, posOf(doc, 'r0c0'), posOf(doc, 'r1c0') + 1);
        // The table's DOM side is a chunk the first table loads.
        await vi.waitFor(() => {
            const cells = Array.from(view.contentDOM.querySelectorAll('[role="gridcell"], [role="columnheader"]'));
            expect(cells.map((c) => c.getAttribute('aria-selected'))).toEqual(['true', 'false', 'true', 'false']);
        });
        view.dispatch(view.createTransaction().setSelection(createSelection(posOf(doc, 'r0c0'))));
        expect(view.contentDOM.querySelectorAll('[aria-selected="true"]')).toHaveLength(0);
    });
});

describe('pdx-rich-text tables — rows and columns around merged cells', () => {
    const merged = (): DocNode => docOf(table({},
        row(cell('m', { colspan: 2, rowspan: 2 }), cell('r0c2')),
        row(cell('r1c2')),
        row(cell('r2c0'), cell('r2c1'), cell('r2c2'))), para('after'));

    it('a row added inside a merged cell makes it one row taller', () => {
        const doc = merged();
        const view = mount(doc, posOf(doc, 'r0c2') + 1);
        view.execCommand('addRowAfter');
        expect(shape(view.state.doc.content[0])).toBe('m[2x3]|r0c2 /  / r1c2 / r2c0|r2c1|r2c2');
    });

    it('a deleted row and a deleted column shrink the cell that spans them', () => {
        const doc = merged();
        const view = mount(doc, posOf(doc, 'r1c2') + 1);
        view.execCommand('deleteRow');
        expect(shape(view.state.doc.content[0])).toBe('m[2x1]|r0c2 / r2c0|r2c1|r2c2');
        view.dispatch(view.createTransaction().setSelection(createSelection(posOf(view.state.doc, 'r2c1') + 1)));
        view.execCommand('deleteColumn');
        expect(shape(view.state.doc.content[0])).toBe('m|r0c2 / r2c0|r2c2');
    });
});

describe('pdx-rich-text tables — Tab', () => {
    it('moves to the next cell and back, across rows', () => {
        const doc = grid(2, 2);
        const view = mount(doc, posOf(doc, 'r0c0') + 1);
        expect(key(view, 'Tab')).toBe(true);
        expect(caretCell(view)).toBe('r0c1');
        expect(key(view, 'Tab')).toBe(true);
        expect(caretCell(view)).toBe('r1c0');
        expect(key(view, 'Tab', true)).toBe(true);
        expect(caretCell(view)).toBe('r0c1');
    });

    it('in the last cell adds a row and puts the caret in its first cell', () => {
        const doc = grid(2, 2);
        const view = mount(doc, posOf(doc, 'r1c1') + 1);
        expect(key(view, 'Tab')).toBe(true);
        expect(view.state.doc.content[0].content).toHaveLength(3);
        // The new row's first cell starts after the table's opening, the two old rows and the row's
        // opening; the caret is inside its paragraph.
        const t = view.state.doc.content[0];
        const rowStart = 1 + nodeSize(t.content[0]) + nodeSize(t.content[1]);
        expect(caretCell(view)).toBe('');
        expect(view.state.selection.head).toBe(rowStart + 3);
    });

    it('Shift+Tab in the first cell is left to the browser, which moves the focus out', () => {
        const doc = grid(2, 2);
        const view = mount(doc, posOf(doc, 'r0c0') + 1);
        expect(key(view, 'Tab', true)).toBe(false);
    });

    it('in a list inside a cell Tab belongs to the list', () => {
        const list = createNode('bulletList', {}, [
            createNode('listItem', {}, [para('one')]), createNode('listItem', {}, [para('two')])]);
        const doc = docOf(table({}, row(createNode('tableCell', { header: false, colspan: 1, rowspan: 1 }, [list]), cell('next'))), para('after'));
        const view = mount(doc, posOf(doc, 'two') + 1);
        expect(key(view, 'Tab')).toBe(true);
        // Indented under «one» — the cell's list has one item left — not moved to the next cell.
        expect(view.state.doc.content[0].content[0].content[0].content[0].content).toHaveLength(1);
    });

    it('Backspace over selected cells empties them and keeps the table', () => {
        const doc = grid(2, 2);
        const view = mount(doc, posOf(doc, 'r0c0'), posOf(doc, 'r1c0') + 2);
        expect(key(view, 'Backspace')).toBe(true);
        expect(shape(view.state.doc.content[0])).toBe('|r0c1 / |r1c1');
    });

    /** Focus the editor and put the caret at `pos` through a transaction, which writes the DOM selection the arrows read. */
    const place = (view: EditorView, pos: number): void => {
        view.focus();
        view.dispatch(view.createTransaction().setSelection(createSelection(pos)));
    };

    it('ArrowDown goes to the cell below and, from the last row, into the paragraph after', () => {
        const doc = grid(2, 2);
        const view = mount(doc, 1);
        place(view, posOf(doc, 'r0c1') + 1);
        expect(key(view, 'ArrowDown')).toBe(true);
        expect(caretCell(view)).toBe('r1c1');
        expect(key(view, 'ArrowDown')).toBe(true);
        expect(view.state.selection.head).toBe(posOf(view.state.doc, 'after'));
        // Out of the table, the key is the browser's again.
        expect(key(view, 'ArrowDown')).toBe(false);
    });

    it('Shift+ArrowDown selects the cell below; Shift+ArrowRight then moves by whole cells', () => {
        const doc = grid(3, 3);
        const view = mount(doc, 1);
        place(view, posOf(doc, 'r0c0') + 1);
        expect(key(view, 'ArrowDown', true)).toBe(true);
        expect(cellSelection(view.state)?.cells).toHaveLength(2);
        expect(key(view, 'ArrowRight', true)).toBe(true);
        expect(cellSelection(view.state)?.cells).toHaveLength(4);
    });

    it('outside a table Tab keeps its default', () => {
        const doc = grid(1, 1);
        const view = mount(doc, posOf(doc, 'after') + 1);
        expect(key(view, 'Tab')).toBe(false);
    });

    it('a table that ends the document gets a paragraph after it, which cannot be removed', () => {
        const doc = docOf(para('before'), table({}, row(cell('x'))));
        const view = mount(doc, posOf(doc, 'before'));
        view.dispatch(view.createTransaction().insertText('!'));
        expect(view.state.doc.content.map((n) => n.type)).toEqual(['paragraph', 'table', 'paragraph']);
        // Take the paragraph out: it comes back.
        const tr = view.createTransaction();
        tr.setMeta('replaceDoc', docOf(para('before'), table({}, row(cell('x')))));
        view.dispatch(tr);
        expect(view.state.doc.content.map((n) => n.type)).toEqual(['paragraph', 'table', 'paragraph']);
    });
});

describe('pdx-rich-text tables — column widths, cell background, header column', () => {
    it('colWidths round-trip through getHTML() and the parser as a colgroup', () => {
        const t = table({ colWidths: [25, 75] }, row(cell('a'), cell('b')));
        const html = toHTML([t]);
        expect(html).toBe('<table><colgroup><col width="25%"><col width="75%"></colgroup><tr><td><p>a</p></td><td><p>b</p></td></tr></table>');
        expect(fromHTML(html, defaultSchema).content[0].attrs.colWidths).toEqual([25, 75]);
    });

    it('a colgroup that does not fit the table is not read', () => {
        const [t] = fromHTML('<table><colgroup><col width="50%"></colgroup><tr><td>a</td><td>b</td></tr></table>', defaultSchema).content;
        expect(t.attrs.colWidths).toBeUndefined();
    });

    it('the view draws the widths, and a resize is one step undone at once', () => {
        const doc = grid(1, 2);
        const view = mount(doc, posOf(doc, 'r0c0') + 1);
        const el = view.contentDOM.querySelector<HTMLElement>('.pdx-rt-table')!;
        expect(el.style.gridTemplateColumns).toBe('repeat(2, minmax(0, 1fr))');
        expect(run(view, setColumnWidths(posOf(doc, 'r0c0'), [30, 70]))).toBe(true);
        expect(view.state.doc.content[0].attrs.colWidths).toEqual([30, 70]);
        expect(view.contentDOM.querySelector<HTMLElement>('.pdx-rt-table')!.style.gridTemplateColumns).toBe('minmax(0, 30fr) minmax(0, 70fr)');
        view.execCommand('undo');
        expect(view.state.doc.content[0].attrs.colWidths).toBeUndefined();
    });

    it('a table edit right after typing is an undo step of its own, not merged with the typing', () => {
        const doc = grid(1, 2);
        const view = mount(doc, posOf(doc, 'r0c0') + 4);
        view.dispatch(view.createTransaction().insertText('!'));
        run(view, setColumnWidths(posOf(doc, 'r0c0'), [30, 70]));
        view.execCommand('undo');
        expect(view.state.doc.content[0].attrs.colWidths).toBeUndefined();
        expect(shape(view.state.doc.content[0])).toBe('r0c0!|r0c1');
    });

    it('a cell background round-trips through getHTML() and the parser, and an unsafe one is dropped', () => {
        const t = table({}, row(cell('a', { background: 'rgb(255, 240, 180)' })));
        const html = toHTML([t]);
        expect(html).toBe('<table><tr><td style="background-color: rgb(255, 240, 180)"><p>a</p></td></tr></table>');
        expect(fromHTML(html, defaultSchema).content[0].content[0].content[0].attrs.background).toBe('rgb(255, 240, 180)');
        const [bad] = fromHTML('<table><tr><td style="background-color: url(x)">a</td></tr></table>', defaultSchema).content;
        expect(bad.content[0].content[0].attrs.background).toBeUndefined();
    });

    it('setCellBackground colours the selected cells, or the caret\'s', () => {
        const doc = grid(2, 2);
        const view = mount(doc, posOf(doc, 'r0c0'), posOf(doc, 'r0c1') + 1);
        run(view, setCellBackground('rgb(1, 2, 3)'));
        const backgrounds = (): unknown[] => view.state.doc.content[0].content.flatMap((r) => r.content.map((c) => c.attrs.background));
        expect(backgrounds()).toEqual(['rgb(1, 2, 3)', 'rgb(1, 2, 3)', undefined, undefined]);
        expect(view.contentDOM.querySelector<HTMLElement>('.pdx-rt-table-cell')!.style.getPropertyValue('--_pdx-rt-cell-bg')).toBe('rgb(1, 2, 3)');
        view.dispatch(view.createTransaction().setSelection(createSelection(posOf(view.state.doc, 'r0c0') + 1)));
        run(view, setCellBackground(null));
        expect(backgrounds()).toEqual([undefined, 'rgb(1, 2, 3)', undefined, undefined]);
    });

    it('Header column makes the first cell of every row a row header, and back', async () => {
        const doc = grid(2, 2);
        const view = mount(doc, posOf(doc, 'r1c1') + 1);
        expect(view.execCommand('toggleHeaderColumn')).toBe(true);
        expect(shape(view.state.doc.content[0])).toBe('*r0c0|r0c1 / *r1c0|r1c1');
        await vi.waitFor(() => {
            const roles = Array.from(view.contentDOM.querySelectorAll('.pdx-rt-table-cell')).map((c) => c.getAttribute('role'));
            expect(roles).toEqual(['rowheader', 'gridcell', 'rowheader', 'gridcell']);
        });
        expect(toHTML([view.state.doc.content[0]])).toContain('<th scope="row"><p>r1c0</p></th>');
        expect(fromHTML(toHTML([view.state.doc.content[0]]), defaultSchema).content[0].content[1].content[0].attrs.header).toBe(true);
        view.execCommand('toggleHeaderColumn');
        expect(shape(view.state.doc.content[0])).toBe('r0c0|r0c1 / r1c0|r1c1');
    });
});

describe('pdx-rich-text tables — the table menu and the highlight panel', () => {
    function withToolbar(doc: DocNode, anchor: number, head = anchor): { view: EditorView; bar: HTMLElement } {
        const element = document.createElement('div');
        const bar = document.createElement('div');
        document.body.append(bar, element);
        const view = new EditorView({
            element, doc, extensions: [StarterKit], selection: createSelection(anchor, head),
            onUpdate: (state) => updateToolbarState(bar, state),
        });
        renderToolbar(parseToolbarConfig('table highlightColor'), view, bar);
        updateToolbarState(bar, view.state);
        return { view, bar };
    }
    const button = (bar: HTMLElement, name: string): HTMLElement =>
        Array.from(bar.querySelectorAll<HTMLElement>('.pdx-rt-toolbar-btn')).find((b) => b.getAttribute('aria-label')?.startsWith(name))!;

    it('offers Merge cells, Split cell and Header column, each where it applies', async () => {
        const doc = grid(2, 2);
        const { bar } = withToolbar(doc, posOf(doc, 'r0c0'), posOf(doc, 'r1c1') + 1);
        button(bar, 'Table').click();
        // The menu's module is loaded on the first press.
        const items = await vi.waitFor(() => {
            const found = Array.from(document.querySelectorAll<HTMLElement>('[role="menu"] [role="menuitem"]'));
            if (!found.length) throw new Error('the table menu is not open');
            return found;
        });
        const state = (label: string): string => {
            const item = items.find((i) => i.textContent?.trim() === label);
            if (!item) throw new Error(`no menu item ${label}`);
            return item.getAttribute('aria-disabled') ?? 'enabled';
        };
        expect(state('Merge cells')).toBe('enabled');
        expect(state('Split cell')).toBe('true');
        expect(state('Header column')).toBe('enabled');
    });

    it('in a table the highlight panel colours the cell\'s background too', async () => {
        document.documentElement.style.setProperty('--pdx-color-warning-soft', 'rgb(255, 240, 180)');
        const doc = grid(1, 2);
        const { view, bar } = withToolbar(doc, posOf(doc, 'r0c1') + 1);
        button(bar, 'Highlight color').click();
        const group = await vi.waitFor(() => {
            const found = document.querySelector<HTMLElement>('.pdx-rt-panel .pdx-rt-cell-background');
            if (!found) throw new Error('no cell background group');
            return found;
        });
        group.querySelector<HTMLButtonElement>('.pdx-rt-swatch[aria-label="Warning"]')!.click();
        expect(view.state.doc.content[0].content[0].content.map((c) => c.attrs.background)).toEqual([undefined, 'rgb(255, 240, 180)']);
    });
});
