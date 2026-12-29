// Filter popover — set operators (in/notin) round-trip + enum operator defaults.

import { describe, it, expect, afterEach, vi } from 'vitest';
import { setComponentStrings, clearComponentStrings } from '@pdxui/core';
import { filterToState } from '../../src/shared/filter-state';
import { stateToChipText, stateToFilter, FILTER_BLANK, buildFilterPopoverContent } from '../../src/shared/filter-popover';
import type { FilterConditionState } from '../../src/shared/filter-popover';
import { getFieldOperators, getOpLabel, type FilterFieldInfo } from '../../src/shared/filter-fields';

const enumField: FilterFieldInfo = { field: 'cat', label: 'Category', type: 'enum' };

function state(p: Partial<FilterConditionState>): FilterConditionState {
    return { op1: 'in', val1: '', logic: 'and', op2: 'in', val2: '', ...p };
}

describe('typed conditions', () => {
    it.each(['in', 'notin'] as const)('uses the edited set when an enum has no list (%s)', operator => {
        const draft = filterToState({ field: 'cat', operator, value: ['a'] }, enumField)!;
        draft.val1 = 'b|c';
        expect(stateToFilter('cat', draft, 'enum')).toEqual({ field: 'cat', operator, value: ['b', 'c'] });
    });

    it('requires an explicit second condition for an empty no-value default', () => {
        const draft = state({ op1: 'isnull', op2: 'isnull' });
        const single = { field: 'cat', operator: 'isnull', value: null };
        expect(stateToFilter('cat', draft)).toEqual(single);
        const chip = stateToChipText('Category', draft);
        draft.hasSecond = true;
        expect(stateToFilter('cat', draft)).toEqual({ logic: 'and', filters: [single, single] });
        expect(stateToChipText('Category', draft)).not.toBe(chip);
    });
    it.each(['eq', 'neq'] as const)('uses the edited text when a single-value field has no list (%s)', operator => {
        const draft = filterToState({ field: 'code', operator, value: '01' }, {
            field: 'code', label: 'Code', type: 'text', multiple: false,
        })!;
        draft.val1 = '02';
        expect(stateToFilter('code', draft, 'text')).toEqual({ field: 'code', operator, value: '02' });
    });

    it('keeps untyped set, null and open range handling', () => {
        for (const [operator, value, expected] of [
            ['in', 'a|b', ['a', 'b']], ['notin', 'x|' + FILTER_BLANK, ['x', null]],
            ['between', '|5', [null, 5]], ['eq', '__null__', null],
        ] as const) {
            expect(stateToFilter('x', state({ op1: operator, val1: value }))).toEqual({ field: 'x', operator, value: expected });
        }
        expect(stateToFilter('x', state({ op1: 'in', val1: '' }))).toBeNull();
    });

    it('keeps the existing two-argument API for untyped consumers', () => {
        expect(stateToFilter('amount', state({ op1: 'eq', val1: '10' })))
            .toEqual({ field: 'amount', operator: 'eq', value: 10 });
    });
    it('describes the second condition when the first is empty', () => {
        const draft = state({ op1: 'eq', val1: '', op2: 'contains', val2: 'ABC' });
        expect(stateToChipText('Code', draft, 'text')).toBe('Code Contains "ABC"');
    });
    it.each(['00123', '1e3', '0', '__null__', '12345678901234567890'])('preserves the literal text %s', value => {
        expect(stateToFilter('code', state({ op1: 'contains', val1: value }), 'text'))
            .toEqual({ field: 'code', operator: 'contains', value });
    });
    it('converts only numeric bounds, including zero', () => {
        const range = state({ op1: 'between', val1: '0|17.5' });
        expect(stateToFilter('price', range, 'currency')).toEqual({ field: 'price', operator: 'between', value: [0, 17.5] });
    });
});

