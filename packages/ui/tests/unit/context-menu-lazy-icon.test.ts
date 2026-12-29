// pdx-context-menu loads pdx-icon only when an item names an icon.
//
// This file is its own module graph: it imports nothing but the context menu.

import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/context-menu/pdx-context-menu.pdx';

const SVG = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"></circle></svg>';

async function openWith(items: unknown[]): Promise<HTMLElement> {
    const el = document.createElement('pdx-context-menu');
    Object.assign(el, { items });
    document.body.appendChild(el);
    await tick(100);
    el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
    await tick(100);
    return el;
}

describe('pdx-context-menu and pdx-icon', () => {
    it.each([null, undefined, 'invalid'])('declines an invalid resolver result %s', async result => {
        const el = document.createElement('pdx-context-menu');
        Object.assign(el, { items: () => result });
        document.body.appendChild(el);
        await tick(30);
        expect(() => el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))).not.toThrow();
        expect(document.querySelector('.pdx-context-menu-panel')).toBeNull();
    });

    beforeEach(cleanup);

    it('allocates one panel on first use and none for a declined context', async () => {
        const el = document.createElement('pdx-context-menu');
        let available = false;
        Object.assign(el, { items: () => available ? [{ key: 'a', label: 'Copy' }] : [] });
        document.body.append(el);
        const panels = () => document.querySelectorAll('.pdx-context-menu-panel');
        const open = () => el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
        expect(panels()).toHaveLength(0);
        open();
        expect(panels()).toHaveLength(0);
        available = true;
        open();
        const panel = panels()[0];
        expect(panel.getAttribute('aria-label')).toBeTruthy();
        expect(panel.textContent).toContain('Copy');
        open();
        expect(panels()).toHaveLength(1);
        expect(panels()[0]).toBe(panel);
        el.remove();
        await tick();
        expect(panels()).toHaveLength(0);
    });

    it('handles Shift+F10 on the first interaction without waiting for a frame', () => {
        const el = document.createElement('pdx-context-menu');
        const button = document.createElement('button');
        Object.assign(el, { items: [{ key: 'add', label: 'Add subtask' }] });
        el.append(button);
        document.body.append(el);
        const key = new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true, cancelable: true });
        button.dispatchEvent(key);
        expect(key.defaultPrevented).toBe(true);
        expect(document.querySelector('[role="menuitem"]')?.textContent).toContain('Add subtask');
    });

    it('items with SVG icons, or none, never load pdx-icon', async () => {
        await openWith([{ key: 'a', label: 'Copy', icon: SVG }, { key: 'b', label: 'Paste' }]);
        expect(document.body.textContent).toContain('Paste');
        await tick(50);
        expect(customElements.get('pdx-icon'), 'pdx-icon was loaded for items that name no icon').toBeUndefined();
    });

    it('control — an item that names an icon loads it', async () => {
        await openWith([{ key: 'a', label: 'Copy', icon: 'copy' }]);
        expect(document.querySelector('pdx-icon')?.getAttribute('name')).toBe('copy');
        // The load it asserts on, not a time: a cold transform took longer than 100 ms (#457).
        await customElements.whenDefined('pdx-icon');
    });
});
