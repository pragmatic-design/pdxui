// A build whose chunks construct a number or a date formatter ships a worker that loads the browser's
// formatting data, and its entry starts it (intl-warm-plugin.ts): the first formatter of a page costs
// 8 ms on a desktop and 42 with the processor four times slower, and was met inside a render.

import { describe, it, expect } from 'vitest';
import { INTL_IDLE, INTL_WORKER, intlWarm, intlWarmPlugin, relativeTo, withIntlWarm } from '../src/intl-warm-plugin';

type Bundle = Record<string, { type: 'chunk' | 'asset'; fileName?: string; code?: string; source?: string; isEntry?: boolean }>;

/** Run the plugin's last hook over `bundle`, as a build of `format` would; what it emits joins the bundle. */
function generate(bundle: Bundle, build: { lib?: unknown; ssr?: unknown } = {}, format = 'es', sourcemap: boolean | 'inline' | 'hidden' = false): Bundle {
    for (const [name, file] of Object.entries(bundle)) file.fileName ??= name;
    const plugin = intlWarmPlugin();
    (plugin.configResolved as (config: { build: typeof build }) => void)({ build });
    const context = {
        emitFile(file: { name?: string; fileName?: string; source: string }): string {
            // As Rollup names an asset: as it is told to, or under the assets folder with a hash of its text.
            const fileName = file.fileName ?? `assets/${file.name!.replace(/\.js$/, '')}-HASH.js`;
            bundle[fileName] = { type: 'asset', fileName, source: file.source };
            return fileName;
        },
        getFileName: (ref: string) => ref,
    };
    const hook = plugin.generateBundle as { handler: (this: typeof context, options: { format: string; sourcemap: boolean | string }, bundle: Bundle) => void };
    hook.handler.call(context, { format, sourcemap }, bundle);
    return bundle;
}

