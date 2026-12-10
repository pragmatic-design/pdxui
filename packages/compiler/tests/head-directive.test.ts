// Tests for @title/@meta runes — head management compilation.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compile } from '../src/plugin';

function compileHead(source: string) {
    return compile(source, 'page.pdx');
}

describe('@title — script analyzer + codegen', () => {
    it('parses static @title with single quotes', () => {
        const { code } = compileHead(`
<template><div>Page</div></template>
<script>
@title 'My Page';
</script>
        `);
        expect(code).toContain('useHead({ title: "My Page" })');
    });

    it('parses static @title with double quotes', () => {
        const { code } = compileHead(`
<template><div>Page</div></template>
<script>
@title "Products";
</script>
        `);
        expect(code).toContain('useHead({ title: "Products" })');
    });

    it('parses dynamic @title as expression', () => {
        const { code } = compileHead(`
<template><div>Page</div></template>
<script>
@page '/products';
let name = $signal('Widget');
@title name;
</script>
        `);
        // A dynamic title is core's useTitle, which follows the expression — and, on the server,
        // records the title a static page is written with (#160). Not useHead, and no document here.
        expect(code).toContain('useTitle(() => ');
        expect(code).not.toContain('document.title =');
        expect(code).not.toContain("useHead({ title:");
    });

    it('the language reference names the call a reactive @title compiles to (#1752)', () => {
        const routing = readFileSync(join(__dirname, '../../../docs/language/routing.md'), 'utf-8').replace(/\r\n/g, '\n');
        // Match: «A reactive one compiles to `…`», across a line break. Groups: [1]=the compiled form
        const said = /A reactive one compiles to\s+`([^`]+)`/.exec(routing)?.[1];
        expect(said, 'routing.md, @title: no «A reactive one compiles to `…`»').toBeDefined();
        const { code } = compileHead(`
<template><div>Page</div></template>
<script>
@page '/products';
let name = $signal('Widget');
@title name;
</script>
        `);
        // What the page writes before its «…»: the call the compiler emits.
        const call = said!.split('…')[0];
        expect(code, `routing.md says a reactive @title compiles to \`${said}\``).toContain(call);
    });

    it('imports useHead for static title', () => {
        const { code } = compileHead(`
<template><div>Page</div></template>
<script>
@title 'Dashboard';
</script>
        `);
        expect(code).toContain('useHead');
        expect(code).toContain("from '@pdxui/core'");
    });
});

describe('@meta — script analyzer + codegen', () => {
    it('parses @meta with name', () => {
        const { code } = compileHead(`
<template><div>Page</div></template>
<script>
@meta description: 'Browse our products';
</script>
        `);
        expect(code).toContain('useHead({ meta: [{ name: "description", content: "Browse our products" }] })');
    });

    it('parses @meta with property (Open Graph)', () => {
        const { code } = compileHead(`
<template><div>Page</div></template>
<script>
@meta property og:title: 'My App';
</script>
        `);
        expect(code).toContain('property: "og:title"');
        expect(code).toContain('content: "My App"');
    });

    it('combines multiple @meta tags', () => {
        const { code } = compileHead(`
<template><div>Page</div></template>
<script>
@meta description: 'Product listing';
@meta property og:image: '/hero.png';
</script>
        `);
        expect(code).toContain('name: "description"');
        expect(code).toContain('property: "og:image"');
    });

    it('combines @title and @meta', () => {
        const { code } = compileHead(`
<template><div>Page</div></template>
<script>
@title 'Products';
@meta description: 'Browse products';
</script>
        `);
        expect(code).toContain('useHead({ title: "Products" })');
        expect(code).toContain('useHead({ meta: [{ name: "description"');
    });
});

describe('@scroll — script analyzer', () => {
    it('parses @scroll preserve', () => {
        const { code } = compileHead(`
<template><div>Page</div></template>
<script>
@page '/products';
@scroll 'preserve';
</script>
        `);
        // @scroll is stored in route info, used by router at build time
        // Verify it compiles without error
        expect(code).toBeTruthy();
    });
});

// `@head { … }` and `@route { … }` are removed forms (#277): `page-one-home.test.ts` has them, and how
// `pdx migrate` splits them. What stays here is what they were used for, in the beta's forms.
describe('route data and head tags, apart', () => {
    it('@page meta is the route\'s data, and @title / @meta name the head', () => {
        const { code, warnings } = compileHead(`
<template><div>Page</div></template>
<script>
@page '/products' { meta: { permissions: ['admin'] } };
@title 'Products';
@meta description: 'List';
</script>
        `);
        expect(warnings.filter((w) => w.severity !== 'info')).toEqual([]);
        expect(code).toContain('useHead({ title: "Products" })');
        expect(code).toContain('name: "description"');
        expect(code).toContain('meta:{"permissions":["admin"]}');
    });
});

