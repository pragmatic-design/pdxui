import { expect, it, vi } from 'vitest';
import { savedFiltersMenu, localSavedFilters } from '../../src/filter-builder/saved-filters';

vi.mock('../../src/filter-builder/saved-menu', () => { throw new Error('module unavailable'); });

it('reports a cached menu import failure once and tells the visitor how to recover', async () => {
    const onLoadError = vi.fn();
    const menu = savedFiltersMenu({
        key: () => 'saved', store: () => localSavedFilters(), current: () => ({ value: [], logic: 'and' }),
        choose: vi.fn(), saved: vi.fn(), deleted: vi.fn(), onLoadError,
    });
    document.body.append(menu.button);
    try {
        await vi.waitFor(() => expect(onLoadError).toHaveBeenCalledOnce());
        menu.button.click();
        await vi.dynamicImportSettled();
        expect(onLoadError).toHaveBeenCalledOnce();
        expect(menu.button.textContent).toMatch(/reload/i);
        expect(menu.button.disabled).toBe(true);
    } finally { menu.button.remove(); }
});
