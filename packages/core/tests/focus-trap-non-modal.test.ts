/**
 * A non-modal focus trap (#1677): Tab cycles inside the panel, and nothing outside it is hidden.
 *
 * A trap hides everything beside its container from screen readers, which a modal with a backdrop
 * wants. A panel anchored to a control that stays usable — pdx-popconfirm, opened by a button the page
 * keeps — must not: the button it hid stayed focusable, and axe reported aria-hidden-focus.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { focusTrap } from '../src/a11y/focus-trap';

const tab = (target: Element, shift = false) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: shift, bubbles: true, cancelable: true }));

describe('focusTrap with hideOutside: false', () => {
    beforeEach(() => {
        document.body.innerHTML = `
            <button id="trigger">Delete</button>
            <div id="panel"><button id="cancel">Cancel</button><button id="ok">Delete</button></div>
            <p id="other">Text</p>`;
        // happy-dom has no layout: the trap keeps the elements with an offsetParent.
        for (const el of Array.from(document.querySelectorAll('button'))) {
            Object.defineProperty(el, 'offsetParent', { get: () => document.body, configurable: true });
        }
    });

    it('hides nothing outside the panel', () => {
        const release = focusTrap(document.getElementById('panel')!, { hideOutside: false });
        expect(document.getElementById('trigger')!.hasAttribute('aria-hidden')).toBe(false);
        expect(document.getElementById('other')!.hasAttribute('aria-hidden')).toBe(false);
        release();
    });

    it('still cycles Tab inside the panel, and gives focus back on release', () => {
        const trigger = document.getElementById('trigger')!;
        trigger.focus();
        const release = focusTrap(document.getElementById('panel')!, { hideOutside: false, initialFocus: 'first' });
        expect(document.activeElement?.id).toBe('cancel');
        document.getElementById('ok')!.focus();
        tab(document.getElementById('ok')!);
        expect(document.activeElement?.id).toBe('cancel');
        tab(document.getElementById('cancel')!, true);
        expect(document.activeElement?.id).toBe('ok');
        release();
        expect(document.activeElement).toBe(trigger);
    });

    it('a modal trap, the default, still hides what is outside', () => {
        const release = focusTrap(document.getElementById('panel')!);
        expect(document.getElementById('trigger')!.getAttribute('aria-hidden')).toBe('true');
        release();
        expect(document.getElementById('trigger')!.hasAttribute('aria-hidden')).toBe(false);
    });
});
