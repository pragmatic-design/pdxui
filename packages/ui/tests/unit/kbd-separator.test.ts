// The "+" of a combination is an element between the keys, not inside the second one (#1499).
//
// It was `.pdx-kbd + .pdx-kbd::before { content: '+' }`: a ::before is inside its element's box, so
// Ctrl+C rendered as the keys "Ctrl" and "+C". The separator is now a span of its own, hidden from
// assistive technology, and a visually hidden "+" keeps the combination's text "Ctrl+C" for it.
import { describe, it, expect, afterEach } from 'vitest';
import '../../src/kbd/pdx-kbd.pdx';

function mount(html: string): HTMLElement {
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    return host;
}

afterEach(() => { document.body.innerHTML = ''; });

/** The text assistive technology is given: every node outside an aria-hidden subtree. */
function spoken(el: Element): string {
    let out = '';
    const walk = (n: Node) => {
        if (n.nodeType === Node.TEXT_NODE) { out += n.textContent; return; }
        if (n instanceof Element && n.getAttribute('aria-hidden') === 'true') return;
        n.childNodes.forEach(walk);
    };
    walk(el);
    return out.replace(/\s+/g, '');
}

describe('pdx-kbd: a combination\'s separator', () => {
    it('is an aria-hidden element between each two keys, outside both', () => {
        const host = mount('<pdx-kbd keys="Ctrl+Shift+P"></pdx-kbd>');
        const combo = host.querySelector('.pdx-kbd-combo')!;
        const seps = combo.querySelectorAll('.pdx-kbd-sep');
        expect(seps.length).toBe(2);
        for (const sep of seps) {
            expect(sep.getAttribute('aria-hidden')).toBe('true');
            expect(sep.closest('.pdx-kbd'), 'a separator inside a key').toBeNull();
            expect(sep.previousElementSibling?.classList.contains('pdx-kbd')).toBe(true);
        }
        expect([...combo.querySelectorAll('.pdx-kbd')].map((k) => k.textContent!.trim())).toEqual(['Ctrl', 'Shift', 'P']);
    });

    it('leaves the combination\'s text for assistive technology Ctrl+Shift+P', () => {
        const host = mount('<pdx-kbd keys="Ctrl+Shift+P"></pdx-kbd>');
        expect(spoken(host.querySelector('.pdx-kbd-combo')!)).toBe('Ctrl+Shift+P');
    });

    it('draws none for a single key', () => {
        const host = mount('<pdx-kbd keys="K"></pdx-kbd>');
        expect(host.querySelectorAll('.pdx-kbd-sep').length).toBe(0);
    });
});
