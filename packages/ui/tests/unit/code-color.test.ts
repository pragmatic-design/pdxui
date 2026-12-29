import { expect, it } from 'vitest';
import { colorCode } from '../../src/code-editor/color';

it('keeps dense or minified input readable without a DOM node for every token', () => {
    const layer = document.createElement('pre');
    for (const source of ['1,'.repeat(8000), '"' + 'x'.repeat(70000) + '"']) {
        colorCode(layer, source, 'json');
        expect(layer.textContent).toBe(source);
        expect(layer.childNodes).toHaveLength(1);
        expect(layer.firstChild?.nodeType).toBe(Node.TEXT_NODE);
    }
    const short = 'const tag = "<img>";';
    colorCode(layer, short, 'typescript');
    expect(layer.textContent).toBe(short);
    expect(layer.querySelector('img')).toBeNull();
    expect(layer.querySelector('[data-token=keyword]')?.textContent).toBe('const');
});
