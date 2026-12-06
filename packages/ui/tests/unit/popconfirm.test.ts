// pdx-popconfirm (#1677): a confirmation anchored to its trigger. A click on the trigger opens an
// alertdialog beside it; Confirm emits pdx-confirm once and closes, Cancel and Escape emit pdx-cancel,
// Escape gives focus back to the trigger, and an `action` keeps it open until its promise settles.
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';

import '../../src/button/pdx-button.pdx';
import '../../src/popconfirm/pdx-popconfirm.pdx';

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const settle = async () => { await tick(20); await frame(); await frame(); };
const key = (target: EventTarget, k: string) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

type Confirm = HTMLElement & Record<string, any>;

/**
 * A popconfirm whose trigger is there when it connects, as a parsed page or a framework that renders
 * children first gives it.
 */
async function mount(attrs: Record<string, string> = {}): Promise<{ el: Confirm; button: HTMLButtonElement; panel: () => HTMLElement; events: string[] }> {
    const el = document.createElement('pdx-popconfirm') as Confirm;
    for (const [k, v] of Object.entries({ title: 'Delete this row?', description: 'It cannot be undone.', 'confirm-label': 'Delete', tone: 'danger', ...attrs })) el.setAttribute(k, v);
    const trigger = document.createElement('pdx-button');
    trigger.textContent = 'Delete';
    el.appendChild(trigger);
    document.body.appendChild(el);
    const events: string[] = [];
    el.addEventListener('pdx-confirm', () => events.push('confirm'));
    el.addEventListener('pdx-cancel', () => events.push('cancel'));
    await settle();
    return {
        el,
        button: el.querySelector('pdx-button button') as HTMLButtonElement,
        panel: () => el.querySelector('[role="alertdialog"]') as HTMLElement,
        events,
    };
}

const visible = (panel: HTMLElement) => panel.style.display !== 'none';
const part = (el: Element, name: string) => el.querySelector(`[data-part="${name}"]`) as HTMLButtonElement;

describe('pdx-popconfirm (#1677)', () => {
    beforeEach(cleanup);

    it('a click on the trigger opens an alertdialog named by its title and described by its text', async () => {
        const { button, panel } = await mount();
        expect(visible(panel())).toBe(false);
        expect(button.getAttribute('aria-haspopup')).toBe('dialog');
        button.click();
        await settle();
        const p = panel();
        expect(visible(p)).toBe(true);
        expect(button.getAttribute('aria-expanded')).toBe('true');
        expect(document.getElementById(p.getAttribute('aria-labelledby') ?? '')?.textContent).toBe('Delete this row?');
        expect(document.getElementById(p.getAttribute('aria-describedby') ?? '')?.textContent).toBe('It cannot be undone.');
    });

    it('opening puts focus on Cancel, the safe answer', async () => {
        const { el, button } = await mount();
        button.focus();
        button.click();
        await settle();
        expect(document.activeElement).toBe(part(el, 'cancel'));
    });

    it('Confirm emits pdx-confirm once and closes', async () => {
        const { el, button, panel, events } = await mount();
        button.click();
        await settle();
        part(el, 'confirm').click();
        await settle();
        expect(events).toEqual(['confirm']);
        expect(visible(panel())).toBe(false);
        expect(el.open).toBe(false);
    });

    it('Cancel emits pdx-cancel and closes', async () => {
        const { el, button, panel, events } = await mount();
        button.click();
        await settle();
        part(el, 'cancel').click();
        await settle();
        expect(events).toEqual(['cancel']);
        expect(visible(panel())).toBe(false);
    });

    it('Escape cancels and gives focus back to the trigger', async () => {
        const { button, panel, events } = await mount();
        button.focus();
        button.click();
        await settle();
        key(document, 'Escape');
        await settle();
        expect(events).toEqual(['cancel']);
        expect(visible(panel())).toBe(false);
        expect(document.activeElement).toBe(button);
    });

    it('an action keeps it open, the confirm button busy, until its promise settles', async () => {
        const { el, button, panel, events } = await mount();
        let resolve!: () => void;
        el.action = () => new Promise<void>((r) => { resolve = r; });
        button.click();
        await settle();
        const confirm = part(el, 'confirm');
        confirm.click();
        await settle();
        expect(events).toEqual(['confirm']);
        expect(visible(panel())).toBe(true);
        expect(confirm.getAttribute('aria-busy')).toBe('true');
        expect(confirm.disabled).toBe(true);
        confirm.click();
        await settle();
        expect(events, 'a second click while pending does nothing').toEqual(['confirm']);
        resolve();
        await settle();
        expect(visible(panel())).toBe(false);
        expect(confirm.hasAttribute('aria-busy')).toBe(false);
    });

    it('disabled: the trigger opens nothing', async () => {
        const { button, panel } = await mount({ disabled: '' });
        button.click();
        await settle();
        expect(visible(panel())).toBe(false);
    });

    it('a trigger that arrives after it connected is found too', async () => {
        // innerHTML connects the host before its children: they are placed by the late-slot projection,
        // after the mount callbacks ran — as a framework that appends children after connect does.
        document.body.innerHTML = '<pdx-popconfirm title="Q"><button type="button">Go</button></pdx-popconfirm>';
        await settle();
        const el = document.querySelector('pdx-popconfirm')!;
        const button = el.querySelector('button[type="button"]:not([data-part])') as HTMLButtonElement;
        expect(button.getAttribute('aria-haspopup')).toBe('dialog');
        button.click();
        await settle();
        expect((el.querySelector('[role="alertdialog"]') as HTMLElement).style.display).not.toBe('none');
    });

    it('the labels default to the component strings', async () => {
        document.body.innerHTML = '<pdx-popconfirm><pdx-button>Go</pdx-button></pdx-popconfirm>';
        await settle();
        const el = document.querySelector('pdx-popconfirm')!;
        expect(part(el, 'confirm').textContent!.trim()).toBe('Confirm');
        expect(part(el, 'cancel').textContent!.trim()).toBe('Cancel');
        expect(el.querySelector('[data-part="title"]')!.textContent!.trim()).toBe('Are you sure?');
    });
});
