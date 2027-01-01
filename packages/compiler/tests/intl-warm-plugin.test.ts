// A build whose chunks construct a number or a date formatter asks for one at idle from its entry
// (intl-warm-plugin.ts): the first formatter of a page costs 7 to 8 ms, and was met inside a render.

import { describe, it, expect } from 'vitest';
import { INTL_WARM, intlWarmPlugin, withIntlWarm } from '../src/intl-warm-plugin';

type Bundle = Record<string, { type: 'chunk' | 'asset'; code?: string; source?: string; isEntry?: boolean }>;

function generate(bundle: Bundle, build: { lib?: unknown; ssr?: unknown } = {}): Bundle {
    const plugin = intlWarmPlugin();
    (plugin.configResolved as (config: { build: typeof build }) => void)({ build });
    const hook = plugin.generateBundle as { handler: (options: unknown, bundle: Bundle) => void };
    hook.handler({}, bundle);
    return bundle;
}

describe('the formatting data asked for from the entry', () => {
    it('an app with a chunk that constructs a formatter asks from its entry, and nowhere else', () => {
        const bundle = generate({
            'index.js': { type: 'chunk', isEntry: true, code: 'import("./page.js");\n' },
            'page.js': { type: 'chunk', isEntry: false, code: 'export const f=new Intl.DateTimeFormat("it");\n' },
            'style.css': { type: 'asset', source: '.a{color:red}' },
        });
        expect(bundle['index.js'].code).toBe(`import("./page.js");\n${INTL_WARM}\n`);
        expect(bundle['page.js'].code).toBe('export const f=new Intl.DateTimeFormat("it");\n');
        expect(bundle['style.css'].source).toBe('.a{color:red}');
    });

    it('an app that constructs no formatter gets no line', () => {
        const bundle = generate({
            'index.js': { type: 'chunk', isEntry: true, code: 'import("./page.js");\n' },
            // Another member of Intl is not the cost this is for: it loads no formatting data.
            'page.js': { type: 'chunk', isEntry: false, code: 'export const p=new Intl.PluralRules("it");\n' },
        });
        expect(bundle['index.js'].code).toBe('import("./page.js");\n');
    });

    it('every entry of a build with several asks, once each', () => {
        const bundle = generate({
            'a.js': { type: 'chunk', isEntry: true, code: 'new Intl.NumberFormat("en");' },
            'b.js': { type: 'chunk', isEntry: true, code: 'console.log(1);' },
        });
        generate(bundle);
        for (const name of ['a.js', 'b.js']) expect(bundle[name].code!.split(INTL_WARM).length - 1, name).toBe(1);
    });

    it('a library\'s build and a server\'s build get no line: their entries are not where an app starts', () => {
        for (const build of [{ lib: { entry: 'src/index.ts' } }, { ssr: true }]) {
            const bundle = generate({ 'index.js': { type: 'chunk', isEntry: true, code: 'new Intl.NumberFormat("en");' } }, build);
            expect(bundle['index.js'].code, JSON.stringify(build)).toBe('new Intl.NumberFormat("en");');
        }
    });

    it('the line goes before the source map comment, which stays last', () => {
        const out = withIntlWarm('console.log(1);\n//# sourceMappingURL=index.js.map\n');
        expect(out).toBe(`console.log(1);\n${INTL_WARM}\n//# sourceMappingURL=index.js.map\n`);
    });

    it('what the entry runs is a statement a browser without idle callbacks skips', () => {
        const had = (globalThis as { requestIdleCallback?: unknown }).requestIdleCallback;
        delete (globalThis as { requestIdleCallback?: unknown }).requestIdleCallback;
        expect(() => new Function(INTL_WARM)()).not.toThrow();
        const asked: (() => void)[] = [];
        (globalThis as { requestIdleCallback?: unknown }).requestIdleCallback = (callback: () => void) => asked.push(callback);
        new Function(INTL_WARM)();
        expect(asked.length).toBe(1);
        expect(() => asked[0]()).not.toThrow();
        if (had === undefined) delete (globalThis as { requestIdleCallback?: unknown }).requestIdleCallback;
        else (globalThis as { requestIdleCallback?: unknown }).requestIdleCallback = had;
    });
});
