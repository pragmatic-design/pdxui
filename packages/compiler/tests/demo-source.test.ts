// A demo section's Source is generated from the section's own file (#1604): what a reader copies is the
// code that runs above it, and no hand-written copy is kept in step with it.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { companionFiles, outerSections, sectionSource, withSource, demoSourcePlugin } from '../demo/showcase-new/demo-source.mjs';

it('includes sibling stores, resolves a component without a store and skips missing modules', () => {
    const id = fileURLToPath(new URL('../demo/showcase-new/pages/sections/comp-file-preview/demo-comp-file-preview-documents.pdx', import.meta.url));
    expect(companionFiles(readFileSync(id, 'utf8'), id).get('../comp-pdf-viewer/sample-pdf.pdx.ts')?.content).toContain('samplePdf');
    const files = companionFiles("<script>\nimport Doc from './demo-comp-file-preview-documents.pdx';\nimport { missing } from './missing.pdx';\n</script>\n<template>\n<section/>\n</template>", id);
    expect(files.has('demo-comp-file-preview-documents.pdx')).toBe(true);
    expect(files.has('../comp-pdf-viewer/sample-pdf.pdx.ts')).toBe(true);
    expect(files.has('missing.pdx.ts')).toBe(false);
});

it('counts outer sections, ignores comments and leaves a nested view to its parent', () => {
    expect(outerSections('<!-- <section> --><section><section></section></section><section></section>')).toHaveLength(2);
    const transform = demoSourcePlugin().transform as (code: string, id: string) => unknown;
    expect(transform('<template>\n<p>Child</p>\n</template>', '/app/pages/sections/comp-button/demo-child.pdx')).toBeNull();
    const toast = "<template>\n<section><button>Go</button></section>\n</template>\n<script>\nimport { toast } from '@pdxui/ui/toast';\n</script>";
    expect(sectionSource(toast)).toContain('<pdx-toast ');
    expect(sectionSource(toast.replace('</section>', '<pdx-toast /></section>')).match(/<pdx-toast/g)).toHaveLength(1);
});

const SECTION = `<template>
  <section>
    <h2 class="pdx-txt-heading section-heading">Variants</h2>
    <p class="pdx-txt-small pdx-ink-muted">What the variants are for.</p>

    <div class="row">
      <pdx-button variant="primary" @click="log">{{ label }}</pdx-button>
    </div>
  </section>
</template>

<script>
import { useConsole } from './state.pdx';

const label = $signal('Save');
const out = useConsole();
function log(e) { out.log(e); }
</script>

<style scoped>
  .row { display: flex; }
</style>
`;

