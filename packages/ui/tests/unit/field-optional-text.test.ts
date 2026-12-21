// «(optional)» on a label is a library string (#1996). It was the CSS `content: ' (optional)'` of the
// optional state, which no locale reaches: an Italian form said «Nickname (optional)». The label and the
// form field now draw it as text, `[data-part="optional"]`, from the string `field.optional`.

import { describe, it, expect, afterEach } from 'vitest';
import { setLocaleStrings, clearComponentStrings } from '@pdxui/core';
import '../../src/label/pdx-label.pdx';
import '../../src/form-field/pdx-form-field.pdx';

afterEach(() => {
    clearComponentStrings();
    document.body.innerHTML = '';
});

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

async function mount(tag: string, attrs: Record<string, string>): Promise<HTMLElement> {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    document.body.appendChild(el);
    await frame();
    return el;
}

const marker = (el: Element) => el.querySelector('label [data-part="optional"]');

describe('the optional marker is a library string (#1996)', () => {
    for (const [tag, attrs] of [['pdx-label', { text: 'Nickname', optional: '' }], ['pdx-form-field', { label: 'Nickname', optional: '' }]] as const) {
        it(`${tag}: drawn in its label, after the text`, async () => {
            const el = await mount(tag, attrs);
            expect(marker(el)?.textContent?.trim()).toBe('(optional)');
            expect(el.querySelector('label')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Nickname (optional)');
        });

        it(`${tag}: follows the strings an app or a language sets`, async () => {
            const el = await mount(tag, attrs);
            setLocaleStrings({ field: { optional: '(facoltativo)' } });
            await frame();
            expect(marker(el)?.textContent?.trim()).toBe('(facoltativo)');
        });

        it(`${tag}: absent when the field is not optional`, async () => {
            const { optional: _drop, ...rest } = attrs;
            const el = await mount(tag, rest);
            expect(marker(el)).toBeNull();
        });
    }
});
