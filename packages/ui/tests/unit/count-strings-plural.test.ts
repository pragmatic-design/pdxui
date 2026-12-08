// The live counts of pdx-autocomplete, pdx-select and pdx-command are singular for one (#1771).
//
// Their English defaults were `'{n} results available'` and the like, with no plural, so a screen
// reader heard «1 results available» whenever a search left one match; every translation already
// pluralised. Each case narrows its list to one entry and reads the live region, then widens it again
// and reads the plural.

import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, mount, tick } from './helpers';
import '../../src/autocomplete/pdx-autocomplete.pdx';
import '../../src/select/pdx-select.pdx';
import '../../src/command/pdx-command.pdx';

const live = (el: Element): string => el.querySelector('.pdx-sr-only[aria-live]')?.textContent?.trim() ?? '';

function type(input: HTMLInputElement, text: string): void {
    input.focus();
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('a live count of one is singular', () => {
    beforeEach(cleanup);

    it('pdx-autocomplete: «1 result available», then the plural', async () => {
        const ac = document.createElement('pdx-autocomplete') as HTMLElement & { suggestions: unknown[] };
        document.body.appendChild(ac);
        await tick(20);
        ac.suggestions = ['Rome', 'Milan', 'Madrid'];
        await tick();
        const input = ac.querySelector('input') as HTMLInputElement;
        type(input, 'rom');
        await tick(50);
        expect(live(ac)).toBe('1 result available');
        type(input, 'm');
        await tick(50);
        expect(live(ac)).toBe('3 results available');
    });

    it('pdx-select: «1 option available», then the plural', async () => {
        const el = await mount('pdx-select', { searchable: '' });
        (el as unknown as { options: string[] }).options = ['Rossi', 'Bianchi', 'Verdi'];
        await tick(50);
        const search = el.querySelector<HTMLInputElement>('input.pdx-select-search')!;
        search.focus();
        search.dispatchEvent(new FocusEvent('focus'));
        await tick(50);
        type(search, 'ross');
        await tick(50);
        expect(live(el)).toBe('1 option available');
        type(search, 'i');
        await tick(50);
        expect(live(el)).toBe('3 options available');
    });

    it('pdx-command: «1 command available», then the plural', async () => {
        document.body.innerHTML = '<pdx-command></pdx-command>';
        await tick();
        const el = document.querySelector('pdx-command') as HTMLElement & { show(): void; items: unknown[] };
        el.items = [
            { id: 'dash', label: 'Go to Dashboard' },
            { id: 'team', label: 'Manage Team' },
            { id: 'settings', label: 'Settings' },
        ];
        el.show();
        await tick(30);
        const input = el.querySelector('input') as HTMLInputElement;
        type(input, 'dash');
        await tick(50);
        expect(live(el)).toBe('1 command available');
        type(input, 't');
        await tick(50);
        expect(live(el)).toBe('3 commands available');
    });
});
