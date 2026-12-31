import { expect, it } from 'vitest';
import { highlightToHTML, LANGUAGE_ALIASES, SUPPORTED_LANGUAGES, tokenize } from '../../src/rich-text/extensions/code-highlight';

it('coalesces neighbouring runs without losing text or escaping it twice', () => {
    const source = 'const tag = "<img>" + "&"; // <a>\n';
    expect(tokenize(source, 'js')).toEqual([
        { type: 'keyword', value: 'const' },
        { type: 'plain', value: ' tag ' },
        { type: 'operator', value: '=' },
        { type: 'plain', value: ' ' },
        { type: 'string', value: '"<img>"' },
        { type: 'plain', value: ' ' },
        { type: 'operator', value: '+' },
        { type: 'plain', value: ' ' },
        { type: 'string', value: '"&"' },
        { type: 'punctuation', value: ';' },
        { type: 'plain', value: ' ' },
        { type: 'comment', value: '// <a>' },
        { type: 'plain', value: '\n' },
    ]);
    const html = highlightToHTML(source, 'javascript');
    expect(html).toContain('&lt;img&gt;');
    expect(html).toContain('&amp;');
    expect(html).not.toContain('<a>');
});

it('keeps vocabulary local to a language, including through aliases', () => {
    expect(tokenize('readonly', 'ts')[0].type).toBe('keyword');
    expect(tokenize('readonly', 'js')[0].type).toBe('plain');
    expect(tokenize('string', 'cs')[0].type).toBe('type');
    const source = '/* docs */\nexport const run = (n) => n?.x ?? 0;\n"unfinished';
    for (const language of SUPPORTED_LANGUAGES) {
        expect(tokenize(source, language).map(token => token.value).join('')).toBe(source);
    }
    for (const [alias, name] of Object.entries(LANGUAGE_ALIASES)) {
        expect(tokenize(source, alias)).toEqual(tokenize(source, name));
    }
});