describe('@params — typed route parameters', () => {
    it('parses @params with single param', () => {
        const { code } = compileHead(`
<template><div>Page</div></template>
<script>
@page '/users/:id';
@params { id: number };
</script>
        `);
        expect(code).toBeTruthy();
    });

    it('parses @params with multiple params', () => {
        const { code } = compileHead(`
<template><div>Page</div></template>
<script>
@page '/products/:category/:id';
@params { category: string, id: number };
</script>
        `);
        expect(code).toBeTruthy();
    });

    it('generates inject + computed for number param coercion', () => {
        const { code } = compileHead(`
<template><div>{{ id }}</div></template>
<script>
@page '/users/:id';
@params { id: number };
</script>
        `);
        // The outlet's token (#495), with a fallback: outside an outlet the params are empty, not a throw.
        expect(code).toContain('inject(RouteParams, ctx.el, null)');
        expect(code).toMatch(/import \{[^}]*\bRouteParams\b[^}]*\} from '@pdxui\/router'/);
        expect(code).toContain('computed(');
        expect(code).toContain('Number(');
    });

    it('generates string param without coercion', () => {
        const { code } = compileHead(`
<template><div>{{ slug }}</div></template>
<script>
@page '/posts/:slug';
@params { slug: string };
</script>
        `);
        expect(code).toContain('inject(RouteParams, ctx.el, null)');
        expect(code).toContain("__routeParams()?.slug ?? ''");
    });

    it('generates boolean param coercion', () => {
        const { code } = compileHead(`
<template><div>{{ active }}</div></template>
<script>
@page '/items/:active';
@params { active: boolean };
</script>
        `);
        expect(code).toContain("=== 'true'");
    });

    it('emits paramTypes in route registration', () => {
        const { code } = compileHead(`
<template><div>Page</div></template>
<script>
@page '/users/:id';
@params { id: number };
</script>
        `);
        expect(code).toContain('paramTypes:{id:"number"}');
    });
});

describe('head directives — no warnings', () => {
    it('produces zero warnings', () => {
        const { warnings } = compileHead(`
<template><div>Page</div></template>
<script>
@title 'Dashboard';
@meta description: 'Main dashboard';
@meta property og:title: 'Dashboard';
</script>
        `);
        expect(warnings).toEqual([]);
    });
});

// A static @title or @meta value is a JavaScript string literal, and it means what JavaScript reads
// (#1745). The text between the quotes was taken as written: `'It\'s'` titled the page `It\'s`.
describe('head directives — a static value is read as a string literal', () => {
    /** The page's script with `lines`, compiled. */
    const page = (lines: string) => compileHead(`<template><div>Page</div></template>\n<script>\n${lines}\n</script>\n`).code;
    /** The value of `key` in the code's first `useHead({ … })`, as JavaScript reads it. */
    const head = (code: string, key: string): string | undefined => {
        const literal = new RegExp(`${key}: ("(?:[^"\\\\]|\\\\.)*")`).exec(code)?.[1];
        return literal === undefined ? undefined : JSON.parse(literal);
    };

    it('reads the escapes of a single-quoted title', () => {
        expect(head(page(String.raw`@title 'It\'s here';`), 'title')).toBe("It's here");
        expect(head(page(String.raw`@title 'a \\ b';`), 'title')).toBe('a \\ b');
        expect(head(page(String.raw`@title 'caf\u00e9';`), 'title')).toBe('café');
    });

    it('reads the escapes of a double-quoted title', () => {
        expect(head(page(String.raw`@title "say \"hi\"";`), 'title')).toBe('say "hi"');
    });

    it('reads a @meta value the same way, its other quote kind included', () => {
        expect(head(page(String.raw`@meta description: 'Don\'t miss it';`), 'content')).toBe("Don't miss it");
        expect(head(page(`@meta description: "it's here";`), 'content')).toBe("it's here");
        expect(head(page(String.raw`@meta property og:title: 'a \\ b';`), 'content')).toBe('a \\ b');
    });

    it('keeps a value with no escape as written', () => {
        expect(head(page("@title 'Plain';"), 'title')).toBe('Plain');
        expect(head(page("@meta description: 'Plain';"), 'content')).toBe('Plain');
    });
});
