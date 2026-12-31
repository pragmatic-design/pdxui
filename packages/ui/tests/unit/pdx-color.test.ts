import { expect, it } from 'vitest';
import { pdxTokens } from '../../src/code-editor/pdx-color';
import { scanner } from '../../src/code-viewer/view';

it('selects a grammar for each standalone source tab', async () => {
    for (const [language, source, kind, expected] of [
        ['html', '<main class="panel">Hello</main>', 'attribute', 'class'],
        ['javascript', 'const value = 42', 'keyword', 'const'],
        ['css', 'main { color: var(--ink); }', 'variable', '--ink'],
    ] as const) {
        const scan = await scanner(language);
        const runs = scan?.(source) ?? [];
        expect(runs.map(run => run.text).join('')).toBe(source);
        expect(runs.find(run => run.token === kind)?.text).toBe(expected);
    }
});

it('switches grammars inside a PDX file without interpreting the shown source', () => {
    const source = [
        '<template>',
        '  <!-- <script>fake()</script> -->',
        '  @if (count < 4) {',
        '    <pdx-button @click="save(3)" class="call">Don\'t {{ label.toUpperCase() }}</pdx-button>',
        '  }',
        '</template>',
        '<script lang="ts">',
        'const example = "<style>.fake { color: red }</style>";',
        'function save(n: number) { return n<limit && $signal(n); }',
        '</script>',
        '<style scoped>',
        '  @media (min-width: 20rem) { .call:hover { color: #fed; gap: var(--pdx-space-xs); } }',
        '</style>',
    ].join('\n');
    const runs = pdxTokens(source);
    expect(runs.map(r => r.text).join('')).toBe(source);
    const words = (token: string) => runs.filter(r => r.token === token).map(r => r.text);
    expect(words('tag')).toContain('<pdx-button');
    expect(words('tag')).not.toContain('<limit');
    expect(words('directive')).toEqual(expect.arrayContaining(['@if', '@click', '{{', '}}', '$signal']));
    expect(words('keyword')).toContain('return');
    expect(words('function')).toEqual(expect.arrayContaining(['save', 'toUpperCase', 'var']));
    expect(words('function')).not.toContain('fake');
    expect(words('literal')).toEqual(expect.arrayContaining(['3', '4', '20rem', '#fed']));
    expect(words('selector')).toContain('.call');
    expect(words('property')).toEqual(expect.arrayContaining(['color', 'gap']));
    expect(words('variable')).toContain('--pdx-space-xs');
    expect(words('attribute')).toEqual(expect.arrayContaining(['class', 'lang', 'scoped']));
});

it('preserves partially written tags, comment delimiters and markup in strings', () => {
    for (const source of ['<style>/* unfinished', '<input ::value="model.', '<template>{{ total < 3', '<script>const text = "<b>";', '<!-- <style>', 'a < b && b > c']) {
        expect(pdxTokens(source).map(run => run.text).join('')).toBe(source);
    }
});
