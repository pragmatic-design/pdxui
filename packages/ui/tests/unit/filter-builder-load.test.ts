import { expect, it, vi } from 'vitest';
import { settlePrefetches } from '../../src/shared/lazy-tags';
import { tick } from './helpers';
import '../../src/filter-builder/pdx-filter-builder.pdx';

it('loads only the editors of the current filter schema at idle', async () => {
    vi.stubGlobal('requestIdleCallback', () => 0);
    const el = document.createElement('pdx-filter-builder');
    const schema = (type: string) => Object.assign(el, { fields: [{ field: 'a', type }] });
    try {
        document.body.appendChild(schema('boolean'));
        await tick();
        await settlePrefetches();
        for (const tag of ['pdx-select', 'pdx-number-input', 'pdx-date-picker', 'pdx-input']) {
            expect(customElements.get(tag), tag).toBeUndefined();
        }
        schema('currency');
        await tick();
        await settlePrefetches();
        expect(customElements.get('pdx-select')).toBeDefined();
        expect(customElements.get('pdx-number-input')).toBeDefined();
        expect(customElements.get('pdx-date-picker')).toBeUndefined();
        schema('date');
        await tick();
        await settlePrefetches();
        expect(customElements.get('pdx-date-picker')).toBeDefined();
    } finally {
        el.remove();
        vi.unstubAllGlobals();
    }
});
