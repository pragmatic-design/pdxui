// pdx-rich-text inserts special characters and emoji from a panel (#1866): a user who needed `€`, `→`
// or `✅` had to copy it from somewhere else.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EditorView } from '../../src/rich-text/view/view';
import { StarterKit } from '../../src/rich-text/extensions/starter-kit';
import { createNode, createText, readableText } from '../../src/rich-text/model/node';
import { toMarkdown } from '../../src/rich-text/format/markdown';
import { createMark } from '../../src/rich-text/model/mark';
import { createSelection, selFrom } from '../../src/rich-text/model/selection';
import { renderToolbar, parseToolbarConfig } from '../../src/rich-text/toolbar/toolbar';
import { matchesQuery } from '../../src/rich-text/symbols';
// @ts-expect-error — plain .mjs build script, no type declarations by design
import { emojiModule } from '../../scripts/gen-emoji.mjs';
import type { DocNode } from '../../src/rich-text/model/types';

const UI = join(__dirname, '..', '..');

/** An editor on «Hello», all bold, the caret after «He», with a toolbar that has the symbol button. */
function mount(): { view: EditorView; button: HTMLButtonElement } {
    const element = document.createElement('div');
    document.body.appendChild(element);
    const doc = createNode('doc', {}, [createNode('paragraph', {}, [createText('Hello', [createMark('bold')])])]) as DocNode;
    const view = new EditorView({ element, doc, extensions: [StarterKit], selection: createSelection(3) });
    const bar = document.createElement('div');
    document.body.appendChild(bar);
    renderToolbar(parseToolbarConfig('bold insertSymbol'), view, bar);
    view.focus();
    return { view, button: bar.querySelector<HTMLButtonElement>('[data-panel="symbol"]')! };
}

const panel = (): Promise<HTMLElement> => vi.waitFor(() => {
    const el = document.querySelector<HTMLElement>('.pdx-rt-symbol-popover .pdx-rt-popover-content');
    if (!el) throw new Error('the symbol panel is not open');
    return el;
});
const closed = (): Promise<void> => vi.waitFor(() => {
    if (document.querySelector('.pdx-rt-symbol-popover')) throw new Error('the symbol panel is still open');
});
/** The tab panel on screen, and its character buttons that are not hidden by a search. */
const shownPanel = (root: HTMLElement): HTMLElement => root.querySelector<HTMLElement>('[role="tabpanel"]:not([hidden])')!;
const shown = (root: HTMLElement): HTMLButtonElement[] => Array.from(shownPanel(root).querySelectorAll<HTMLButtonElement>('.pdx-rt-symbol'))
    .filter((b) => !b.hidden && !b.closest('[hidden]'));
const charButton = (root: HTMLElement, char: string): HTMLButtonElement => {
    const b = shown(root).find((x) => x.textContent === char);
    if (!b) throw new Error(`no button for ${char}`);
    return b;
};
const search = (root: HTMLElement, query: string): void => {
    const input = root.querySelector<HTMLInputElement>('input[type="search"]')!;
    input.value = query;
    input.dispatchEvent(new Event('input', { bubbles: true }));
};
const tab = (root: HTMLElement, name: string): HTMLButtonElement =>
    Array.from(root.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find((t) => t.textContent === name)!;
const key = (target: Element, k: string): void => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
};
const paragraph = (view: EditorView) => view.state.doc.content[0].content.map((n) => ({ text: n.text, marks: n.marks.map((m) => m.type) }));

afterEach(() => {
    document.body.innerHTML = '';
});

