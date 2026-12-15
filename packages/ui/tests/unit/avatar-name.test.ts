// pdx-avatar takes the person's name as `name` (#1921). It read it from `alt`, the name of an image's
// text alternative: the site's preview wrote name="Ada Lovelace" and showed "?", hidden from screen
// readers. `alt` stays as a deprecated alias until 1.0, read when `name` is not set, with one warning
// in development that says what to write.

import { describe, it, expect, beforeEach, afterEach, vi, type MockInstance } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/avatar/pdx-avatar.pdx';
import '../../src/avatar-group/pdx-avatar-group.pdx';

async function avatar(attrs: Record<string, string>): Promise<HTMLElement> {
    const el = document.createElement('pdx-avatar');
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    document.body.appendChild(el);
    await tick(30);
    return el;
}
const box = (el: HTMLElement) => el.querySelector<HTMLElement>('[data-part="root"]')!;
const initials = (el: HTMLElement) => el.querySelector('[data-part="fallback"]')?.textContent;

describe('pdx-avatar name (#1921)', () => {
    let warn: MockInstance<typeof console.warn>;
    beforeEach(() => { cleanup(); warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
    afterEach(() => warn.mockRestore());
    const avatarWarnings = () => warn.mock.calls.filter(c => String(c[0]).includes('[pdx-avatar]'));

    it('name gives the initials and the accessible name', async () => {
        const el = await avatar({ name: 'Ada Lovelace' });
        expect(initials(el)).toBe('AL');
        expect(box(el).getAttribute('role')).toBe('img');
        expect(box(el).getAttribute('aria-label')).toBe('Ada Lovelace');
        expect(avatarWarnings()).toEqual([]);
    });

    it('alt alone still works, and warns once in development that it is deprecated', async () => {
        const el = await avatar({ alt: 'Ada Lovelace' });
        expect(initials(el)).toBe('AL');
        expect(box(el).getAttribute('aria-label')).toBe('Ada Lovelace');
        expect(avatarWarnings()).toHaveLength(1);
        expect(String(avatarWarnings()[0][0])).toContain('name="Ada Lovelace"');
    });

    it('name wins over alt', async () => {
        const el = await avatar({ name: 'Grace Hopper', alt: 'Ada Lovelace' });
        expect(box(el).getAttribute('aria-label')).toBe('Grace Hopper');
        expect(avatarWarnings()).toEqual([]);
    });

    it('a group passes each person on as name', async () => {
        const g = document.createElement('pdx-avatar-group') as HTMLElement & { items: unknown[] };
        document.body.appendChild(g);
        await tick();
        g.items = [{ name: 'Ada Lovelace' }, { name: 'Grace Hopper' }];
        await tick(30);
        const avatars = Array.from(g.querySelectorAll('pdx-avatar'));
        expect(avatars.map(a => a.getAttribute('name'))).toEqual(['Ada Lovelace', 'Grace Hopper']);
        expect(avatars.some(a => a.hasAttribute('alt'))).toBe(false);
        expect(avatarWarnings()).toEqual([]);
    });
});
