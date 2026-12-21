// pdx-rich-text's HTML keeps every attribute the model has (#1844).
//
// The element wrote its HTML — getHTML(), output="html", the source view, a copy — with a serializer
// that dropped what the model held: a task item's checked state, an image's width, alignment,
// caption and title, a cell's colspan and rowspan, a code block's language. A value saved as HTML and
// loaded again was a different document. The round trips below go through the element itself, the
// path a saved value takes: setJSON(doc), getHTML(), setHTML(html), getJSON().

import { describe, it, expect, beforeEach } from 'vitest';
import '../../src/rich-text/pdx-rich-text.pdx';
import type { JSONNode } from '../../src/rich-text/format/json';

type RichText = HTMLElement & {
    getHTML(): string;
    setHTML(html: string): void;
    getJSON(): JSONNode | null;
    setJSON(json: unknown): void;
};

/** The editor builds in requestAnimationFrame: wait for its editing area, frame by frame. */
async function built(el: HTMLElement): Promise<void> {
    for (let i = 0; i < 20; i++) {
        if (el.querySelector('.pdx-rt-content')) return;
        await new Promise(r => requestAnimationFrame(r));
    }
    throw new Error('pdx-rich-text never built its editing area');
}

async function make(): Promise<RichText> {
    const el = document.createElement('pdx-rich-text') as RichText;
    document.body.appendChild(el);
    await built(el);
    return el;
}

const text = (t: string, marks?: JSONNode['marks']): JSONNode => (marks ? { type: 'text', text: t, marks } : { type: 'text', text: t });
const p = (...content: JSONNode[]): JSONNode => ({ type: 'paragraph', content });
const doc = (...content: JSONNode[]): JSONNode => ({ type: 'doc', content });

/** One case per node and mark of the StarterKit schema, every attribute set to a value that is not its default. */
const CASES: Record<string, JSONNode> = {
    'paragraph, aligned': doc({ type: 'paragraph', attrs: { textAlign: 'center' }, content: [text('a')] }),
    'heading, level and alignment': doc({ type: 'heading', attrs: { level: 3, textAlign: 'end' }, content: [text('h')] }),
    'blockquote': doc({ type: 'blockquote', content: [p(text('q'))] }),
    'code block with a language': doc({ type: 'codeBlock', attrs: { language: 'ts' }, content: [text('let x = 1;')] }),
    'bullet list': doc({ type: 'bulletList', content: [{ type: 'listItem', content: [p(text('one'))] }] }),
    'ordered list with a start': doc({ type: 'orderedList', attrs: { start: 3 }, content: [{ type: 'listItem', content: [p(text('three'))] }] }),
    'task list, one item checked': doc({
        type: 'taskList',
        content: [
            { type: 'taskItem', attrs: { checked: true }, content: [p(text('done'))] },
            { type: 'taskItem', attrs: { checked: false }, content: [p(text('todo'))] },
        ],
    }),
    'image with width, alignment, caption and title': doc({
        type: 'image',
        attrs: { src: 'https://example.com/a.png', alt: 'A chart', title: 'Sales', width: 240, align: 'right', caption: 'Q3 sales' },
    }),
    'decorative image, full width': doc({
        type: 'image',
        attrs: { src: 'https://example.com/b.png', alt: '', title: '', width: null, align: 'full', caption: '' },
    }),
    // A paragraph follows a table: the editor puts one after a table that ends the document (#1862).
    'table with a header and merged cells': doc({
        type: 'table',
        content: [
            { type: 'tableRow', content: [
                { type: 'tableCell', attrs: { header: true, colspan: 2, rowspan: 1 }, content: [p(text('Head'))] },
            ] },
            { type: 'tableRow', content: [
                { type: 'tableCell', attrs: { header: false, colspan: 1, rowspan: 2 }, content: [p(text('a'))] },
                { type: 'tableCell', attrs: { header: false, colspan: 1, rowspan: 1 }, content: [p(text('b'))] },
            ] },
            { type: 'tableRow', content: [
                { type: 'tableCell', attrs: { header: false, colspan: 1, rowspan: 1 }, content: [p(text('c'))] },
            ] },
        ],
    }, p(text('end'))),
    'table with column widths, a cell background and a header column': doc({
        type: 'table',
        attrs: { colWidths: [30, 70] },
        content: [
            { type: 'tableRow', content: [
                { type: 'tableCell', attrs: { header: true, colspan: 1, rowspan: 1 }, content: [p(text('Name'))] },
                { type: 'tableCell', attrs: { header: false, colspan: 1, rowspan: 1, background: 'rgb(255, 240, 180)' }, content: [p(text('Ada'))] },
            ] },
        ],
    }, p(text('after'))),
    'horizontal rule': doc(p(text('a')), { type: 'horizontalRule' }, p(text('b'))),
    'hard break': doc(p(text('a'), { type: 'hardBreak' }, text('b'))),
    'mention and variable': doc(p(
        { type: 'mention', attrs: { id: 'u1', label: 'Ada', trigger: '@' } },
        text(' and '),
        { type: 'variable', attrs: { key: 'firstName' } },
    )),
    'every mark': doc(p(
        text('b', [{ type: 'bold' }]),
        text('i', [{ type: 'italic' }]),
        text('u', [{ type: 'underline' }]),
        text('s', [{ type: 'strike' }]),
        text('c', [{ type: 'code' }]),
        text('l', [{ type: 'link', attrs: { href: 'https://example.com/', title: 'Example', target: '_blank' } }]),
        text('h', [{ type: 'highlight' }]),
        text('H', [{ type: 'highlight', attrs: { color: 'lightblue' } }]),
        text('t', [{ type: 'textColor', attrs: { color: 'red' } }]),
        text('x', [{ type: 'subscript' }]),
        text('y', [{ type: 'superscript' }]),
    )),
};

