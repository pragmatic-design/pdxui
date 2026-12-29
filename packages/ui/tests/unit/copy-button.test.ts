// pdx-copy-button (#1678): a button that copies a value. A click writes `value` (or the text of the
// element `from` names) to the clipboard, emits pdx-copy, and shows the copied state for
// `feedback-ms`; a rejected write shows the error state and emits pdx-error. The state is said
// politely, through a live region. happy-dom has no custom states: :state(copied) and :state(error)
// are measured in Chromium, by the certification manifest's state rules.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';

import '../../src/button/pdx-button.pdx';
import '../../src/copy-button/pdx-copy-button.pdx';

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const settle = async () => { await tick(20); await frame(); await frame(); };
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

type Copy = HTMLElement & Record<string, any>;

async function mount(attrs: Record<string, string>): Promise<{ el: Copy; button: HTMLButtonElement; events: { type: string; detail: any }[] }> {
    const el = document.createElement('pdx-copy-button') as Copy;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    document.body.appendChild(el);
    const events: { type: string; detail: any }[] = [];
    el.addEventListener('pdx-copy', (e) => events.push({ type: 'copy', detail: (e as CustomEvent).detail }));
    el.addEventListener('pdx-error', (e) => events.push({ type: 'error', detail: (e as CustomEvent).detail }));
    await settle();
    return { el, button: el.querySelector('button') as HTMLButtonElement, events };
}

const live = (el: Element) => el.querySelector('[aria-live="polite"]') as HTMLElement;
const label = (el: Element) => (el.querySelector('[data-part="label"]') as HTMLElement).textContent;

describe('pdx-copy-button (#1678)', () => {
    let write: ReturnType<typeof vi.spyOn>;
    beforeEach(() => {
        cleanup();
        write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    });
    afterEach(() => { write.mockRestore(); });

    it('renders a pdx-button labelled "Copy", from the string registry', async () => {
        const { el, button } = await mount({ value: 'sk-123' });
        expect(el.querySelector('pdx-button')).not.toBeNull();
        expect(button).not.toBeNull();
        expect(label(el)).toBe('Copy');
    });

    it('a click writes value, emits pdx-copy { value } once, and says "Copied" for feedback-ms', async () => {
        const { el, button, events } = await mount({ value: 'sk-123', 'feedback-ms': '80' });
        button.click();
        await settle();
        expect(write).toHaveBeenCalledWith('sk-123');
        expect(events).toEqual([{ type: 'copy', detail: { value: 'sk-123' } }]);
        expect(label(el)).toBe('Copied');
        expect(live(el).textContent).toBe('Copied');
        await wait(120);
        await settle();
        expect(label(el)).toBe('Copy');
        expect(live(el).textContent).toBe('');
    });

    it('from copies the text of the element it names', async () => {
        const source = document.createElement('code');
        source.id = 'api-key';
        source.textContent = 'pk-live-42';
        document.body.appendChild(source);
        const { button, events } = await mount({ from: '#api-key' });
        button.click();
        await settle();
        expect(write).toHaveBeenCalledWith('pk-live-42');
        expect(events[0].detail).toEqual({ value: 'pk-live-42' });
    });

    it('a rejected write shows the error state and emits pdx-error, not pdx-copy', async () => {
        write.mockRejectedValue(new Error('denied'));
        const { el, button, events } = await mount({ value: 'x' });
        button.click();
        await settle();
        expect(events.map((e) => e.type)).toEqual(['error']);
        expect((events[0].detail.error as Error).message).toBe('denied');
        expect(label(el)).toBe('Copy failed');
        expect(live(el).textContent).toBe('Copy failed');
    });

    it('a delayed write cannot update an unmounted button', async () => {
        const { el, button, events } = await mount({ value: 'later' });
        let finish!: () => void;
        write.mockReturnValueOnce(new Promise<void>(resolve => { finish = resolve; }));
        button.click();
        el.remove();
        await settle();
        finish();
        await settle();
        expect(events).toEqual([]);
    });

    it('label and copied-label override the strings', async () => {
        const { el, button } = await mount({ value: 'x', label: 'Copy key', 'copied-label': 'Key copied' });
        expect(label(el)).toBe('Copy key');
        button.click();
        await settle();
        expect(label(el)).toBe('Key copied');
    });

    it('icon-only keeps the label as the button\'s name', async () => {
        const { el, button } = await mount({ value: 'x', 'icon-only': '' });
        expect(el.querySelector('[data-part="label"]')).toBeNull();
        expect(button.getAttribute('aria-label')).toBe('Copy');
    });

    it('disabled copies nothing', async () => {
        const { button, events } = await mount({ value: 'x', disabled: '' });
        button.click();
        await settle();
        expect(write).not.toHaveBeenCalled();
        expect(events).toEqual([]);
    });
});
