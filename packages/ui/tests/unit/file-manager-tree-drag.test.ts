// pdx-file-manager (#1710), the folder tree and moving by drag. The tree beside the files shows the
// provider's folders, marks the folder shown and opens what is clicked in it; a change to the folders
// shows in it. Entries dragged onto a folder, in the view or in the tree, are moved there.
import { describe, it, expect, beforeEach } from 'vitest';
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
    { path: '/docs/specs/' },
    { path: '/docs/specs/api.txt', content: 'api', mime: 'text/plain' },
    { path: '/images/' },
    { path: '/notes.txt', content: 'note', mime: 'text/plain' },
    { path: '/report.pdf', content: 'pdf', mime: 'application/pdf' },
    { path: '/locked/', permissions: { write: false, delete: false } },
    { path: '/kept.txt', content: 'kept', mime: 'text/plain', permissions: { write: false, delete: false } },
];

async function mount(attrs: Record<string, string> = {}): Promise<{ el: Manager; provider: FileProvider }> {
    const provider = createMemoryFileProvider({ entries: SEED });
    const el = document.createElement('pdx-file-manager') as Manager;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.provider = provider;
    document.body.appendChild(el);
    await settle();
    return { el, provider };
}

const part = (el: Element, name: string) => el.querySelector(`[data-part="${name}"]`) as HTMLElement;
const entries = (el: Element) => [...el.querySelectorAll('[data-part="entry"]')] as HTMLElement[];
const entry = (el: Element, name: string) => entries(el).find((e) => e.querySelector('[data-part="entryName"]')!.textContent!.trim() === name)!;
const treeRows = (el: Element) => [...part(el, 'tree').querySelectorAll('[role="treeitem"]')] as HTMLElement[];
const treeRow = (el: Element, path: string) => treeRows(el).find((r) => r.dataset.nodeId === path)!;
const treeLabels = (el: Element) => treeRows(el).map((r) => r.querySelector('[data-part="label"]')!.textContent!.trim());
const listed = async (p: FileProvider, path: string) => (await p.list(path)).entries.map((e) => e.name).sort();

async function open(target: Element): Promise<void> {
    target.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
    await settle();
}

async function click(target: Element, init: MouseEventInit = {}): Promise<void> {
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
    await settle();
}

/** A drag's data, shared by the events of one drag as the browser's is. */
function transfer(): DataTransfer {
    const data = new Map<string, string>();
    return {
        dropEffect: 'none', effectAllowed: 'all', files: [] as unknown as FileList,
        get types() { return [...data.keys()]; },
        setData: (type: string, value: string) => { data.set(type, value); },
        getData: (type: string) => data.get(type) ?? '',
        clearData: () => data.clear(),
        setDragImage: () => {},
    } as unknown as DataTransfer;
}

function drag(type: string, target: Element, dt: DataTransfer): DragEvent {
    const e = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
    Object.defineProperty(e, 'dataTransfer', { value: dt });
    target.dispatchEvent(e);
    return e;
}

/** Drag `from` onto `to` and drop it there; what each step returned. */
async function dragOnto(from: Element, to: Element): Promise<{ start: DragEvent; over: DragEvent; marked: boolean }> {
    const dt = transfer();
    const start = drag('dragstart', from, dt);
    drag('dragenter', to, dt);
    const over = drag('dragover', to, dt);
    const marked = to.hasAttribute('data-drop-target');
    if (over.defaultPrevented) drag('drop', to, dt);
    drag('dragend', from, dt);
    await settle();
    return { start, over, marked };
}

