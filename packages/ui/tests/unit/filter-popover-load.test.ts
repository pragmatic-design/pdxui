import { expect, it, vi } from 'vitest';
import { closeFilterPopover, createEmptyState, openFilterPopoverFor } from '../../src/shared/filter-popover';

it('a text condition needs its operator and value controls only', async () => {
    const anchor = document.createElement('button');
    document.body.appendChild(anchor);
    const field = { field: 'name', label: 'Name', type: 'text' as const };
    try {
        await openFilterPopoverFor(field, createEmptyState(field), anchor, {
            onApply: vi.fn(), onClose: vi.fn(), onClear: vi.fn(),
        });
        expect(customElements.get('pdx-select')).toBeDefined();
        expect(customElements.get('pdx-input')).toBeDefined();
        expect(customElements.get('pdx-date-picker')).toBeUndefined();
        expect(customElements.get('pdx-number-input')).toBeUndefined();
    } finally {
        closeFilterPopover();
        anchor.remove();
    }
}, 10_000);
