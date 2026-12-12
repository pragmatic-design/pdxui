// pdx-image-editor (#1713) in happy-dom: the toolbar, the tools offered, readonly and disabled, the
// history keys, the edits model refused or taken, and one edits-change per step. happy-dom has no 2D
// context and no createImageBitmap: the decoding is stood in for, and no pixel is read here. What the
// editor draws and exports is measured in Chromium, in
// packages/responsive/tests/integration/ui-components/image-editor.spec.ts.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/image-editor/pdx-image-editor.pdx';
import { emptyEdits, type ImageEdits } from '../../src/image-editor/image-editor-edits';

type Editor = HTMLElement & { edits: ImageEdits; tools: string[]; tool: string; src: unknown; undo(): void; redo(): void };

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const settle = async () => { await tick(10); await frame(); await frame(); await tick(); };

beforeEach(() => {
    vi.stubGlobal('createImageBitmap', async () => ({ width: 100, height: 50, close() {} }));
    vi.stubGlobal('ResizeObserver', class {
        constructor(private readonly cb: ResizeObserverCallback) {}
        observe() { queueMicrotask(() => this.cb([], this as unknown as ResizeObserver)); }
        disconnect() {}
        unobserve() {}
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400);
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

async function mount(attrs: Record<string, string> = {}, props: Partial<Editor> = {}): Promise<Editor> {
    const el = document.createElement('pdx-image-editor') as Editor;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    Object.assign(el, props);
    el.src = new Blob([new Uint8Array(4)], { type: 'image/png' });
    document.body.appendChild(el);
    await settle();
    return el;
}

const part = (el: Element, name: string) => el.querySelector(`[data-part="${name}"]`) as HTMLElement;
const tools = (el: Element) => [...el.querySelectorAll<HTMLButtonElement>('[data-part="toolButton"]')];
const toolbarButtons = (el: Element) => [...part(el, 'toolbar').querySelectorAll<HTMLButtonElement>('button')];
const key = (target: Element, k: string, init: KeyboardEventInit = {}) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));

describe('pdx-image-editor: the toolbar', () => {
    it('is a named toolbar with one tab stop, and the arrows move along it', async () => {
        const el = await mount();
        const bar = part(el, 'toolbar');
        expect(bar.getAttribute('role')).toBe('toolbar');
        expect(bar.getAttribute('aria-label')).toBe('Image tools');
        const buttons = toolbarButtons(el).filter((b) => !b.disabled);
        expect(buttons.filter((b) => b.tabIndex === 0)).toHaveLength(1);
        expect(buttons[0].tabIndex).toBe(0);
        buttons[0].focus();
        key(buttons[0], 'ArrowRight');
        expect(document.activeElement).toBe(buttons[1]);
        expect(buttons[1].tabIndex).toBe(0);
        expect(buttons[0].tabIndex).toBe(-1);
    });

    it('offers every geometry, colour, annotate and redact tool by default, named, in order', async () => {
        const el = await mount();
        expect(tools(el).map((b) => b.dataset.tool)).toEqual(['crop', 'rotate', 'flip', 'resize', 'adjust', 'filter', 'annotate', 'redact']);
        expect(tools(el).map((b) => b.getAttribute('aria-label'))).toEqual(['Crop', 'Rotate', 'Flip', 'Resize', 'Adjust', 'Filter', 'Annotate', 'Redact']);
    });

    it('with tools ["crop"] renders only the crop controls', async () => {
        const el = await mount({}, { tools: ['crop'] });
        expect(tools(el).map((b) => b.dataset.tool)).toEqual(['crop']);
        tools(el)[0].click();
        await settle();
        expect(tools(el)[0].getAttribute('aria-pressed')).toBe('true');
        expect(part(el, 'cropDone')).not.toBeNull();
        expect(part(el, 'rotateLeftButton')).toBeNull();
        expect(part(el, 'flipHorizontalButton')).toBeNull();
        expect(part(el, 'widthInput')).toBeNull();
    });

    it('readonly offers no tool, no undo and no reset, and keeps the zoom', async () => {
        const el = await mount({ readonly: '' });
        expect(tools(el)).toHaveLength(0);
        expect(part(el, 'undoButton')).toBeNull();
        expect(part(el, 'resetButton')).toBeNull();
        expect(part(el, 'zoomInButton').hasAttribute('disabled')).toBe(false);
    });

    it('disabled takes the editor out of the tab order', async () => {
        const el = await mount({ disabled: '' });
        expect(part(el, 'canvas').tabIndex).toBe(-1);
        expect(toolbarButtons(el).every((b) => b.disabled)).toBe(true);
    });

    it('names the image by its label, the canvas being an img', async () => {
        const el = await mount({ label: 'Profile photo' });
        expect(part(el, 'canvas').getAttribute('role')).toBe('img');
        expect(part(el, 'canvas').getAttribute('aria-label')).toBe('Profile photo');
    });
});

describe('pdx-image-editor: the edits', () => {
    it('reports the image read, upright, with its type', async () => {
        const loads: unknown[] = [];
        const el = document.createElement('pdx-image-editor') as Editor;
        el.addEventListener('pdx-load', (e) => loads.push((e as CustomEvent).detail));
        el.src = new Blob([new Uint8Array(4)], { type: 'image/png' });
        document.body.appendChild(el);
        await settle();
        expect(loads).toEqual([{ width: 100, height: 50, type: 'image/png' }]);
    });

    it('a flip is one step: one edits-change, and the model says it', async () => {
        const el = await mount();
        const changes: ImageEdits[] = [];
        el.addEventListener('edits-change', (e) => changes.push((e as CustomEvent).detail.value));
        el.tool = 'flip';
        await settle();
        part(el, 'flipHorizontalButton').click();
        await settle();
        expect(changes).toHaveLength(1);
        expect(changes[0].flipX).toBe(true);
        expect(el.edits.flipX).toBe(true);
        expect(part(el, 'status').textContent).toBe('Flip horizontally');
    });

    it('Ctrl+Z takes the step back and Ctrl+Y applies it again; Ctrl+Shift+Z too', async () => {
        const el = await mount();
        el.tool = 'rotate';
        await settle();
        part(el, 'rotateRightButton').click();
        await settle();
        expect(el.edits.rotation).toBe(90);
        key(part(el, 'canvas'), 'z', { ctrlKey: true });
        await settle();
        expect(el.edits.rotation).toBe(0);
        expect(part(el, 'status').textContent).toBe('Undone: Rotate right');
        key(part(el, 'canvas'), 'y', { ctrlKey: true });
        await settle();
        expect(el.edits.rotation).toBe(90);
        key(part(el, 'canvas'), 'z', { ctrlKey: true });
        key(part(el, 'canvas'), 'z', { ctrlKey: true, shiftKey: true });
        await settle();
        expect(el.edits.rotation).toBe(90);
    });

    it('an edits of another version is refused with a RangeError, and the edits stay', async () => {
        const el = await mount();
        el.tool = 'flip';
        await settle();
        part(el, 'flipVerticalButton').click();
        await settle();
        const errors: unknown[] = [];
        el.addEventListener('pdx-error', (e) => errors.push((e as CustomEvent).detail.error));
        el.edits = { ...emptyEdits(), version: 2 } as unknown as ImageEdits;
        await settle();
        expect(errors).toHaveLength(1);
        expect(errors[0]).toBeInstanceOf(RangeError);
        expect(el.edits.version).toBe(1);
        expect(el.edits.flipY).toBe(true);
    });

    it('an edits set from outside is taken as a new start: nothing to undo', async () => {
        const el = await mount();
        el.edits = { ...emptyEdits(), rotation: 180 };
        await settle();
        expect(part(el, 'undoButton').hasAttribute('disabled')).toBe(true);
        el.undo();
        await settle();
        expect(el.edits.rotation).toBe(180);
    });

    it('reset is one step back to no edit', async () => {
        const el = await mount({}, { edits: { ...emptyEdits(), flipX: true, rotation: 270 } });
        part(el, 'resetButton').click();
        await settle();
        expect(el.edits).toEqual(emptyEdits());
        el.undo();
        await settle();
        expect(el.edits.rotation).toBe(270);
    });
});
