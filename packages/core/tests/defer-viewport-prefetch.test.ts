// `@defer (viewport)` loaded its code when the block came into the viewport: a reader who scrolled met
// the placeholder and waited for the download there. What is under the fold is not what the page
// needs to paint, and it is not a surprise either: the code is now asked for when the browser is idle,
// right after the page is shown, and the viewport only decides when the block is rendered. A prefetch
// the author wrote is the one that counts, and a connection that saves data is asked for nothing.

import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { html } from '../src/renderer/template';
import { defer } from '../src/renderer/defer';
import { resetLoadQueue } from '../src/renderer/load-queue';

type Callback = (entries: { target: Element; isIntersecting: boolean }[]) => void;
let observers: { callback: Callback; targets: Set<Element> }[] = [];
const RealObserver = globalThis.IntersectionObserver;

beforeEach(() => {
    observers = [];
    globalThis.IntersectionObserver = class {
        private readonly self: (typeof observers)[number];
        constructor(callback: Callback) { this.self = { callback, targets: new Set() }; observers.push(this.self); }
        observe(target: Element) { this.self.targets.add(target); }
        unobserve(target: Element) { this.self.targets.delete(target); }
        disconnect() { this.self.targets.clear(); }
        takeRecords() { return []; }
    } as unknown as typeof IntersectionObserver;
});
afterEach(() => {
    globalThis.IntersectionObserver = RealObserver;
    Reflect.deleteProperty(navigator, 'connection');
    resetLoadQueue();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

/** Long enough for the idle trigger, the queue's own idle step and the load's microtasks. */
const idle = () => new Promise((r) => setTimeout(r, 120));
const scrollIntoView = (): void => {
    for (const o of observers) if (o.targets.size) o.callback([...o.targets].map((target) => ({ target, isIntersecting: true })));
};

function mount(options: Parameters<typeof defer>[0]) {
    const box = document.createElement('div');
    document.body.appendChild(box);
    let loads = 0;
    box.appendChild(defer(options, () => { loads++; return Promise.resolve({}); }, () => html`<i class="body">body</i>`));
    return { box, loads: () => loads };
}

describe('@defer (viewport) asks for its code at idle', () => {
    it('the code is loaded while the block is still under the fold, and nothing is rendered', async () => {
        const { box, loads } = mount({ trigger: 'viewport' });
        await idle();
        expect(loads(), 'loaded at idle').toBe(1);
        expect(box.querySelector('.body'), 'not rendered: the block is not in the viewport').toBeNull();
        scrollIntoView();
        await idle();
        expect(box.querySelector('.body'), 'rendered when it comes into the viewport').not.toBeNull();
        expect(loads(), 'with the code already there').toBe(1);
    });

    it('a viewport trigger combined with another is the same', async () => {
        const { loads } = mount({ trigger: 'viewport | timer(60000)' });
        await idle();
        expect(loads()).toBe(1);
    });

    it('a prefetch the author wrote is the one that counts', async () => {
        const never = mount({ trigger: 'viewport', prefetchWhen: () => false });
        const interaction = mount({ trigger: 'viewport', prefetch: 'interaction' });
        await idle();
        expect(never.loads(), '`prefetch when (false)`').toBe(0);
        expect(interaction.loads(), '`prefetch interaction`, and nobody touched it').toBe(0);
    });

    it('a trigger that is not the viewport keeps loading when it fires', async () => {
        const { loads } = mount({ trigger: 'interaction' });
        await idle();
        expect(loads()).toBe(0);
    });

    it.each([{ saveData: true }, { effectiveType: '2g' }, { effectiveType: 'slow-2g' }])(
        'a connection that is %o is asked for nothing until the block is in the viewport', async (connection) => {
            Object.defineProperty(navigator, 'connection', { value: connection, configurable: true });
            const { box, loads } = mount({ trigger: 'viewport' });
            await idle();
            expect(loads()).toBe(0);
            scrollIntoView();
            await idle();
            expect(loads()).toBe(1);
            expect(box.querySelector('.body')).not.toBeNull();
        });
});
