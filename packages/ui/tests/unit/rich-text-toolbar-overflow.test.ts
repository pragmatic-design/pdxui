// pdx-rich-text's toolbar stays one row (#1869): the groups that do not fit move, in order, into a
// "More" menu button at its end, and come back when there is room. Its `sticky-toolbar` keeps it on
// screen in a long document.
//
// happy-dom lays nothing out, so the toolbar's widths are given here: each visible button is 30px
// wide, each visible separator 9px, plus 16px of padding. The ResizeObserver is a stand-in this
// test fires, as the browser fires the real one when the toolbar's width changes. The geometry in a
// browser is rich-text.manifest.ts's (`rich-text-toolbar-overflow`).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../src/rich-text/pdx-rich-text.pdx';

const settle = (ms = 100): Promise<void> => new Promise(r => setTimeout(r, ms));

type Editor = HTMLElement & { setHTML(markup: string): void; getHTML(): string; stickyToolbar: boolean };

/** The observers the toolbar made, so the test can say its width changed. */
const observers: { callback: ResizeObserverCallback; targets: Element[] }[] = [];
class FakeResizeObserver {
    private readonly entry: { callback: ResizeObserverCallback; targets: Element[] };
    constructor(callback: ResizeObserverCallback) {
        this.entry = { callback, targets: [] };
        observers.push(this.entry);
    }
    observe(target: Element): void { this.entry.targets.push(target); }
    unobserve(target: Element): void { this.entry.targets = this.entry.targets.filter(t => t !== target); }
    disconnect(): void { this.entry.targets = []; }
}

const RealResizeObserver = globalThis.ResizeObserver;

const visible = (e: Element): boolean => e.closest('[hidden]') === null;

/** Gives the toolbar a width, and a content width computed from what it shows; then says it resized. */
function resize(toolbar: HTMLElement, width: number): void {
    Object.defineProperty(toolbar, 'clientWidth', { configurable: true, get: () => width });
    Object.defineProperty(toolbar, 'scrollWidth', {
        configurable: true,
        get: () => {
            const buttons = Array.from(toolbar.querySelectorAll('.pdx-rt-toolbar-btn')).filter(visible).length;
            const seps = Array.from(toolbar.querySelectorAll('.pdx-rt-toolbar-sep')).filter(visible).length;
            return Math.max(width, 16 + buttons * 30 + seps * 9);
        },
    });
    for (const o of observers) {
        if (o.targets.includes(toolbar)) o.callback([], o as unknown as ResizeObserver);
    }
}

/** The content width the toolbar needs for what it shows, the same sum as `resize`. */
function needed(toolbar: HTMLElement): number {
    const buttons = Array.from(toolbar.querySelectorAll('.pdx-rt-toolbar-btn')).filter(visible).length;
    const seps = Array.from(toolbar.querySelectorAll('.pdx-rt-toolbar-sep')).filter(visible).length;
    return 16 + buttons * 30 + seps * 9;
}

async function mountEditor(attrs: Record<string, string> = {}): Promise<{ el: Editor; toolbar: HTMLElement }> {
    const el = document.createElement('pdx-rich-text') as Editor;
    el.setAttribute('toolbar', 'full');
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    document.body.appendChild(el);
    await settle();
    el.setHTML('<p>Title</p>');
    await settle();
    const toolbar = el.querySelector<HTMLElement>('[data-part="toolbar"]');
    expect(toolbar, 'no toolbar').toBeTruthy();
    return { el, toolbar: toolbar! };
}

const more = (toolbar: HTMLElement): HTMLButtonElement => {
    const b = toolbar.querySelector<HTMLButtonElement>('.pdx-rt-toolbar-btn[data-menu="more"]');
    expect(b, 'no More button in the toolbar').toBeTruthy();
    return b!;
};

const openMenu = (): HTMLElement | null => document.querySelector<HTMLElement>('[role="menu"]');

function mouseClick(target: Element): void {
    target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 1 }));
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
}

