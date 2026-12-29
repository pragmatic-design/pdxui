// pdx-data-grid cell-range selection (#1672): a rectangle of cells, grown with Shift+Arrow or a drag,
// marked with aria-selected and an outline, and copied with Ctrl+C as tab-separated cells.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/data-grid/pdx-data-grid.pdx';

type Grid = HTMLElement & Record<string, any>;

const ROWS = [
    { id: 1, a: 'a1', b: 'b1', c: 'c1', d: 'd1', e: 'e1' },
    { id: 2, a: 'a2', b: 'b2', c: 'c2', d: 'd2', e: 'e2' },
    { id: 3, a: 'a3', b: 'b3', c: 'c3', d: 'd3', e: 'e3' },
    { id: 4, a: 'a4', b: 'b4', c: 'c4', d: 'd4', e: 'e4' },
];
const COLS = ['a', 'b', 'c', 'd', 'e'].map(f => ({ field: f, header: f.toUpperCase() }));

let written: string | null = null;

beforeEach(() => {
    cleanup();
    written = null;
    Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: vi.fn(async (t: string) => { written = t; }), write: undefined },
    });
});
afterEach(() => { delete (globalThis as any).ClipboardItem; });

async function mount(props: Record<string, unknown> = { cellSelection: true }): Promise<Grid> {
    const el = document.createElement('pdx-data-grid') as Grid;
    el.columns = COLS;
    el.data = ROWS;
    for (const [k, v] of Object.entries(props)) el[k] = v;
    document.body.appendChild(el);
    await tick(40);
    await tick(20);
    return el;
}

const cell = (el: Element, id: number, field: string) =>
    el.querySelector(`.pdx-dg-row[data-row-id="${id}"] [data-field="${field}"]`) as HTMLElement;
const key = (target: Element, k: string, opts: KeyboardEventInit = {}) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...opts }));
const selected = (el: Element) => [...el.querySelectorAll('.pdx-dg-body [role="gridcell"][aria-selected="true"]')]
    .map(c => `${c.getAttribute('data-field')}${c.closest('.pdx-dg-row')!.getAttribute('data-row-id')}`);
async function flush() { for (let i = 0; i < 5; i++) await Promise.resolve(); await tick(10); }

describe('pdx-data-grid cell range (#1672)', () => {
    it('Shift+Arrow grows a rectangle from the focused cell, and Ctrl+C copies it without a header', async () => {
        const el = await mount();
        const events: unknown[] = [];
        el.addEventListener('pdx-range-change', (e) => events.push((e as CustomEvent).detail));
        cell(el, 2, 'b').focus();
        for (let i = 0; i < 3; i++) key(document.activeElement!, 'ArrowRight', { shiftKey: true });
        for (let i = 0; i < 2; i++) key(document.activeElement!, 'ArrowDown', { shiftKey: true });
        await tick(20);
        expect(selected(el).sort()).toEqual([
            'b2', 'b3', 'b4', 'c2', 'c3', 'c4', 'd2', 'd3', 'd4', 'e2', 'e3', 'e4',
        ]);
        expect(el.getRange()).toEqual({ start: { rowId: 2, field: 'b' }, end: { rowId: 4, field: 'e' } });
        expect(events.at(-1)).toEqual({ start: { rowId: 2, field: 'b' }, end: { rowId: 4, field: 'e' } });
        key(document.activeElement!, 'c', { ctrlKey: true });
        await flush();
        expect(written).toBe('b2\tc2\td2\te2\nb3\tc3\td3\te3\nb4\tc4\td4\te4');
    });

    it('the rectangle is outlined: edge marks on its border cells only', async () => {
        const el = await mount();
        cell(el, 2, 'b').focus();
        key(document.activeElement!, 'ArrowRight', { shiftKey: true });
        key(document.activeElement!, 'ArrowDown', { shiftKey: true });
        await tick(20);
        expect(cell(el, 2, 'b').classList.contains('pdx-dg-range-top')).toBe(true);
        expect(cell(el, 2, 'b').classList.contains('pdx-dg-range-left')).toBe(true);
        expect(cell(el, 3, 'c').classList.contains('pdx-dg-range-bottom')).toBe(true);
        expect(cell(el, 3, 'c').classList.contains('pdx-dg-range-right')).toBe(true);
        expect(cell(el, 3, 'b').classList.contains('pdx-dg-range-top')).toBe(false);
    });

    it('a plain arrow collapses the range; clearRange() empties it', async () => {
        const el = await mount();
        cell(el, 1, 'a').focus();
        key(document.activeElement!, 'ArrowDown', { shiftKey: true });
        await tick(20);
        expect(selected(el)).toHaveLength(2);
        key(document.activeElement!, 'ArrowRight');
        await tick(20);
        expect(selected(el)).toEqual([]);
        key(document.activeElement!, 'ArrowDown', { shiftKey: true });
        await tick(20);
        el.clearRange();
        await tick(20);
        expect(selected(el)).toEqual([]);
        expect(el.getRange()).toBeNull();
    });

    it('Ctrl+A selects every cell', async () => {
        const el = await mount();
        cell(el, 1, 'a').focus();
        key(document.activeElement!, 'a', { ctrlKey: true });
        await tick(20);
        expect(selected(el)).toHaveLength(20);
    });

    it('releases pointer selection on cancellation and disconnect', async () => {
        const el = await mount();
        const grid = el.querySelector('.pdx-dg-scroll')!;
        const down = () => cell(el, 1, 'a').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 7 }));
        down();
        expect(grid.hasAttribute('data-ranging')).toBe(true);
        document.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 7 }));
        expect(grid.hasAttribute('data-ranging')).toBe(false);
        down();
        el.remove();
        expect(grid.hasAttribute('data-ranging')).toBe(false);
    });

    it('a drag from one cell to another selects the rectangle between them', async () => {
        const el = await mount();
        const down = (t: Element, shift = false) => t.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, shiftKey: shift }));
        down(cell(el, 1, 'b'));
        cell(el, 3, 'c').dispatchEvent(new PointerEvent('pointerover', { bubbles: true, buttons: 1 }));
        document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
        await tick(20);
        expect(selected(el).sort()).toEqual(['b1', 'b2', 'b3', 'c1', 'c2', 'c3']);
        down(cell(el, 4, 'e'), true);
        await tick(20);
        expect(selected(el)).toHaveLength(16); // b1 to e4, from the same anchor
    });

    it('without cell-selection, Shift+Arrow only moves, as before', async () => {
        const el = await mount({});
        cell(el, 1, 'a').focus();
        key(document.activeElement!, 'ArrowDown', { shiftKey: true });
        await tick(20);
        expect(selected(el)).toEqual([]);
    });
});
