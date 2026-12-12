// pdx-rich-text fills the screen for long writing, and prints its document alone (#1868): printing the
// page printed the toolbar, the application around the editor, and the text cut at its height.
//
// Both are states of the host, drawn by rich-text.css: here the states, the buttons and the keyboard;
// the geometry and the print rules are measured in a browser (rich-text.manifest.ts and
// rich-text-editing.spec.ts).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import '../../src/rich-text/pdx-rich-text.pdx';
import { TOOLBAR_PRESETS } from '../../src/rich-text/toolbar/toolbar-items';
import type { EditorView } from '../../src/rich-text/view/view';

type RichText = HTMLElement & { editor: EditorView | null; execCommand(name: string): boolean | undefined };

/** The editor builds in requestAnimationFrame: wait for its editing area, frame by frame. */
async function built(el: HTMLElement): Promise<void> {
    for (let i = 0; i < 20; i++) {
        if (el.querySelector('.pdx-rt-content')) return;
        await new Promise(r => requestAnimationFrame(r));
    }
    throw new Error('pdx-rich-text never built its editing area');
}

async function mount(toolbar = 'bold link fullscreen print'): Promise<RichText> {
    const el = document.createElement('pdx-rich-text') as RichText;
    el.setAttribute('toolbar', toolbar);
    el.setAttribute('max-height', '300px');
    el.setAttribute('value', JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello world' }] }] }));
    document.body.appendChild(el);
    await built(el);
    return el;
}

const button = (el: HTMLElement, command: string): HTMLButtonElement => {
    const b = el.querySelector<HTMLButtonElement>(`[data-command="${command}"]`);
    if (!b) throw new Error(`no toolbar button runs ${command}`);
    return b;
};
const content = (el: HTMLElement): HTMLElement => el.querySelector<HTMLElement>('.pdx-rt-content')!;

// happy-dom has no ElementInternals: each host gets a CustomStateSet, a Set of names, as in core's
// component-states.test.ts. pdx-rich-text is form-associated, so the stub also takes the form value
// and validity the form base writes; nothing here reads them.
let attached: Array<{ el: HTMLElement; states: Set<string> }> = [];
beforeEach(() => {
    attached = [];
    Object.defineProperty(HTMLElement.prototype, 'attachInternals', {
        configurable: true, writable: true,
        value(this: HTMLElement) {
            const states = new Set<string>();
            attached.push({ el: this, states });
            return { states, setFormValue: (): void => undefined, setValidity: (): void => undefined };
        },
    });
});
afterEach(() => {
    delete (HTMLElement.prototype as { attachInternals?: unknown }).attachInternals;
});
const hasState = (el: HTMLElement, s: string): boolean => {
    const host = attached.find((a) => a.el === el);
    if (!host) throw new Error('the host attached no internals: its states cannot be read');
    return host.states.has(s);
};
const fullscreen = (el: HTMLElement): boolean => hasState(el, 'fullscreen');
const printing = (el: HTMLElement): boolean => hasState(el, 'printing');
const escape = (target: Element): KeyboardEvent => {
    const e = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    target.dispatchEvent(e);
    return e;
};

beforeEach(() => { document.body.innerHTML = ''; });
afterEach(() => { vi.restoreAllMocks(); });

describe('pdx-rich-text — fullscreen (#1868)', () => {
    it('the button toggles the state and says so with aria-pressed', async () => {
        const el = await mount();
        const b = button(el, 'toggleFullscreen');
        expect(b.getAttribute('aria-pressed'), 'a toggle says it is off before it is pressed').toBe('false');
        expect(b.hasAttribute('aria-disabled'), 'fullscreen can always run').toBe(false);
        expect(fullscreen(el)).toBe(false);

        b.click();
        expect(fullscreen(el)).toBe(true);
        expect(b.getAttribute('aria-pressed')).toBe('true');
        expect(b.classList.contains('pdx-rt-active'), 'pressed, but not drawn pressed as a mark\'s button is').toBe(true);

        b.click();
        expect(fullscreen(el)).toBe(false);
        expect(b.getAttribute('aria-pressed')).toBe('false');
        expect(b.classList.contains('pdx-rt-active')).toBe(false);
    });

    it('is a command of the element: execCommand runs it as the button does', async () => {
        const el = await mount();
        expect(el.execCommand('toggleFullscreen')).toBe(true);
        expect(fullscreen(el)).toBe(true);
        expect(button(el, 'toggleFullscreen').getAttribute('aria-pressed')).toBe('true');
        expect(el.editor!.canExecCommand('toggleFullscreen')).toBe(true);
    });

    it('Escape leaves it, and the focus and the selection stay where they were', async () => {
        const el = await mount();
        const view = el.editor!;
        view.focus();
        el.execCommand('toggleFullscreen');
        const before = view.state.selection;

        const e = escape(content(el));
        expect(fullscreen(el)).toBe(false);
        expect(e.defaultPrevented, 'the Escape that left fullscreen goes no further').toBe(true);
        expect(button(el, 'toggleFullscreen').getAttribute('aria-pressed')).toBe('false');
        expect(document.activeElement).toBe(content(el));
        expect(view.state.selection).toEqual(before);
    });

    it('the control: out of fullscreen, Escape in the text is left alone', async () => {
        const el = await mount();
        const e = escape(content(el));
        expect(e.defaultPrevented, 'an editor that is not fullscreen took an Escape that is not its own').toBe(false);
    });

    it('with the link popover open, Escape closes the popover first, then leaves fullscreen', async () => {
        const el = await mount();
        el.editor!.focus();
        el.execCommand('toggleFullscreen');
        el.querySelector<HTMLButtonElement>('[data-panel="link"]')!.click();
        const popover = await vi.waitFor(() => {
            const p = document.querySelector<HTMLElement>('.pdx-rt-link-popover .pdx-rt-popover-content');
            if (!p) throw new Error('the link popover is not open');
            return p;
        });

        escape(popover.querySelector('input') ?? popover);
        expect(document.querySelector('.pdx-rt-link-popover'), 'Escape did not close the popover').toBeNull();
        expect(fullscreen(el), 'the Escape that closed the popover also left fullscreen').toBe(true);

        escape(content(el));
        expect(fullscreen(el)).toBe(false);
    });

    it('with the mention list open, Escape closes the list first, then leaves fullscreen', async () => {
        const el = document.createElement('pdx-rich-text') as RichText & { mentionSource: unknown };
        el.mentionSource = [{ id: 'u1', label: 'Mara Rossi' }];
        document.body.appendChild(el);
        await built(el);
        const area = content(el);
        area.focus();
        el.execCommand('toggleFullscreen');
        for (const ch of '@m') {
            area.dispatchEvent(new KeyboardEvent('keydown', { key: ch, bubbles: true, cancelable: true }));
            const e = new InputEvent('beforeinput', { inputType: 'insertText', data: ch, bubbles: true, cancelable: true });
            // Chromium's InputEvent has getTargetRanges(); happy-dom's does not.
            Object.defineProperty(e, 'getTargetRanges', { value: () => [] });
            area.dispatchEvent(e);
        }
        const listShown = (): boolean => {
            const list = document.querySelector<HTMLElement>('.pdx-rt-suggestions');
            return !!list && list.style.display !== 'none';
        };
        await vi.waitFor(() => expect(listShown()).toBe(true));

        escape(area);
        await vi.waitFor(() => expect(listShown()).toBe(false));
        expect(fullscreen(el), 'the Escape that closed the mention list also left fullscreen').toBe(true);

        escape(area);
        expect(fullscreen(el)).toBe(false);
    });

    it('leaving the page in fullscreen does not leave the state behind', async () => {
        const el = await mount();
        el.execCommand('toggleFullscreen');
        el.remove();
        document.body.appendChild(el);
        await built(el);
        expect(fullscreen(el), 'a rebuilt editor came back fullscreen with no pressed button').toBe(false);
    });
});

describe('pdx-rich-text — print (#1868)', () => {
    it('marks the host while the page prints, and unmarks it after', async () => {
        const el = await mount();
        let during: boolean | null = null;
        // happy-dom has no window.print: the browser's, which blocks until the dialog closes, stands here.
        const print = vi.fn(() => { during = printing(el); });
        Object.defineProperty(window, 'print', { value: print, configurable: true, writable: true });

        button(el, 'print').click();
        expect(print).toHaveBeenCalledTimes(1);
        expect(during, 'the host was not marked while the print ran').toBe(true);
        expect(printing(el), 'the mark stays until the browser says the print is over').toBe(true);

        window.dispatchEvent(new Event('afterprint'));
        expect(printing(el)).toBe(false);
    });

    it('print is not a toggle and can always run', async () => {
        const el = await mount();
        const b = button(el, 'print');
        expect(b.hasAttribute('aria-pressed')).toBe(false);
        expect(b.hasAttribute('aria-disabled')).toBe(false);
    });
});

describe('pdx-rich-text — the full preset (#1868)', () => {
    it('has the fullscreen and print buttons', () => {
        const items = TOOLBAR_PRESETS.full.split(/\s+/);
        expect(items).toContain('fullscreen');
        expect(items).toContain('print');
    });
});
