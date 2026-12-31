// Import the PURE compile functions directly from source — the package index also
// re-exports the Vite plugin (fs/path), which can't be bundled for the browser.
import { parseSFC } from '../../../compiler/src/parser/sfc';
import { parseTemplate } from '../../../compiler/src/parser/template';
import { compileSFC } from '../../../compiler/src/compiler/codegen';

export { default as modules } from 'virtual:pdx-sample-imports';

export function generate(src: string, filename: string): string {
    const descriptor = parseSFC(src);
    const ast = descriptor.template ? parseTemplate(descriptor.template.content, 1) : [];
    return compileSFC(descriptor, ast, filename);
}
