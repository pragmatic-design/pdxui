// pdx-color-picker's `shape` (#1622): `square` (the swatch it always was), `circle`, or `input` — a
// field the size of the inputs beside it, filled with the colour and showing its value in the picker's
// `format`, in black or white, whichever reads on that colour; empty, the field's placeholder look.
// The geometry (the circle's radius, the field's height next to a pdx-input) is measured in a browser,
// in the manifest; this is the markup.
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/color-picker/pdx-color-picker.pdx';

type Picker = HTMLElement & { value: string; clear(): void };

async function mountPicker(attrs: string): Promise<Picker> {
    document.body.innerHTML = `<pdx-color-picker ${attrs}></pdx-color-picker>`;
    await tick(30);
    return document.querySelector('pdx-color-picker') as Picker;
}

const text = (el: HTMLElement) => el.querySelector<HTMLElement>('[data-part="root"] [data-part="text"]');

beforeEach(cleanup);

describe('pdx-color-picker shape', () => {
    it('defaults to square, reflected on the host, with no text in the swatch', async () => {
        const el = await mountPicker('value="#1e40af"');
        expect(el.getAttribute('shape')).toBe('square');
        expect(text(el)).toBeNull();
    });

    it('circle is reflected, and has no text either', async () => {
        const el = await mountPicker('shape="circle" value="#1e40af"');
        expect(el.getAttribute('shape')).toBe('circle');
        expect(text(el)).toBeNull();
    });

    it('input shows the value as text, in white on a dark colour', async () => {
        const el = await mountPicker('shape="input" value="#1e40af"');
        expect(text(el)?.textContent).toBe('#1e40af');
        expect(text(el)?.style.color).toMatch(/^(#fff(fff)?|white|rgb\(255, 255, 255\))$/);
    });

    it('input: the accessible name holds the value it shows (WCAG 2.5.3)', async () => {
        const el = await mountPicker('shape="input" label="Brand colour" value="#1e40af"');
        expect(el.querySelector('[data-part="root"]')?.getAttribute('aria-label')).toBe('Brand colour, #1e40af');
    });

    it('square: the name is the label alone, as before', async () => {
        const el = await mountPicker('label="Brand colour" value="#1e40af"');
        expect(el.querySelector('[data-part="root"]')?.getAttribute('aria-label')).toBe('Brand colour');
    });

    it('input on a light colour writes the text in black', async () => {
        const el = await mountPicker('shape="input" value="#fde68a"');
        expect(text(el)?.style.color).toMatch(/^(#000(000)?|black|rgb\(0, 0, 0\))$/);
    });

    it('input shows the value in the picker\'s format', async () => {
        const el = await mountPicker('shape="input" format="rgb" value="#1e40af"');
        expect(text(el)?.textContent).toBe('rgb(30, 64, 175)');
    });

    it('input, emptied, shows the placeholder look', async () => {
        const el = await mountPicker('shape="input" clearable value="#1e40af"');
        el.clear();
        await tick(20);
        const root = el.querySelector('[data-part="root"]')!;
        expect(root.hasAttribute('data-empty')).toBe(true);
        expect(text(el)?.textContent).toBe('Pick color');
    });
});
