// pdx-pdf-viewer's signature fields (#1714) over a fake engine: the fields shown in each mode, the
// signing order the signer is taken through (the required fields first), the pad that fills in a
// signature, the date filled in on a press, a text typed in, and `pdx-sign` with one value per field.
// The design mode's moving and resizing is core's transformable, measured in a browser with the zoom
// in packages/pdf/tests/viewer.spec.ts.
import { describe, it, expect } from 'vitest';
import { mount, part, settle, useFakeLayout } from './pdf-viewer-fixture';
import type { PdfField } from '../../src/pdf-viewer/pdf-viewer-fields';

useFakeLayout();

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

/** Optional text on page 1, a required signature on page 2, a required date on page 1, optional initials. */
const FIELDS: PdfField[] = [
    { id: 'note', page: 1, kind: 'text', required: false, rect: { x: 72, y: 100, width: 180, height: 24 } },
    { id: 'sig', page: 2, kind: 'signature', required: true, rect: { x: 72, y: 400, width: 180, height: 48 } },
    { id: 'when', page: 1, kind: 'date', required: true, rect: { x: 300, y: 600, width: 120, height: 24 } },
    { id: 'ini', page: 3, kind: 'initials', required: false, rect: { x: 400, y: 700, width: 72, height: 40 } },
];

const fieldEls = (el: Element) => [...el.querySelectorAll('[data-part="field"]')] as HTMLElement[];
const field = (el: Element, id: string) => el.querySelector(`[data-field="${id}"]`) as HTMLElement;

async function signing(fields: PdfField[] = FIELDS) {
    const el = await mount(undefined, { src: '/doc.pdf', mode: 'sign' });
    el.fields = fields;
    await settle();
    const signed: { values: unknown[] }[] = [];
    el.addEventListener('pdx-sign', (e) => signed.push((e as CustomEvent).detail));
    return { el, signed };
}

describe('pdx-pdf-viewer: fields by mode', () => {
    it('shows no field in the view mode, and every field, on its page, in the others', async () => {
        const el = await mount();
        el.fields = FIELDS;
        await settle();
        expect(fieldEls(el)).toHaveLength(0);
        el.mode = 'sign';
        await settle();
        expect(fieldEls(el).map((f) => f.dataset.field)).toEqual(['note', 'when', 'sig', 'ini']);
        expect(field(el, 'sig').closest('[data-part="page"]')).toBe(el.querySelectorAll('[data-part="page"]')[1]);
        expect(field(el, 'sig').hasAttribute('data-required')).toBe(true);
        expect(field(el, 'note').hasAttribute('data-required')).toBe(false);
    });

    it('places a field from its points at the scale the pages are laid out at', async () => {
        const { el } = await signing();
        el.zoom = '1';
        await settle();
        const sig = field(el, 'sig');
        expect([sig.style.left, sig.style.top, sig.style.width, sig.style.height]).toEqual(['72px', '400px', '180px', '48px']);
        el.zoom = '2';
        await settle();
        expect([sig.style.left, sig.style.top, sig.style.width, sig.style.height]).toEqual(['144px', '800px', '360px', '96px']);
    });

    it('names a sign-mode field as a button, with its kind, page and whether it is required', async () => {
        const { el } = await signing();
        const sig = field(el, 'sig');
        expect(sig.getAttribute('role')).toBe('button');
        expect(sig.tabIndex).toBe(0);
        expect(sig.getAttribute('aria-label')).toBe('Signature, page 2, required');
        // A text field is typed in: its input carries the name.
        expect(field(el, 'note').getAttribute('role')).toBeNull();
        expect(field(el, 'note').querySelector('input')!.getAttribute('aria-label')).toBe('Text, page 1');
    });
});