/** The text of the generated block's <code>, decoded as the browser reads it. */
function codeOf(file: string): string {
    const code = /<details class="source-block">[\s\S]*?<code>([\s\S]*?)<\/code>/.exec(file)?.[1] ?? '';
    return code.replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

describe('a section\'s Source', () => {
    it('includes the shared toast host once when a section is copied in isolation', () => {
        const action = readFileSync(new URL('../demo/showcase-new/pages/sections/comp-toast/demo-comp-toast-action.pdx', import.meta.url), 'utf8');
        for (const input of [action, action.replace('</section>', '<pdx-toast></pdx-toast></section>')]) {
            expect(sectionSource(input).match(/<pdx-toast\b/g)).toHaveLength(1);
        }
    });

    it('is the markup, the script and the style, without the heading or its description', () => {
        const source = sectionSource(SECTION);
        expect(source).toContain('<pdx-button variant="primary" @click="log">{{ label }}</pdx-button>');
        expect(source).toContain("import { useConsole } from './state.pdx';");
        expect(source).toContain('.row { display: flex; }');
        expect(source).not.toContain('Variants');
        expect(source).not.toContain('What the variants are for');
        expect(source).not.toContain('<section');
    });

    it('is a file that compiles: the markup in a <template>, then the script, then the style', () => {
        const source = sectionSource(SECTION);
        expect(source.indexOf('<template>')).toBe(0);
        expect(source.indexOf('</template>')).toBeLessThan(source.indexOf('<script>'));
        expect(source.indexOf('</script>')).toBeLessThan(source.indexOf('<style scoped>'));
        // Indented to its shallowest line: the markup sits one level inside <template>.
        expect(source).toContain('\n  <div class="row">\n    <pdx-button');
    });

    it('is the markup alone for a section with no script and no style', () => {
        const markupOnly = '<template>\n  <section>\n    <h2>Basic</h2>\n    <pdx-badge>New</pdx-badge>\n  </section>\n</template>\n';
        expect(sectionSource(markupOnly)).toBe('<pdx-badge>New</pdx-badge>');
    });

    it('leaves out a hand-written source block the section still has', () => {
        const withBlock = SECTION.replace('  </section>', '    <details class="source-block"><summary>Source</summary><pre><code>old copy</code></pre></details>\n  </section>');
        expect(sectionSource(withBlock)).not.toContain('old copy');
    });

    it('leaves out a hand-written block wrapped in @raw, with its braces', () => {
        const raw = SECTION.replace('  </section>', '    @raw {<details class="source-block"><summary>Source</summary><pre><code>old copy</code></pre></details>}\n  </section>');
        const source = sectionSource(raw);
        expect(source).not.toContain('old copy');
        expect(source).not.toContain('@raw');
        expect(withSource(raw)).not.toContain('@raw');
    });

    it('keeps a source block that shows the demo\'s output, not its code', () => {
        const output = SECTION.replace('  </section>', '    <details class="source-block" open><summary>tokens.json</summary><pre><code>{{ label }}</code></pre></details>\n  </section>');
        expect(sectionSource(output)).toContain('<summary>tokens.json</summary>');
        expect(withSource(output)).toContain('<summary>tokens.json</summary>');
        expect(withSource(output).match(/<details class="source-block"/g)?.length).toBe(2);
    });

    it('keeps a section whose template is two sections whole', () => {
        const two = '<template>\n  <section><h3>One</h3><p>a</p></section>\n  <section><h3>Two</h3></section>\n</template>\n';
        expect(sectionSource(two)).toBe('<section><h3>One</h3><p>a</p></section>\n<section><h3>Two</h3></section>');
    });
});

describe('the section the build compiles', () => {
    it('carries one source block, at the end of its section, holding the Source escaped', () => {
        const file = withSource(SECTION);
        expect(file.match(/<details class="source-block"/g)?.length).toBe(1);
        expect(file.indexOf('class="source-block"')).toBeLessThan(file.lastIndexOf('</section>'));
        expect(codeOf(file)).toBe(sectionSource(SECTION));
        // Nothing in the code reads as template syntax: no interpolation, no directive, no tag.
        const code = /<code>([\s\S]*?)<\/code>/.exec(file)?.[1] ?? '';
        expect(code).not.toMatch(/[{}@<>$]/);
    });

    it('replaces a hand-written block instead of adding a second one', () => {
        const withBlock = SECTION.replace('  </section>', '    <details class="source-block"><summary>Source</summary><pre><code>old copy</code></pre></details>\n  </section>');
        const file = withSource(withBlock);
        expect(file.match(/<details class="source-block"/g)?.length).toBe(1);
        expect(file).not.toContain('old copy');
    });

    it('bundles a nested example component once with its parent and leaves its live preview alone', () => {
        const dir = new URL('../demo/showcase-new/pages/sections/infra-container/', import.meta.url);
        const parent = fileURLToPath(new URL('demo-infra-container-container-size.pdx', dir));
        const child = fileURLToPath(new URL('demo-infra-container-invoice.pdx', dir));
        const transform = demoSourcePlugin().transform as (code: string, id: string) => { code: string } | null;
        const watched: string[] = [];
        const output = transform.call({ addWatchFile: (file: string) => watched.push(file) }, readFileSync(parent, 'utf8'), parent);
        expect(output?.code.match(/data-file="demo-infra-container-invoice.pdx"/g)).toHaveLength(1);
        expect(watched).toContain(child);
        expect(transform(readFileSync(child, 'utf8'), child)).toBeNull();
    });

    it('includes the worker read as text and started by URL under its actual file name', () => {
        const path = fileURLToPath(new URL('../demo/showcase-new/pages/sections/comp-code-editor/demo-comp-code-editor-checks.pdx', import.meta.url));
        const transform = demoSourcePlugin().transform as (code: string, id: string) => { code: string };
        const watched: string[] = [];
        const output = transform.call({ addWatchFile: (file: string) => watched.push(file) }, readFileSync(path, 'utf8'), path).code;
        expect(output.match(/data-file="production.worker.ts"/g)).toHaveLength(1);
        expect(output).toContain('self.onmessage =');
        expect(watched.filter(file => file.endsWith('production.worker.ts'))).toHaveLength(1);
    });

    it('offers the local module a reader needs when copying a demo into an empty project', () => {
        const path = fileURLToPath(new URL('../demo/showcase-new/pages/sections/comp-chip/demo-comp-chip-selectable.pdx', import.meta.url));
        const transform = demoSourcePlugin().transform as (code: string, id: string) => { code: string };
        const watched: string[] = [];
        const output = transform.call({ addWatchFile: (file: string) => watched.push(file) }, readFileSync(path, 'utf8'), path).code;
        expect(codeOf(output)).toContain("from './state.pdx'");
        expect(output).toContain('data-file="state.pdx.ts"');
        expect(output).toContain('&#64;store chipConsole');
        expect(watched.some(file => file.endsWith('state.pdx.ts'))).toBe(true);
    });

    it('is what the plugin serves for a section, and only for a section', () => {
        const plugin = demoSourcePlugin();
        const transform = plugin.transform as (code: string, id: string) => { code: string } | null;
        expect(transform(SECTION, '/app/pages/sections/comp-button/demo-comp-button-variants.pdx')?.code).toBe(withSource(SECTION));
        expect(transform(SECTION, '/app/pages/comp-button.pdx')).toBeNull();
        expect(transform(SECTION, '/app/src/components/demo-thing.pdx')).toBeNull();
    });
});

it('keeps an inner labelled section inside its example and the source inside the outer section', () => {
    const nested = SECTION.replace('<div class="row">', '<section aria-label="Errors"><div class="row">')
        .replace('</div>', '</div></section>');
    const generated = withSource(nested);
    expect(codeOf(generated)).toContain('<section aria-label="Errors">');
    expect(codeOf(generated)).not.toContain('Variants');
    expect(generated.lastIndexOf('</details>')).toBeLessThan(generated.lastIndexOf('</section>'));
});