beforeEach(() => { document.body.innerHTML = ''; });

describe('pdx-rich-text: HTML round trip keeps every attribute (#1844)', () => {
    for (const [name, value] of Object.entries(CASES)) {
        it(name, async () => {
            const el = await make();
            el.setJSON(value);
            expect(el.getJSON(), 'setJSON did not take the document: the round trip measures nothing').toEqual(value);
            const html = el.getHTML();
            el.setHTML(html);
            expect(el.getJSON(), `lost in ${html}`).toEqual(value);
        });
    }
});

describe('pdx-rich-text: HTML the earlier serializer wrote still reads (#1844)', () => {
    it('<pre data-language> is a code block in that language', async () => {
        const el = await make();
        el.setHTML('<pre data-language="ts">let x = 1;</pre>');
        expect(el.getJSON()).toEqual(doc({ type: 'codeBlock', attrs: { language: 'ts' }, content: [text('let x = 1;')] }));
    });

    it('a bare <img src alt> is the image it was', async () => {
        const el = await make();
        el.setHTML('<img src="https://example.com/a.png" alt="A">');
        expect(el.getJSON()).toEqual(doc({ type: 'image', attrs: { src: 'https://example.com/a.png', alt: 'A' } }));
    });

    it('a GitHub task list is a task list, its checked state read from the box', async () => {
        const el = await make();
        el.setHTML('<ul class="contains-task-list"><li class="task-list-item"><input type="checkbox" checked disabled> done</li>'
            + '<li class="task-list-item"><input type="checkbox" disabled> todo</li></ul>');
        expect(el.getJSON()).toEqual(doc({
            type: 'taskList',
            content: [
                { type: 'taskItem', attrs: { checked: true }, content: [p(text('done'))] },
                { type: 'taskItem', attrs: { checked: false }, content: [p(text('todo'))] },
            ],
        }));
    });
});

describe('pdx-rich-text: getHTML filters an image src (#1844)', () => {
    it('an image set with a javascript: src leaves the element without it', async () => {
        const el = await make();
        el.setJSON(doc({ type: 'image', attrs: { src: 'javascript:alert(1)', alt: 'x', title: '', width: null, align: 'center', caption: '' } }));
        expect(el.getHTML()).not.toContain('javascript:');
    });
});
