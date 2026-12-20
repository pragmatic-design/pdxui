// Copy and paste in pdx-rich-text: what is written to the clipboard, and what a paste becomes.
//
// The paste cleanup for Word and Google Docs ran as regular expressions over the HTML string, and
// the attribute escape replaced `"` before `&`, so a quote came out as `&amp;quot;` (#64, code
// scanning alerts #43, #53–#56). The cleanup now works on the parsed tree; these cases pin what it
// must keep doing.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseClipboardHTML } from '../../src/rich-text/view/clipboard';
import { pasteSource } from '../../src/rich-text/view/paste-clean';
import { toHTML } from '../../src/rich-text/format/html';
import { defaultSchema } from '../../src/rich-text/model/schema';
import { createNode } from '../../src/rich-text/model/node';
import type { DocNode } from '../../src/rich-text/model/types';

const paste = (html: string): DocNode[] => parseClipboardHTML(html, defaultSchema, { paste: true });

/** A node tree as `type(child, …)` / `"text"[marks]`: enough to compare shapes. */
function shape(nodes: readonly DocNode[]): string {
    return nodes.map((n) => {
        if (n.type === 'text') return JSON.stringify(n.text) + (n.marks.length ? `[${n.marks.map((m) => m.type).join(',')}]` : '');
        return `${n.type}(${shape(n.content)})`;
    }).join(', ');
}

describe('copy', () => {
    it('escapes an attribute value once: & first, then the quote', () => {
        const html = toHTML([createNode('image', { src: 'a.png', alt: 'say "hi" & go' })]);
        expect(html).toContain('alt="say &quot;hi&quot; &amp; go"');
        expect(html, 'the quote was escaped twice').not.toContain('&amp;quot;');
    });
});

describe('paste from Word', () => {
    it('drops the Office namespace tags, the Mso classes and the mso- styles, and keeps the text', () => {
        const nodes = paste('<p class="MsoNormal" style="mso-margin-top-alt:auto;color:red">Hello<o:p></o:p></p>');
        expect(shape(nodes)).toBe('paragraph("Hello")');
    });

    it('turns its paragraph-shaped list items into a list, the marker gone', () => {
        const nodes = paste('<p class="MsoListParagraph" style="mso-list:l0 level1 lfo1"><![if !supportLists]><span style="mso-list:Ignore">·<span>&nbsp; </span></span><![endif]>One</p>');
        expect(shape(nodes)).toBe('bulletList(listItem(paragraph("One")))');
    });

    it('drops comments, styles and meta', () => {
        const nodes = paste('<meta charset="utf-8"><style>p { color: red }</style><!--[if gte mso 9]>x<![endif]--><p>a<!-- note -->b</p>');
        // One text node: the comment between them is gone, not a seam.
        expect(shape(nodes)).toBe('paragraph("ab")');
    });
});

describe('paste from Google Docs', () => {
    it('unwraps its font-weight:normal <b>, which is not bold, and drops its guid id', () => {
        const nodes = paste('<b style="font-weight:normal;" id="docs-internal-guid-1234"><p>Text</p></b>');
        expect(shape(nodes)).toBe('paragraph("Text")');
    });

    it('control — a real <b> stays bold', () => {
        expect(shape(paste('<p><b>Bold</b></p>'))).toBe('paragraph("Bold"[bold])');
    });
});

describe('paste of whitespace', () => {
    it('a space inside a paragraph is kept', () => {
        expect(shape(paste('<p><b>a</b> <i>b</i></p>'))).toBe('paragraph("a"[bold], " ", "b"[italic])');
    });

    it('whitespace between two blocks is layout, not a node (#74)', () => {
        expect(shape(paste('<p>a</p>\n  \n<p>b</p>'))).toBe('paragraph("a"), paragraph("b")');
    });

    it('whitespace between blocks inside a container is dropped too (#74)', () => {
        expect(shape(paste('<blockquote>\n  <p>a</p>\n  <p>b</p>\n</blockquote>'))).toBe('blockquote(paragraph("a"), paragraph("b"))');
        expect(shape(paste('<div>\n<p>a</p> <h2>b</h2>\n</div>'))).toBe('paragraph("a"), heading("b")');
    });

    it('control — a space between two inline nodes at the top level is kept', () => {
        expect(shape(paste('<b>a</b> <i>b</i>'))).toBe('"a"[bold], " ", "b"[italic]');
    });
});

