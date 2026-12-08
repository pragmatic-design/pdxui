// XSS / sanitizer tests — especially nested payloads inside disallowed wrappers,
// which previously bypassed sanitization when children were promoted unvisited.

import { describe, it, expect } from 'vitest';
import { sanitizeHTML, sanitizeSVG } from '../../src/shared/sanitize';

describe('sanitizeHTML', () => {
    it('strips event handlers on top-level elements', () => {
        const out = sanitizeHTML('<img src="x" onerror="alert(1)">');
        expect(out).not.toMatch(/onerror/i);
    });

    it('strips event handlers on children promoted from a DISALLOWED wrapper', () => {
        // Regression: <wrapper> is not allowed → removed, its <img> promoted. The img must
        // still be sanitized (no onerror), not bypass the walk.
        const out = sanitizeHTML('<wrapper><img src="x" onerror="alert(1)"></wrapper>');
        expect(out).not.toMatch(/onerror/i);
        expect(out).toMatch(/<img/i);
    });

    it('sanitizes deeply nested payloads through multiple disallowed wrappers', () => {
        const out = sanitizeHTML('<a-x><b-y><img src=x onerror="alert(1)"><span onclick="x()">t</span></b-y></a-x>');
        expect(out).not.toMatch(/onerror/i);
        expect(out).not.toMatch(/onclick/i);
    });

    it('removes script tags even inside disallowed wrappers', () => {
        const out = sanitizeHTML('<wrapper><script>alert(1)</script><b>ok</b></wrapper>');
        expect(out).not.toMatch(/<script/i);
        expect(out).toMatch(/<b>ok<\/b>/i);
    });

    it('drops javascript: URLs', () => {
        const out = sanitizeHTML('<a href="javascript:alert(1)">x</a>');
        expect(out).not.toMatch(/javascript:/i);
    });
});

// An image's src gets the media policy, as a bound src does: a raster data:image and a blob: URL are
// pictures, not navigation. The link policy drops them, and pdx-rich-text would lose every pasted
// image when HTML came back in. Links keep the link policy.
describe('sanitizeHTML: an image src gets the media policy', () => {
    const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const src = (html: string) => new DOMParser().parseFromString(html, 'text/html').querySelector('img, source')?.getAttribute('src') ?? null;

    it('keeps a raster data:image and a blob: src on img and source', () => {
        expect(src(sanitizeHTML(`<img src="${PNG}" alt="x">`))).toBe(PNG);
        expect(src(sanitizeHTML('<img src="blob:http://localhost/1b2c">'))).toBe('blob:http://localhost/1b2c');
        expect(src(sanitizeHTML(`<picture><source src="${PNG}"></picture>`))).toBe(PNG);
    });

    it('the controls: an html or svg data: src and a javascript: src are still removed', () => {
        for (const bad of ['data:text/html,<script>alert(1)</script>', 'data:image/svg+xml,<svg onload="alert(1)"/>', 'javascript:alert(1)']) {
            expect(src(sanitizeHTML(`<img src='${bad}' alt="x">`)), bad).toBeNull();
        }
    });

    it('the control: a link keeps the link policy, a data:image href is removed', () => {
        const out = sanitizeHTML(`<a href="${PNG}">x</a>`);
        expect(out).not.toMatch(/href=/i);
    });
});

// pdx-rich-text's colours are a style (#1696): with `colors`, a style keeps its text and background
// colour and nothing else, and only a value that is a colour. Without it, a style goes, as before.
describe('sanitizeHTML: colours, only when asked', () => {
    it('without the option a style goes', () => {
        expect(sanitizeHTML('<span style="color:red">x</span>')).toBe('<span>x</span>');
    });

    it('with it, the colour and the background colour stay', () => {
        expect(sanitizeHTML('<span style="color: rgb(200, 0, 0); background-color:#ffeeaa">x</span>', { colors: true }))
            .toBe('<span style="color: rgb(200, 0, 0); background-color: #ffeeaa">x</span>');
    });

    // A swatch stores the colour the browser computed for a theme token: a derived token computes to
    // `color(srgb …)` or `oklch(…)`, with words among its arguments.
    it('a computed colour function with words in it stays', () => {
        expect(sanitizeHTML('<span style="color:color(srgb 0.6 0.1 0.1)">x</span>', { colors: true }))
            .toBe('<span style="color: color(srgb 0.6 0.1 0.1)">x</span>');
        expect(sanitizeHTML('<span style="background-color:oklch(0.95 0.03 85 / 0.8)">x</span>', { colors: true }))
            .toBe('<span style="background-color: oklch(0.95 0.03 85 / 0.8)">x</span>');
    });

    it('every other property goes, and a value that is not a colour', () => {
        const out = sanitizeHTML('<span style="position:fixed;top:0;color:red;background-color:url(https://x.test/a)">x</span>', { colors: true });
        expect(out).toBe('<span style="color: red">x</span>');
        expect(sanitizeHTML('<span style="color:expression(alert(1))">x</span>', { colors: true })).toBe('<span>x</span>');
        expect(sanitizeHTML('<span style="background-color:var(--x)">x</span>', { colors: true })).toBe('<span>x</span>');
    });
});

describe('sanitizeSVG', () => {
    it('strips event handlers on children promoted from a disallowed wrapper', () => {
        const out = sanitizeSVG('<foo><image href="x" onerror="alert(1)"></foo>');
        expect(out).not.toMatch(/onerror/i);
    });

    it('removes script inside disallowed wrappers', () => {
        const out = sanitizeSVG('<foo><script>alert(1)</script><circle r="4"></circle></foo>');
        expect(out).not.toMatch(/<script/i);
    });
});
