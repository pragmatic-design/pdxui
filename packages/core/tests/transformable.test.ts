// createTransformable (#1708): select, move and resize items on a surface, from the keyboard and the
// pointer, with bounds, snapping and undo. The pointer's geometry is measured in a browser
// (packages/responsive/tests/integration/ui-components/transformable.spec.ts); here, what does not
// depend on layout.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createTransformable, type Transformable, type TransformableOptions, type TransformRect, type TransformChange } from '../src/component/transformable';
import { moveRect, resizeRect, snapRect, clampRect } from '../src/component/transform-geometry';
import { createHistory } from '../src/data/history';

let surface: HTMLElement;
let t: Transformable | null = null;

/** A surface of 400 x 300, as layout would give it (happy-dom has none). */
function makeSurface(): HTMLElement {
    const el = document.createElement('div');
    Object.defineProperty(el, 'clientWidth', { value: 400 });
    Object.defineProperty(el, 'clientHeight', { value: 300 });
    document.body.appendChild(el);
    return el;
}

function item(): HTMLElement {
    const el = document.createElement('div');
    surface.appendChild(el);
    return el;
}

function key(el: HTMLElement, k: string, mods: KeyboardEventInit = {}): KeyboardEvent {
    const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...mods });
    el.dispatchEvent(e);
    return e;
}

function setup(options: TransformableOptions = {}) {
    const commits: TransformChange[][] = [];
    t = createTransformable(surface, { ...options, onCommit: (c) => { commits.push(c); options.onCommit?.(c); } });
    return commits;
}

beforeEach(() => { surface = makeSurface(); });
afterEach(() => { t?.destroy(); t = null; document.body.innerHTML = ''; });

