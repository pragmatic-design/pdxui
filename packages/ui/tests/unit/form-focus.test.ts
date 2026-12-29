import { describe, expect, it, vi } from 'vitest';
import { focusFormField } from '../../src/form/form-focus';

describe('the route from a summary to a mounted field', () => {
    it('skips same-named containers and controls in a disabled tab before selecting a route', () => {
        const root = document.createElement('div');
        document.body.append(root);
        try {
            root.innerHTML = `<pdx-form-section name="city"></pdx-form-section>
              <pdx-tabs><button data-tab="old" disabled></button><button data-tab="active"></button>
              <div data-tab-panel="old"><input name="city"></div>
              <div data-tab-panel="active"><input name="city"></div></pdx-tabs>`;
            const select = vi.fn();
            Object.assign(root.querySelector('pdx-tabs')!, { select });
            focusFormField(root, 'city');
            expect(select.mock.calls).toEqual([['active']]);
        } finally {
            root.remove();
        }
    });

    it('matches literal paths and only selects the owning tabs, outermost first', () => {
        const root = document.createElement('div');
        document.body.append(root);
        try {
            root.innerHTML = `<pdx-tabs><button data-tab="other"></button></pdx-tabs>
                <pdx-tabs><button data-tab="parent"></button><div data-tab-panel="parent">
                  <pdx-tabs><button data-tab="child"></button><div data-tab-panel="child">
                    <input>
                  </div></pdx-tabs>
                </div></pdx-tabs>`;
            const select = vi.fn();
            for (const host of root.querySelectorAll('pdx-tabs')) Object.assign(host, { select });
            const input = root.querySelector('input')!;
            input.name = 'items.3."odd]';
            focusFormField(root, input.name);
            expect(select.mock.calls).toEqual([['parent'], ['child']]);
            select.mockClear();
            input.name = 'items.1."odd]';
            expect(focusFormField(root, 'items.3."odd]')).toBe(false);
            root.querySelector('[data-tab="child"]')!.setAttribute('disabled', '');
            expect(focusFormField(root, input.name)).toBe(false);
            expect(select).not.toHaveBeenCalled();
        } finally {
            root.remove();
        }
    });
});
