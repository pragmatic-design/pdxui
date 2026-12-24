// The generator, not the symptom.
//
// Adding the three missing `exports` entries by hand fixes today and nothing else: the next
// component added to src/ would be discovered by gen-manifest.mjs and ignored by gen-exports.mjs
// exactly the same way, because the second only ever REWROTE entries that were already there. So
// gen-exports.mjs now reads the manifest and adds what it does not find, and this pins that.
//
// `computeExports` is pure for this reason — the script's file I/O is behind a `main()` that only
// runs when the file is executed, so importing it here cannot rewrite package.json.

import { describe, it, expect } from 'vitest';
// @ts-expect-error — plain .mjs build script, no type declarations by design
import { computeExports } from '../../scripts/gen-exports.mjs';

const mod = (path: string, tagName: string) => ({ path, declarations: [{ tagName }] });

describe('gen-exports adds what the manifest has and the exports map does not', () => {
    it('keeps form declarations and both registrations stable across regeneration', () => {
        const manifest = [mod('src/auto-form/pdx-auto-form.pdx', 'pdx-auto-form')];
        const first = computeExports({}, manifest).exports;
        const second = computeExports(first, manifest);
        expect(second.collisions).toEqual([]);
        expect(second.exports).toEqual(first);
        expect(first['./auto-form'].development).toBe('./src/auto-form/full.ts');
        expect(first['./auto-form'].types).toBe('./dist/auto-form/pdx-auto-form.d.ts');
        expect(first['./auto-form/basic'].import).toBe('./dist/auto-form/pdx-auto-form.js');
    });

    it('adds an entry for a component no export points at', () => {
        const { exports, added } = computeExports(
            { './button': { development: './src/button/pdx-button.ts' } },
            [mod('src/button/pdx-button.ts', 'pdx-button'), mod('src/page-header/pdx-page-header.ts', 'pdx-page-header')],
        );
        expect(added).toEqual(['./page-header ← src/page-header/pdx-page-header.ts']);
        expect(exports['./page-header']).toEqual({
            development: './src/page-header/pdx-page-header.ts',
            types: './dist/page-header/pdx-page-header.d.ts',
            import: './dist/page-header/pdx-page-header.js',
        });
    });

    it('leaves a component alone when an export already reaches it under another name', () => {
        // ./sparkline ← src/chart/pdx-sparkline.ts: the subpath is not the directory, so coverage is
        // decided by the target file, not the name.
        const { added } = computeExports(
            { './sparkline': { development: './src/chart/pdx-sparkline.ts' } },
            [mod('src/chart/pdx-sparkline.ts', 'pdx-sparkline')],
        );
        expect(added).toEqual([]);
    });

    it('reports a collision instead of clobbering an existing subpath', () => {
        // Silently overwriting would leave the displaced component unresolvable — the same class of
        // failure, moved rather than fixed.
        const { added, collisions } = computeExports(
            { './card': { development: './src/card/pdx-card.ts' } },
            [mod('src/other/pdx-card.ts', 'pdx-card')],
        );
        expect(added).toEqual([]);
        expect(collisions).toHaveLength(1);
        expect(collisions[0]).toContain('./card');
    });

    it('still rewrites src targets to their dist mirror', () => {
        const { exports } = computeExports(
            { './button': { development: './src/button/pdx-button.ts' } },
            [],
        );
        expect(exports['./button']).toEqual({
            development: './src/button/pdx-button.ts',
            types: './dist/button/pdx-button.d.ts',
            import: './dist/button/pdx-button.js',
        });
    });

    it('drops an entry whose source file is gone, and says so (#286)', () => {
        // A removed component's folder leaves an export that resolves to nothing: an import of it
        // fails in a consumer's build, not here.
        const exists = (p: string) => p !== './src/pin-input/pdx-pin-input.ts';
        const { exports, removed } = computeExports(
            {
                './otp-input': { development: './src/otp-input/pdx-otp-input.ts' },
                './pin-input': { development: './src/pin-input/pdx-pin-input.ts' },
                './manifest': './custom-elements.json',
            },
            [mod('src/otp-input/pdx-otp-input.ts', 'pdx-otp-input')],
            exists,
        );
        expect(Object.keys(exports)).toEqual(['./otp-input', './manifest', './icons/*', './locales', './locales/*', './package.json']);
        expect(removed).toEqual(['./pin-input ← ./src/pin-input/pdx-pin-input.ts']);
    });

    it('keeps the subpath of a component moved from .ts to .pdx (#1210)', () => {
        // `./icon/pdx-icon` is not the tag's name: dropped with the .ts and added again from the tag,
        // it became `./icon`, and `@pdxui/ui/icon/pdx-icon` — what the compiler emits for every icon
        // a template names — resolved to nothing.
        const exists = (p: string) => p !== './src/icon/pdx-icon.ts';
        const { exports, added, removed } = computeExports(
            { './icon/pdx-icon': { development: './src/icon/pdx-icon.ts' } },
            [mod('src/icon/pdx-icon.pdx', 'pdx-icon')],
            exists,
        );
        expect(removed).toEqual([]);
        expect(added).toEqual([]);
        expect(exports['./icon/pdx-icon']).toEqual({
            development: './src/icon/pdx-icon.pdx',
            types: './dist/icon/pdx-icon.d.ts',
            import: './dist/icon/pdx-icon.js',
        });
        expect(exports['./icon']).toBeUndefined();
    });

    it('keeps ./package.json last so the manifest stays resolvable', () => {
        const { exports } = computeExports({ './package.json': './package.json', './a': './dist/a.js' }, []);
        expect(Object.keys(exports).at(-1)).toBe('./package.json');
    });

    // A component written in .pdx (#1004): the workspace imports its source, which `pdx()` compiles;
    // a consumer imports the compiled module and its declaration, which the library build writes.
    it('adds an entry for a .pdx component: its source in development, its compiled module in dist', () => {
        const { exports, added } = computeExports({}, [mod('src/probe/pdx-probe.pdx', 'pdx-probe')]);
        expect(added).toEqual(['./probe ← src/probe/pdx-probe.pdx']);
        expect(exports['./probe']).toEqual({
            development: './src/probe/pdx-probe.pdx',
            types: './dist/probe/pdx-probe.d.ts',
            import: './dist/probe/pdx-probe.js',
        });
    });

    it('rewrites a .pdx entry it already has, and sees that it covers its component', () => {
        const { exports, added } = computeExports(
            { './probe': { development: './src/probe/pdx-probe.pdx' } },
            [mod('src/probe/pdx-probe.pdx', 'pdx-probe')],
        );
        expect(added).toEqual([]);
        expect(exports['./probe']).toEqual({
            development: './src/probe/pdx-probe.pdx',
            types: './dist/probe/pdx-probe.d.ts',
            import: './dist/probe/pdx-probe.js',
        });
    });

    it('drops a .pdx entry whose source is gone', () => {
        const { exports, removed } = computeExports(
            { './probe': { development: './src/probe/pdx-probe.pdx' } }, [], () => false,
        );
        expect(exports['./probe']).toBeUndefined();
        expect(removed).toEqual(['./probe ← ./src/probe/pdx-probe.pdx']);
    });

    it('exports the icon modules as one pattern, @pdxui/ui/icons/<name> (#47)', () => {
        const { exports } = computeExports({}, []);
        expect(exports['./icons/*']).toEqual({
            development: './src/icon/pragmatic/*.ts',
            types: './dist/icon/pragmatic/*.d.ts',
            import: './dist/icon/pragmatic/*.js',
        });
    });

    // The library's languages (#1684): `@pdxui/ui/locales` loads them, `@pdxui/ui/locales/<tag>` is one.
    it('exports the languages\' loader and each language, @pdxui/ui/locales/<tag>', () => {
        const { exports } = computeExports({}, []);
        expect(exports['./locales']).toEqual({
            development: './src/locales/index.ts',
            types: './dist/locales/index.d.ts',
            import: './dist/locales/index.js',
        });
        expect(exports['./locales/*']).toEqual({
            development: './src/locales/*.ts',
            types: './dist/locales/*.d.ts',
            import: './dist/locales/*.js',
        });
    });
});