describe('pdx-file-manager: the folder tree and moving by drag (#1710)', () => {
    beforeEach(() => cleanup());

    describe('the folder tree', () => {
        it('shows the folders from the root, and marks the folder shown', async () => {
            const { el } = await mount();
            const tree = part(el, 'tree');
            expect(tree.tagName).toBe('PDX-TREE');
            expect(treeLabels(el)).toEqual(['Files', 'docs', 'images', 'locked']);
            expect(treeRow(el, '/').getAttribute('aria-selected')).toBe('true');
        });

        it('asks the folders again when the provider comes after the tree', async () => {
            const el = document.createElement('pdx-file-manager') as Manager;
            document.body.appendChild(el);
            await settle();
            el.provider = createMemoryFileProvider({ entries: SEED });
            await settle();
            expect(treeLabels(el)).toEqual(['Files', 'docs', 'images', 'locked']);
        });

        it('opens the folder clicked in it', async () => {
            const { el } = await mount();
            await click(treeRow(el, '/docs').querySelector('[data-part="label"]')!);
            expect(el.path).toBe('/docs');
            expect(entries(el).map((e) => e.dataset.path)).toEqual(['/docs/specs', '/docs/readme.txt']);
        });

        it('opens the branches down to a folder opened in the view, and marks it', async () => {
            const { el } = await mount();
            await open(entry(el, 'docs'));
            await open(entry(el, 'specs'));
            expect(el.path).toBe('/docs/specs');
            expect(treeRow(el, '/docs').getAttribute('aria-expanded')).toBe('true');
            expect(treeRow(el, '/docs/specs').getAttribute('aria-selected')).toBe('true');
            expect(treeRow(el, '/').getAttribute('aria-selected')).toBe('false');
        });

        it('opens every branch above a folder the page writes into `path`', async () => {
            const { el } = await mount();
            el.path = '/docs/specs';
            await settle();
            expect(treeRow(el, '/docs').getAttribute('aria-expanded')).toBe('true');
            expect(treeRow(el, '/docs/specs').getAttribute('aria-selected')).toBe('true');
        });

        it('shows a folder made in the view, and drops one deleted', async () => {
            const { el } = await mount();
            part(el, 'newFolder').click();
            await settle();
            const input = part(el, 'renameInput') as HTMLInputElement;
            input.value = 'drafts';
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
            await settle();
            expect(treeLabels(el)).toContain('drafts');

            await click(entry(el, 'drafts'));
            part(el, 'delete').click();
            await settle();
            (el.querySelector('[data-part="confirm"]') as Manager).dispatchEvent(new CustomEvent('pdx-confirm'));
            await settle();
            expect(treeLabels(el)).not.toContain('drafts');
        });

        it('is left out with show-tree="false"', async () => {
            const { el } = await mount({ 'show-tree': 'false' });
            expect(part(el, 'tree')).toBeNull();
            expect(entries(el).length).toBeGreaterThan(0);
        });
    });

    describe('moving by drag', () => {
        it('moves the entry dragged onto a folder of the view, marking the folder while it is over it', async () => {
            const { el, provider } = await mount();
            const { start, over, marked } = await dragOnto(entry(el, 'notes.txt'), entry(el, 'images'));
            expect(start.defaultPrevented).toBe(false);
            expect(start.dataTransfer!.effectAllowed).toBe('move');
            expect(over.defaultPrevented).toBe(true);
            expect(marked).toBe(true);
            expect(await listed(provider, '/images')).toEqual(['notes.txt']);
            expect(await listed(provider, '/')).not.toContain('notes.txt');
            expect(el.querySelector('[data-drop-target]')).toBeNull();
            expect(part(el, 'status').textContent).toMatch(/1 item moved/);
        });

        it('moves the whole selection when a selected entry is dragged', async () => {
            const { el, provider } = await mount();
            await click(entry(el, 'notes.txt'));
            await click(entry(el, 'report.pdf'), { ctrlKey: true });
            await dragOnto(entry(el, 'report.pdf'), entry(el, 'docs'));
            expect(await listed(provider, '/docs')).toEqual(['notes.txt', 'readme.txt', 'report.pdf', 'specs']);
        });

        it('moves onto a folder of the tree', async () => {
            const { el, provider } = await mount();
            await dragOnto(entry(el, 'report.pdf'), treeRow(el, '/docs'));
            expect(await listed(provider, '/docs')).toContain('report.pdf');
        });

        it('does not take a folder into itself, nor into the folder it is already in', async () => {
            const { el, provider } = await mount();
            const self = await dragOnto(entry(el, 'docs'), entry(el, 'docs'));
            expect(self.over.defaultPrevented).toBe(false);
            expect(self.marked).toBe(false);
            const here = await dragOnto(entry(el, 'notes.txt'), treeRow(el, '/'));
            expect(here.over.defaultPrevented).toBe(false);
            expect(await listed(provider, '/docs')).toEqual(['readme.txt', 'specs']);
        });

        it('does not take a drop in a folder that refuses writing', async () => {
            const { el, provider } = await mount();
            const { over } = await dragOnto(entry(el, 'notes.txt'), entry(el, 'locked'));
            expect(over.defaultPrevented).toBe(false);
            expect(await listed(provider, '/locked')).toEqual([]);
        });

        it('does not drag an entry that may not move, nor in a picker', async () => {
            const { el } = await mount();
            expect(entry(el, 'kept.txt').getAttribute('draggable')).toBeNull();
            expect(entry(el, 'notes.txt').getAttribute('draggable')).toBe('true');
            const { start } = await dragOnto(entry(el, 'kept.txt'), entry(el, 'images'));
            expect(start.defaultPrevented).toBe(true);
            cleanup();
            const picker = await mount({ pick: '' });
            expect(entry(picker.el, 'notes.txt').getAttribute('draggable')).toBeNull();
        });
    });
});
