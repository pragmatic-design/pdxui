// pdx-file-manager (#1710): the column heads sort, the keys cut, copy and paste, and a right click
// opens a menu of what can be done there. Driven by the in-memory provider.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';

import '../../src/file-manager/pdx-file-manager.pdx';
import { createMemoryFileProvider } from '../../src/shared/memory-file-provider';
import type { FileProvider } from '../../src/shared/file-provider';

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const settle = async () => { await tick(20); await frame(); await frame(); await tick(); await frame(); await tick(); };

type Manager = HTMLElement & Record<string, any>;

const SEED = [
    { path: '/docs/' },
    { path: '/docs/readme.txt', content: 'hello', mime: 'text/plain' },
    { path: '/locked/', permissions: { write: false, delete: false } },
    { path: '/big.txt', content: 'x'.repeat(300), mime: 'text/plain', modified: '2026-01-01T10:00:00Z' },
    { path: '/a-small.txt', content: 'x', mime: 'text/plain', modified: '2026-03-01T10:00:00Z' },
    { path: '/mid.txt', content: 'x'.repeat(20), mime: 'text/plain', modified: '2026-02-01T10:00:00Z' },
];

async function mount(attrs: Record<string, string> = {}, provider: FileProvider = createMemoryFileProvider({ entries: SEED })): Promise<{ el: Manager; provider: FileProvider }> {
    const el = document.createElement('pdx-file-manager') as Manager;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.provider = provider;
    document.body.appendChild(el);
    await settle();
    return { el, provider };
}

const part = (el: Element, name: string) => el.querySelector(`[data-part="${name}"]`) as HTMLElement;
const entries = (el: Element) => [...el.querySelectorAll('[data-part="entry"]')] as HTMLElement[];
const names = (el: Element) => entries(el).map((e) => e.querySelector('[data-part="entryName"]')!.textContent!.trim());
const entry = (el: Element, name: string) => entries(el).find((e) => e.querySelector('[data-part="entryName"]')!.textContent!.trim() === name)!;
const head = (el: Element, key: string) => el.querySelector(`[data-part="sort"][data-sort="${key}"]`) as HTMLButtonElement;
const listed = async (p: FileProvider, path: string) => (await p.list(path)).entries.map((e) => e.name).sort();

async function click(target: Element, init: MouseEventInit = {}): Promise<void> {
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
    await settle();
}

async function open(target: Element): Promise<void> {
    target.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
    await settle();
}

async function key(target: Element, k: string, init: KeyboardEventInit = {}): Promise<void> {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));
    await settle();
}

/** The keys of the menu a right click on `target` opens, the enabled ones or `all`; the panel is on the body. */
async function rightClick(target: Element, all = false): Promise<string[]> {
    target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
    await settle();
    const panel = [...document.querySelectorAll('.pdx-context-menu-panel')].find((p) => (p as HTMLElement).style.display !== 'none');
    return panel ? [...panel.querySelectorAll('[data-menu-key]')].filter((b) => all || !(b as HTMLButtonElement).disabled).map((b) => b.getAttribute('data-menu-key')!) : [];
}

async function choose(menuKey: string): Promise<void> {
    const panel = [...document.querySelectorAll('.pdx-context-menu-panel')].find((p) => (p as HTMLElement).style.display !== 'none')!;
    (panel.querySelector(`[data-menu-key="${menuKey}"]`) as HTMLElement).click();
    await settle();
}

