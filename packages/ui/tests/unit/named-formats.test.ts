// The components take a named format (#1619): `format="money"` on a number input, `format: 'money'`
// on a grid column, `format="long"` on a date picker — the name an app registered once in initI18n
// or defineFormats, applied in the locale the component formats in. An explicit `currency` or
// `precision` on the number input still wins; an unknown name formats as if there were none.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, mount, tick } from './helpers';
import { initI18n, setLocale, defineFormats, $n, $d } from '@pdxui/core';
import { renderCellNode } from '../../src/data-grid/grid-cell';
import '../../src/number-input/pdx-number-input.pdx';
import '../../src/date-picker/pdx-date-picker.pdx';

const frame = () => new Promise((r) => requestAnimationFrame(() => r(undefined)));
const settle = async () => { await tick(20); await frame(); await frame(); await tick(20); };
// Intl separates a currency from its amount with a no-break space: compare the visible text.
const plain = (s: string | null | undefined): string => (s ?? '').replace(/[  ]/g, ' ');

/** A cell of a column `def`, as the grid renders it. */
const cell = (value: unknown, def: Record<string, unknown>, type: string) =>
    plain((renderCellNode(value, { def: { field: 'v', ...def }, field: 'v', type } as never, {}) as Node).textContent);

async function numberInput(attrs: Record<string, string>): Promise<HTMLInputElement> {
    const el = await mount('pdx-number-input', attrs);
    await settle();
    return el.querySelector('input') as HTMLInputElement;
}

beforeEach(() => {
    cleanup();
    initI18n({
        locales: ['it', 'en'], default: 'it', detect: false,
        numberFormats: { money: { style: 'currency', currency: 'EUR' }, whole: { maximumFractionDigits: 0 } },
        dateFormats: { long: { day: 'numeric', month: 'long', year: 'numeric' } },
    });
});
afterEach(() => { setLocale('it'); vi.restoreAllMocks(); });

describe('pdx-number-input format', () => {
    it('shows the amount in the named format', async () => {
        const input = await numberInput({ value: '1234.5', format: 'money' });
        expect(plain(input.value)).toBe('1234,50 €');
    });

    it('an explicit currency wins over the format\'s', async () => {
        const input = await numberInput({ value: '1234.5', format: 'money', currency: 'USD' });
        expect(plain(input.value)).toBe('1234,50 USD');
    });

    it('a currency alone keeps its cents: the value is not rounded to the step\'s decimals', async () => {
        const input = await numberInput({ value: '1234.5', currency: 'USD', locale: 'en-US' });
        expect(input.value).toBe('$1,234.50');
    });

    it('an explicit precision wins over the format\'s fraction digits', async () => {
        const input = await numberInput({ value: '1234.5', format: 'money', precision: '0' });
        expect(plain(input.value)).toBe('1235 €');
    });

    it('reads back what the named format wrote', async () => {
        const input = await numberInput({ value: '1234.5', format: 'money' });
        const el = input.closest('pdx-number-input') as HTMLElement & { value: number | null };
        input.focus();
        input.value = '99,90 €';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('blur'));
        await settle();
        expect(el.value).toBe(99.9);
    });
});

describe('a grid column\'s format', () => {
    it('a currency column with a number format\'s name renders what $n renders', () => {
        expect(cell(1234.5, { format: 'money' }, 'currency')).toBe(plain($n(1234.5, 'money')));
        expect(cell(1234.5, { format: 'money' }, 'currency')).toBe('1234,50 €');
    });

    it('a number column takes a number format\'s name', () => {
        expect(cell(1234.5, { format: 'whole' }, 'number')).toBe('1235');
    });

    it('a date column takes a date format\'s name', () => {
        expect(cell('2026-03-29T12:00:00', { format: 'long' }, 'date')).toBe($d('2026-03-29T12:00:00', 'long'));
        expect(cell('2026-03-29T12:00:00', { format: 'long' }, 'date')).toBe('29 marzo 2026');
    });

    it('an unknown name is said, and the type formats as it would with none', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        expect(cell(1234.5, { format: 'mony' }, 'number')).toBe('1234,5');
        expect(warn.mock.calls.map((c) => String(c[0])).join('\n')).toMatch(/PDX_UNKNOWN_FORMAT/);
    });
});

describe('pdx-date-picker format', () => {
    it('shows the date in the named format', async () => {
        const el = await mount('pdx-date-picker', { value: '2026-03-29', format: 'long' });
        await settle();
        expect(el.querySelector('.pdx-date-picker-text')?.textContent).toBe('29 marzo 2026');
    });

    it('without one, the medium date it always showed', async () => {
        const el = await mount('pdx-date-picker', { value: '2026-03-29' });
        await settle();
        expect(el.querySelector('.pdx-date-picker-text')?.textContent).toBe('29 mar 2026');
    });
});

describe('defineFormats with no initI18n', () => {
    it('a component formats with a name registered alone', async () => {
        defineFormats({ numberFormats: { dollars: { style: 'currency', currency: 'USD' } } });
        const input = await numberInput({ value: '5', format: 'dollars', locale: 'en-US' });
        expect(input.value).toBe('$5.00');
    });
});