describe('filter-popover — enum/set operators', () => {
    it('enum fields default to set operators (in/notin), not text', () => {
        const ops = getFieldOperators(enumField).map(o => o.value);
        expect(ops).toContain('in');
        expect(ops).toContain('notin');
        expect(ops).not.toContain('contains');
    });

    it('stateToFilter serializes `in` pipe-string → array', () => {
        const f = stateToFilter('cat', state({ op1: 'in', val1: 'a|b|c' }), 'enum') as any;
        expect(f).toEqual({ field: 'cat', operator: 'in', value: ['a', 'b', 'c'] });
    });

    it('stateToFilter serializes `notin` pipe-string → array', () => {
        const f = stateToFilter('cat', state({ op1: 'notin', val1: 'x|y' }), 'enum') as any;
        expect(f).toEqual({ field: 'cat', operator: 'notin', value: ['x', 'y'] });
    });

    it('empty selection → null (no filter)', () => {
        expect(stateToFilter('cat', state({ op1: 'in', val1: '' }), 'enum')).toBeNull();
    });

    it('the sentinel (Blanks) → null in the in-value (set filter)', () => {
        const f = stateToFilter('cat', state({ op1: 'in', val1: `A|${FILTER_BLANK}|B` }), 'enum') as any;
        expect(f.value).toEqual(['A', null, 'B']);
    });
});

describe('filter-popover — the operator labels', () => {
    it('a date gets the time labels (After/Before), text the generic ones', () => {
        expect(getOpLabel('gt', 'date')).toBe('After');
        expect(getOpLabel('lte', 'date')).toBe('On or before');
        expect(getOpLabel('gt', 'number')).toBe('Greater than');
        expect(getOpLabel('gt')).toBe('Greater than');
    });
    it('a date field offers isnotnull among its operators', () => {
        const ops = getFieldOperators({ field: 'd', label: 'D', type: 'date' }).map(o => o.value);
        expect(ops).toContain('isnotnull');
    });
    it('number/date espongono between', () => {
        for (const t of ['number', 'date'] as const) {
            expect(getFieldOperators({ field: 'x', label: 'X', type: t }).map(o => o.value)).toContain('between');
        }
        expect(getFieldOperators({ field: 'x', label: 'X', type: 'text' }).map(o => o.value)).not.toContain('between');
    });
});

describe('filter-popover — between', () => {
    const st = (p: Partial<FilterConditionState>): FilterConditionState =>
        ({ op1: 'between', val1: '', logic: 'and', op2: 'between', val2: '', ...p });

    it('serializza "min|max" → [min, max] numerici', () => {
        const f = stateToFilter('price', st({ op1: 'between', val1: '10|100' }), 'number') as any;
        expect(f).toEqual({ field: 'price', operator: 'between', value: [10, 100] });
    });
    it('an empty bound → null (an open range)', () => {
        const f = stateToFilter('price', st({ op1: 'between', val1: '10|' }), 'number') as any;
        expect(f.value).toEqual([10, null]);
    });
    it('between with no bounds → null (no filter)', () => {
        expect(stateToFilter('price', st({ op1: 'between', val1: '|' }), 'number')).toBeNull();
    });
});

describe('filter-popover — relative date', () => {
    it('date exposes the relative operators (today, last7days…)', () => {
        const ops = getFieldOperators({ field: 'd', label: 'D', type: 'date' }).map(o => o.value);
        for (const o of ['today', 'yesterday', 'thismonth', 'last7days', 'last30days']) expect(ops).toContain(o);
    });
    it('a relative operator → valid with no value, value null', () => {
        const s: FilterConditionState = { op1: 'today', val1: '__null__', logic: 'and', op2: 'eq', val2: '' };
        expect(stateToFilter('d', s, 'date')).toEqual({ field: 'd', operator: 'today', value: null });
    });
    it('label leggibili (Today / Last 7 days)', () => {
        expect(getOpLabel('today', 'date')).toBe('Today');
        expect(getOpLabel('last7days', 'date')).toBe('Last 7 days');
    });
});