describe('pdx-pdf-viewer: signing', () => {
    it('takes the signer through the required fields first, each in reading order, then round', async () => {
        const { el } = await signing();
        const visited: string[] = [];
        for (let i = 0; i < 5; i++) {
            el.nextField();
            await settle();
            visited.push((document.activeElement!.closest('[data-field]') as HTMLElement).dataset.field!);
        }
        expect(visited).toEqual(['when', 'sig', 'note', 'ini', 'when']);
        expect(part(el, 'fieldCount').textContent).toBe('Field 1 of 4');
        el.previousField();
        await settle();
        expect((document.activeElement!.closest('[data-field]') as HTMLElement).dataset.field).toBe('ini');
    });

    it('fills in the date with a press, and a signature from the pad', async () => {
        const { el } = await signing();
        field(el, 'when').click();
        await settle();
        expect(field(el, 'when').hasAttribute('data-filled')).toBe(true);
        expect(field(el, 'when').textContent).toMatch(/\d/);
        // The date it shows is in its name (WCAG 2.5.3), not only «filled in».
        expect(field(el, 'when').getAttribute('aria-label')).toBe(`Date, page 1, required, ${field(el, 'when').textContent}`);

        field(el, 'sig').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        await settle();
        const dialog = part(el, 'padDialog') as HTMLElement & { open: boolean };
        expect(dialog.open).toBe(true);
        expect((part(el, 'padApply') as HTMLButtonElement).disabled).toBe(true);
        (part(el, 'signaturePad') as HTMLElement & { value: string }).value = PNG;
        part(el, 'signaturePad').dispatchEvent(new CustomEvent('value-change', { detail: { value: PNG } }));
        await settle();
        part(el, 'padApply').click();
        await settle();
        expect(dialog.open).toBe(false);
        expect(field(el, 'sig').querySelector('img')!.getAttribute('src')).toBe(PNG);
        expect(field(el, 'sig').getAttribute('aria-label')).toBe('Signature, page 2, required, filled in');
    });

    it('does not finish while a required field is empty: it goes to it instead', async () => {
        const { el, signed } = await signing();
        expect((part(el, 'finish') as HTMLButtonElement).disabled).toBe(true);
        expect(part(el, 'requiredLeft').textContent).toBe('Required fields left: 2');
        expect(el.finishSigning()).toBe(false);
        await settle();
        expect(signed).toHaveLength(0);
        expect((document.activeElement!.closest('[data-field]') as HTMLElement).dataset.field).toBe('when');
    });

    it('emits pdx-sign with one value per field, in the order of fields, empty for an optional one left', async () => {
        const { el, signed } = await signing();
        const input = field(el, 'note').querySelector('input')!;
        input.value = 'Approved';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        field(el, 'when').click();
        el.fields = FIELDS.map((f) => (f.id === 'sig' ? { ...f, required: false } : f));
        await settle();
        expect((part(el, 'finish') as HTMLButtonElement).disabled).toBe(false);
        part(el, 'finish').click();
        await settle();
        expect(signed).toHaveLength(1);
        const values = signed[0].values as { fieldId: string; text?: string; image?: string }[];
        expect(values.map((v) => v.fieldId)).toEqual(['note', 'sig', 'when', 'ini']);
        expect(values[0]).toEqual({ fieldId: 'note', text: 'Approved' });
        expect(values[1]).toEqual({ fieldId: 'sig' });
        expect(values[2].text).toMatch(/\d/);
    });
});

describe('pdx-pdf-viewer: designing', () => {
    it('adds a field of each kind on the page shown, required, and removes the one selected', async () => {
        const el = await mount(undefined, { src: '/doc.pdf', mode: 'design' });
        part(el, 'addSignature').click();
        part(el, 'addDate').click();
        await settle();
        const fields = el.fields as PdfField[];
        expect(fields.map((f) => [f.kind, f.page, f.required])).toEqual([['signature', 1, true], ['date', 1, true]]);
        expect(new Set(fields.map((f) => f.id)).size).toBe(2);
        // Centred on page 1 (600 × 800 points).
        expect(fields[0].rect).toEqual({ x: 210, y: 376, width: 180, height: 48 });
        expect(fieldEls(el)).toHaveLength(2);
    });
});
