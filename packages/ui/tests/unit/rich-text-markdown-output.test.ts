// pdx-rich-text's Markdown (#1870): the format module round-trips what Markdown can hold, and the
// element takes `output="markdown"` and exposes getMarkdown/setMarkdown beside getHTML/setHTML.
// What Markdown cannot hold — underline, sub/superscript, colours, alignment, image size and caption,
// cell spans, font, line height, indent — is dropped on the way out, and is not tested here.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import '../../src/rich-text/pdx-rich-text.pdx';
import { toMarkdown } from '../../src/rich-text/format/markdown';
import { fromMarkdown } from '../../src/rich-text/format/markdown-parse';
import { createNode, createText } from '../../src/rich-text/model/node';
import { createMark } from '../../src/rich-text/model/mark';
import type { DocNode } from '../../src/rich-text/model/types';

const t = (text: string, ...marks: string[]) => createText(text, marks.map((m) => createMark(m)));
const p = (...content: DocNode[]) => createNode('paragraph', {}, content);
const doc = (...content: DocNode[]) => createNode('doc', {}, content);
const item = (text: string) => createNode('listItem', {}, [p(t(text))]);
const cell = (text: string, header: boolean) => createNode('tableCell', { header }, [p(t(text))]);

/** Every node and mark Markdown can express, one document each. */
const cases: [string, DocNode][] = [
    ['paragraph', doc(p(t('a b')))],
    ...[1, 2, 3, 4, 5, 6].map((level): [string, DocNode] =>
        [`heading ${level}`, doc(createNode('heading', { level }, [t(`h${level}`)]))]),
    ['blockquote', doc(createNode('blockquote', {}, [p(t('quoted'))]))],
    ['code block with a language', doc(createNode('codeBlock', { language: 'ts' }, [t('const a = 1;\nlet b;')]))],
    ['bullet list', doc(createNode('bulletList', {}, [item('one'), item('two')]))],
    ['ordered list with a start', doc(createNode('orderedList', { start: 3 }, [item('three'), item('four')]))],
    ['task list', doc(createNode('taskList', {}, [
        createNode('taskItem', { checked: true }, [p(t('done'))]),
        createNode('taskItem', { checked: false }, [p(t('to do'))]),
    ]))],
    ['image with alt', doc(createNode('image', { alt: 'A cat', src: 'https://example.com/cat.png', title: '' }))],
    ['rule', doc(p(t('above')), createNode('horizontalRule'), p(t('below')))],
    ['hard break', doc(p(t('line one'), createNode('hardBreak'), t('line two')))],
    ['table with a header row', doc(createNode('table', {}, [
        createNode('tableRow', {}, [cell('Name', true), cell('Qty', true)]),
        createNode('tableRow', {}, [cell('Pens', false), cell('3', false)]),
    ]), p(t('after')))],
    ...['bold', 'italic', 'strike', 'code', 'highlight'].map((mark): [string, DocNode] =>
        [`${mark} mark`, doc(p(t('a '), t('marked', mark), t(' c')))]),
    ['link mark', doc(p(t('see '), createText('the site', [createMark('link', { href: 'https://example.com/' })]), t(' now')))],
];

describe('Markdown format: round trip', () => {
    it.each(cases)('%s: fromMarkdown(toMarkdown(doc)) is doc', (_name, d) => {
        expect(fromMarkdown(toMarkdown(d))).toEqual(d);
    });

    it('every case in one document', () => {
        const all = doc(...cases.flatMap(([, d]) => d.content));
        expect(fromMarkdown(toMarkdown(all))).toEqual(all);
    });

    it('a variable is read back from {{key}}; inside backticks it stays text', () => {
        expect(fromMarkdown('Dear {{customer.name}},')).toEqual(doc(p(
            t('Dear '), createNode('variable', { key: 'customer.name' }), t(','),
        )));
        expect(fromMarkdown('`{{customer.name}}`')).toEqual(doc(p(t('{{customer.name}}', 'code'))));
        expect(fromMarkdown('```\n{{customer.name}}\n```')).toEqual(doc(createNode('codeBlock', { language: '' }, [t('{{customer.name}}')])));
        const withVariable = doc(p(t('Dear '), createNode('variable', { key: 'customer.name' }), t(',')));
        expect(fromMarkdown(toMarkdown(withVariable))).toEqual(withVariable);
    });

    it('a link or an image whose address the URL policy refuses is read as its text, or not at all', () => {
        expect(fromMarkdown('[run](javascript:alert%281%29)')).toEqual(doc(p(t('run'))));
        expect(fromMarkdown('![x](javascript:alert%281%29)')).toEqual(doc(p(t(''))));
    });

    it('a mention is written @label and read back as text: its id has no place in Markdown', () => {
        const withMention = doc(p(t('ask '), createNode('mention', { id: 'u7', label: 'Mara Rossi', trigger: '@' })));
        expect(toMarkdown(withMention)).toBe('ask @Mara Rossi\n');
        expect(fromMarkdown(toMarkdown(withMention))).toEqual(doc(p(t('ask @Mara Rossi'))));
    });
});

type RichText = HTMLElement & {
    value: unknown;
    getHTML(): string;
    getMarkdown(): string;
    setMarkdown(markdown: string): void;
    setHTML(html: string): void;
};

/** The editor builds in a frame, and with output="markdown" once the parser's chunk is loaded. */
async function built(el: HTMLElement): Promise<void> {
    await vi.waitFor(() => expect(el.querySelector('.pdx-rt-content'), 'pdx-rich-text never built its editing area').not.toBeNull());
}

async function make(setup: (el: RichText) => void): Promise<RichText> {
    const el = document.createElement('pdx-rich-text') as RichText;
    setup(el);
    document.body.appendChild(el);
    await built(el);
    return el;
}

beforeEach(() => { document.body.innerHTML = ''; });

describe('pdx-rich-text output="markdown"', () => {
    it('reads a Markdown value', async () => {
        const el = await make(e => { e.setAttribute('output', 'markdown'); e.value = '## Title\n\nSome **bold** text'; });
        expect(el.getHTML()).toBe('<h2>Title</h2>\n<p>Some <strong>bold</strong> text</p>');
    });

    it('writes Markdown to value on an edit, equal to the value-change detail', async () => {
        const el = await make(e => e.setAttribute('output', 'markdown'));
        let last: unknown;
        el.addEventListener('value-change', (e) => { last = (e as CustomEvent).detail.value; });
        el.setHTML('<p>a <em>b</em></p><ul><li><p>c</p></li></ul>');
        expect(el.value).toBe('a *b*\n\n- c\n');
        expect(last).toBe(el.value);
    });

    it('getMarkdown and setMarkdown, on any output', async () => {
        const el = await make(() => {});
        el.setMarkdown('- [x] done');
        // Reading Markdown waits for the parser's chunk the first time.
        await vi.waitFor(() => expect(el.getMarkdown()).toBe('- [x] done\n'));
    });

    it('setMarkdown before the editor is built applies once it is', async () => {
        const el = document.createElement('pdx-rich-text') as RichText;
        document.body.appendChild(el);
        expect(el.getMarkdown()).toBe('');
        el.setMarkdown('# Early');
        await built(el);
        await vi.waitFor(() => expect(el.getHTML()).toBe('<h1>Early</h1>'));
    });
});
