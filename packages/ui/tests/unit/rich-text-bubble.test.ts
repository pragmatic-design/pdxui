// pdx-rich-text's bubble toolbar shows what `toolbar` names (#1869). With `toolbar-mode="bubble"` the
// prop was not read: the bubble had a fixed set of buttons no app could change.
import { describe, it, expect, beforeEach } from 'vitest';
import '../../src/rich-text/pdx-rich-text.pdx';

const settle = (ms = 100): Promise<void> => new Promise(r => setTimeout(r, ms));

async function mountBubble(toolbar?: string): Promise<HTMLElement> {
    const el = document.createElement('pdx-rich-text');
    el.setAttribute('toolbar-mode', 'bubble');
    if (toolbar !== undefined) el.setAttribute('toolbar', toolbar);
    document.body.appendChild(el);
    await settle();
    return el;
}

/** What each button of the bubble does: its command, or the panel it opens. */
function bubbleButtons(): string[] {
    const bubble = document.querySelector<HTMLElement>('.pdx-rt-bubble');
    expect(bubble, 'no bubble toolbar').toBeTruthy();
    return Array.from(bubble!.querySelectorAll<HTMLElement>('.pdx-rt-toolbar-btn'))
        .map(b => b.dataset.command || `panel:${b.dataset.panel}`);
}

describe('pdx-rich-text bubble toolbar — configured by `toolbar` (#1869)', () => {
    beforeEach(() => { document.body.innerHTML = ''; });

    it('toolbar="bold italic" gives a bubble with exactly those two buttons', async () => {
        await mountBubble('bold italic');
        expect(bubbleButtons()).toEqual(['toggleBold', 'toggleItalic']);
    });

    it('a preset name works as for the top toolbar', async () => {
        await mountBubble('compact');
        expect(bubbleButtons()).toEqual(['toggleBold', 'toggleItalic', 'panel:link', 'undo', 'redo']);
    });

    it('with `toolbar` left at its default, the bubble keeps its set', async () => {
        await mountBubble();
        expect(bubbleButtons()).toEqual(['toggleBold', 'toggleItalic', 'toggleUnderline', 'toggleStrike', 'panel:link', 'toggleHighlight', 'toggleCode']);
    });

    it('toolbar="false" keeps the bubble and its set: in bubble mode it only ever turned the top bar off', async () => {
        await mountBubble('false');
        expect(bubbleButtons()).toEqual(['toggleBold', 'toggleItalic', 'toggleUnderline', 'toggleStrike', 'panel:link', 'toggleHighlight', 'toggleCode']);
    });

    it('the bubble has no More button: it is as wide as its buttons', async () => {
        await mountBubble('full');
        expect(document.querySelector('.pdx-rt-bubble [data-menu="more"]')).toBeNull();
    });

    it('a new `toolbar` rebuilds the bubble with the new set', async () => {
        const el = await mountBubble('bold italic');
        el.setAttribute('toolbar', 'bold');
        await settle();
        expect(document.querySelectorAll('.pdx-rt-bubble').length, 'the old bubble was left behind').toBe(1);
        expect(bubbleButtons()).toEqual(['toggleBold']);
    });
});
