// Filter operators speak the app's language, and the operator button's mark is read by the operator,
// not by its English label (#1519).
//
// `getOpLabel` read English strings written in the source, so the operator menu, the button's
// tooltip and its accessible name stayed English in an Italian app, while the toolbar's chips used the
// grid's translations. And the button's mark was looked up by the English label: `⊃` for "Contains",
// `∃` for "Is not empty" — logic notation a business user does not read — and, once a label is
// translated, the lookup misses and the button shows two letters of the word ("Co").
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { cleanup, tick } from './helpers';
import { setLocaleStrings, clearComponentStrings } from '@pdxui/core';
import { getFieldOperators } from '../../src/shared/filter-popover';
import '../../src/data-grid/pdx-data-grid.pdx';
import '../../src/filter-builder/pdx-filter-builder.pdx';

type Grid = HTMLElement & Record<string, unknown>;

const IT = {
    'data-grid': {
        'filter.contains': 'Contiene',
        'filter.gte': 'Maggiore o uguale a',
        'filter.operatorFor': 'Filtro {column}: {operator}',
    },
};

async function mountGrid(): Promise<Grid> {
    const el = document.createElement('pdx-data-grid') as Grid;
    el.columns = [{ field: 'name', header: 'Nome' }, { field: 'age', header: 'Età', type: 'number' }];
    el.data = [{ id: 1, name: 'Ada', age: 36 }];
    el.filterable = true;
    document.body.appendChild(el);
    await tick(40);
    await tick(20);
    return el;
}
const opButton = (el: Element, n: number) =>
    el.querySelector<HTMLButtonElement>(`.pdx-dg-filter-row [role="gridcell"]:nth-child(${n}) .pdx-dg-filter-op-btn`)!;

beforeEach(() => { cleanup(); setLocaleStrings(IT); });
afterEach(() => clearComponentStrings());

describe('the filter operators, in the app\'s language', () => {
    it('the shared operator list (grid popover and pdx-filter-builder) is translated', () => {
        const text = getFieldOperators({ field: 'name', label: 'Nome', type: 'string' } as never);
        expect(text.find((o) => o.value === 'contains')?.label).toBe('Contiene');
        const number = getFieldOperators({ field: 'age', label: 'Età', type: 'number' } as never);
        expect(number.find((o) => o.value === 'gte')?.label).toBe('Maggiore o uguale a');
    });

    it('the inline button is named in Italian, and its menu lists the Italian names', async () => {
        const el = await mountGrid();
        const btn = opButton(el, 1);
        expect(btn.getAttribute('aria-label')).toBe('Filtro Nome: Contiene');
        expect(btn.title).toBe('Contiene');
        btn.click();
        const items = [...document.querySelectorAll('[role="menu"] [role="menuitemradio"]')].map((i) => i.textContent);
        expect(items).toContain('Contiene');
    });

    it('pdx-filter-builder\'s chips name the operator in Italian', async () => {
        const fb = document.createElement('pdx-filter-builder') as HTMLElement & { fields: unknown; value: unknown };
        document.body.appendChild(fb);
        fb.fields = [{ field: 'name', label: 'Nome', type: 'string' }];
        fb.value = [{ field: 'name', operator: 'contains', value: 'Ada' }];
        await tick(200);
        const chips = [...fb.querySelectorAll('.pdx-fb-chip-label')].map((c) => c.textContent ?? '');
        expect(chips.join(' ')).toContain('Contiene');
        expect(chips.join(' ')).not.toContain('Contains');
    });

    it('the button\'s mark is chosen by the operator: a readable word for contains, ≥ for gte', async () => {
        const el = await mountGrid();
        const contains = opButton(el, 1).textContent;
        expect(contains).not.toBe('⊃');
        expect(contains, 'two letters of the translated label').not.toBe('Co');
        expect(contains).toBe('contains');
        opButton(el, 2).click();
        const gte = [...document.querySelectorAll<HTMLElement>('[role="menu"] [role="menuitemradio"]')].find((i) => i.textContent === 'Maggiore o uguale a')!;
        gte.click();
        await tick(10);
        expect(opButton(el, 2).textContent).toBe('≥');
    });
});
