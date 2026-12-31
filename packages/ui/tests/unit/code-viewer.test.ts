import { afterEach, expect, it, vi } from 'vitest';
import { cleanup } from './helpers';
import { pdxTokens } from '../../src/code-editor/pdx-color';
import { highlightToHTML } from '../../src/rich-text/extensions/code-highlight';
import '../../src/code-viewer/pdx-code-viewer.pdx';

afterEach(cleanup);

const source = '<template>\n  <!-- @if -->\n  <button :disabled="busy" @click="save()">{{ title }}</button>\n</template>\n<script>\nlet busy = $signal(false);\n</script>';

it('preserves PDX bindings, comments and literal source across readers', () => {
    const tokens = pdxTokens(source);
    expect(tokens.map(t => t.text).join('')).toBe(source);
    expect(tokens.filter(t => t.token === 'directive').map(t => t.text)).toEqual([':disabled', '@click', '{{', '}}', '$signal']);
    expect(tokens.find(t => t.token === 'comment')?.text).toBe('<!-- @if -->');
    const html = highlightToHTML(source, 'pdx');
    expect(html).toContain('pdx-hl-keyword');
    expect(html).not.toContain('<button');
    for (const large of ['<tag>'.repeat(5000), 'a'.repeat(65537)]) expect(pdxTokens(large)).toEqual([{ text: large }]);
});

it('copies the selected file and exposes only literal code with one-based highlights', async () => {
    const files = [{ name: 'test.pdx', value: source, language: 'pdx' }, { name: 'test.json', value: '{"key":"<img>"}', language: 'json' }];
    const el = Object.assign(document.createElement('pdx-code-viewer'), { files, highlightLines: '1,3-4' });
    const onFile = vi.fn();
    el.addEventListener('pdx-file-change', onFile);
    document.body.append(el);
    await vi.waitFor(() => expect(el.querySelector('code [data-token=tag]')).toBeTruthy());
    expect(el.querySelector('code')?.textContent).toBe(source);
    expect(el.querySelectorAll('code [data-highlight]')).toHaveLength(3);
    el.querySelectorAll<HTMLButtonElement>('.pdx-cv-files button')[1].click();
    await vi.waitFor(() => expect(el.querySelector('code')?.textContent).toBe(files[1].value));
    expect(el.querySelector('code img')).toBeNull();
    expect(el.querySelector('pdx-copy-button')).toHaveProperty('value', files[1].value);
    expect(onFile).toHaveBeenCalledOnce();
});

it('bounds large documents and preserves all text for copying', async () => {
    const value = Array.from({ length: 4000 }, (_, i) => 'row ' + i).join('\n');
    const el = Object.assign(document.createElement('pdx-code-viewer'), { value });
    document.body.append(el);
    await vi.waitFor(() => expect(el.querySelectorAll('[data-line]')).toHaveLength(250));
    expect(el.querySelector('pdx-copy-button')).toHaveProperty('value', value);
    el.querySelectorAll<HTMLButtonElement>('.pdx-cv-pages button')[1].click();
    await vi.waitFor(() => expect(el.querySelector('[data-line="251"]')?.textContent).toBe('row 250\n'));
    expect(el.querySelector('[data-line="1"]')).toBeNull();
});

it('keeps the original source if a custom scanner returns different text', async () => {
    const el = Object.assign(document.createElement('pdx-code-viewer'), { value: source, tokenize: () => [{ text: 'wrong' }] });
    document.body.append(el);
    await vi.waitFor(() => expect(el.querySelector('code [data-line]')).toBeTruthy());
    expect(el.querySelector('code')?.textContent).toBe(source);
});
