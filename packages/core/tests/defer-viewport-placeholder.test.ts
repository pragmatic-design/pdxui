// `@defer (viewport)` watched one point: a 1px sentinel at the start of the block. A page that arrives
// with a tall placeholder on screen and its start more than the margin above the viewport — a link to
// an anchor below it, a scroll restored, a field under it scrolled into view — never loaded the block:
// the placeholder was on screen, and the point was not. The placeholder is what the reader sees, so
// the block is in the viewport when any of it is.
//
// The browser's geometry is played by a fake observer: it says of each element what the test tells it.

import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { html } from '../src/renderer/template';
import { defer } from '../src/renderer/defer';
import { resetLoadQueue } from '../src/renderer/load-queue';

type Callback = (entries: { target: Element; isIntersecting: boolean }[]) => void;
let observers: { callback: Callback; targets: Set<Element>; disconnected: boolean }[] = [];
const RealObserver = globalThis.IntersectionObserver;

beforeEach(() => {
    observers = [];
    // The trigger alone: a connection that saves data is not prefetched on, so the code is loaded
    // when the block is seen and not before (defer-viewport-prefetch.test.ts holds the other half).
    Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true });
    globalThis.IntersectionObserver = class {
        private readonly self: (typeof observers)[number];
        constructor(callback: Callback) {
            this.self = { callback, targets: new Set(), disconnected: false };
            observers.push(this.self);
        }
        observe(target: Element) { this.self.targets.add(target); }
        unobserve(target: Element) { this.self.targets.delete(target); }
        disconnect() { this.self.disconnected = true; this.self.targets.clear(); }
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

const settle = () => new Promise((r) => setTimeout(r, 20));

/** Tell every live observer which of its targets the browser sees. */
function see(visible: (target: Element) => boolean): void {
    for (const o of observers.filter((o) => !o.disconnected)) {
        const entries = [...o.targets].map((target) => ({ target, isIntersecting: visible(target) }));
        if (entries.length) o.callback(entries);
    }
}

function mount(placeholder: (() => unknown) | undefined) {
    const box = document.createElement('div');
    document.body.appendChild(box);
    let loads = 0;
    box.appendChild(defer({ trigger: 'viewport', ...(placeholder ? { placeholder } : {}) } as Parameters<typeof defer>[0],
        () => { loads++; return Promise.resolve({}); }, () => html`<i class="body">body</i>`));
    return { box, loads: () => loads };
}

describe('@defer (viewport): the placeholder is the block on screen', () => {
    it('loads when the placeholder is seen and the start of the block is not', async () => {
        const { box, loads } = mount(() => html`<div class="skeleton" style="block-size:16rem"></div>`);
        await settle();
        const skeleton = box.querySelector('.skeleton')!;
        expect(skeleton, 'the placeholder is drawn').not.toBeNull();
        // The reader landed below the start: the 1px point is above the margin, the skeleton on screen.
        see((target) => target === skeleton);
        await settle();
        expect(loads(), 'the block loaded').toBe(1);
        expect(box.querySelector('.body'), 'and drew its body').not.toBeNull();
    });

    it('still loads from its start, with or without a placeholder', async () => {
        for (const placeholder of [undefined, () => html`<div class="skeleton"></div>`]) {
            const { box, loads } = mount(placeholder);
            await settle();
            see((target) => !target.classList.contains('skeleton'));
            await settle();
            expect(loads(), placeholder ? 'with a placeholder' : 'with none').toBe(1);
            box.remove();
        }
    });

    it('nothing on screen loads nothing, and the watch ends once the block has loaded', async () => {
        const { box, loads } = mount(() => html`<div class="skeleton"></div>`);
        await settle();
        see(() => false);
        await settle();
        expect(loads()).toBe(0);
        see((target) => target === box.querySelector('.skeleton'));
        await settle();
        expect(loads()).toBe(1);
        expect(observers.filter((o) => !o.disconnected).length, 'no observer left watching').toBe(0);
    });
});