describe('the formatting data loaded from the entry', () => {
    it('an app with a chunk that constructs a formatter ships the worker, and its entry starts it', () => {
        const bundle = generate({
            'assets/index.js': { type: 'chunk', isEntry: true, code: 'import("./page.js");\n' },
            'assets/page.js': { type: 'chunk', isEntry: false, code: 'export const f=new Intl.DateTimeFormat("it");\n' },
            'assets/style.css': { type: 'asset', source: '.a{color:red}' },
        });
        expect(bundle['assets/intl-warm-HASH.js'].source).toBe(INTL_WORKER);
        expect(bundle['assets/index.js'].code).toBe(`import("./page.js");\n${intlWarm('./intl-warm-HASH.js')}\n`);
        expect(bundle['assets/page.js'].code).toBe('export const f=new Intl.DateTimeFormat("it");\n');
        expect(bundle['assets/style.css'].source).toBe('.a{color:red}');
    });

    it('an app that constructs no formatter gets neither the file nor the line', () => {
        const bundle = generate({
            'index.js': { type: 'chunk', isEntry: true, code: 'import("./page.js");\n' },
            // Another member of Intl is not the cost this is for: it loads no formatting data.
            'page.js': { type: 'chunk', isEntry: false, code: 'export const p=new Intl.PluralRules("it");\n' },
        });
        expect(bundle['index.js'].code).toBe('import("./page.js");\n');
        expect(Object.keys(bundle)).toEqual(['index.js', 'page.js']);
    });

    it('every entry of a build with several starts it, once each, from where it is', () => {
        const bundle = generate({
            'assets/a.js': { type: 'chunk', isEntry: true, code: 'new Intl.NumberFormat("en");' },
            'b.js': { type: 'chunk', isEntry: true, code: 'console.log(1);' },
        });
        generate(bundle);
        expect(bundle['assets/a.js'].code!.split(intlWarm('./intl-warm-HASH.js')).length - 1).toBe(1);
        // An entry at the root of the build names the worker in its folder.
        expect(bundle['b.js'].code!.split(intlWarm('./assets/intl-warm-HASH.js')).length - 1).toBe(1);
    });

    it('a library\'s build and a server\'s build get no line: their entries are not where an app starts', () => {
        for (const build of [{ lib: { entry: 'src/index.ts' } }, { ssr: true }]) {
            const bundle = generate({ 'index.js': { type: 'chunk', isEntry: true, code: 'new Intl.NumberFormat("en");' } }, build);
            expect(bundle['index.js'].code, JSON.stringify(build)).toBe('new Intl.NumberFormat("en");');
            expect(Object.keys(bundle)).toEqual(['index.js']);
        }
    });

    it('an entry that is not a module asks at idle, and the build ships no worker', () => {
        const bundle = generate({ 'index.js': { type: 'chunk', isEntry: true, code: 'new Intl.NumberFormat("en");' } }, {}, 'iife');
        expect(bundle['index.js'].code).toBe(`new Intl.NumberFormat("en");\n${INTL_IDLE}\n`);
        expect(Object.keys(bundle)).toEqual(['index.js']);
    });

    it('in a build with source maps the worker has one beside it, which names no source', () => {
        const entry = (): Bundle => ({ 'assets/index.js': { type: 'chunk', isEntry: true, code: 'new Intl.NumberFormat("en");' } });
        for (const sourcemap of [true, 'hidden'] as const) {
            const bundle = generate(entry(), {}, 'es', sourcemap);
            expect(JSON.parse(bundle['assets/intl-warm-HASH.js.map'].source!), String(sourcemap))
                .toEqual({ version: 3, file: 'intl-warm-HASH.js', sources: [], names: [], mappings: '' });
        }
        // Without source maps, and with them inside the scripts, there is no file to write.
        for (const sourcemap of [false, 'inline'] as const) {
            expect(Object.keys(generate(entry(), {}, 'es', sourcemap)), String(sourcemap)).toEqual(['assets/index.js', 'assets/intl-warm-HASH.js']);
        }
    });

    it('the line goes before the source map comment, which stays last', () => {
        const out = withIntlWarm('console.log(1);\n//# sourceMappingURL=index.js.map\n', INTL_IDLE);
        expect(out).toBe(`console.log(1);\n${INTL_IDLE}\n//# sourceMappingURL=index.js.map\n`);
    });

    it('the worker is named as a module beside it, above it or below it names a file', () => {
        expect(relativeTo('assets/index-a.js', 'assets/intl-warm-b.js')).toBe('./intl-warm-b.js');
        expect(relativeTo('index-a.js', 'assets/intl-warm-b.js')).toBe('./assets/intl-warm-b.js');
        expect(relativeTo('js/entries/index-a.js', 'assets/intl-warm-b.js')).toBe('../../assets/intl-warm-b.js');
        expect(relativeTo('assets/index-a.js', 'intl-warm-b.js')).toBe('../intl-warm-b.js');
    });

    /**
     * Run what a module entry runs with these globals in the place of the browser's, then `later` —
     * what the statement left for an event reads the globals when it runs — and put them back. The
     * statement reads its own address from `import.meta.url`, which only a module has: here it is
     * given one, as a function's argument.
     */
    function run(globals: Record<string, unknown>, later: () => void = () => undefined): void {
        const names = ['Worker', 'requestIdleCallback'];
        const had = names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
        for (const name of names) {
            if (name in globals) Object.defineProperty(globalThis, name, { value: globals[name], configurable: true, writable: true });
        }
        const statement = intlWarm('./intl-warm-HASH.js').replace('import.meta.url', 'here');
        try { new Function('here', statement)('https://app.example/assets/index-a.js'); later(); }
        finally {
            for (const [name, descriptor] of had) {
                if (descriptor) Object.defineProperty(globalThis, name, descriptor);
                else delete (globalThis as Record<string, unknown>)[name];
            }
        }
    }

    it('what the entry runs starts the worker from the file beside it, and nothing on the main thread', () => {
        const started: string[] = [];
        const idle: (() => void)[] = [];
        run({
            Worker: class { onerror: unknown = null; constructor(url: URL) { started.push(String(url)); } },
            requestIdleCallback: (work: () => void) => idle.push(work),
        });
        expect(started).toEqual(['https://app.example/assets/intl-warm-HASH.js']);
        expect(idle).toHaveLength(0);
    });

    it('what the worker runs is a script a worker can run', () => {
        // It throws nothing but for `close`, a worker's own, given here.
        expect(() => new Function('close', INTL_WORKER)(() => undefined)).not.toThrow();
    });

    it('a worker whose file does not arrive hands over to the idle request', () => {
        const workers: { onerror: (() => void) | null }[] = [];
        const idle: (() => void)[] = [];
        run({
            Worker: class { onerror: (() => void) | null = null; constructor() { workers.push(this); } },
            requestIdleCallback: (work: () => void) => idle.push(work),
        }, () => workers[0].onerror!());
        expect(idle).toHaveLength(1);
        expect(() => idle[0]()).not.toThrow();
    });

    it('a browser with no worker asks at idle, and one with neither does nothing', () => {
        const idle: (() => void)[] = [];
        run({ Worker: undefined, requestIdleCallback: (work: () => void) => idle.push(work) });
        expect(idle).toHaveLength(1);
        expect(() => run({ Worker: undefined, requestIdleCallback: undefined })).not.toThrow();
    });

    it('an entry that gains the line is another file: what the line is made of enters the hash of its name', () => {
        const plugin = intlWarmPlugin();
        (plugin.configResolved as (config: { build: object }) => void)({ build: {} });
        const modules: Record<string, string> = { 'a.js': 'console.log(1)' };
        const context = { getModuleIds: () => Object.keys(modules), getModuleInfo: (id: string) => ({ code: modules[id] }) };
        const hash = (isEntry: boolean): unknown => (plugin.augmentChunkHash as (this: unknown, chunk: { isEntry: boolean }) => unknown).call(context, { isEntry });
        (plugin.renderStart as (this: unknown) => void).call(context);
        expect(hash(true)).toBeUndefined();
        modules['b.js'] = 'export const f=new Intl.NumberFormat("en")';
        (plugin.renderStart as (this: unknown) => void).call(context);
        expect(hash(true)).toContain(INTL_WORKER);
        // Only the entry carries the line.
        expect(hash(false)).toBeUndefined();
    });
});
