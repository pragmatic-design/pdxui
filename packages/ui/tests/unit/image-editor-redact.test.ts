// pdx-image-editor's redact tool (#1859) in happy-dom, without pixels: every region is an item named
// and described as a redaction, Add makes and focuses one, a mode chosen with a region selected is
// one step; and the pure steps under them. What is painted into the export, and an Add pressed before
// the tool's chunk has loaded, are measured in Chromium, in
// packages/responsive/tests/integration/ui-components/image-editor-redact.spec.ts.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/image-editor/pdx-image-editor.pdx';
import type { ImageEdits, ImageRedaction } from '../../src/image-editor/image-editor-edits';
import { emptyEdits } from '../../src/image-editor/image-editor-edits';
import { regionBox, regionFromBox, removedRedactions, replacedRedactions } from '../../src/image-editor/image-editor-redact';
import type { Transform } from '../../src/image-editor/image-editor-geometry';

type Editor = HTMLElement & { edits: ImageEdits; tool: string; src: unknown };

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const settle = async () => { await tick(10); await frame(); await frame(); await tick(10); };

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

const a: ImageRedaction = { id: 'a', mode: 'fill', x: 10, y: 10, width: 20, height: 10 };
const b: ImageRedaction = { id: 'b', mode: 'pixelate', x: 50, y: 20, width: 30, height: 20 };

/** An editor with the redact tool open, once its items have loaded. */
async function redacting(redactions: ImageRedaction[] = []): Promise<Editor> {
    const el = document.createElement('pdx-image-editor') as Editor;
    el.src = new Blob([new Uint8Array(4)], { type: 'image/png' });
    document.body.appendChild(el);
    await settle();
    el.edits = { ...emptyEdits(), redactions };
    el.tool = 'redact';
    await tick(10);
    await vi.waitFor(() => expect(el.querySelector('.pdx-image-editor-redactions')).not.toBeNull(), { timeout: 5000 });
    return el;
}

const part = (el: Element, name: string) => el.querySelector(`[data-part="${name}"]`) as HTMLElement | null;
const item = (el: Element, id: string) => el.querySelector(`[data-part="redaction"][data-id="${id}"]`) as HTMLElement;

describe('pdx-image-editor: the redact tool', () => {
    it('is a tool of the toolbar by default', async () => {
        const el = await redacting();
        expect(el.querySelector('[data-part="toolButton"][data-tool="redact"]')?.getAttribute('aria-pressed')).toBe('true');
    });

    it('names and describes every region, and calls it a redaction', async () => {
        const el = await redacting([a, b]);
        await settle();
        const items = [...el.querySelectorAll<HTMLElement>('[data-part="redaction"]')];
        expect(items.map((i) => i.dataset.id)).toEqual(['a', 'b']);
        for (const i of items) {
            expect(i.getAttribute('aria-roledescription')).toBe('redaction');
            expect(i.getAttribute('role')).toBe('img');
            expect(i.tabIndex).toBe(0);
            const described = (i.getAttribute('aria-describedby') ?? '').split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '');
            expect(described.some((text) => /pixels, from/.test(text))).toBe(true);
        }
        expect(items.map((i) => i.getAttribute('aria-label'))).toEqual(['Filled region', 'Pixelated region']);
    });

    it('Add makes a region of the mode chosen, as one step, and focuses it', async () => {
        const el = await redacting();
        await settle();
        const changes: unknown[] = [];
        el.addEventListener('edits-change', (e) => changes.push((e as CustomEvent).detail));
        (el.querySelector('[data-part="redactMode"][data-mode="pixelate"]') as HTMLButtonElement).click();
        await settle();
        part(el, 'redactAdd')!.click();
        await settle();
        expect(el.edits.redactions.map((r) => r.mode)).toEqual(['pixelate']);
        expect(changes).toHaveLength(1);
        expect(document.activeElement).toBe(item(el, el.edits.redactions[0].id));
    });

    it('a mode chosen with a region selected changes it as one step, and offers Delete', async () => {
        const el = await redacting([a]);
        await settle();
        expect(part(el, 'redactDelete')).toBeNull();
        item(el, 'a').focus();
        item(el, 'a').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 1 }));
        item(el, 'a').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, pointerId: 1 }));
        await settle();
        expect(part(el, 'redactDelete')).not.toBeNull();
        const changes: unknown[] = [];
        el.addEventListener('edits-change', (e) => changes.push((e as CustomEvent).detail));
        (el.querySelector('[data-part="redactMode"][data-mode="pixelate"]') as HTMLButtonElement).click();
        await settle();
        expect(el.edits.redactions.map((r) => r.mode)).toEqual(['pixelate']);
        expect(changes).toHaveLength(1);
    });
});

describe('the redactions as steps', () => {
    const e: ImageEdits = { ...emptyEdits(), redactions: [a, b] };

    it('replaces by id, and is no step when nothing changes', () => {
        expect(replacedRedactions(e, [{ ...a, mode: 'pixelate' }])!.redactions.map((r) => r.mode)).toEqual(['pixelate', 'pixelate']);
        expect(replacedRedactions(e, [a])).toBeNull();
    });

    it('removes by id, and is no step when none is there', () => {
        expect(removedRedactions(e, ['a'])!.redactions).toEqual([b]);
        expect(removedRedactions(e, ['z'])).toBeNull();
    });

    it('takes a region through a turned and zoomed stage and back unchanged', () => {
        const t: Transform = [0, 4, -4, 0, 300, 50];
        const box = regionBox(a, t);
        expect(box.width).toBeCloseTo(40);
        expect(box.height).toBeCloseTo(80);
        expect(regionFromBox(a, box, t)).toEqual(a);
    });
});
