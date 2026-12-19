// pdx-drawer mode="push" is not modal. The page beside it stays in use: it is a named complementary
// region, it traps no focus, hides nothing from assistive technology and locks no scroll. Escape
// closes it while the focus is inside, and the focus goes back to the trigger.
import { describe, it, expect, beforeEach } from 'vitest';
import { overlayStack } from '@pdxui/core';
import { cleanup, tick } from './helpers';
import '../../src/drawer/pdx-drawer.pdx';

type Drawer = HTMLElement & { open: boolean };

async function setup(mode: 'push' | 'overlay' = 'push') {
    const opener = document.createElement('button');
    opener.textContent = 'Filters';
    document.body.appendChild(opener);
    const drawer = document.createElement('pdx-drawer') as Drawer;
    drawer.setAttribute('label', 'Filters');
    drawer.setAttribute('mode', mode);
    const inside = document.createElement('button');
    inside.textContent = 'Apply';
    drawer.appendChild(inside);
    document.body.appendChild(drawer);
    await tick(30);
    opener.addEventListener('click', () => { drawer.open = true; });
    opener.focus();
    opener.click();
    await tick(50);
    const panel = document.querySelector('.pdx-drawer') as HTMLElement;
    return { opener, drawer, inside, panel };
}

const escape = (target: Element) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

beforeEach(cleanup);

describe('pdx-drawer mode="push"', () => {
    it('is a named complementary region, not a modal dialog', async () => {
        const { panel } = await setup();
        expect(panel.getAttribute('role')).toBe('complementary');
        expect(panel.hasAttribute('aria-modal')).toBe(false);
        expect(panel.getAttribute('aria-label')).toBe('Filters');
    });

    it('hides nothing outside it, and locks no scroll', async () => {
        const { opener } = await setup();
        expect(opener.closest('[aria-hidden="true"], [inert]')).toBeNull();
        expect(overlayStack.modalCount()).toBe(0);
        expect(document.body.style.overflow).not.toBe('hidden');
    });

    it('traps no focus: Tab from its last control is not held', async () => {
        const { inside } = await setup();
        inside.focus();
        const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        inside.dispatchEvent(tab);
        expect(tab.defaultPrevented).toBe(false);
    });

    it('closes on Escape with the focus inside, and gives the focus back to the trigger', async () => {
        const { opener, drawer, inside } = await setup();
        inside.focus();
        escape(inside);
        await tick(50);
        expect(drawer.open).toBe(false);
        expect(document.activeElement).toBe(opener);
    });

    it('stays open on an Escape pressed in the page beside it', async () => {
        const { opener, drawer } = await setup();
        opener.focus();
        escape(opener);
        await tick(50);
        expect(drawer.open).toBe(true);
    });

    it('the control: overlay mode stays a modal dialog', async () => {
        const { panel } = await setup('overlay');
        expect(panel.getAttribute('role')).toBe('dialog');
        expect(panel.getAttribute('aria-modal')).toBe('true');
        expect(overlayStack.modalCount()).toBe(1);
    });
});
