// A snippet assigned after the menu has mounted redraws it (#1964).
//
// A menu created from script sets `items`, appends the element, and sets `itemActions` later. The
// rebuild effect did not read the snippets, only the code a frame later did, so a late snippet was
// never a dependency and the rows kept their default drawing.

import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/nav-menu/pdx-nav-menu.pdx';

type Item = { key: string; label: string };

async function mounted(): Promise<HTMLElement> {
    const el = document.createElement('pdx-nav-menu');
    (el as any).items = [
        { key: 'home', label: 'Home', href: '/' },
        { key: 'tickets', label: 'Tickets', href: '/tickets' },
    ];
    document.body.appendChild(el);
    await tick(50);
    return el;
}

describe('pdx-nav-menu: a snippet set after mount', () => {
    beforeEach(cleanup);

    it('itemActions: every leaf row gets its actions', async () => {
        const el = await mounted();
        expect(el.querySelector('.pdx-nav-actions'), 'the premise: no actions before the snippet').toBeNull();
        (el as any).itemActions = (item: Item) => {
            const pin = document.createElement('button');
            pin.type = 'button';
            pin.setAttribute('aria-label', `Pin ${item.label}`);
            return pin;
        };
        await tick(50);
        for (const key of ['home', 'tickets']) {
            const link = el.querySelector(`a.pdx-nav-item[data-nav-key="${key}"]`)!;
            const actions = link.nextElementSibling;
            expect(actions?.classList.contains('pdx-nav-actions'), key).toBe(true);
            expect(actions!.querySelector('button[aria-label^="Pin"]'), key).not.toBeNull();
        }
    });

    it('item: the snippet\'s content replaces the default label', async () => {
        const el = await mounted();
        (el as any).item = (item: Item) => {
            const span = document.createElement('span');
            span.className = 'late-label';
            span.textContent = `» ${item.label}`;
            return span;
        };
        await tick(50);
        const link = el.querySelector('a.pdx-nav-item[data-nav-key="home"]')!;
        expect(link.querySelector('.late-label')?.textContent).toBe('» Home');
    });
});