/** The names of the buttons the toolbar shows, the More button left out. */
const shown = (toolbar: HTMLElement): string[] => Array.from(toolbar.querySelectorAll<HTMLElement>('.pdx-rt-toolbar-btn'))
    .filter(b => visible(b) && b.dataset.menu !== 'more')
    .map(b => b.getAttribute('aria-label') ?? '');

/** The names of every button of the toolbar, shown or not, the More button left out. */
const all = (toolbar: HTMLElement): string[] => Array.from(toolbar.querySelectorAll<HTMLElement>('.pdx-rt-toolbar-btn'))
    .filter(b => b.dataset.menu !== 'more')
    .map(b => b.getAttribute('aria-label') ?? '');

describe('pdx-rich-text toolbar — the groups that do not fit go into a More menu (#1869)', () => {
    beforeEach(() => {
        document.body.innerHTML = '';
        observers.length = 0;
        globalThis.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver;
    });
    afterEach(() => {
        globalThis.ResizeObserver = RealResizeObserver;
    });

    it('in a narrow toolbar, the last groups are hidden in order and the More button shows; the row fits', async () => {
        const { toolbar } = await mountEditor();
        resize(toolbar, 300);

        const names = all(toolbar);
        const visibleNames = shown(toolbar);
        expect(visibleNames.length, 'nothing was hidden').toBeLessThan(names.length);
        expect(visibleNames.length, 'everything was hidden').toBeGreaterThan(0);
        // A prefix: the groups go from the end, in order.
        expect(names.slice(0, visibleNames.length)).toEqual(visibleNames);
        expect(visible(more(toolbar)), 'the More button is hidden').toBe(true);
        expect(needed(toolbar), 'the row is still wider than the toolbar').toBeLessThanOrEqual(300);
        // A separator goes with its group: none is left at the end of the row.
        const lastShown = Array.from(toolbar.children).filter(c => visible(c) && !(c as HTMLElement).dataset.menu).pop();
        expect(lastShown?.classList.contains('pdx-rt-toolbar-sep'), 'a separator is left at the end of the row').toBe(false);
    });

    it('the More menu lists the hidden items in order, with their names and icons', async () => {
        const { toolbar } = await mountEditor();
        resize(toolbar, 300);
        const hidden = all(toolbar).slice(shown(toolbar).length);

        mouseClick(more(toolbar));
        await settle();
        const menu = openMenu();
        expect(menu, 'the More button opened no menu').toBeTruthy();
        expect(more(toolbar).getAttribute('aria-expanded')).toBe('true');
        const items = Array.from(menu!.querySelectorAll<HTMLElement>('[role="menuitem"]'));
        expect(items.map(i => (i.textContent ?? '').trim())).toEqual(hidden);
        expect(items.every(i => i.querySelector('pdx-icon')), 'a menu item without its icon').toBe(true);
    });

    it('a command chosen from the More menu runs, and the text keeps the focus', async () => {
        const { el, toolbar } = await mountEditor();
        resize(toolbar, 300);
        mouseClick(more(toolbar));
        await settle();
        const quote = Array.from(openMenu()!.querySelectorAll<HTMLElement>('[role="menuitem"]'))
            .find(i => (i.textContent ?? '').trim() === 'Blockquote (Ctrl+Shift+B)');
        expect(quote, 'Blockquote is not in the More menu at this width').toBeTruthy();
        mouseClick(quote!);
        await settle();
        expect(openMenu(), 'the More menu stayed open').toBeNull();
        expect(el.getHTML()).toMatch(/<blockquote/);
        expect(el.querySelector('[data-part="input"]')!.contains(document.activeElement) || document.activeElement === el.querySelector('[data-part="input"]')).toBe(true);
    });

    it('a menu item of the More menu opens its own menu from the More button', async () => {
        const { el, toolbar } = await mountEditor();
        resize(toolbar, 300);
        mouseClick(more(toolbar));
        await settle();
        const heading = Array.from(openMenu()!.querySelectorAll<HTMLElement>('[role="menuitem"]'))
            .find(i => (i.textContent ?? '').trim() === 'Heading');
        expect(heading, 'Heading is not in the More menu at this width').toBeTruthy();
        mouseClick(heading!);
        await settle();
        const sub = openMenu();
        expect(sub, 'Heading opened no menu').toBeTruthy();
        // Paragraph and H1–H6, one choice among them (#1855).
        expect(Array.from(sub!.querySelectorAll('[role="menuitemradio"] pdx-icon')).map(i => i.getAttribute('name')))
            .toEqual(['pilcrow', 'heading-1', 'heading-2', 'heading-3', 'heading', 'heading', 'heading']);
        expect(more(toolbar).getAttribute('aria-expanded')).toBe('true');
        mouseClick(sub!.querySelectorAll('[role="menuitemradio"]')[2]);
        await settle();
        expect(el.getHTML()).toMatch(/<h2[^>]*>Title<\/h2>/);
    });

    it('an item that cannot run is unavailable in the More menu too', async () => {
        const { toolbar } = await mountEditor();
        resize(toolbar, 300);
        mouseClick(more(toolbar));
        await settle();
        const redo = Array.from(openMenu()!.querySelectorAll<HTMLElement>('[role="menuitem"]'))
            // Named as its button is, shortcut included.
            .find(i => (i.textContent ?? '').trim() === 'Redo (Ctrl+Y)');
        expect(redo, 'Redo is not in the More menu at this width').toBeTruthy();
        expect(redo!.getAttribute('aria-disabled')).toBe('true');
    });

    it('with room again, every group comes back and the More button hides', async () => {
        const { toolbar } = await mountEditor();
        resize(toolbar, 300);
        expect(shown(toolbar).length).toBeLessThan(all(toolbar).length);
        resize(toolbar, 5000);
        expect(shown(toolbar)).toEqual(all(toolbar));
        expect(visible(more(toolbar)), 'the More button shows with nothing in it').toBe(false);
    });

    it('the arrow keys skip the hidden buttons: End reaches the More button, and one tab stop stays', async () => {
        const { toolbar } = await mountEditor();
        resize(toolbar, 300);
        const first = toolbar.querySelector<HTMLButtonElement>('.pdx-rt-toolbar-btn')!;
        first.focus();
        first.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }));
        expect(document.activeElement).toBe(more(toolbar));
        more(toolbar).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
        const visibleButtons = Array.from(toolbar.querySelectorAll<HTMLElement>('.pdx-rt-toolbar-btn')).filter(visible);
        expect(document.activeElement).toBe(visibleButtons[visibleButtons.length - 2]);
        const stops = Array.from(toolbar.querySelectorAll<HTMLElement>('.pdx-rt-toolbar-btn')).filter(b => b.tabIndex === 0);
        expect(stops.length).toBe(1);
        expect(visible(stops[0]), 'the tab stop is a hidden button').toBe(true);
    });

    it('the control: a toolbar that fits shows no More button', async () => {
        const { toolbar } = await mountEditor({ toolbar: 'bold italic' });
        resize(toolbar, 300);
        expect(shown(toolbar)).toEqual(all(toolbar));
        expect(visible(more(toolbar))).toBe(false);
    });
});

describe('pdx-rich-text sticky-toolbar (#1869)', () => {
    beforeEach(() => { document.body.innerHTML = ''; });

    it('with sticky-toolbar the toolbar is marked sticky, from the start and as the prop changes', async () => {
        const { el, toolbar } = await mountEditor({ 'sticky-toolbar': '' });
        expect(toolbar.classList.contains('pdx-rt-toolbar-sticky')).toBe(true);
        el.stickyToolbar = false;
        await settle();
        expect(toolbar.classList.contains('pdx-rt-toolbar-sticky')).toBe(false);
        el.stickyToolbar = true;
        await settle();
        expect(toolbar.classList.contains('pdx-rt-toolbar-sticky')).toBe(true);
    });

    it('the control: without it the toolbar is not sticky', async () => {
        const { toolbar } = await mountEditor();
        expect(toolbar.classList.contains('pdx-rt-toolbar-sticky')).toBe(false);
    });
});
