// pdx-segmented with an option whose value is '' (#1996): the arrow keys skipped it (`if (val)`), and
// its form submitted nothing for it (`value || null`). '' is still "no choice" when no option has it.
//
// happy-dom has no ElementInternals, so attachInternals() is polyfilled to capture what the component
// pushes through setFormValue into `el.__formValue`, as form-value-live.test.ts does.
import { describe, it, expect, afterEach, vi } from 'vitest';
import '../../src/segmented/pdx-segmented.pdx';

if (!(HTMLElement.prototype as unknown as { attachInternals?: unknown }).attachInternals) {
    (HTMLElement.prototype as unknown as { attachInternals: () => unknown }).attachInternals = function (this: HTMLElement) {
        const host = this;
        return {
            setFormValue(v: unknown) { (host as unknown as { __formValue: unknown }).__formValue = v; },
            setValidity() {},
            checkValidity() { return true; },
            reportValidity() { return true; },
            get form() { return null; },
        };
    };
}

type Seg = HTMLElement & { options: unknown; value: string; __formValue?: unknown };

const items = (el: Element) => [...el.querySelectorAll<HTMLElement>('.pdx-segmented-item')];

async function mount(options: Array<{ value: string; label: string }>, value: string): Promise<Seg> {
    const el = document.createElement('pdx-segmented') as Seg;
    el.setAttribute('name', 'filter');
    document.body.appendChild(el);
    el.options = options;
    el.value = value;
    await vi.waitFor(() => { expect(items(el)).toHaveLength(options.length); }, { timeout: 2000 });
    return el;
}

const ALL_FIRST = [{ value: '', label: 'All' }, { value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }];

afterEach(() => { document.body.innerHTML = ''; });

describe('pdx-segmented and an option whose value is empty', () => {
    it('the arrow keys reach it', async () => {
        const el = await mount(ALL_FIRST, 'open');
        items(el)[1].focus();
        items(el)[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
        expect(el.value).toBe('');
        await vi.waitFor(() => { expect(items(el)[0].getAttribute('aria-checked')).toBe('true'); });
    });

    it('its form submits it', async () => {
        const el = await mount(ALL_FIRST, 'open');
        await vi.waitFor(() => { expect(el.__formValue).toBe('open'); });
        items(el)[0].click();
        await vi.waitFor(() => { expect(el.__formValue).toBe(''); });
    });

    it('the control: with no such option, an empty value submits nothing, as a radio group with no choice', async () => {
        const el = await mount([{ value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }], 'open');
        await vi.waitFor(() => { expect(el.__formValue).toBe('open'); });
        el.value = '';
        await vi.waitFor(() => { expect(el.__formValue).toBeNull(); });
    });
});
