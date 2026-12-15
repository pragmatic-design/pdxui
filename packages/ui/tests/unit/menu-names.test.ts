// The menus a component builds are named by what opens them (#1955), and a fieldset's error is no alert.
//
// #1920 named the menu pdx-dropdown-menu opens and pdx-menu's submenus. pdx-menubar (its panels and
// their submenus) and pdx-split-button built a `role="menu"` of their own with no name, so a screen
// reader opening one heard "menu" and nothing else. Each is now `aria-labelledby` its trigger, which
// the component itself creates. The rich-text toolbar's menus go through openGridMenu, which labels
// each with the name of the button that opens it; the test holds that.
//
// #1920 also took `role="alert"` off pdx-form-field's error, so a refused submit is announced once,
// by pdx-form. pdx-fieldset's group error kept it: in error inside a form, it added its own alert.
// It is the fieldset's description instead, read when the user enters the group.
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, mount, tick } from './helpers';
import '../../src/menubar/pdx-menubar.pdx';
import '../../src/split-button/pdx-split-button.pdx';
import '../../src/rich-text/pdx-rich-text.pdx';
import '../../src/fieldset/pdx-fieldset.pdx';

/** The element the menu's `aria-labelledby` names, or null when it names none. */
function labelOf(menu: Element | null): HTMLElement | null {
    const id = menu?.getAttribute('aria-labelledby');
    return id ? document.getElementById(id) : null;
}

beforeEach(() => {
    cleanup();
    document.querySelectorAll('.pdx-menubar-panel, [data-submenu-key], .pdx-split-button-panel, [role="menu"]').forEach(n => n.remove());
});

describe('pdx-menubar names its menus', () => {
    const BAR = [
        { key: 'file', label: 'File', children: [
            { key: 'new', label: 'New File' },
            { key: 'insert', label: 'Insert', type: 'submenu', children: [{ key: 'rect', label: 'Rectangle' }] },
        ] },
        { key: 'edit', label: 'Edit', children: [{ key: 'undo', label: 'Undo' }] },
    ];

    it('an open panel is labelled by its entry in the bar, and a submenu by the item that opens it', async () => {
        const el = document.createElement('pdx-menubar');
        (el as unknown as { items: unknown }).items = BAR;
        document.body.appendChild(el);
        await tick(30);

        const file = el.querySelector<HTMLButtonElement>('[data-menubar-key="file"]')!;
        file.focus();
        file.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
        await tick(30);
        const panel = document.querySelector('.pdx-menubar-panel');
        expect(labelOf(panel), 'the File menu has no name').toBe(file);

        const insert = panel!.querySelector<HTMLElement>('[data-menu-key="insert"]')!;
        insert.focus();
        insert.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
        await tick(30);
        const sub = document.querySelector('[data-submenu-key="insert"]');
        expect(sub, 'ArrowRight opened no submenu').toBeTruthy();
        expect(labelOf(sub), 'the Insert submenu has no name').toBe(insert);

        // Another menu is named by its own entry.
        el.querySelector<HTMLButtonElement>('[data-menubar-key="edit"]')!.dispatchEvent(new MouseEvent('mouseenter'));
        expect(labelOf(document.querySelector('.pdx-menubar-panel'))?.textContent).toBe('Edit');
    });

    it('two menubars give their entries different ids', async () => {
        const a = document.createElement('pdx-menubar');
        const b = document.createElement('pdx-menubar');
        for (const el of [a, b]) { (el as unknown as { items: unknown }).items = BAR; document.body.appendChild(el); }
        await tick(30);
        const ids = [a, b].flatMap(el => Array.from(el.querySelectorAll('.pdx-menubar-trigger'), t => t.id));
        expect(ids.every(Boolean), 'an entry with no id').toBe(true);
        expect(new Set(ids).size).toBe(ids.length);
    });
});

describe('pdx-split-button names its menu', () => {
    it('the open menu is labelled by the arrow, named "More actions"', async () => {
        document.body.innerHTML = `<pdx-split-button label="Save" items='[{"key":"draft","label":"Draft"}]'></pdx-split-button>`;
        await tick(30);
        const arrow = document.querySelector<HTMLButtonElement>('.pdx-split-arrow')!;
        arrow.click();
        await tick(30);
        const menu = document.querySelector('.pdx-split-button-panel[role="menu"]');
        expect(menu?.isConnected, 'the click opened no menu').toBe(true);
        expect(labelOf(menu), 'the menu has no name').toBe(arrow);
        expect(arrow.getAttribute('aria-label')).toBeTruthy();
    });
});

describe('the rich-text toolbar names its menus', () => {
    it('the heading menu is named as the button that opens it', async () => {
        const el = document.createElement('pdx-rich-text');
        el.setAttribute('toolbar', 'full');
        document.body.appendChild(el);
        await tick(100);
        const button = Array.from(el.querySelectorAll<HTMLButtonElement>('.pdx-rt-toolbar-btn[aria-haspopup="menu"]'))
            .find(b => b.dataset.menu === 'heading')!;
        expect(button, 'no heading menu button').toBeTruthy();
        button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
        await tick(100);
        const menu = document.querySelector('[role="menu"]');
        expect(menu, 'the heading button opened no menu').toBeTruthy();
        const name = menu!.getAttribute('aria-label') || labelOf(menu)?.getAttribute('aria-label');
        expect(name, 'the heading menu has no name').toBe(button.getAttribute('aria-label'));
    });
});

describe('pdx-fieldset error', () => {
    it('is no alert, and describes the group', async () => {
        const el = await mount('pdx-fieldset', { legend: 'Address', error: 'Fill in the street' });
        await tick(20);
        const error = el.querySelector<HTMLElement>('.pdx-fieldset-error')!;
        expect(error.getAttribute('role'), 'the group error is an alert of its own').toBeNull();
        const described = (el.querySelector('fieldset')!.getAttribute('aria-describedby') ?? '').split(/\s+/);
        expect(described, 'the fieldset is not described by its error').toContain(error.id);
    });
});
