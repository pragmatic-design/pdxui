// Security: chart tooltip values must be escaped, sanitised HTML must carry no user id, link
// hrefs must be scheme-sanitised on every export, and pasted markup must go through the whitelist.
import { describe, it, expect } from 'vitest';
import { sanitizeHTML } from '../../src/shared/sanitize';
import { toHTML } from '../../src/rich-text/format/html';
import { toMarkdown } from '../../src/rich-text/format/markdown';
import { fromMarkdown } from '../../src/rich-text/format/markdown-parse';
import { parseClipboardHTML } from '../../src/rich-text/view/clipboard';
import { defaultSchema } from '../../src/rich-text/model/schema';
import { createNode, createText } from '../../src/rich-text/model/node';
import { createMark } from '../../src/rich-text/model/mark';

import { showTooltip, hideTooltip } from '../../src/chart/core/tooltip';

// Chart tooltip must escape data value and series color (innerHTML)
describe('chart tooltip escaping', () => {
    it('escapes a malicious non-numeric y value and a color breakout', () => {
        const container = document.createElement('div');
        document.body.appendChild(container);
        const info: any = {
            x: 10, y: 10, label: 'L',
            points: [{
                series: { name: 'S', color: 'red"><img src=x onerror=alert(1)>' },
                point: { x: 0, y: '<img src=x onerror=alert(2)>' },
                px: 0, py: 0,
            }],
        };
        const theme: any = { bgColor: '#fff', textColor: '#000', gridColor: '#ccc', fontFamily: 'sans' };
        showTooltip(info, theme, container);
        const tip = document.querySelector('.pdx-chart-tooltip')!;
        // The real security property: no element was injected from the data (the
        // malicious value renders as inert escaped text, so "onerror" survives only as
        // literal characters — hence we assert on the parsed DOM, not the raw string).
        expect(tip.querySelector('img')).toBeNull();
        // Only the static structure survives: label div + row div + dot span + <strong> value.
        expect(tip.querySelectorAll('*').length).toBe(4);
        hideTooltip();
    });
});

// DOM clobbering: user id must not survive HTML sanitization
describe('sanitizeHTML strips id in HTML context', () => {
    it('drops a clobbering id but keeps class', () => {
        const out = sanitizeHTML('<div id="attributes" class="ok">x</div>');
        expect(out).not.toMatch(/id=/i);
        expect(out).toMatch(/class="ok"/i);
    });
});

// Link href must be scheme-sanitized on every export path
describe('rich-text link href sanitization', () => {
    const doc = createNode('doc', {}, [
        createNode('paragraph', {}, [
            createText('click', [createMark('link', { href: 'javascript:alert(1)' })]),
        ]),
    ]);

    it('strips javascript: in HTML export', () => {
        expect(toHTML(doc.content)).not.toMatch(/javascript:/i);
    });

    it('strips javascript: in Markdown export', () => {
        expect(toMarkdown(doc)).not.toMatch(/javascript:/i);
    });

    it('strips javascript: from a pasted link at the model frontier', () => {
        const nodes = parseClipboardHTML('<a href="javascript:alert(1)">x</a>', defaultSchema);
        const json = JSON.stringify(nodes);
        expect(json).not.toMatch(/javascript:/i);
    });

    it('keeps safe https links', () => {
        const safe = createNode('doc', {}, [createNode('paragraph', {}, [
            createText('ok', [createMark('link', { href: 'https://example.com' })]),
        ])]);
        expect(toHTML(safe.content)).toMatch(/https:\/\/example\.com/);
    });
});

// An image src gets core's media policy on every path in and out, as a link's href does (#1785)
describe('rich-text image src sanitization', () => {
    const image = (src: string) => createNode('doc', {}, [createNode('image', { src, alt: 'x' })]);
    const imagesOf = (doc: ReturnType<typeof fromMarkdown>) => doc.content.filter((n) => n.type === 'image');

    it('Markdown with a script src makes no image', () => {
        // No parentheses in the address: the image syntax stops at the first `)`.
        const doc = fromMarkdown('![x](javascript:alert)');
        expect(imagesOf(doc)).toEqual([]);
        expect(JSON.stringify(doc)).not.toMatch(/javascript:/i);
    });

    it('an image node with a script src is written without it, to HTML and to Markdown', () => {
        expect(toHTML(image('javascript:alert(1)').content)).not.toMatch(/javascript:/i);
        expect(toMarkdown(image('javascript:alert(1)'))).not.toMatch(/javascript:/i);
    });

    it('an SVG as data, which runs its script when opened, is dropped too', () => {
        expect(toHTML(image('data:image/svg+xml,<svg onload=alert(1)>').content)).not.toMatch(/svg/i);
    });

    it('https, blob: and a raster data:image survive Markdown in and both writers out', () => {
        for (const src of ['https://example.com/cat.png', 'blob:https://example.com/1', 'data:image/png;base64,AAAA']) {
            const doc = fromMarkdown(`![x](${src})`);
            expect(imagesOf(doc).map((n) => n.attrs.src)).toEqual([src]);
            expect(toHTML(image(src).content)).toContain(`src="${src}"`);
            expect(toMarkdown(image(src))).toContain(`(${src})`);
        }
    });
});

// Pasted markup with handlers/scripts must not survive into the model
describe('paste goes through the whitelist sanitizer', () => {
    it('drops event handlers from pasted HTML', () => {
        const nodes = parseClipboardHTML('<p>hi<img src=x onerror="alert(1)"></p>', defaultSchema);
        expect(JSON.stringify(nodes)).not.toMatch(/onerror/i);
    });
});