describe('paste of code', () => {
    it('keeps the indentation and the line breaks of a <pre>', () => {
        const nodes = paste('<pre><code class="language-ts">if (a) {\n    b();\n}</code></pre>');
        expect(nodes[0].type).toBe('codeBlock');
        expect(nodes[0].content[0].text).toBe('if (a) {\n    b();\n}');
    });
});

// Formatting a source writes as a style (#1846). The captures under tests/fixtures/paste are real
// clipboard contents, the same sample copied from each application and pasted in Chromium: what the
// editor's paste receives as text/html, the user name in Office's temp paths replaced.
const FIXTURES = join(__dirname, '..', 'fixtures', 'paste');
const capture = (source: string, sample = 'sample') => readFileSync(join(FIXTURES, `${source}-${sample}.html`), 'utf-8');

/** Every text node of `nodes` as `text → mark types`, depth first. */
function texts(nodes: readonly DocNode[], out = new Map<string, string[]>()): Map<string, string[]> {
    for (const n of nodes) {
        if (n.type === 'text') out.set(n.text!, n.marks.map((m) => m.type).sort());
        else texts(n.content, out);
    }
    return out;
}

/** The shape of the paragraph whose text starts with `start`. */
function paragraphStarting(nodes: readonly DocNode[], start: string): string | undefined {
    for (const n of nodes) {
        if (n.type === 'paragraph' && n.content.map((c) => c.text ?? '').join('').startsWith(start)) return shape(n.content);
        const inner = paragraphStarting(n.content, start);
        if (inner) return inner;
    }
    return undefined;
}

/** The first node of `type` in `nodes`, depth first. */
function find(nodes: readonly DocNode[], type: string): DocNode | undefined {
    for (const n of nodes) {
        if (n.type === type) return n;
        const inner = find(n.content, type);
        if (inner) return inner;
    }
    return undefined;
}

