// The inline path clones a block's static DOM instead of building it node by node (#109).
//
// Each block — the component's root, an @if branch, an @for row, a @switch case … — builds its static
// DOM ONCE, in a module-level builder called on first use (importing the module stays DOM-free, #93),
// and every render clones it. The dynamic nodes are reached by a walk computed at compile time and
// emitted as a function of its own, from the block's root to its dynamic nodes: the render calls it on
// the clone, and a future adoption of server markup can call it on nodes it did not create. That the
// walk binds the same nodes on markup it did not clone is measured with a DOM, in core's
// `inline-walk.test.ts`; this file reads the module.
//
// The builders run in a <template> document. Foreign elements use importNode for
// upgrade before binding. Native row elements can be cloned without their fragment.
// Core's static-block.test.ts covers the copies themselves.

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';
import { builds } from './static-markup-of';

const ROW = `<template>
  <table><tbody>
    @for (rows as r; track r.id) {
      <tr><td class="col-md-1">{{ r.id }}</td><td class="col-md-4"><a @click="pick(r.id)">{{ r.label }}</a></td><td class="col-md-1"><span class="glyphicon" aria-hidden="true"></span></td></tr>
    }
  </tbody></table>
</template>
<script>
let rows = $signal([]);
function pick(id) {}
</script>
`;

const render = (code: string) => code.slice(code.indexOf('render:'));
const hoisted = (code: string) => {
    const start = code.indexOf("__view('app-rows'");
    expect(start).toBeGreaterThan(0);
    return code.slice(0, start);
};

describe('a block clones its static DOM', () => {
    it.each([false, true])('clones a proven row element and reads its bindings directly (production %s)', production => {
        const { code } = compile(ROW, 'rows.pdx', [], undefined, { production });
        expect(code).toContain('=__rowBlock(');
        const row = render(code).split('eachStatic(')[1];
        expect(row).toContain('__frag.firstChild');
        expect(row).not.toContain('__walk');
        expect(row).not.toContain('const [');
    });

    it.each([
        '<b>{{ r.id }}</b><i>{{ r.label }}</i>',
        '<foreign-item :value="r"></foreign-item>',
        '<li><slot></slot></li>',
        '<li attach:preview="r">{{ r.label }}</li>',
        '<li :ref="node">{{ r.label }}</li>',
        '<li><pdx-button>{{ r.label }}</pdx-button></li>',
        '<li>@if (r.id) { {{ r.label }} }</li>',
    ])('keeps fragment semantics for %s', body => {
        const { code } = compile(ROW.replace(/<tr>.*<\/tr>/, body), 'rows.pdx', [], undefined, { production: true });
        expect(code).toContain('each');
        expect(code).not.toContain('__rowBlock');
    });

    it('keeps new traversal locals out of the scope of a matching source name', () => {
        const source = ROW.replace(/\br\b/g, '__el3');
        const { code } = compile(source, 'rows.pdx', [], undefined, { production: true });
        expect(code).toContain('eachStatic(');
        expect(code).not.toContain('__rowBlock');
    });

    it.each(['{ a as __rowBlock }', '__rowBlock', '* as __rowBlock'])('preserves a user import of %s', binding => {
        const source = ROW.replace('<script>', "<script>\nimport " + binding + " from './other';");
        const { code } = compile(source, 'rows.pdx', [], undefined, { production: true, minify: true });
        expect(code).toContain(binding);
        expect(code).not.toContain('=__rowBlock(');
    });

    it('inlines the only target of a compact block without a traversal array', () => {
        const source = '<template><i></i><div><b>{{ n }}</b></div></template><script>let n = $signal(1);</script>';
        const { code } = compile(source, 'one.pdx', [], undefined, { production: true, minify: true });
        expect(code).toContain('__frag.firstChild.nextSibling.firstChild.firstChild');
        expect(code).not.toContain('__walk');
    });

    it('reuses bound ancestors and siblings in compact conditional blocks', () => {
        const source = '<template>@if (n) { <p :title="n">{{ n }}</p><b>{{ n }}</b> }</template><script>let n = $signal(1);</script>';
        const { code } = compile(source, 'short.pdx', [], undefined, { production: true, minify: true });
        expect(code).not.toContain('__walk');
        expect(code.match(/\.firstChild/g)).toHaveLength(3);
        expect(code.match(/\.nextSibling/g)).toHaveLength(1);
    });

    it('does not repeat a shared path through an unbound ancestor', () => {
        const source = '<template><p><i>{{ n }}</i></p><b>{{ n }}</b></template><script>let n = $signal(1);</script>';
        const { code } = compile(source, 'split.pdx', [], undefined, { production: true, minify: true });
        expect(code.match(/\.firstChild/g)).toHaveLength(4);
        expect(code.match(/\.nextSibling/g)).toHaveLength(1);
    });

    it('uses the range walk when the row can adopt server markup', () => {
        const { code } = compile(ROW, 'rows.pdx', [], undefined, { production: true, hydrate: true });
        expect(code).toContain('hydrationRange');
        expect(code).not.toContain('__rowBlock');
    });

    it('a row\'s static markup is built once, outside the render, and cloned in it', () => {
        const { code } = compile(ROW, 'rows.pdx', [], undefined, { production: true });
        // The render creates no static element: every <td>, the <span> and their classes are cloned.
        expect(render(code), 'the render still builds static elements one by one').not.toMatch(/createElement\('(td|span|tr)'\)/);
        expect(render(code)).not.toContain('"col-md-1"');
        expect(render(code)).toMatch(/const __frag=__blk\d+\(\);/);
        // The builder lives at module level, handed to core's staticBlock, and holds the static markup:
        // as HTML, since a row is table content the parser keeps (#435), or as DOM calls.
        expect(hoisted(code)).toMatch(/const __blk\d+=staticBlock\(/);
        expect(builds(hoisted(code), 'td')).toBe(true);
        expect(hoisted(code)).toContain('col-md-1');
    });

    it('a dynamic block is put in place of a marker the static markup holds', () => {
        const { code } = compile(ROW, 'rows.pdx', [], undefined, { production: true });
        // The @for is not appended after the markup is built: it replaces its marker, in place.
        expect(render(code)).toMatch(/__m\d+\.replaceWith\(__cf\d+\);/);
        expect(render(code)).not.toContain('.appendChild(');
    });

    it('importing the module builds no DOM: the builder runs on first use', () => {
        const { code } = compile(ROW, 'rows.pdx', [], undefined, { production: true });
        // Every module-level statement is a declaration; no builder is called outside a function.
        const top = hoisted(code).split('\n').filter((l) => l.trim() && !l.startsWith('import '));
        // staticBlock only wraps the builder; core runs it on the first render, not at import.
        for (const line of top) expect(line, `a module-level statement that is not a declaration: ${line}`).toMatch(/^const __(blk\d+=(?:staticBlock|__rowBlock)\(|walk\d+=)/);
    });

    it('a block\'s walk is a function of its own, from the root node to its dynamic nodes', () => {
        const { code } = compile(ROW, 'rows.pdx', [], undefined, { production: true });
        expect(hoisted(code)).toMatch(/const __walk\d+=\(r\)=>\{/);
        expect(render(code)).toMatch(/=__walk\d+\(__frag\);/);
    });
});

