// pdx-dialog without a modal, and moved or resized (#1709). What depends on layout (the page behind
// taking a click, a drag of the header moving the panel, the size held in the viewport) is measured
// in Chromium: responsive/tests/integration/ui-components/dialog-floating.spec.ts.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { overlayStack } from '@pdxui/core';
import { cleanup, tick } from './helpers';
import '../../src/dialog/pdx-dialog.pdx';

type Dialog = HTMLElement & { open: boolean; modal: boolean; draggable: boolean; resizable: boolean; position: unknown; stateKey: string };

async function openDialog(props: Partial<Dialog> = {}, content = '<button data-test="first">First</button><button data-test="last">Last</button>'): Promise<Dialog> {
    // The content goes in before the dialog renders: it is light DOM, and the render keeps what is there.
    const el = document.createElement('pdx-dialog') as Dialog;
    el.innerHTML = content;
    document.body.appendChild(el);
    await tick();
    // The viewport the backdrop covers, as layout would give it: happy-dom has none.
    Object.defineProperty(backdrop(el), 'clientWidth', { value: 1024 });
    Object.defineProperty(backdrop(el), 'clientHeight', { value: 768 });
    Object.assign(el, props);
    el.open = true;
    await tick(30);
    return el;
}

const panel = (el: HTMLElement) => el.querySelector<HTMLElement>('.pdx-dialog-panel')!;
/** Moving and resizing arrive in a module of their own, loaded when asked for: wait until the panel is placed. */
const placed = (el: HTMLElement) => vi.waitFor(() => expect(panel(el).hasAttribute('data-pdx-transform-item')).toBe(true));
const backdrop = (el: HTMLElement) => el.querySelector<HTMLElement>('.pdx-dialog-backdrop')!;
const entryOf = (el: HTMLElement) => {
    const z = Number(backdrop(el).style.zIndex);
    return overlayStack.entries().find((e) => e.zIndex === z);
};

function key(target: HTMLElement, k: string, init: KeyboardEventInit = {}): KeyboardEvent {
    const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(e);
    return e;
}

beforeEach(() => {
    cleanup();
    localStorage.clear();
    document.body.style.overflow = '';
});

describe('pdx-dialog modal=false', () => {
    it('is not modal: no aria-modal, no scroll lock, a non-modal entry on the overlay stack', async () => {
        const el = await openDialog({ modal: false });
        expect(panel(el).hasAttribute('aria-modal')).toBe(false);
        expect(entryOf(el)?.modal).toBe(false);
        expect(document.body.style.overflow).toBe('');
    });

    it('stays modal by default', async () => {
        const el = await openDialog();
        expect(panel(el).getAttribute('aria-modal')).toBe('true');
        expect(entryOf(el)?.modal).toBe(true);
        expect(document.body.style.overflow).toBe('hidden');
    });

    it('does not trap focus: Tab from its last control leaves it', async () => {
        const modeless = await openDialog({ modal: false });
        const last = modeless.querySelector<HTMLElement>('[data-test="last"]')!;
        last.focus();
        expect(key(last, 'Tab').defaultPrevented).toBe(false);
        modeless.open = false;
        await tick(30);

        // The control: a modal dialog's trap takes the same Tab back to its first control.
        const modal = await openDialog();
        const lastModal = modal.querySelector<HTMLElement>('[data-test="last"]')!;
        lastModal.focus();
        expect(key(lastModal, 'Tab').defaultPrevented).toBe(true);
    });

    it('two open dialogs order by last focus, and Escape closes only the focused one', async () => {
        const a = await openDialog({ modal: false });
        const b = await openDialog({ modal: false });
        expect(Number(backdrop(b).style.zIndex)).toBeGreaterThan(Number(backdrop(a).style.zIndex));

        a.querySelector<HTMLElement>('[data-test="first"]')!.focus();
        await tick();
        expect(Number(backdrop(a).style.zIndex)).toBeGreaterThan(Number(backdrop(b).style.zIndex));

        key(a.querySelector<HTMLElement>('[data-test="first"]')!, 'Escape');
        await tick(30);
        expect(a.open).toBe(false);
        expect(b.open).toBe(true);
    });

    it('Escape with focus outside it leaves it open', async () => {
        const outside = document.createElement('button');
        document.body.appendChild(outside);
        const el = await openDialog({ modal: false });
        outside.focus();
        key(outside, 'Escape');
        await tick(30);
        expect(el.open).toBe(true);
    });
});

describe('pdx-dialog draggable and resizable', () => {
    it('opens at a given position, and the arrows of a focused panel move it', async () => {
        const el = await openDialog({ modal: false, draggable: true, position: { x: 40, y: 30 } });
        await placed(el);
        const p = panel(el);
        expect(p.style.getPropertyValue('--_dialog-x')).toBe('40px');
        expect(p.style.getPropertyValue('--_dialog-y')).toBe('30px');
        p.focus();
        key(p, 'ArrowRight');
        key(p, 'ArrowDown', { shiftKey: true });
        expect(p.style.getPropertyValue('--_dialog-x')).toBe('41px');
        expect(p.style.getPropertyValue('--_dialog-y')).toBe('40px');
    });

    it('keeps its role: no role description and no position read out', async () => {
        const el = await openDialog({ draggable: true, resizable: true, position: { x: 40, y: 30 } });
        await placed(el);
        const p = panel(el);
        expect(p.getAttribute('role')).toBe('dialog');
        expect(p.hasAttribute('aria-roledescription')).toBe(false);
        expect(p.hasAttribute('aria-describedby')).toBe(false);
    });

    it('has resize handles only when resizable, and none when only draggable', async () => {
        const moved = await openDialog({ draggable: true, position: { x: 40, y: 30 } });
        await placed(moved);
        expect(moved.querySelectorAll('[data-handle]')).toHaveLength(0);
        moved.open = false;
        await tick(30);
        const sized = await openDialog({ resizable: true, position: { x: 40, y: 30 } });
        await placed(sized);
        expect(sized.querySelectorAll('[data-handle]')).toHaveLength(8);
    });

    it('is neither when it is not asked to be', async () => {
        const el = await openDialog({ modal: false });
        expect(panel(el).hasAttribute('data-pdx-transform-item')).toBe(false);
        expect(panel(el).style.getPropertyValue('--_dialog-x')).toBe('');
    });

    it('remembers where it was under its stateKey, and opens there again', async () => {
        const first = await openDialog({ modal: false, draggable: true, stateKey: 'notes', position: { x: 40, y: 30 } });
        await placed(first);
        const p = panel(first);
        p.focus();
        key(p, 'ArrowRight', { shiftKey: true });
        expect(JSON.parse(localStorage.getItem('pdx-dialog:notes')!)).toMatchObject({ x: 50, y: 30 });
        first.open = false;
        await tick(30);

        const again = await openDialog({ modal: false, draggable: true, stateKey: 'notes', position: { x: 40, y: 30 } });
        await placed(again);
        expect(panel(again).style.getPropertyValue('--_dialog-x')).toBe('50px');
    });

    it('takes back what it wrote when it closes', async () => {
        const el = await openDialog({ draggable: true, resizable: true, position: { x: 40, y: 30 } });
        await placed(el);
        el.open = false;
        await tick(30);
        expect(panel(el).hasAttribute('data-pdx-transform-item')).toBe(false);
        expect(el.querySelectorAll('[data-handle]')).toHaveLength(0);
    });
});