describe('pasted formatting written as styles (#1846)', () => {
    it('Google Docs: bold, italic, underline and strike are marks, the link and the heading level are kept', () => {
        const nodes = paste(capture('google-docs'));
        const t = texts(nodes);
        expect(t.get('bold')).toEqual(['bold']);
        expect(t.get('italic')).toEqual(['italic']);
        expect(t.get('underlined')).toEqual(['underline']);
        expect(t.get('struck')).toEqual(['strike']);
        expect(t.get('link')).toContain('link');
        expect(find(nodes, 'heading')?.attrs.level).toBe(1);
        // A heading's weight is its look: its text is not marked bold as well.
        expect(t.get('Quarterly report')).not.toContain('bold');
        // Google Docs writes them as vertical-align on a span.
        expect(paragraphStarting(nodes, 'Water')).toBe('"Water is H", "2"[subscript], "O and the area is 4 m", "2"[superscript], "."');
    });

    it("Word: a bold with its mso-bidi-font-weight:normal is still bold — not Google Docs' wrapper", () => {
        expect(shape(paste("<p class=MsoNormal>a <b style='mso-bidi-font-weight:\nnormal'>bold</b></p>")))
            .toBe('paragraph("a ", "bold"[bold])');
    });

    it('Word: its tags are marks, and its background:yellow is the highlight', () => {
        const nodes = paste(capture('word-windows'));
        const t = texts(nodes);
        expect(paragraphStarting(nodes, 'Water')).toBe('"Water is H", "2"[subscript], "O and the area is 4 m", "2"[superscript], "."');
        expect(t.get('bold')).toEqual(['bold']);
        expect(t.get('italic')).toEqual(['italic']);
        expect(t.get('underlined')).toEqual(['underline']);
        expect(t.get('struck')).toEqual(['strike']);
        expect(t.get('highlighted')).toEqual(['highlight']);
    });

    it("Excel: a class rule right after the <!-- that wraps the rules still reaches its cells", () => {
        const html = '<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><style><!--.xl70 {font-weight:700;}\n.xl71 {font-style:italic;}--></style></head>'
            + '<body><table><tr><td class=xl70>Head</td><td class=xl71>Note</td></tr></table></body></html>';
        const t = texts(paste(html));
        expect(t.get('Head')).toEqual(['bold']);
        expect(t.get('Note')).toEqual(['italic']);
    });

    it('Excel: the formatting of its class rules reaches the cells — the bold header, the italic name', () => {
        const nodes = paste(capture('excel-windows'));
        expect(find(nodes, 'table')).toBeDefined();
        const t = texts(nodes);
        expect(t.get('Name')).toEqual(['bold']);
        expect(t.get('Amount')).toEqual(['bold']);
        expect(t.get('Bob')).toEqual(['italic']);
        expect(t.get('Alice')).toEqual([]);
    });

    it("Google Sheets: a cell's own style is its formatting — the bold header, the italic name", () => {
        const nodes = paste(capture('google-sheets'));
        expect(find(nodes, 'table')).toBeDefined();
        const t = texts(nodes);
        expect(t.get('Name')).toEqual(['bold']);
        expect(t.get('Amount')).toEqual(['bold']);
        expect(t.get('Bob')).toEqual(['italic']);
        expect(t.get('Alice')).toEqual([]);
    });

    it("a web page copied in Chromium: its classes' formatting, inlined by the copy, becomes marks", () => {
        const nodes = paste(capture('web-chromium'));
        const t = texts(nodes);
        expect(t.get('bold')).toEqual(['bold']);
        expect(t.get('italic')).toEqual(['italic']);
        expect(t.get('underlined')).toEqual(['underline']);
        expect(t.get('struck')).toEqual(['strike']);
        expect(t.get('link')).toContain('link');
        expect(find(nodes, 'heading')?.attrs.level).toBe(2);
        expect(t.get('Quarterly report')).toEqual([]);
    });

    it('a span written font-weight:bold is bold, and vertical-align super and sub are the marks', () => {
        expect(shape(paste('<p><span style="font-weight:bold">S</span></p>'))).toBe('paragraph("S"[bold])');
        expect(shape(paste('<p>m<span style="vertical-align:super">2</span> H<span style="vertical-align:sub">2</span>O</p>')))
            .toBe('paragraph("m", "2"[superscript], " H", "2"[subscript], "O")');
        expect(shape(paste('<p><span style="font-style:oblique;text-decoration-line:underline line-through">x</span></p>')))
            .toBe('paragraph("x"[italic,underline,strike])');
    });

    it('control — a font-weight:400 span is not bold, nor a <strong> whose own weight is normal', () => {
        expect(shape(paste('<p><span style="font-weight:400">n</span></p>'))).toBe('paragraph("n")');
        expect(shape(paste('<p><strong style="font-weight:normal">n</strong></p>'))).toBe('paragraph("n")');
        expect(shape(paste('<p><span style="font-weight:700">a<span style="font-weight:400">b</span></span></p>')))
            .toBe('paragraph("a"[bold], "b")');
    });

    it('the source is recognised for each capture, and anything else is the web', () => {
        const source = (html: string) => pasteSource(new DOMParser().parseFromString(html, 'text/html'));
        expect(source(capture('word-windows'))).toBe('word');
        expect(source(capture('excel-windows'))).toBe('excel');
        expect(source(capture('google-docs'))).toBe('google-docs');
        expect(source(capture('google-sheets'))).toBe('google-sheets');
        expect(source(capture('web-chromium'))).toBe('web');
        expect(source('<p>a page</p>')).toBe('web');
    });
});

describe('paste of markup a regex filter misses', () => {
    it('a script tag with a space before its closing bracket leaves nothing behind', () => {
        expect(shape(paste('<p>a</p><script >alert(1)</script ><p>b</p>'))).toBe('paragraph("a"), paragraph("b")');
    });

    it('a style element with attributes leaves nothing behind', () => {
        expect(shape(paste('<style media="all">p{}</style ><p>x</p>'))).toBe('paragraph("x")');
    });
});