describe('createTransformable: the keyboard', () => {
    it('moves the focused item 1 px with an arrow and 10 px with Shift+arrow', () => {
        const commits = setup();
        const a = item();
        t!.add(a, { x: 50, y: 50, width: 40, height: 30 });
        a.focus();
        key(a, 'ArrowRight');
        expect(t!.rect(a)).toMatchObject({ x: 51, y: 50 });
        key(a, 'ArrowDown', { shiftKey: true });
        expect(t!.rect(a)).toMatchObject({ x: 51, y: 60 });
        expect(commits).toHaveLength(2);
        expect(commits[1][0]).toMatchObject({ item: a, from: { x: 51, y: 50 }, rect: { x: 51, y: 60 } });
    });

    it('steps one grid cell with Shift+arrow when the snap has a grid', () => {
        setup({ snap: { grid: 8 } });
        const a = item();
        t!.add(a, { x: 16, y: 16, width: 40, height: 30 });
        key(a, 'ArrowLeft', { shiftKey: true });
        expect(t!.rect(a)).toMatchObject({ x: 8, y: 16 });
    });

    it('resizes with Alt+arrow: Right and Down grow, Left and Up shrink', () => {
        setup();
        const a = item();
        t!.add(a, { x: 50, y: 50, width: 40, height: 30 });
        key(a, 'ArrowRight', { altKey: true });
        key(a, 'ArrowDown', { altKey: true, shiftKey: true });
        expect(t!.rect(a)).toEqual({ x: 50, y: 50, width: 41, height: 40 });
        key(a, 'ArrowUp', { altKey: true });
        expect(t!.rect(a)).toMatchObject({ height: 39 });
    });

    it('does not resize from the keyboard when the items are not resizable', () => {
        setup({ resizable: false });
        const a = item();
        t!.add(a, { x: 50, y: 50, width: 40, height: 30 });
        key(a, 'ArrowRight', { altKey: true });
        expect(t!.rect(a)).toMatchObject({ width: 40 });
    });

    it('keeps an item inside the surface: bounds clamp a move and a resize', () => {
        setup();
        const a = item();
        t!.add(a, { x: 395, y: 0, width: 4, height: 10 });
        key(a, 'ArrowRight', { shiftKey: true });
        expect(t!.rect(a)).toMatchObject({ x: 396 });
        key(a, 'ArrowUp');
        expect(t!.rect(a)).toMatchObject({ y: 0 });
        key(a, 'ArrowRight', { altKey: true });
        expect(t!.rect(a)).toMatchObject({ width: 4 });
    });

    it('lets an item leave the surface with bounds none', () => {
        setup({ bounds: 'none' });
        const a = item();
        t!.add(a, { x: 0, y: 0, width: 10, height: 10 });
        key(a, 'ArrowLeft');
        expect(t!.rect(a)).toMatchObject({ x: -1 });
    });

    it('moves every selected item together', () => {
        setup();
        const a = item();
        const b = item();
        t!.add(a, { x: 10, y: 10, width: 10, height: 10 });
        t!.add(b, { x: 100, y: 10, width: 10, height: 10 });
        t!.select([a, b]);
        key(a, 'ArrowDown');
        expect(t!.rect(a)).toMatchObject({ y: 11 });
        expect(t!.rect(b)).toMatchObject({ y: 11 });
    });

    it('asks to remove the selection on Delete, and clears it on Escape', () => {
        const removed: HTMLElement[][] = [];
        setup({ onRemove: (items) => removed.push(items) });
        const a = item();
        t!.add(a, { x: 10, y: 10, width: 10, height: 10 });
        t!.select([a]);
        key(a, 'Delete');
        expect(removed).toEqual([[a]]);
        expect(t!.rect(a)).toBeDefined();
        key(a, 'Escape');
        expect(t!.selection()).toEqual([]);
    });

    it('keeps an item inside a bounds rect: a move and a resize stop at its edges', () => {
        setup({ bounds: { x: 10, y: 10, width: 100, height: 50 } });
        const a = item();
        t!.add(a, { x: 10, y: 10, width: 20, height: 20 });
        key(a, 'ArrowLeft');
        key(a, 'ArrowUp');
        expect(t!.rect(a)).toMatchObject({ x: 10, y: 10 });
        for (let i = 0; i < 10; i++) key(a, 'ArrowRight', { shiftKey: true });
        expect(t!.rect(a)).toMatchObject({ x: 90 });
        for (let i = 0; i < 6; i++) key(a, 'ArrowDown', { altKey: true, shiftKey: true });
        expect(t!.rect(a)).toMatchObject({ y: 10, height: 50 });
    });

    it('reads a bounds function at every step', () => {
        let box = { x: 0, y: 0, width: 100, height: 100 };
        setup({ bounds: () => box });
        const a = item();
        t!.add(a, { x: 80, y: 0, width: 10, height: 10 });
        key(a, 'ArrowRight', { shiftKey: true });
        expect(t!.rect(a)).toMatchObject({ x: 90 });
        box = { x: 0, y: 0, width: 95, height: 100 };
        key(a, 'ArrowRight');
        expect(t!.rect(a)).toMatchObject({ x: 85 });
    });

    it('rotates a rotatable item with the bracket keys, by 15 degrees with Shift, one history entry each', () => {
        const history = createHistory();
        setup({ rotatable: true, history });
        const a = item();
        t!.add(a, { x: 100, y: 100, width: 40, height: 20 });
        key(a, ']', { code: 'BracketRight' });
        expect(t!.rect(a)).toMatchObject({ rotation: 1 });
        // Shift changes `key` on most layouts ('}'): the key is read from `code`.
        key(a, '}', { code: 'BracketRight', shiftKey: true });
        expect(t!.rect(a)).toMatchObject({ rotation: 15 });
        key(a, '{', { code: 'BracketLeft', shiftKey: true });
        expect(t!.rect(a)).toMatchObject({ rotation: 0 });
        key(a, '[', { code: 'BracketLeft' });
        expect(t!.rect(a)).toMatchObject({ rotation: 359 });
        expect(history.size()).toBe(4);
        expect(history.undo()).toBe(true);
        expect(t!.rect(a)!.rotation ?? 0).toBe(0);
        // What the item says: its angle, and the keys that turn it.
        const said = a.getAttribute('aria-describedby')!.split(' ').map((id) => document.getElementById(id)?.textContent).join(' ');
        key(a, ']', { code: 'BracketRight' });
        const now = a.getAttribute('aria-describedby')!.split(' ').map((id) => document.getElementById(id)?.textContent).join(' ');
        expect(said).toContain('square bracket keys rotate it');
        expect(now).toContain('rotated 1 degrees');
    });

    it('leaves the bracket keys to the page when the items are not rotatable', () => {
        setup();
        const a = item();
        t!.add(a, { x: 100, y: 100, width: 40, height: 20 });
        expect(key(a, ']', { code: 'BracketRight' }).defaultPrevented).toBe(false);
        expect(t!.rect(a)).toEqual({ x: 100, y: 100, width: 40, height: 20 });
    });

    it('leaves keys it does not use to the page', () => {
        setup();
        const a = item();
        t!.add(a, { x: 10, y: 10, width: 10, height: 10 });
        expect(key(a, 'a').defaultPrevented).toBe(false);
        expect(key(a, 'ArrowRight', { ctrlKey: true }).defaultPrevented).toBe(false);
        expect(key(a, 'ArrowRight').defaultPrevented).toBe(true);
    });
});

