// pdx-rich-text's HTML source view (#1867): an editable textarea, filled with the document's HTML.
// Leaving it — the source button again, `toggleSource`, or the editor losing focus — reads the text
// back through the path a pasted HTML takes, the cleanup and the shared whitelist, and replaces the
// document in one undo step. Nothing the whitelist refuses survives, and nothing is written to `value`
// while the text is being typed.
//
// (`rich-text-source.test.ts` is the DataSource `source` binding, not this view.)
import { describe, it, expect, afterEach, vi } from 'vitest';
import '../../src/rich-text/pdx-rich-text.pdx';

type RichText = HTMLElement & {
    value: unknown;
    execCommand(name: string): boolean | undefined;
    getHTML(): string;
};

/** The editor builds in requestAnimationFrame: wait for its toolbar and editing area, frame by frame. */
async function built(el: HTMLElement): Promise<void> {
    for (let i = 0; i < 20; i++) {
        if (el.querySelector('.pdx-rt-content') && el.querySelector('.pdx-rt-toolbar-btn')) return;
        await new Promise(r => requestAnimationFrame(r));
    }
    throw new Error('pdx-rich-text never built');
}

async function editor(html: string, attrs: Record<string, string> = {}): Promise<RichText> {
    const el = document.createElement('pdx-rich-text') as RichText;
    el.setAttribute('output', 'html');
    el.setAttribute('toolbar', 'bold italic | heading | undo redo | source');
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.value = html;
    document.body.appendChild(el);
    await built(el);
    return el;
}

const source = (el: HTMLElement): HTMLTextAreaElement | null => el.querySelector('textarea.pdx-rt-source');
const sourceButton = (el: HTMLElement): HTMLElement => el.querySelector('[data-command="toggleSource"]')!;
/** Open the source view and wait for it: its module is a chunk loaded the first time it opens. */
async function open(el: RichText, press: () => unknown = () => el.execCommand('toggleSource')): Promise<void> {
    press();
    await vi.waitFor(() => expect(source(el)).not.toBeNull());
}
function type(area: HTMLTextAreaElement, text: string): void {
    area.value = text;
    area.dispatchEvent(new Event('input', { bubbles: true }));
}

afterEach(() => { document.body.innerHTML = ''; });

describe('pdx-rich-text source view', () => {
    it('is a textarea filled with the document, one block per line, named and not spell-checked', async () => {
        const el = await editor('<p>a <strong>b</strong></p><p>c</p>');
        await open(el);
        const area = source(el)!;
        expect(area).not.toBeNull();
        expect(area.value).toBe('<p>a <strong>b</strong></p>\n<p>c</p>');
        expect(area.getAttribute('spellcheck')).toBe('false');
        expect(area.getAttribute('aria-label')).toBe('HTML source');
        expect(area.readOnly).toBe(false);
        expect(el.querySelector<HTMLElement>('.pdx-rt-content')!.style.display).toBe('none');
    });

    it('an edit becomes the document when the view is left, and one undo gives the old one back', async () => {
        const el = await editor('<p>a</p>');
        await open(el);
        type(source(el)!, '<h2>a</h2>');
        el.execCommand('toggleSource');
        expect(source(el)).toBeNull();
        expect(el.getHTML()).toBe('<h2>a</h2>');
        expect(el.value).toBe('<h2>a</h2>');
        el.execCommand('undo');
        expect(el.getHTML()).toBe('<p>a</p>');
    });

    it('what the whitelist refuses does not survive: no handler, no script', async () => {
        const el = await editor('<p>x</p>');
        await open(el);
        type(source(el)!, '<p onclick="x()">a</p><script>alert(1)</script>');
        el.execCommand('toggleSource');
        expect(el.getHTML()).toBe('<p>a</p>');
        expect(el.querySelector('.pdx-rt-content [onclick], .pdx-rt-content script')).toBeNull();
    });

    it('an image handler and a javascript: link do not survive either', async () => {
        const el = await editor('<p>x</p>');
        await open(el);
        type(source(el)!, '<p><a href="javascript:alert(1)">a</a><img src="x" onerror="alert(1)"></p>');
        el.execCommand('toggleSource');
        const content = el.querySelector('.pdx-rt-content')!;
        expect(content.querySelector('[onerror]')).toBeNull();
        expect(content.querySelector('a[href^="javascript" i]')).toBeNull();
        expect(el.getHTML()).not.toMatch(/onerror|javascript:/i);
        // The control: the link's text and the image came through, without what made them unsafe.
        // The link keeps its text with the URL emptied by sanitizeUrl; the image keeps its source.
        expect(el.getHTML()).toBe('<p><a href="">a</a><figure data-pdx-align="center"><img src="x" /></figure></p>');
    });

    it('leaving it unchanged adds no undo step', async () => {
        const el = await editor('<p>a</p>');
        await open(el);
        type(source(el)!, '<h2>a</h2>');
        el.execCommand('toggleSource');
        await open(el);
        el.execCommand('toggleSource');
        // The second visit changed nothing: one undo goes back past the first one's edit.
        el.execCommand('undo');
        expect(el.getHTML()).toBe('<p>a</p>');
    });

    it('while it is open every other toolbar item is aria-disabled, and the source button is pressed', async () => {
        const el = await editor('<p>a</p>');
        await open(el, () => sourceButton(el).click());
        const others = Array.from(el.querySelectorAll<HTMLElement>('.pdx-rt-toolbar-btn'))
            .filter((b) => b.dataset.command !== 'toggleSource');
        expect(others.length).toBeGreaterThan(3);
        for (const b of others) expect(b.getAttribute('aria-disabled'), b.dataset.command ?? b.dataset.menu).toBe('true');
        expect(sourceButton(el).getAttribute('aria-pressed')).toBe('true');

        sourceButton(el).click();
        expect(el.querySelector('[data-command="toggleBold"]')!.hasAttribute('aria-disabled')).toBe(false);
        expect(sourceButton(el).getAttribute('aria-pressed')).toBe('false');
    });

    it('typing writes no value; losing focus commits the edit, so a form sees it', async () => {
        const el = await editor('<p>a</p>');
        const changes: unknown[] = [];
        el.addEventListener('value-change', (e) => changes.push((e as CustomEvent).detail.value));
        await open(el);
        const area = source(el)!;
        type(area, '<p>b</p>');
        expect(changes).toEqual([]);
        expect(el.value).toBe('<p>a</p>');

        area.dispatchEvent(new FocusEvent('blur'));
        expect(el.value).toBe('<p>b</p>');
        expect(changes).toEqual(['<p>b</p>']);
        // Still open, and showing what was kept.
        expect(source(el)!.value).toBe('<p>b</p>');
    });

    it('in readonly the textarea is readonly', async () => {
        const el = await editor('<p>a</p>', { readonly: '' });
        await open(el);
        expect(source(el)!.readOnly).toBe(true);
    });
});