describe('pasted lists (#1847)', () => {
    const MIXED = 'orderedList(listItem(paragraph("Chapter one"), bulletList(listItem(paragraph("Point a")), listItem(paragraph("Point b")))), listItem(paragraph("Chapter two")))';
    const NESTED = 'bulletList(listItem(paragraph("Fruit"), bulletList(listItem(paragraph("Apple")), listItem(paragraph("Pear")))), listItem(paragraph("Vegetables")))';
    const LISTS = `paragraph("Mixed list:"), ${MIXED}, paragraph("Nested bullets:"), ${NESTED}`;

    it('Word: its level paragraphs nest, a number marker makes an ordered list, no marker stays as text', () => {
        expect(shape(paste(capture('word-windows', 'lists')))).toBe(LISTS);
    });

    it('Google Docs: a list written straight inside a list goes into the item before it', () => {
        expect(shape(paste(capture('google-docs', 'lists')))).toBe(LISTS);
    });

    it('Word: a list interrupted by a paragraph is two lists, the second starting at its first number', () => {
        const nodes = paste(capture('word-windows'));
        const ordered = nodes.filter((n) => n.type === 'orderedList');
        expect(ordered.map((n) => shape(n.content))).toEqual([
            'listItem(paragraph("Step one")), listItem(paragraph("Step two"))',
            'listItem(paragraph("Step three")), listItem(paragraph("Step four"))',
        ]);
        expect(ordered.map((n) => n.attrs.start)).toEqual([1, 3]);
        const bullets = nodes.filter((n) => n.type === 'bulletList').map((n) => shape(n.content));
        expect(bullets.join(' ')).toContain('"First item"');
    });

    it('no item of a Word paste starts with its marker: a bullet, o, §, U+F0B7, or a number and a dot', () => {
        for (const sample of ['sample', 'lists']) {
            for (const text of texts(paste(capture('word-windows', sample))).keys()) {
                // The marker is a text of its own or the start of one.
                expect(text, sample).not.toMatch(/^\s*([·•o§\uF0B7]|\d+\.)(\s|$)/);
            }
        }
    });

    it('control — a list paragraph with no list after it is still a list, and a plain paragraph is not one', () => {
        const nodes = paste('<p class=MsoNormal>Intro</p><p class=MsoListParagraph style="mso-list:l3 level1 lfo5"><span style="mso-list:Ignore">2.<span>&nbsp; </span></span>Two</p>');
        expect(shape(nodes)).toBe('paragraph("Intro"), orderedList(listItem(paragraph("Two")))');
        expect(nodes[1].attrs.start).toBe(2);
    });
});

describe('pasted whitespace and leftovers (#1848)', () => {
    it('a non-breaking space is kept: only ASCII whitespace collapses', () => {
        expect(shape(paste('<p>a&nbsp;&nbsp;b</p>'))).toBe('paragraph("a\u00a0\u00a0b")');
        expect(shape(paste('<p>a&nbsp;  \n&nbsp;b</p>'))).toBe('paragraph("a\u00a0 \u00a0b")');
        expect(shape(paste('<p><b>a</b>&nbsp;<i>b</i></p>'))).toBe('paragraph("a"[bold], "\u00a0", "b"[italic])');
    });

    it("Safari's interchange newline and a <br> at the end of a paste are not content", () => {
        expect(shape(paste('<p>a</p><br class="Apple-interchange-newline">'))).toBe('paragraph("a")');
        expect(shape(paste('<p>a</p><br>'))).toBe('paragraph("a")');
        expect(shape(paste('<p>a</p><br><p>b</p>'))).toBe('paragraph("a"), paragraph("b")');
    });

    it('empty paragraphs: a run collapses into one, one at either edge goes', () => {
        expect(shape(paste('<p>a</p><p>&nbsp;</p><p>&nbsp;</p><p>b</p>'))).toBe('paragraph("a"), paragraph(), paragraph("b")');
        expect(shape(paste('<p>&nbsp;</p><p>a</p><p class=MsoNormal><o:p>&nbsp;</o:p></p>'))).toBe('paragraph("a")');
    });

    it('no capture starts or ends with an empty paragraph or a hard break', () => {
        const blank = (n: DocNode) => n.type === 'hardBreak' || (n.type === 'paragraph' && !n.content.some((c) => (c.text ?? '').trim() || c.type !== 'text'));
        for (const [source, sample] of [['word-windows', 'sample'], ['word-windows', 'lists'], ['google-docs', 'sample'], ['google-docs', 'lists'],
            ['excel-windows', 'sample'], ['google-sheets', 'sample'], ['web-chromium', 'sample']]) {
            const nodes = paste(capture(source, sample));
            expect(blank(nodes[0]), `${source}-${sample} start`).toBe(false);
            expect(blank(nodes[nodes.length - 1]), `${source}-${sample} end`).toBe(false);
        }
    });

    it('<font> is unwrapped with its colour, <center> is a centred paragraph', () => {
        const font = paste('<p>a <font color="#c00000" face="Arial">red</font></p>');
        expect(shape(font)).toBe('paragraph("a ", "red"[textColor])');
        const center = paste('<center>Title</center><p>b</p>');
        expect(shape(center)).toBe('paragraph("Title"), paragraph("b")');
        expect(center[0].attrs.textAlign).toBe('center');
    });

    it('control — a value, not a paste, keeps every blank paragraph it has: they are the author\'s', () => {
        const value = parseClipboardHTML('<p></p><p>a</p><p></p><p></p><p>b</p><p></p>', defaultSchema);
        expect(shape(value)).toBe('paragraph(), paragraph("a"), paragraph(), paragraph(), paragraph("b"), paragraph()');
    });
});