// The server value list's «Loading…» and «No matches» are component strings: written as literals in a
// textContent conditional, the literal-string guard would not see them.
describe('filter-popover — the server value list is translatable', () => {
    afterEach(() => { document.body.innerHTML = ''; clearComponentStrings(); });

    it('says shared.loading while the options load, and shared.noMatches when none come back', async () => {
        setComponentStrings('shared', { loading: 'Caricamento…', noMatches: 'Nessun risultato' });
        let resolve!: (items: { label: string; value: unknown }[]) => void;
        const field: FilterFieldInfo = {
            ...enumField,
            optionsSource: () => new Promise((r) => { resolve = r; }),
        };
        const container = document.createElement('div');
        document.body.appendChild(container);
        buildFilterPopoverContent(container, field, state({}), { onApply: () => {}, onClear: () => {}, onClose: () => {} });
        const message = (): string | undefined => container.querySelector('.pdx-dg-fp-enum-empty')?.textContent ?? undefined;

        expect(message()).toBe('Caricamento…');
        resolve([]);
        await vi.waitFor(() => { expect(message()).toBe('Nessun risultato'); });
    });
});

it('a late response cannot replace the last query, closing aborts the next search', async () => {
    const { openFilterPopoverFor, closeFilterPopover } = await import('../../src/shared/filter-popover');
    const anchor = document.createElement('button');
    document.body.appendChild(anchor);
    const calls: { resolve: (items: { label: string; value: string }[]) => void; signal?: AbortSignal }[] = [];
    const field = {
        ...enumField,
        optionsSource: (_q: string, request?: { signal: AbortSignal }) =>
            new Promise<{ label: string; value: string }[]>(resolve => calls.push({ resolve, signal: request?.signal })),
    };
    try {
        await openFilterPopoverFor(field, state({}), anchor, { onApply: vi.fn(), onClose: vi.fn(), onClear: vi.fn() });
        const input = document.querySelector<HTMLInputElement>('.pdx-dg-fp-enum-search')!;
        const search = (value: string) => {
            input.value = value;
            input.dispatchEvent(new Event('input'));
        };
        search('new');
        await vi.waitFor(() => expect(calls).toHaveLength(2));
        calls[1].resolve([{ label: 'New York', value: 'ny' }]);
        await Promise.resolve();
        calls[0].resolve([{ label: 'London', value: 'ldn' }]);
        await Promise.resolve();
        expect(document.querySelector('.pdx-dg-fp-enum-list')!.textContent).toBe('New York');
        expect(calls[0].signal?.aborted).toBe(true);
        search('rome');
        await vi.waitFor(() => expect(calls).toHaveLength(3));
        closeFilterPopover();
        expect(calls[2].signal?.aborted).toBe(true);
    } finally {
        closeFilterPopover();
        anchor.remove();
    }
});

it('paginates without losing typed values, pipes in keys or the labels of pinned selections', async () => {
    const { stateToChipText } = await import('../../src/shared/filter-popover');
    const container = document.createElement('div');
    document.body.appendChild(container);
    const field: FilterFieldInfo = {
        ...enumField,
        optionsSource: async (_, page) => {
            if (!page?.offset) {
                page?.more?.();
                return [{ label: 'York', value: 'n|y' }];
            }
            return [{ label: 'Rome', value: 7 }];
        },
    };
    const save = vi.fn();
    try {
        buildFilterPopoverContent(container, field, state({}), { onApply: save, onClose: vi.fn(), onClear: vi.fn() });
        await vi.waitFor(() => expect(container.textContent).toContain('York'));
        container.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
        container.querySelector<HTMLButtonElement>('.pdx-dg-fp-enum > button')!.click();
        await vi.waitFor(() => expect(container.textContent).toContain('Rome'));
        expect(container.textContent).toContain('York');
        container.querySelector<HTMLInputElement>('input[type=checkbox]:not(:checked)')!.click();
        container.querySelector<HTMLElement>('pdx-button[variant=primary]')!.click();
        const draft = save.mock.calls[0][0];
        expect(stateToFilter('cat', draft, 'enum')).toEqual({ field: 'cat', operator: 'in', value: ['n|y', 7] });
        expect(stateToChipText('City', draft)).toContain('York, Rome');
    } finally {
        container.remove();
    }
});
