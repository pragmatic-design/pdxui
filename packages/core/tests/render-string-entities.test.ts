// The server renderer decodes every named character reference, as the browser does (#1540).
//
// A hand-written html`` template rendered with renderToString decoded six names in a static attribute
// value — `&amp;` `&lt;` `&gt;` `&quot;` `&apos;` `&#39;` — and escaped the rest again: `title="a &times; b"`
// reached the page as `a &amp;times; b`, where the client's browser parses the same template and shows
// `a × b`, a hydration mismatch. The compiler decodes every name since #1497; the server does now too,
// with the same table, kept off the client: render-string.ts is server-only.

import { describe, it, expect } from 'vitest';
import { html } from '../src/renderer/template';
import { renderToString } from '../src/server/render-string';
import { parity } from './string-parity';

describe('the server decodes every named reference (#1540)', () => {
    it('in a static attribute value: the characters, escaped only where HTML needs it', () => {
        const out = renderToString(() => html`<p title="a &times; b &mdash; &copy; &lt;x&gt;"></p>`);
        expect(out).toContain('title="a × b — © &lt;x&gt;"');
    });

    it('the same markup the client builds, text and attribute', () => {
        parity(() => html`<p title="a &times; b">&times; &mdash; &copy</p>`);
    });

    it('a legacy name with no semicolon, and one an attribute keeps as written before `=`', () => {
        const out = renderToString(() => html`<a title="&copy 2026" href="/q?a=1&copy=2"></a>`);
        expect(out).toContain('title="© 2026"');
        expect(out).toContain('href="/q?a=1&amp;copy=2"');
    });

    it('an option with no value takes its decoded text as its value', () => {
        parity(() => html`<select><option>a &times; b</option></select>`);
    });

    it('the control: the six names it decoded before still decode', () => {
        const out = renderToString(() => html`<p title="&amp; &lt; &gt; &quot; &apos; &#39;"></p>`);
        expect(out).toContain('title="&amp; &lt; &gt; &quot; \' \'"');
    });
});
