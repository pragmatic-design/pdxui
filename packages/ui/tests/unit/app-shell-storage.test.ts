// What pdx-app-shell keeps follows the props that say where it is kept: a shell whose storageKey or
// defaultFavourites changes after the mount (a sign-in, a workspace switch) reads its favourites, its
// rail state and its open groups again, instead of keeping the ones it read at setup.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mount, tick, cleanup } from './helpers';
import '../../src/app-shell/pdx-app-shell.pdx';

const items = [{ key: 'g', label: 'Group', items: [
    { key: 'a', label: 'Alpha', href: '/a' },
    { key: 'b', label: 'Beta', href: '/b' },
    { key: 'c', label: 'Gamma', href: '/c' },
] }];

type Shell = HTMLElement & { items: unknown; defaultFavourites: string[]; storageKey: string; recents: number };

/** The keys of the rail's favourites, as the rail's nav menu receives them. */
function favourites(el: HTMLElement): string[] {
    const nav = el.querySelector('[data-part="railNav"]') as HTMLElement & { items: Array<{ key: string; children?: Array<{ key: string }> }> };
    const group = nav.items.find((i) => i.key === 'favourites');
    return group?.children?.map((c) => c.key) ?? [];
}

async function shell(props: Partial<Shell>): Promise<Shell> {
    const el = document.createElement('pdx-app-shell') as Shell;
    el.recents = 0;
    Object.assign(el, { items }, props);
    document.body.appendChild(el);
    await tick(20);
    return el;
}

describe('pdx-app-shell: what it keeps follows where it keeps it', () => {
    beforeEach(() => localStorage.clear());
    afterEach(() => { cleanup(); localStorage.clear(); });

    it('shows the new default favourites when defaultFavourites changes and nothing is stored', async () => {
        const el = await shell({ defaultFavourites: ['a'], storageKey: 'shell-1' });
        expect(favourites(el)).toEqual(['a']);
        el.defaultFavourites = ['b', 'c'];
        await tick(20);
        expect(favourites(el)).toEqual(['b', 'c']);
    });

    it('reads the favourites stored under a new storageKey', async () => {
        localStorage.setItem('shell-2.pins', JSON.stringify(['c']));
        const el = await shell({ defaultFavourites: ['a'], storageKey: 'shell-1' });
        expect(favourites(el)).toEqual(['a']);
        el.storageKey = 'shell-2';
        await tick(20);
        expect(favourites(el)).toEqual(['c']);
    });

    it('reads the rail state and the open groups stored under a new storageKey', async () => {
        localStorage.setItem('shell-2.collapsed', 'true');
        localStorage.setItem('shell-2.groups', JSON.stringify({ favourites: false }));
        const el = await shell({ defaultFavourites: ['a'], storageKey: 'shell-1' });
        expect((el as HTMLElement & { collapsed: boolean }).collapsed).toBe(false);
        el.storageKey = 'shell-2';
        await tick(20);
        expect((el as HTMLElement & { collapsed: boolean }).collapsed).toBe(true);
        const nav = el.querySelector('[data-part="railNav"]') as HTMLElement & { items: Array<{ key: string; collapsed?: boolean }> };
        expect(nav.items.find((i) => i.key === 'favourites')?.collapsed).toBe(true);
    });

    it('keeps a stored choice over new default favourites', async () => {
        localStorage.setItem('shell-1.pins', JSON.stringify(['c']));
        const el = await shell({ defaultFavourites: ['a'], storageKey: 'shell-1' });
        expect(favourites(el)).toEqual(['c']);
        el.defaultFavourites = ['b'];
        await tick(20);
        expect(favourites(el)).toEqual(['c']);
    });
});