describe('pdx-file-manager: sorting, the clipboard and the context menu (#1710)', () => {
    beforeEach(() => {
        cleanup();
        for (const p of document.querySelectorAll('.pdx-context-menu-panel')) p.remove();
    });

    describe('the column heads', () => {
        it('are buttons that sort by their column, the folders first, and say which way', async () => {
            const { el } = await mount();
            expect(names(el)).toEqual(['docs', 'locked', 'a-small.txt', 'big.txt', 'mid.txt']);
            expect(head(el, 'name').getAttribute('aria-pressed')).toBe('true');

            await click(head(el, 'size'));
            expect(names(el)).toEqual(['docs', 'locked', 'a-small.txt', 'mid.txt', 'big.txt']);
            expect(head(el, 'size').getAttribute('aria-pressed')).toBe('true');
            expect(head(el, 'size').getAttribute('aria-label')).toBe('Size, sorted ascending');
            expect(head(el, 'name').getAttribute('aria-pressed')).toBe('false');

            await click(head(el, 'size'));
            expect(names(el)).toEqual(['docs', 'locked', 'big.txt', 'mid.txt', 'a-small.txt']);
            expect(head(el, 'size').getAttribute('aria-label')).toBe('Size, sorted descending');
        });

        it('sorts by the date changed', async () => {
            const { el } = await mount();
            await click(head(el, 'modified'));
            expect(names(el).slice(2)).toEqual(['big.txt', 'mid.txt', 'a-small.txt']);
        });
    });

    describe('cut, copy and paste', () => {
        it('moves what was cut into the folder it is pasted in, marking it until then', async () => {
            const { el, provider } = await mount();
            await click(entry(el, 'big.txt'));
            await key(entry(el, 'big.txt'), 'x', { ctrlKey: true });
            expect(entry(el, 'big.txt').hasAttribute('data-cut')).toBe(true);
            await open(entry(el, 'docs'));
            await key(part(el, 'files'), 'v', { ctrlKey: true });
            expect(await listed(provider, '/docs')).toEqual(['big.txt', 'readme.txt']);
            expect(await listed(provider, '/')).not.toContain('big.txt');
            expect(part(el, 'status').textContent).toMatch(/1 item moved/);
        });

        it('copies what was copied, and leaves it where it was', async () => {
            const { el, provider } = await mount();
            await click(entry(el, 'mid.txt'));
            await key(entry(el, 'mid.txt'), 'c', { ctrlKey: true });
            expect(entry(el, 'mid.txt').hasAttribute('data-cut')).toBe(false);
            await open(entry(el, 'docs'));
            await key(part(el, 'files'), 'v', { ctrlKey: true });
            expect(await listed(provider, '/docs')).toEqual(['mid.txt', 'readme.txt']);
            expect(await listed(provider, '/')).toContain('mid.txt');
            expect(part(el, 'status').textContent).toMatch(/1 item copied/);
        });

        it('offers no copy when the provider cannot copy', async () => {
            const full = createMemoryFileProvider({ entries: SEED });
            const { copy: _copy, ...noCopy } = full;
            const { el, provider } = await mount({}, noCopy as FileProvider);
            // Not drawn disabled: not there.
            expect(await rightClick(entry(el, 'mid.txt'), true)).toEqual(['open', 'cut', 'rename', 'delete']);
            await click(entry(el, 'mid.txt'));
            await key(entry(el, 'mid.txt'), 'c', { ctrlKey: true });
            await open(entry(el, 'docs'));
            await key(part(el, 'files'), 'v', { ctrlKey: true });
            expect(await listed(provider, '/docs')).toEqual(['readme.txt']);
        });

        it('pastes nothing into a folder that refuses writing', async () => {
            const { el, provider } = await mount();
            await click(entry(el, 'mid.txt'));
            await key(entry(el, 'mid.txt'), 'x', { ctrlKey: true });
            await open(entry(el, 'locked'));
            expect(await rightClick(part(el, 'area'))).toEqual([]);
            await key(part(el, 'files'), 'v', { ctrlKey: true });
            expect(await listed(provider, '/locked')).toEqual([]);
            expect(await listed(provider, '/')).toContain('mid.txt');
            // Not even asked: the provider was not left to refuse it.
            expect(part(el, 'error')).toBeNull();
        });
    });

    describe('the context menu', () => {
        it('offers the same entry commands after a touch hold as a right click', async () => {
            const { el } = await mount();
            const file = entry(el, 'mid.txt');
            file.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', pointerId: 7 }));
            await vi.waitFor(() => {
                const shown = [...document.querySelectorAll<HTMLElement>('.pdx-context-menu-panel')].find(p => p.style.display !== 'none');
                expect(shown?.querySelector('[data-menu-key="open"]')).toBeTruthy();
            }, { timeout: 2000 });
            expect(el.selected).toEqual(['/mid.txt']);
        });

        it('on an entry selects it and offers what can be done to it', async () => {
            const { el } = await mount();
            const keys = await rightClick(entry(el, 'mid.txt').querySelector('[data-part="entryName"]')!);
            expect(el.selected).toEqual(['/mid.txt']);
            expect(keys).toEqual(['open', 'cut', 'copy', 'rename', 'delete']);
            await choose('rename');
            expect(part(el, 'renameInput')).not.toBeNull();
        });

        it('keeps the selection when the entry right-clicked is in it', async () => {
            const { el } = await mount();
            await click(entry(el, 'mid.txt'));
            await click(entry(el, 'big.txt'), { ctrlKey: true });
            const keys = await rightClick(entry(el, 'big.txt'));
            expect(el.selected).toEqual(['/mid.txt', '/big.txt']);
            expect(keys).toEqual(['cut', 'copy', 'delete']);
        });

        it('off the entries offers what can be done in the folder, paste once something is held', async () => {
            const { el, provider } = await mount();
            expect(await rightClick(part(el, 'area'))).toEqual(['newFolder', 'upload']);
            await click(entry(el, 'mid.txt'));
            await key(entry(el, 'mid.txt'), 'x', { ctrlKey: true });
            await open(entry(el, 'docs'));
            expect(await rightClick(part(el, 'area'))).toEqual(['newFolder', 'upload', 'paste']);
            await choose('paste');
            expect(await listed(provider, '/docs')).toEqual(['mid.txt', 'readme.txt']);
            // What was cut is pasted once.
            expect(await rightClick(part(el, 'area'))).toEqual(['newFolder', 'upload']);
        });

        it('opens from the keyboard on the entry focused: Shift+F10 and the menu key', async () => {
            const { el } = await mount();
            const keysAt = async (init: KeyboardEventInit & { key: string }): Promise<string[]> => {
                entry(el, 'mid.txt').dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
                await settle();
                const panel = [...document.querySelectorAll('.pdx-context-menu-panel')].find((p) => (p as HTMLElement).style.display !== 'none');
                return panel ? [...panel.querySelectorAll('[data-menu-key]')].map((b) => b.getAttribute('data-menu-key')!) : [];
            };
            expect(await keysAt({ key: 'F10', shiftKey: true })).toEqual(['open', 'cut', 'copy', 'rename', 'delete']);
            expect(el.selected).toEqual(['/mid.txt']);
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            await settle();
            expect(await keysAt({ key: 'ContextMenu' })).toEqual(['open', 'cut', 'copy', 'rename', 'delete']);
        });

        it('offers nothing that changes the folder where writing is refused, and opens no menu in a picker', async () => {
            const { el } = await mount();
            const keys = await rightClick(entry(el, 'locked'));
            expect(keys).toEqual(['open', 'copy']);
            cleanup();
            const picker = await mount({ pick: '' });
            expect(await rightClick(entry(picker.el, 'mid.txt'))).toEqual([]);
            // The browser's own menu is left to open.
            const press = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
            entry(picker.el, 'mid.txt').dispatchEvent(press);
            expect(press.defaultPrevented).toBe(false);
        });
    });
});
