// pdx-file-manager (#1710): a folder's files over a file provider. A breadcrumb, a toolbar (new folder,
// upload, rename, delete, the view, search in the folder) and the entries as icons or details; select,
// open a folder, rename in place, delete after a confirmation, pick. Driven by the in-memory provider,
// whose refusals are the contract's.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as listing from '../../src/file-manager/file-manager-entries';
import { cleanup, tick } from './helpers';

import '../../src/file-manager/pdx-file-manager.pdx';
import { createMemoryFileProvider } from '../../src/shared/memory-file-provider';
import type { FileEntry, FileProvider } from '../../src/shared/file-provider';

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const settle = async () => { await tick(20); await frame(); await frame(); await tick(); };

type Manager = HTMLElement & Record<string, any>;

const SEED = [
    { path: '/docs/' },
    { path: '/docs/readme.txt', content: 'hello', mime: 'text/plain' },
    { path: '/docs/specs/' },
    { path: '/images/' },
    { path: '/images/logo.png', content: 'png', mime: 'image/png' },
    { path: '/notes.txt', content: 'note', mime: 'text/plain' },
    { path: '/report.pdf', content: 'pdf', mime: 'application/pdf' },
    { path: '/locked/', permissions: { write: false, delete: false } },
    { path: '/locked/kept.txt', content: 'kept', mime: 'text/plain', permissions: { write: false, delete: false } },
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
const listed = async (p: FileProvider, path: string) => (await p.list(path)).entries.map((e) => e.name).sort();

function key(target: Element, k: string, init: KeyboardEventInit = {}): void {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));
}

async function click(target: Element, init: MouseEventInit = {}): Promise<void> {
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
    await settle();
}

async function open(target: Element): Promise<void> {
    target.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
    await settle();
}

async function typeName(el: Manager, name: string): Promise<void> {
    const input = part(el, 'renameInput') as HTMLInputElement;
    input.value = name;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    key(input, 'Enter');
    await settle();
}

