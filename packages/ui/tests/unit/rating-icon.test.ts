// pdx-rating draws the glyph its `icon` names in place of the star (#1552).
//
// The default is still the star, drawn as it was; another name is a pdx-icon in every position, for the
// empty, the full and the partly filled icon alike.
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, mount, tick } from './helpers';
import '../../src/rating/pdx-rating.pdx';

const icons = (el: HTMLElement) => [...el.querySelectorAll('[data-part="star"] pdx-icon')] as HTMLElement[];

describe('pdx-rating: a custom icon', () => {
    beforeEach(cleanup);

    it('icon="heart" draws count hearts', async () => {
        const el = await mount('pdx-rating', { icon: 'heart', count: '4', value: '0' });
        await tick(30);
        expect(icons(el).map((i) => (i as unknown as { name: string }).name)).toEqual(['heart', 'heart', 'heart', 'heart']);
        expect(el.querySelectorAll('[data-part="star"] > svg')).toHaveLength(0);
    });

    it('a half-filled position draws the glyph twice, the fill over the empty one', async () => {
        const el = await mount('pdx-rating', { icon: 'heart', value: '2.5', precision: '0.5' });
        await tick(30);
        const third = el.querySelectorAll('[data-part="star"]')[2];
        expect([...third.querySelectorAll('pdx-icon')].map((i) => (i as unknown as { name: string }).name)).toEqual(['heart', 'heart']);
        expect(third.querySelector('.pdx-rating-fill')?.getAttribute('style')).toContain('inset(0 50% 0 0)');
    });

    it('with no icon, the star is drawn as before, and no pdx-icon', async () => {
        const el = await mount('pdx-rating', { value: '2' });
        await tick(30);
        expect(icons(el)).toHaveLength(0);
        expect(el.querySelectorAll('[data-part="star"] > svg.pdx-rating-icon')).toHaveLength(5);
    });

    it('the icon follows the prop', async () => {
        const el = await mount('pdx-rating', { value: '1' });
        await tick(30);
        el.setAttribute('icon', 'heart');
        await tick(30);
        expect(icons(el)).toHaveLength(5);
    });
});
