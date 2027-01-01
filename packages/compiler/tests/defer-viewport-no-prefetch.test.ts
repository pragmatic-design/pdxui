// A block that renders on `viewport` has its code prefetched at idle by core when the author wrote
// no prefetch. The docs name the way to ask for none: `; prefetch when (false)`. It has to compile to
// a prefetch of the author's, which is what tells core not to add its own.

import { it, expect } from 'vitest';
import { compile } from '../src/plugin';

const page = (trigger: string) => `<template>@defer (${trigger}) { <app-chart></app-chart> } @placeholder { <p>…</p> }</template><script></script>`;
const options = { production: true, logWarnings: false, importPathOf: () => './chart.pdx' };

it('`viewport; prefetch when (false)` is a prefetch the author wrote', () => {
    const { code, warnings } = compile(page('viewport; prefetch when (false)'), 'page.pdx', undefined, undefined, options);
    expect(warnings.filter((w) => w.severity === 'error')).toEqual([]);
    expect(code).toMatch(/prefetchWhen:\s*\(\)\s*=>\s*\(?false\)?/);
    expect(code).toContain("trigger:'viewport'");
});

it('`viewport` alone leaves the prefetch to core', () => {
    const { code } = compile(page('viewport'), 'page.pdx', undefined, undefined, options);
    expect(code).toContain("trigger:'viewport'");
    expect(code).not.toMatch(/prefetch/);
});
