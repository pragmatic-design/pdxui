// A named @loader on a page with several patterns reads the result of the one that matched.
//
// `@page '/sp', '/sp/:slug'` registers two routes, and the router keeps a loader's result under the
// pattern the path matched. The compiler gave the source the first pattern only, `loaderSource('/sp')`:
// on `/sp/b` the result was under `/sp/:slug`, and the page read nothing — pdxui.com's docs page, at
// every `/docs/:slug`, rendered an empty body and an empty table of contents.
//
// Same bridge as `outlet-named-loader.test.ts`: the compiler by relative path.
import { describe, it, expect, beforeAll } from 'vitest';
import * as core from '@pdxui/core';
import * as routerExports from '../src/index';
import { compile } from '../../compiler/src/plugin';

const source = `<template>
  <p data-test="sp-slug">{{ page.data()?.slug }}</p>
</template>
<script>
@page '/sp', '/sp/:slug';
@tag 'app-several-patterns';
@loader page: loadPage;

async function loadPage({ params }) {
  return { slug: params.slug ?? 'none' };
}
</script>`;

const routes: Record<string, unknown>[] = [];
(globalThis as Record<string, unknown>).__pdx_routes = routes;

const { code, warnings } = compile(source, 'pages/several-patterns.pdx', [], undefined, {});

const imported = /^import \{([^}]*)\} from '@pdxui\/core';$/m.exec(code);
const fromRouter = /^import \{([^}]*)\} from '@pdxui\/router';$/m.exec(code)?.[1] ?? '';
const body = code.split('\n').filter((l) => !/^\s*import\s/.test(l)).join('\n');
new Function('core', 'router', `const {${imported![1]}} = core;\nconst {${fromRouter}} = router;\n${body}`)(core, routerExports);

import { navigate } from '../src/runtime';
import '../src/outlet';

const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 5; i++) await tick(); };
const text = (test: string) => document.querySelector(`[data-test="${test}"]`)?.textContent?.trim();

beforeAll(async () => {
    history.replaceState(null, '', '/');
    document.body.appendChild(document.createElement('pdx-router-outlet'));
    await tick();
});

describe('a named @loader on a page with several patterns', () => {
    it('compiles clean', () => {
        expect(warnings.filter((w) => w.severity !== 'info').map((w) => `${w.code}: ${w.message}`)).toEqual([]);
    });

    it('reads the result of the pattern the path matched, for each of them', async () => {
        navigate('/sp/b');
        await settle();
        expect(text('sp-slug')).toBe('b');
        navigate('/sp');
        await settle();
        expect(text('sp-slug')).toBe('none');
        navigate('/sp/c');
        await settle();
        expect(text('sp-slug')).toBe('c');
    });
});