describe('createTransformable: undo', () => {
    it('makes a move one history entry, which undo reverts and redo applies again', () => {
        const history = createHistory();
        const commits = setup({ history });
        const a = item();
        t!.add(a, { x: 50, y: 50, width: 40, height: 30 });
        key(a, 'ArrowRight', { shiftKey: true });
        expect(history.size()).toBe(1);
        expect(history.undo()).toBe(true);
        expect(t!.rect(a)).toMatchObject({ x: 50 });
        // The caller renders the rect: an undo reaches it as a commit, as a move does.
        expect(commits.at(-1)![0]).toMatchObject({ item: a, rect: { x: 50 }, from: { x: 60 } });
        history.redo();
        expect(t!.rect(a)).toMatchObject({ x: 60 });
    });

    it('makes a move of several items one entry', () => {
        const history = createHistory();
        setup({ history });
        const a = item();
        const b = item();
        t!.add(a, { x: 10, y: 10, width: 10, height: 10 });
        t!.add(b, { x: 50, y: 10, width: 10, height: 10 });
        t!.select([a, b]);
        key(a, 'ArrowRight');
        expect(history.size()).toBe(1);
        history.undo();
        expect(t!.rect(a)).toMatchObject({ x: 10 });
        expect(t!.rect(b)).toMatchObject({ x: 50 });
    });

    it('records nothing for a key that changes nothing', () => {
        const history = createHistory();
        const commits = setup({ history });
        const a = item();
        t!.add(a, { x: 0, y: 0, width: 10, height: 10 });
        key(a, 'ArrowLeft');
        expect(history.size()).toBe(0);
        expect(commits).toHaveLength(0);
    });
});

describe('createTransformable: what it writes', () => {
    it('makes an item focusable and says what it is and where, and writes no style on it', () => {
        setup();
        const a = item();
        t!.add(a, { x: 12, y: 34, width: 56, height: 78 });
        expect(a.tabIndex).toBe(0);
        expect(a.getAttribute('aria-roledescription')).toBe('movable item');
        const ids = (a.getAttribute('aria-describedby') ?? '').split(' ');
        const texts = ids.map((id) => document.getElementById(id)?.textContent);
        expect(texts).toContain('x 12, y 34, 56 by 78');
        key(a, 'ArrowRight');
        expect(texts.length).toBeGreaterThan(0);
        expect(ids.map((id) => document.getElementById(id)?.textContent)).toContain('x 13, y 34, 56 by 78');
        expect(a.getAttribute('style')).toBeNull();
    });

    it('draws eight handles, out of the accessibility tree, for the one selected item', () => {
        setup();
        const a = item();
        t!.add(a, { x: 10, y: 10, width: 40, height: 30 });
        t!.select([a]);
        const frame = surface.querySelector<HTMLElement>('.pdx-transform-frame')!;
        expect(frame.getAttribute('aria-hidden')).toBe('true');
        expect(frame.querySelectorAll('[data-handle]')).toHaveLength(8);
        expect(frame.style.left).toBe('10px');
        expect(frame.style.width).toBe('40px');
        t!.clearSelection();
        expect(surface.querySelector('.pdx-transform-frame')).toBeNull();
    });

    it('adds a rotation handle when rotatable, and no resize handle when not resizable', () => {
        setup({ rotatable: true, resizable: false });
        const a = item();
        t!.add(a, { x: 10, y: 10, width: 40, height: 30 });
        t!.select([a]);
        const handles = [...surface.querySelectorAll<HTMLElement>('[data-handle]')].map((h) => h.dataset.handle);
        expect(handles).toEqual(['rotate']);
    });

    it('says nothing of where an item is with describe: false, as a window with its own role does (#1709)', () => {
        setup({ a11y: { describe: false, instructions: false, roleDescription: false } });
        const a = item();
        t!.add(a, { x: 12, y: 34, width: 56, height: 78 });
        expect(a.hasAttribute('aria-describedby')).toBe(false);
        expect(a.hasAttribute('aria-roledescription')).toBe(false);
        key(a, 'ArrowRight');
        expect(t!.rect(a)).toMatchObject({ x: 13 });
        expect(document.querySelector('[id^="pdx-transform-pos-"]')).toBeNull();
    });

    it('keeps the selection with persistentSelection: no lasso, no Escape, the empty surface is the page\'s (#1709)', () => {
        setup({ persistentSelection: true });
        const a = item();
        t!.add(a, { x: 10, y: 10, width: 40, height: 30 });
        t!.select([a]);
        a.focus();
        const esc = key(a, 'Escape');
        expect(esc.defaultPrevented).toBe(false);
        expect(t!.selection()).toEqual([a]);
        const down = new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, clientX: 300, clientY: 200 });
        surface.dispatchEvent(down);
        expect(down.defaultPrevented).toBe(false);
        expect(t!.selection()).toEqual([a]);
        expect(surface.querySelectorAll('[data-handle]')).toHaveLength(8);
    });

    it('does not move an item with movable: false, from the keyboard or the pointer, and still resizes it (#1709)', () => {
        setup({ movable: false });
        const a = item();
        t!.add(a, { x: 10, y: 10, width: 40, height: 30 });
        a.focus();
        expect(key(a, 'ArrowRight').defaultPrevented).toBe(false);
        expect(t!.rect(a)).toMatchObject({ x: 10 });
        const down = new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 });
        a.dispatchEvent(down);
        expect(down.defaultPrevented).toBe(false);
        key(a, 'ArrowRight', { altKey: true });
        expect(t!.rect(a)).toMatchObject({ x: 10, width: 41 });
    });

    it('takes a press on the empty surface as a lasso without persistentSelection', () => {
        setup();
        const down = new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, clientX: 300, clientY: 200 });
        surface.dispatchEvent(down);
        expect(down.defaultPrevented).toBe(true);
    });

    it('removes what it added on destroy', () => {
        setup();
        const a = item();
        t!.add(a, { x: 10, y: 10, width: 40, height: 30 });
        t!.select([a]);
        t!.destroy();
        t = null;
        expect(surface.querySelector('.pdx-transform-frame')).toBeNull();
        expect(a.hasAttribute('aria-roledescription')).toBe(false);
        expect(a.hasAttribute('tabindex')).toBe(false);
        key(a, 'ArrowRight');
    });
});

