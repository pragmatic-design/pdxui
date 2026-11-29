// `<pdx-masked-input>`: a date in the page's order, and the European presets (#1512).
//
// Every preset was a United States format: `date` took the month first in every locale, and there
// was nothing for an IBAN or a European tax number. `date` now follows the locale (it-IT DD/MM/YYYY,
// de-DE DD.MM.YYYY, en-US MM/DD/YYYY) and its value is ISO whatever the display; `date-us` keeps the
// old pattern by name. IBAN, E.164, codice fiscale and VAT presets format and check their values.
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/masked-input/pdx-masked-input.pdx';
import '../../src/form-field/pdx-form-field.pdx';

type Masked = HTMLElement & { value: string; getFormatted(): string; isValid(): boolean };

async function mountMask(mask: string, locale = ''): Promise<{ el: Masked; input: HTMLInputElement }> {
    document.body.innerHTML = `<pdx-masked-input mask="${mask}"${locale ? ` locale="${locale}"` : ''} aria-label="Field"></pdx-masked-input>`;
    await tick(20);
    const el = document.body.firstElementChild as Masked;
    return { el, input: el.querySelector('input') as HTMLInputElement };
}

async function type(input: HTMLInputElement, text: string): Promise<void> {
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await tick(20);
}

// The field's aria-invalid: happy-dom has no ElementInternals, so the host's :state(invalid), which
// follows the same check, is measured in a browser, not here.
const invalid = (el: Element) => el.querySelector('input')?.getAttribute('aria-invalid') === 'true';

beforeEach(cleanup);

describe('the date preset, in the locale\'s order', () => {
    it('it-IT: 05112026 is 05/11/2026, and the value is 2026-11-05', async () => {
        const { el, input } = await mountMask('date', 'it-IT');
        await type(input, '05112026');
        expect(input.value).toBe('05/11/2026');
        expect(el.value).toBe('2026-11-05');
    });

    it('en-US: 11052026 is 11/05/2026, the same ISO value', async () => {
        const { el, input } = await mountMask('date', 'en-US');
        await type(input, '11052026');
        expect(input.value).toBe('11/05/2026');
        expect(el.value).toBe('2026-11-05');
    });

    it('de-DE: the separator is the locale\'s', async () => {
        const { input } = await mountMask('date', 'de-DE');
        await type(input, '05112026');
        expect(input.value).toBe('05.11.2026');
    });

    it('an ISO value set on it is shown in the locale\'s order', async () => {
        const { el, input } = await mountMask('date', 'it-IT');
        el.value = '2026-11-05';
        await tick(20);
        expect(input.value).toBe('05/11/2026');
    });

    it('an incomplete date is no value yet', async () => {
        const { el, input } = await mountMask('date', 'it-IT');
        await type(input, '0511');
        expect(el.value).toBe('');
    });

    it('date-us keeps the month first, whatever the locale', async () => {
        const { input } = await mountMask('date-us', 'it-IT');
        await type(input, '11052026');
        expect(input.value).toBe('11/05/2026');
    });

    it('a day out of range in the locale\'s order is invalid: 31/02/2026', async () => {
        const { el, input } = await mountMask('date', 'it-IT');
        await type(input, '31022026');
        expect(invalid(el)).toBe(true);
    });
});

describe('the European presets', () => {
    it('iban: grouped by four, upper-cased; a valid one is valid', async () => {
        const { el, input } = await mountMask('iban');
        await type(input, 'it60x0542811101000000123456');
        expect(input.value).toBe('IT60 X054 2811 1010 0000 0123 456');
        expect(el.value).toBe('IT60X0542811101000000123456');
        expect(invalid(el)).toBe(false);
    });

    it('iban: a wrong check digit is invalid', async () => {
        const { el, input } = await mountMask('iban');
        await type(input, 'IT61X0542811101000000123456');
        expect(invalid(el)).toBe(true);
    });

    it('iban: a wrong one given as the value, not typed, is invalid too', async () => {
        document.body.innerHTML = '<pdx-masked-input mask="iban" value="IT61X0542811101000000123456" aria-label="IBAN"></pdx-masked-input>';
        await tick(20);
        const el = document.body.firstElementChild as Masked;
        expect(el.querySelector('input')!.value).toBe('IT61 X054 2811 1010 0000 0123 456');
        expect(invalid(el)).toBe(true);
    });

    it('iban: a wrong value inside a pdx-form-field with no error of its own stays invalid', async () => {
        // The field marks the control aria-invalid while it shows an error, and takes back only the
        // mark it made: the control's own check, a failed IBAN here, is not the field's to clear.
        document.body.innerHTML = '<pdx-form-field label="IBAN"><pdx-masked-input mask="iban" value="IT61X0542811101000000123456"></pdx-masked-input></pdx-form-field>';
        await tick(40);
        await new Promise((r) => requestAnimationFrame(() => r(undefined)));
        await tick(20);
        const el = document.body.querySelector('pdx-masked-input') as Masked;
        expect(invalid(el)).toBe(true);
    });

    it('iban: an incomplete one is not judged', async () => {
        const { el, input } = await mountMask('iban');
        await type(input, 'IT60X0542');
        expect(invalid(el)).toBe(false);
    });

    it('phone-e164: + and up to 15 digits', async () => {
        const { el, input } = await mountMask('phone-e164');
        await type(input, '393331234567');
        expect(input.value).toBe('+393331234567');
        expect(el.value).toBe('393331234567');
    });

    it('it-cf: 16 characters upper-cased; a wrong check character is invalid', async () => {
        const { el, input } = await mountMask('it-cf');
        await type(input, 'rssmra85t10a562s');
        expect(input.value).toBe('RSSMRA85T10A562S');
        expect(invalid(el)).toBe(false);
        await type(input, 'RSSMRA85T10A562T');
        expect(invalid(el)).toBe(true);
    });

    it('it-vat: 11 digits; a wrong check digit is invalid', async () => {
        const { el, input } = await mountMask('it-vat');
        await type(input, '12345678903');
        expect(invalid(el)).toBe(false);
        await type(input, '12345678901');
        expect(invalid(el)).toBe(true);
    });

    it('eu-vat: a country code and its number, upper-cased', async () => {
        const { input } = await mountMask('eu-vat');
        await type(input, 'de123456789');
        expect(input.value).toBe('DE123456789');
    });
});
