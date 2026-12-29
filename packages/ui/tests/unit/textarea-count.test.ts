import { afterEach, expect, it, vi } from 'vitest';
import { clearComponentStrings, setComponentStrings } from '@pdxui/core';
import '../../src/textarea/pdx-textarea.pdx';

afterEach(() => {
    document.body.replaceChildren();
    clearComponentStrings();
});

it('updates both counts on a language change, model replacement and reset', async () => {
    const field = Object.assign(document.createElement('pdx-textarea'), {
        value: 'word', wordCount: true, showCount: true, countInside: true,
    });
    document.body.append(field);
    const words = () => field.querySelector('[data-part=word-count]')?.textContent;
    await vi.waitFor(() => expect(words()).toBe('1 word'));
    setComponentStrings('textarea', { words: '{count, plural, one {# parola} other {# parole}}' });
    await vi.waitFor(() => expect(words()).toBe('1 parola'));
    field.value = '😃 e\u0301';
    await vi.waitFor(() => expect(words()).toBe('2 parole'));
    expect(field.querySelector('[data-part=count]')?.textContent).toBe('5');
    field.value = '';
    await vi.waitFor(() => expect(words()).toBe('0 parole'));
    expect(field.querySelector('[data-part=count]')?.textContent).toBe('0');
});