describe('transform geometry', () => {
    const r: TransformRect = { x: 100, y: 100, width: 40, height: 20 };

    it('snaps a moved rect to an 8 px grid', () => {
        const moved = moveRect(r, 5, 3);
        expect(snapRect(moved, { grid: 8 }, [], null, 'move').rect).toMatchObject({ x: 104, y: 104 });
    });

    it('snaps a moved edge to an aligned edge within the threshold, and names the guide', () => {
        const other: TransformRect = { x: 200, y: 0, width: 10, height: 10 };
        const moved = moveRect(r, 57, 0); // right edge at 197, 3 px from the other's left edge
        const out = snapRect(moved, { edges: true, threshold: 4 }, [other], null, 'move');
        expect(out.rect.x).toBe(160);
        expect(out.guides).toContainEqual({ axis: 'x', at: 200 });
        expect(snapRect(moved, { edges: true, threshold: 2 }, [other], null, 'move').rect.x).toBe(157);
    });

    it('resizes from the south-east handle by the pointer delta', () => {
        expect(resizeRect(r, 'se', 50, 10, {})).toEqual({ x: 100, y: 100, width: 90, height: 30 });
    });

    it('resizes from the north-west handle keeping the opposite corner', () => {
        expect(resizeRect(r, 'nw', -10, -5, {})).toEqual({ x: 90, y: 95, width: 50, height: 25 });
    });

    it('holds the minimum size and the aspect ratio', () => {
        expect(resizeRect(r, 'e', -100, 0, { minSize: { width: 8, height: 8 } })).toMatchObject({ x: 100, width: 8 });
        expect(resizeRect(r, 'se', 40, 0, { keepAspect: true })).toMatchObject({ width: 80, height: 40 });
    });

    it('keeps the opposite corner of a rotated rect where it was', () => {
        const rot: TransformRect = { x: 0, y: 0, width: 40, height: 20, rotation: 90 };
        // Rotated 90°, the local x axis points down: a pointer moving down grows the width.
        const out = resizeRect(rot, 'e', 0, 10, {});
        expect(out.width).toBeCloseTo(50);
        // The west edge's middle stays put: before, centre (20,10) and local (-20,0) → world (20,-10).
        const cx = out.x + out.width / 2;
        const cy = out.y + out.height / 2;
        expect(cx).toBeCloseTo(20);
        expect(cy - out.width / 2).toBeCloseTo(-10);
    });

    it('clamps a rect into the bounds', () => {
        expect(clampRect({ x: -5, y: 290, width: 10, height: 20 }, { x: 0, y: 0, width: 400, height: 300 })).toMatchObject({ x: 0, y: 280 });
    });

    it('clamps a rect into a bounds box with an origin', () => {
        expect(clampRect({ x: 0, y: 0, width: 20, height: 20 }, { x: 10, y: 10, width: 100, height: 50 })).toMatchObject({ x: 10, y: 10 });
    });
});
