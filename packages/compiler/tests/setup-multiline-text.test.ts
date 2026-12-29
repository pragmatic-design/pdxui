import { describe, expect, it } from 'vitest';
import { compile } from '../src/plugin';

function setup(script: string, production: boolean) {
    const source = '<template><p>{{ original }} {{ revised }}</p></template>\n<script>\n' + script + '\n</script>';
    const { code, warnings } = compile(source, 'review.pdx', [], undefined, { production });
    const first = code.indexOf('setup(ctx) {');
    const end = code.indexOf('\n  },', first);
    expect(first).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(first);
    expect(warnings.filter(w => w.severity === 'error')).toEqual([]);
    const run = new Function('ctx', code.slice(first + 'setup(ctx) {'.length, end));
    return run({ el: { setAttribute() {} } });
}

describe.each([false, true])('multiline source in setup (production %s)', production => {
    it('never exports declarations or reads braces from the inside of a template', () => {
        const sample = 'export function fare() {\n  const ticket = 18;\n  return ticket;\n}\n';
        const script = 'const original = `' + sample + '`;\nconst revised = `' + sample.replace('18', '21') + '`;';
        expect(setup(script, production)).toEqual({ original: sample, revised: sample.replace('18', '21') });
    });

    it('preserves leading whitespace and empty lines, including a nested interpolation', () => {
        const value = 'alpha\n  beta\n\nend\n';
        const script = 'const original = `' + value + '`;\nconst revised = `before\n${`nested\nvalue`}\nafter`;';
        expect(setup(script, production)).toEqual({ original: value, revised: 'before\nnested\nvalue\nafter' });
    });

    it('does not split a semicolon in a nested template into a new statement', () => {
        const script = 'const original = `a\n${`one; two`}`; const revised = original;';
        expect(setup(script, production)).toEqual({ original: 'a\none; two', revised: 'a\none; two' });
    });

    it('does not lift imports, parse runes or expose declarations inside comments and examples', () => {
        const sample = "one\nimport { run } from 'example';\n@prop enabled: boolean;\nlet cost = $signal(2);\ntwo";
        const script = '/*\nconst hidden = {\n*/\nconst original = `' + sample + '`;\nconst revised = original;';
        expect(setup(script, production)).toEqual({ original: sample, revised: sample });
    });
});