describe('pdx-rich-text — special characters and emoji', () => {
    it('picking € inserts it at the caret, inside the current marks, and closes the panel', async () => {
        const { view, button } = mount();
        button.click();
        const root = await panel();
        expect(root.closest('[role="dialog"]'), 'a named dialog').not.toBeNull();
        expect(tab(root, 'Symbols').getAttribute('aria-selected')).toBe('true');
        const euro = charButton(root, '€');
        expect(euro.getAttribute('aria-label'), 'its accessible name is the character\'s name').toBe('Euro sign');
        euro.click();
        await closed();
        expect(paragraph(view)).toEqual([{ text: 'He€llo', marks: ['bold'] }]);
        expect(selFrom(view.state.selection), 'the caret after it').toBe(4);
        expect(document.activeElement).toBe(view.contentDOM);
    });

    it('the search «arrow» finds → in Symbols, and every match is an arrow', async () => {
        const { button } = mount();
        button.click();
        const root = await panel();
        search(root, 'arrow');
        const found = shown(root);
        expect(found.map((b) => b.textContent)).toContain('→');
        expect(found.every((b) => /arrow/i.test(b.getAttribute('aria-label')!))).toBe(true);
        search(root, 'zzzz');
        expect(shown(root)).toEqual([]);
        expect(root.querySelector('[role="status"]')!.textContent).toBe('No results');
    });

    it('the search «smile» finds 😄 in Emoji, whose name says «smiling»', async () => {
        const { view, button } = mount();
        button.click();
        const root = await panel();
        tab(root, 'Emoji').click();
        await vi.waitFor(() => expect(shown(root).length).toBeGreaterThan(1000));
        search(root, 'smile');
        const grin = charButton(root, '😄');
        expect(grin.getAttribute('aria-label')).toBe('grinning face with smiling eyes');
        grin.click();
        await closed();
        expect(view.state.doc.content[0].content.map((n) => n.text).join(''), 'an emoji is text in the value').toBe('He😄llo');
        expect(readableText(view.state.doc), 'and in getText()').toBe('He😄llo');
        expect(toMarkdown(view.state.doc), 'and in Markdown, not an image').toBe('**He😄llo**\n');
    });

    it('a query matches every word by its stem, from the start of a word', () => {
        expect(matchesQuery('grinning face with smiling eyes', 'smile')).toBe(true);
        expect(matchesQuery('rightwards arrow', 'arrows right')).toBe(true);
        expect(matchesQuery('rightwards arrow', 'sm')).toBe(false);
        expect(matchesQuery('Latin small letter e with acute', 'É')).toBe(true);
        expect(matchesQuery('red heart', 'art'), 'not from the middle of a word').toBe(false);
    });

    it('the arrows move in the grid with one tab stop, Enter inserts', async () => {
        const { view, button } = mount();
        button.click();
        const root = await panel();
        const buttons = shown(root);
        expect(buttons.filter((b) => b.tabIndex === 0)).toHaveLength(1);
        buttons[0].focus();
        key(buttons[0], 'ArrowRight');
        expect(document.activeElement).toBe(buttons[1]);
        expect(buttons[1].tabIndex).toBe(0);
        expect(buttons[0].tabIndex).toBe(-1);
        key(buttons[1], 'End');
        expect(document.activeElement).toBe(buttons[buttons.length - 1]);
        key(document.activeElement!, 'Home');
        expect(document.activeElement).toBe(buttons[0]);
        const char = buttons[1].textContent!;
        buttons[1].focus();
        key(buttons[1], 'Enter');
        await closed();
        expect(view.state.doc.content[0].content.map((n) => n.text).join('')).toBe(`He${char}llo`);
    });

    it('Escape closes the panel and puts the caret back', async () => {
        const { view, button } = mount();
        button.click();
        const root = await panel();
        key(root.querySelector('input[type="search"]')!, 'Escape');
        await closed();
        expect(document.activeElement).toBe(view.contentDOM);
        expect(selFrom(view.state.selection)).toBe(3);
        expect(paragraph(view)).toEqual([{ text: 'Hello', marks: ['bold'] }]);
    });

    it('the characters picked last come first, at most sixteen', async () => {
        const { view, button } = mount();
        for (const char of ['€', '→']) {
            button.click();
            charButton(await panel(), char).click();
            await closed();
        }
        button.click();
        const root = await panel();
        const recent = shownPanel(root).querySelector<HTMLElement>('.pdx-rt-symbol-recent')!;
        expect(Array.from(recent.querySelectorAll('.pdx-rt-symbol')).slice(0, 2).map((b) => b.textContent)).toEqual(['→', '€']);
        expect(recent.querySelectorAll('.pdx-rt-symbol').length).toBeLessThanOrEqual(16);
        expect(view.state.doc.content[0].content.map((n) => n.text).join('')).toBe('He€→llo');
    });
});

describe('the emoji data', () => {
    it('the generated module is what the script makes of the checked-in Unicode file', () => {
        const source = readFileSync(join(UI, 'scripts', 'emoji-test.txt'), 'utf8');
        const committed = readFileSync(join(UI, 'src', 'rich-text', 'emoji', 'emoji-data.generated.ts'), 'utf8');
        expect(committed, 'out of date — run: node packages/ui/scripts/gen-emoji.mjs').toBe(emojiModule(source));
    });

    it('holds fully-qualified emoji only, without skin-tone or hair variants', async () => {
        const { EMOJI_GROUPS } = await import('../../src/rich-text/emoji/emoji-data.generated');
        const all = EMOJI_GROUPS.flatMap(([, entries]) => entries.map((e) => e.slice(0, e.indexOf(' '))));
        expect(all.length).toBeGreaterThan(1500);
        expect(all.filter((c) => /[\u{1F3FB}-\u{1F3FF}\u{1F9B0}-\u{1F9B3}]/u.test(c))).toEqual([]);
        expect(all).toContain('❤️');
        expect(all, 'the unqualified ❤ is left out').not.toContain('❤');
    });
});
