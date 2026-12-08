// What the link and image popovers of pdx-rich-text say comes from the component strings (#1697).
//
// They replaced the browser's prompt, whose questions were translatable but whose buttons were the
// browser's: an Italian app now gets the fields, the buttons and the refusals in Italian, and a change
// of language while the popover is open reaches it.

import { describe, it, expect, afterEach, vi } from 'vitest';
import { setComponentStrings, clearComponentStrings } from '@pdxui/core';
import { EditorView } from '../../src/rich-text/view/view';
import { StarterKit } from '../../src/rich-text/extensions/starter-kit';
import { createNode, createText } from '../../src/rich-text/model/node';
import { createSelection } from '../../src/rich-text/model/selection';
import { openLinkPopover } from '../../src/rich-text/view/link-popover';
import { openImagePopover } from '../../src/rich-text/view/image-popover';
import '../../src/shared/i18n';

function viewWith(anchor: number, head = anchor): EditorView {
    const element = document.createElement('div');
    document.body.appendChild(element);
    const doc = createNode('doc', {}, [createNode('paragraph', {}, [createText('abc')])]);
    return new EditorView({ element, doc, extensions: [StarterKit], selection: createSelection(anchor, head) });
}

const opened = (selector: string): Promise<HTMLElement> => vi.waitFor(() => {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) throw new Error(`${selector} is not open`);
    return el;
});
/** The visible words of a popover: its title, labels and buttons. */
const words = (root: HTMLElement): string[] =>
    Array.from(root.querySelectorAll('.pdx-rt-popover-title, label, button')).map((el) => el.textContent!.trim()).filter(Boolean);

afterEach(() => {
    document.body.innerHTML = '';
    clearComponentStrings();
});

describe('pdx-rich-text: the link and image popovers are translatable', () => {
    it('the control: with no override the popovers speak English', async () => {
        openLinkPopover(viewWith(1, 3));
        const form = await opened('.pdx-rt-link-form');
        expect(words(form)).toEqual(['Link', 'Link URL', 'Text', 'Open in a new tab', 'Apply', 'Cancel']);
    });

    it('the link popover takes its title, labels, buttons and refusal from rich-text strings', async () => {
        setComponentStrings('rich-text', {
            link: 'Collegamento', linkUrl: 'URL del collegamento', linkText: 'Testo', linkNewTab: 'Apri in una nuova scheda',
            apply: 'Applica', cancel: 'Annulla', invalidUrl: 'Inserisci un indirizzo valido',
        });
        openLinkPopover(viewWith(1, 3));
        const form = await opened('.pdx-rt-link-form');
        expect(words(form)).toEqual(['Collegamento', 'URL del collegamento', 'Testo', 'Apri in una nuova scheda', 'Applica', 'Annulla']);
        form.querySelector<HTMLInputElement>('[name="href"]')!.value = 'javascript:alert(1)';
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        expect(form.querySelector('.pdx-rt-popover-error')!.textContent).toBe('Inserisci un indirizzo valido');
    });

    it('the image popover takes its labels and refusals from rich-text strings', async () => {
        setComponentStrings('rich-text', {
            image: 'Inserisci immagine', imageUrl: 'URL dell\'immagine', imageAlt: 'Testo alternativo',
            imageDecorative: 'Decorativa', imageWidth: 'Larghezza (px)', insert: 'Inserisci', cancel: 'Annulla',
            altRequired: 'Descrivi l\'immagine',
        });
        openImagePopover(viewWith(2));
        const form = await opened('.pdx-rt-image-form');
        const popover = form.closest<HTMLElement>('.pdx-rt-image-popover')!;
        expect(words(popover)).toEqual(['Inserisci immagine', 'URL dell\'immagine', 'Testo alternativo', 'Decorativa', 'Larghezza (px)', 'Inserisci', 'Annulla']);
        form.querySelector<HTMLInputElement>('[name="src"]')!.value = 'https://example.com/a.png';
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        const alt = form.querySelector<HTMLInputElement>('[name="alt"]')!;
        expect(document.getElementById(alt.getAttribute('aria-describedby')!)!.textContent).toBe('Descrivi l\'immagine');
    });

    it('a change of language while the popover is open reaches it', async () => {
        openLinkPopover(viewWith(1, 3));
        const form = await opened('.pdx-rt-link-form');
        setComponentStrings('rich-text', { linkUrl: 'URL del collegamento', apply: 'Applica' });
        await vi.waitFor(() => expect(words(form)).toContain('URL del collegamento'));
        expect(words(form)).toContain('Applica');
    });
});