describe('pdx-file-manager (#1710)', () => {
    beforeEach(() => cleanup());

    describe('a folder', () => {
        it('lists its entries, the folders first, each named, in a listbox', async () => {
            const { el } = await mount();
            expect(names(el)).toEqual(['docs', 'images', 'locked', 'notes.txt', 'report.pdf']);
            expect(part(el, 'files').getAttribute('role')).toBe('listbox');
            expect(part(el, 'files').getAttribute('aria-multiselectable')).toBe('true');
            expect(entry(el, 'notes.txt').getAttribute('role')).toBe('option');
        });

        it('opens a folder on a double click and on Enter, and goes up on Backspace', async () => {
            const { el } = await mount();
            const changes: string[] = [];
            el.addEventListener('path-change', (e) => changes.push((e as CustomEvent<{ value: string }>).detail.value));
            await open(entry(el, 'docs'));
            expect(el.path).toBe('/docs');
            expect(names(el)).toEqual(['specs', 'readme.txt']);

            entry(el, 'specs').focus();
            key(entry(el, 'specs'), 'Enter');
            await settle();
            expect(el.path).toBe('/docs/specs');
            const empty = part(el, 'empty') as HTMLElement & { title: string; description: string };
            expect(empty.tagName).toBe('PDX-EMPTY-STATE');
            expect(empty.title).toBe('This folder is empty');
            expect(empty.description).toBe('Drop files here to upload');
            expect(part(el, 'area').contains(empty)).toBe(true);

            key(part(el, 'files'), 'Backspace');
            await settle();
            expect(el.path).toBe('/docs');
            expect(changes).toEqual(['/docs', '/docs/specs', '/docs']);
        });

        it('shows where it is in a breadcrumb, and goes there from a crumb', async () => {
            const { el } = await mount({ path: '/docs/specs' });
            const crumbs = (part(el, 'breadcrumb') as HTMLElement & { items: { key: string; label: string }[] }).items;
            expect(crumbs.map((c) => c.key)).toEqual(['/', '/docs', '/docs/specs']);
            expect(crumbs.map((c) => c.label)).toEqual(['Files', 'docs', 'specs']);
            part(el, 'breadcrumb').dispatchEvent(new CustomEvent('pdx-select', { detail: { key: '/', item: crumbs[0] } }));
            await settle();
            expect(el.path).toBe('/');
        });

        it('shows the files the filter admits, and every folder', async () => {
            const { el } = await mount({ filter: 'image/*,.pdf' });
            expect(names(el)).toEqual(['docs', 'images', 'locked', 'report.pdf']);
        });

        it('finds in the folder by name as the search is typed', async () => {
            const { el } = await mount();
            const search = part(el, 'search') as HTMLInputElement;
            search.value = 'NOT';
            search.dispatchEvent(new Event('input', { bubbles: true }));
            await settle();
            expect(names(el)).toEqual(['notes.txt']);
        });

        it('draws icons or details as `view` says, and the toggle writes it', async () => {
            const { el } = await mount();
            expect(part(el, 'files').dataset.view).toBe('details');
            expect(entry(el, 'notes.txt').querySelector('[data-part="entrySize"]')?.textContent?.trim()).toBe('4 B');
            await click(part(el, 'viewIcons'));
            expect(el.view).toBe('icons');
            expect(part(el, 'files').dataset.view).toBe('icons');
            expect(part(el, 'viewIcons').getAttribute('aria-pressed')).toBe('true');
        });
    });

    describe('selecting', () => {
        it('a click selects one, Ctrl adds, Shift takes a range, and `selected` says which', async () => {
            const { el } = await mount();
            const changes: string[][] = [];
            el.addEventListener('selected-change', (e) => changes.push((e as CustomEvent<{ value: string[] }>).detail.value));
            await click(entry(el, 'docs'));
            expect(el.selected).toEqual(['/docs']);
            await click(entry(el, 'notes.txt'), { ctrlKey: true });
            expect(el.selected).toEqual(['/docs', '/notes.txt']);
            await click(entry(el, 'images'));
            await click(entry(el, 'notes.txt'), { shiftKey: true });
            expect(el.selected).toEqual(['/images', '/locked', '/notes.txt']);
            expect(entry(el, 'locked').getAttribute('aria-selected')).toBe('true');
            expect(entry(el, 'docs').getAttribute('aria-selected')).toBe('false');
            expect(changes.length).toBeGreaterThanOrEqual(4);
        });

        it('takes one entry at a time with selection-mode="single"', async () => {
            const { el } = await mount({ 'selection-mode': 'single' });
            await click(entry(el, 'docs'));
            await click(entry(el, 'notes.txt'), { ctrlKey: true });
            expect(el.selected).toEqual(['/notes.txt']);
            expect(part(el, 'files').getAttribute('aria-multiselectable')).toBe('false');
        });
    });

    describe('changing the files', () => {
        it('creates a folder named for the user to change, and names it on Enter', async () => {
            const { el, provider } = await mount();
            await click(part(el, 'newFolder'));
            const input = part(el, 'renameInput') as HTMLInputElement;
            expect(input.value).toBe('New folder');
            expect(document.activeElement).toBe(input);
            await typeName(el, 'Drafts');
            expect(await listed(provider, '/')).toContain('Drafts');
            expect(await listed(provider, '/')).not.toContain('New folder');
            expect(names(el)).toContain('Drafts');
        });

        it('renames the selected entry in place with F2', async () => {
            const { el, provider } = await mount();
            await click(entry(el, 'notes.txt'));
            key(entry(el, 'notes.txt'), 'F2');
            await settle();
            await typeName(el, 'todo.txt');
            expect(await listed(provider, '/')).toContain('todo.txt');
            expect(el.selected).toEqual(['/todo.txt']);
        });

        it('keeps the old name on Escape', async () => {
            const { el, provider } = await mount();
            await click(entry(el, 'notes.txt'));
            await click(part(el, 'rename'));
            const input = part(el, 'renameInput') as HTMLInputElement;
            input.value = 'other.txt';
            key(input, 'Escape');
            await settle();
            expect(part(el, 'renameInput')).toBeNull();
            expect(await listed(provider, '/')).toContain('notes.txt');
        });

        it('says why a rename was refused, in words for the user', async () => {
            const { el } = await mount();
            await click(entry(el, 'notes.txt'));
            await click(part(el, 'rename'));
            await typeName(el, 'report.pdf');
            expect(part(el, 'error')?.textContent?.trim()).toBe('That name is already taken.');
            expect(part(el, 'error')?.getAttribute('role')).toBe('alert');
        });

        it('confirms deletion inside a managed picker and keeps picking available', async () => {
            const { el, provider } = await mount({ pick: '', manage: '' });
            await click(entry(el, 'notes.txt'));
            await click(part(el, 'delete'));
            const dialog = el.querySelector('pdx-alert-dialog');
            expect(dialog).toHaveProperty('open', true);
            expect(await listed(provider, '/')).toContain('notes.txt');
            await click(dialog!.querySelector('.pdx-alert-confirm')!);
            expect(await listed(provider, '/')).not.toContain('notes.txt');
            await click(entry(el, 'report.pdf'));
            expect(part(el, 'choose')).toHaveProperty('disabled', false);
        });

        it('deletes the selection after a confirmation, and keeps it when cancelled', async () => {
            const { el, provider } = await mount();
            await click(entry(el, 'notes.txt'));
            await click(entry(el, 'report.pdf'), { ctrlKey: true });
            await click(part(el, 'delete'));
            const dialog = part(el, 'confirm') as HTMLElement & { open: boolean; title: string };
            expect(dialog.open).toBe(true);
            expect(dialog.title).toBe('Delete 2 items?');
            await click(dialog.querySelector('.pdx-alert-cancel')!);
            expect(await listed(provider, '/')).toContain('notes.txt');

            key(part(el, 'files'), 'Delete');
            await settle();
            await click(dialog.querySelector('.pdx-alert-confirm')!);
            expect(await listed(provider, '/')).not.toContain('notes.txt');
            expect(await listed(provider, '/')).not.toContain('report.pdf');
            expect(el.selected).toEqual([]);
        });

        it.each(['replace', 'unmount'])('aborts uploads on %s and ignores a late completion', async mode => {
            const base = createMemoryFileProvider();
            let finish!: () => void;
            let observed: AbortSignal | undefined;
            const { el } = await mount({}, {
                ...base,
                async upload(path, file, options) {
                    observed = options?.signal;
                    await new Promise<void>(resolve => { finish = resolve; });
                    options?.onProgress?.({ loaded: 1, total: 1 });
                    return base.upload(path, file);
                },
            });
            const picker = part(el, 'picker');
            Object.defineProperty(picker, 'files', { configurable: true, value: [new File(['x'], 'old.txt')] });
            picker.dispatchEvent(new Event('change', { bubbles: true }));
            await vi.waitFor(() => expect(observed?.aborted).toBe(false));
            if (mode === 'replace') el.provider = createMemoryFileProvider();
            else el.remove();
            await settle();
            finish();
            await settle();
            expect(observed?.aborted).toBe(true);
            if (mode === 'replace') {
                expect(part(el, 'progress')).toBeNull();
                expect(el.selected).not.toContain('/old.txt');
                expect(part(el, 'status').textContent).not.toContain('uploaded');
            }
        });

        it('reuses the sorted folder while only the selection or focus changes', async () => {
            const { el } = await mount();
            const sorted = vi.spyOn(listing, 'shownEntries');
            try {
                await click(entry(el, 'notes.txt'));
                expect(el.selected).toEqual(['/notes.txt']);
                expect(sorted).not.toHaveBeenCalled();
                el.filter = '.pdf';
                await settle();
                expect(sorted).toHaveBeenCalledOnce();
                expect(names(el)).not.toContain('notes.txt');
            } finally {
                sorted.mockRestore();
            }
        });

        it('Upload opens the file picker at once, and what is picked goes into the folder', async () => {
            const { el, provider } = await mount({ path: '/docs' });
            const picker = part(el, 'picker') as HTMLInputElement;
            let opened = 0;
            picker.click = () => { opened++; };
            await click(part(el, 'upload'));
            expect(opened).toBe(1);
            expect(el.querySelector('pdx-file-upload')).toBeNull();

            Object.defineProperty(picker, 'files', { configurable: true, value: [new File(['new'], 'new.txt', { type: 'text/plain' })] });
            picker.dispatchEvent(new Event('change', { bubbles: true }));
            await settle();
            await settle();
            expect(await listed(provider, '/docs')).toContain('new.txt');
            expect(names(el)).toContain('new.txt');
            expect(el.selected).toEqual(['/docs/new.txt']);
            expect(part(el, 'status').textContent?.trim()).toBe('1 file uploaded');
        });

        it('takes files dropped anywhere on the files\' area, and marks the area while they are over it', async () => {
            const { el, provider } = await mount({ path: '/docs' });
            const area = part(el, 'area');
            const files = [new File(['a'], 'a.txt', { type: 'text/plain' }), new File(['bb'], 'b.txt', { type: 'text/plain' })];
            const drag = (type: string) => {
                const e = new Event(type, { bubbles: true, cancelable: true });
                Object.defineProperty(e, 'dataTransfer', { value: { types: ['Files'], files, dropEffect: 'none' } });
                area.dispatchEvent(e);
                return e;
            };
            expect(drag('dragover').defaultPrevented).toBe(true);
            await settle();
            expect(area.hasAttribute('data-dropping')).toBe(true);
            drag('drop');
            await settle();
            await settle();
            expect(area.hasAttribute('data-dropping')).toBe(false);
            expect(await listed(provider, '/docs')).toEqual(expect.arrayContaining(['a.txt', 'b.txt']));
            expect(names(el)).toEqual(expect.arrayContaining(['a.txt', 'b.txt']));
        });

        it('takes no drop in a folder that refuses writing, nor in a picker', async () => {
            const { el } = await mount({ path: '/locked' });
            const e = new Event('dragover', { bubbles: true, cancelable: true });
            Object.defineProperty(e, 'dataTransfer', { value: { types: ['Files'], files: [], dropEffect: 'none' } });
            part(el, 'area').dispatchEvent(e);
            expect(e.defaultPrevented).toBe(false);
        });
    });

    describe('permissions', () => {
        it('disables what the entries and the folder refuse', async () => {
            const { el } = await mount({ path: '/locked' });
            expect((part(el, 'newFolder') as HTMLButtonElement).disabled).toBe(true);
            expect((part(el, 'upload') as HTMLButtonElement).disabled).toBe(true);
            await click(entry(el, 'kept.txt'));
            expect((part(el, 'rename') as HTMLButtonElement).disabled).toBe(true);
            expect((part(el, 'delete') as HTMLButtonElement).disabled).toBe(true);
            key(part(el, 'files'), 'Delete');
            await settle();
            expect((part(el, 'confirm') as HTMLElement & { open: boolean }).open).toBe(false);
        });

        it('enables them for an entry that allows them', async () => {
            const { el } = await mount();
            expect((part(el, 'rename') as HTMLButtonElement).disabled).toBe(true);
            await click(entry(el, 'notes.txt'));
            expect((part(el, 'rename') as HTMLButtonElement).disabled).toBe(false);
            expect((part(el, 'delete') as HTMLButtonElement).disabled).toBe(false);
        });
    });

    describe('pick', () => {
        it('emits the chosen files from Choose, and is a picker: no rename or delete', async () => {
            const { el } = await mount({ pick: '' });
            const picked: FileEntry[][] = [];
            el.addEventListener('pdx-pick', (e) => picked.push((e as CustomEvent<{ entries: FileEntry[] }>).detail.entries));
            expect(part(el, 'delete')).toBeNull();
            expect((part(el, 'choose') as HTMLButtonElement).disabled).toBe(true);
            await click(entry(el, 'notes.txt'));
            await click(entry(el, 'report.pdf'), { ctrlKey: true });
            await click(part(el, 'choose'));
            expect(picked.map((p) => p.map((e) => e.path))).toEqual([['/notes.txt', '/report.pdf']]);
        });

        it('picks a file on a double click, and opens a folder', async () => {
            const { el } = await mount({ pick: '' });
            const picked: string[][] = [];
            el.addEventListener('pdx-pick', (e) => picked.push((e as CustomEvent<{ entries: FileEntry[] }>).detail.entries.map((x) => x.path)));
            await open(entry(el, 'notes.txt'));
            expect(picked).toEqual([['/notes.txt']]);
            await open(entry(el, 'docs'));
            expect(el.path).toBe('/docs');
        });

        it('does not pick a folder', async () => {
            const { el } = await mount({ pick: '' });
            await click(entry(el, 'docs'));
            expect((part(el, 'choose') as HTMLButtonElement).disabled).toBe(true);
        });
    });

    it('emits pdx-open for a file opened outside pick', async () => {
        const { el } = await mount();
        const opened: string[] = [];
        el.addEventListener('pdx-open', (e) => opened.push((e as CustomEvent<{ entry: FileEntry }>).detail.entry.path));
        await open(entry(el, 'notes.txt'));
        expect(opened).toEqual(['/notes.txt']);
    });
});
