// pdx-spinner's shapes are styles, not templates (#1618). One DOM, always: the status, the indicator and
// three pieces inside it, which spinner.css draws as a ring, dots, a bar, a pulse, bars, an orbit or an
// arc. With no `variant` the theme's `--pdx-spinner-shape` decides, so the root carries no shape of its
// own; `variant` writes one, which wins. Which shape a theme draws is measured in Chromium
// (responsive/…/spinner-shape.spec.ts).
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/spinner/pdx-spinner.pdx';

const SHAPES = ['spinner', 'dots', 'bar', 'pulse', 'bars', 'orbit', 'arc'];

async function mount(attrs = ''): Promise<HTMLElement> {
    document.body.innerHTML = `<pdx-spinner ${attrs}></pdx-spinner>`;
    await tick(20);
    return document.body.firstElementChild as HTMLElement;
}

/** The indicator's markup, by tag and class, so two shapes can be compared. */
const indicator = (el: Element) => [...el.querySelector('[data-part="indicator"]')!.children]
    .map((c) => `${c.tagName.toLowerCase()}.${c.className}`);

describe('pdx-spinner shapes', () => {
    beforeEach(cleanup);

    it('with no variant the root carries no shape: the theme decides', async () => {
        const el = await mount();
        expect(el.querySelector('[data-part="root"]')!.hasAttribute('data-shape')).toBe(false);
        expect(indicator(el)).toEqual(['span.pdx-spinner-piece', 'span.pdx-spinner-piece', 'span.pdx-spinner-piece']);
    });

    it('every shape renders the same DOM: a shape is a style', async () => {
        const none = indicator(await mount());
        for (const shape of SHAPES) {
            const el = await mount(`variant="${shape}"`);
            expect(indicator(el), shape).toEqual(none);
        }
    });

    it('variant="bars" sets the shape on the root, where it wins over the theme', async () => {
        const el = await mount('variant="bars"');
        expect(el.querySelector('[data-part="root"]')!.getAttribute('data-shape')).toBe('bars');
    });
});
