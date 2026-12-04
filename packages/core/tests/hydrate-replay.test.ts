// An event on a generated page before its component is live is replayed, not lost (#1626).
//
// A host the server wrote waits, unmounted, until its component's definition runs — a route chunk
// still loading, a module not evaluated yet. A click there reached no listener and nothing dispatched
// it again: «Open Dialog» clicked at once opened nothing. The hydrating app now hears `click`,
// `submit`, `input`, `change`, `keydown` and `focusin` on a host not hydrated yet, and dispatches each
// again on its element once every host around it is live — what `@hydrate trigger;` already did for
// its own first event (later.ts), made the default.

import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { html } from '../src/renderer/template';
import { renderToString } from '../src/server/render-string';
import { installHydration } from '../src/hydrate/host';
import { signal } from '../src/reactivity/signal';
import { component } from '../src/component/component';

const clicks = signal(0);
const typed = signal('');
const keys: string[] = [];

/** The same component, under the tag the server rendered and under the one defined after the event. */
function define(tag: string): void {
    component(tag, {
        render: () => html`<button @click=${() => clicks.set((n) => n + 1)}>${clicks}</button>
            <input @input=${(e: Event) => typed.set((e.target as HTMLInputElement).value)} @keydown=${(e: KeyboardEvent) => keys.push(e.key)} />
            <a href="#elsewhere">elsewhere</a>`,
    });
}

beforeAll(() => {
    installHydration();
    define('hr-early');
});

const pages: HTMLElement[] = [];
afterEach(() => { for (const p of pages.splice(0)) p.remove(); clicks.set(0); typed.set(''); keys.length = 0; });

let next = 0;
/**
 * The server's markup for one host, under a tag no definition has run for yet, in the page. Returns
 * the box and the function that defines the tag, as a late chunk would.
 */
function generatedNotLive(): { box: HTMLElement; tag: string; arrive: () => void } {
    const tag = `hr-late-${next++}`;
    const box = document.createElement('div');
    box.innerHTML = renderToString(() => html`<hr-early></hr-early>`).replaceAll('hr-early', tag);
    document.body.appendChild(box);
    pages.push(box);
    return { box, tag, arrive: () => define(tag) };
}

describe('an event before the host is live', () => {
    it('a click is held, then dispatched again once the host is adopted: it counts once', () => {
        const { box, tag, arrive } = generatedNotLive();
        const host = box.querySelector(tag)!;
        const button = host.querySelector('button')!;
        expect(host.hasAttribute('data-pdx-ssr')).toBe(true);
        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        button.dispatchEvent(event);
        expect(event.defaultPrevented, 'the click was not held for the replay').toBe(true);
        expect(clicks()).toBe(0);
        arrive();
        expect(host.hasAttribute('data-pdx-ssr')).toBe(false);
        expect(host.querySelector('button'), 'the host rendered afresh instead of adopting its markup').toBe(button);
        expect(clicks(), 'the click before the host was live was lost, or counted twice').toBe(1);
        expect(button.textContent).toBe('1');
    });

    it('what was typed reaches the binding, and the keys are replayed in order', () => {
        const { box, tag, arrive } = generatedNotLive();
        const field = box.querySelector(tag)!.querySelector('input')!;
        field.value = 'ab';
        field.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
        field.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', bubbles: true }));
        field.dispatchEvent(new Event('input', { bubbles: true }));
        expect(typed()).toBe('');
        arrive();
        expect(typed()).toBe('ab');
        expect(keys).toEqual(['a', 'b']);
    });

    it('a link is left to the browser: its click is not held', () => {
        const { box, tag } = generatedNotLive();
        const link = box.querySelector(tag)!.querySelector('a')!;
        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        link.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
    });

    it('control — a click on a live host is neither held nor replayed', () => {
        const { box, tag, arrive } = generatedNotLive();
        arrive();
        const button = box.querySelector(tag)!.querySelector('button')!;
        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        button.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        expect(clicks()).toBe(1);
    });
});
