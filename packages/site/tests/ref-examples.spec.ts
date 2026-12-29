import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import type { CemDecl } from '../src/lib/manifest';
import { refExample } from '../src/lib/ref-example';
import { test, expect } from './fixture';

test('every UI reference example typechecks against the shipped entry and element type', () => {
    const source = new URL('../../ui/custom-elements.json', import.meta.url);
    const manifest: { modules: { declarations: Omit<CemDecl, 'package'>[] }[] } =
        JSON.parse(readFileSync(source, 'utf8'));
    const files = new Map<string, string>();
    for (const { declarations } of manifest.modules) {
        for (const declaration of declarations) {
            const example = refExample({ ...declaration, package: '@pdxui/ui' });
            expect(example, declaration.tagName).not.toMatch(/control\?\.(?:uploadAll|removeStop|confirm|save|markAllRead|print|clear|undo|dismiss)\(/);
            const [markup, script] = example.split('\n\n', 2);
            expect(markup).toContain('<' + declaration.tagName + ' :ref="control"');
            expect(script).toContain('import type {}');
            const path = fileURLToPath(new URL('./' + declaration.tagName + '.example.ts', import.meta.url));
            files.set(path.replaceAll('\\', '/'), 'declare function $signal<T>(value: T): T;\n'
                + example.slice(markup.length + 2));
        }
    }
    expect(files.size).toBeGreaterThan(0);
    const options: ts.CompilerOptions = {
        strict: true, noEmit: true, skipLibCheck: true, types: [],
        target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
    };
    const host = ts.createCompilerHost(options);
    const read = host.readFile;
    host.readFile = file => files.get(file.replaceAll('\\', '/')) ?? read(file);
    const program = ts.createProgram([...files.keys()], options, host);
    const errors = ts.getPreEmitDiagnostics(program);
    expect(ts.formatDiagnostics(errors, host)).toBe('');
});
