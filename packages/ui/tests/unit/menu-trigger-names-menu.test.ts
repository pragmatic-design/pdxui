// A menu is named by the trigger that opens it (#1920). Its trigger already says it opens a menu
// (`aria-haspopup="menu"`, `aria-expanded`); the open `role="menu"` had no accessible name, so a
// screen reader landed in "menu" and nothing else. WAI-ARIA APG, menu button: the menu is
// `aria-labelledby` its button.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/dropdown-menu/pdx-dropdown-menu.pdx';
import '../../src/menu/pdx-menu.pdx';

const ITEMS = [
    { key: 'profile', label: 'Profile' },
    { key: 'more', type: 'submenu', label: 'More', children: [{ key: 'rename', label: 'Rename' }] },
];

type Dropdown = HTMLElement & { show(): void; close(): void };

async function mountDropdown(inner = ''): Promise<Dropdown> {
    const el = document.createElement('pdx-dropdown-menu') as Dropdown;
    el.innerHTML = inner;
    (el as unknown as { items: unknown }).items = ITEMS;
    if (!inner) el.setAttribute('label', 'Account');
    document.body.appendChild(el);
    await tick(50);
    return el;
}

const panel = () => document.querySelector<HTMLElement>('.pdx-dropdown-menu-panel');
/** The element `aria-labelledby` points at, read the way a browser resolves it: by id. */
const labelOf = (menu: HTMLElement | null) => {
    const id = menu?.getAttribute('aria-labelledby');
    return id ? document.getElementById(id) : null;
};

describe('the open menu is named by its trigger', () => {
    beforeEach(cleanup);
    afterEach(cleanup);

    it('an author\'s trigger with no id: it gets one, and the open menu is labelled by it', async () => {
        const el = await mountDropdown('<button slot="trigger">AS</button>');
        const trigger = el.querySelector<HTMLElement>('[slot="trigger"]')!;
        expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
        expect(trigger.id, 'the trigger was given no id').not.toBe('');

        el.show();
        await tick(50);
        expect(labelOf(panel())).toBe(trigger);
    });

    it('an author\'s trigger keeps the id it has', async () => {
        const el = await mountDropdown('<button slot="trigger" id="account-button">AS</button>');
        el.show();
        await tick(50);
        expect(panel()?.getAttribute('aria-labelledby')).toBe('account-button');
    });

    it('the built-in button names the menu too', async () => {
        const el = await mountDropdown();
        el.show();
        await tick(50);
        const button = el.querySelector<HTMLElement>('[data-part="trigger"]');
        expect(button).not.toBeNull();
        expect(labelOf(panel())).toBe(button);
    });

    it('a submenu is labelled by the entry that opens it', async () => {
        const el = await mountDropdown();
        el.show();
        await tick(50);
        const entry = panel()!.querySelector<HTMLElement>('[data-menu-key="more"]')!;
        expect(entry.getAttribute('aria-haspopup')).toBe('menu');
        entry.click();
        await tick(50);
        const sub = document.querySelector<HTMLElement>('[data-submenu-key="more"]');
        expect(sub).not.toBeNull();
        expect(labelOf(sub)).toBe(entry);
    });

    it('unwired, an author\'s trigger loses what the dropdown put on it, the id it was given included', async () => {
        const host = document.createElement('div');
        document.body.appendChild(host);
        const el = document.createElement('pdx-dropdown-menu') as Dropdown;
        el.innerHTML = '<button slot="trigger">AS</button>';
        (el as unknown as { items: unknown }).items = ITEMS;
        host.appendChild(el);
        await tick(50);
        const trigger = el.querySelector<HTMLElement>('[slot="trigger"]')!;
        expect(trigger.hasAttribute('aria-haspopup')).toBe(true);

        // The trigger is the author's: moved out and the dropdown destroyed, it is a plain button again.
        host.appendChild(trigger);
        el.remove();
        await tick(50);
        expect(trigger.hasAttribute('aria-haspopup')).toBe(false);
        expect(trigger.hasAttribute('aria-expanded')).toBe(false);
        expect(trigger.id).toBe('');
    });

    it('the control: an id the author wrote stays when it is unwired', async () => {
        const el = await mountDropdown('<button slot="trigger" id="account-button">AS</button>');
        const trigger = el.querySelector<HTMLElement>('[slot="trigger"]')!;
        document.body.appendChild(trigger);
        el.remove();
        await tick(50);
        expect(trigger.id).toBe('account-button');
    });
});
