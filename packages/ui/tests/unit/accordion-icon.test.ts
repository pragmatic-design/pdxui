// pdx-accordion's `icon` chooses its disclosure mark over the theme's (#1937): accordion.css reads it as
// `data-icon` on the host, set from the attribute or the property, and gone when unset, so the theme's
// `--pdx-accordion-icon` decides again. What it draws is measured in the browser (accordion-icon.spec.ts).
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/accordion/pdx-accordion.pdx';

beforeEach(cleanup);

const ITEMS = `
    <div data-accordion-item><button data-accordion-trigger>One</button><div data-accordion-content>1</div></div>`;

describe('pdx-accordion icon (#1937)', () => {
    it('the attribute is the host\'s data-icon', async () => {
        document.body.innerHTML = `<pdx-accordion icon="plus-minus">${ITEMS}</pdx-accordion>`;
        await tick(30);
        expect(document.querySelector('pdx-accordion')!.getAttribute('data-icon')).toBe('plus-minus');
    });

    it('the property is too, and follows it', async () => {
        document.body.innerHTML = `<pdx-accordion>${ITEMS}</pdx-accordion>`;
        await tick(30);
        const acc = document.querySelector('pdx-accordion') as HTMLElement & { icon: string };
        acc.icon = 'caret';
        await tick(30);
        expect(acc.getAttribute('data-icon')).toBe('caret');
        acc.icon = 'none';
        await tick(30);
        expect(acc.getAttribute('data-icon')).toBe('none');
    });

    it('unset, there is no data-icon: the theme decides', async () => {
        document.body.innerHTML = `<pdx-accordion>${ITEMS}</pdx-accordion>`;
        await tick(30);
        const acc = document.querySelector('pdx-accordion') as HTMLElement & { icon: string };
        expect(acc.hasAttribute('data-icon')).toBe(false);
        acc.icon = 'chevron';
        await tick(30);
        acc.icon = '';
        await tick(30);
        expect(acc.hasAttribute('data-icon')).toBe(false);
    });
});
