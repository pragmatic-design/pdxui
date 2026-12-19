// pdx-tabs mount="lazy" and mount="unmount" keep panels' content out of the page (#1957).
//
// `lazy`: a panel's content is in the page from the first time its tab opens, then kept.
// `unmount`: only the open tab's content is in the page; leaving a tab takes its content out, which
// destroys the components in it, and opening it again puts it back. Whether a lazy panel's
// components mount before their tab opens is a Chromium question (happy-dom connects children before
// their parent): packages/responsive/tests/integration/ui-components/tabs-mount.spec.ts measures it.
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/tabs/pdx-tabs.pdx';

type Tabs = HTMLElement & { select(v: string): void; mount: string };

async function createTabs(mount: string, value = ''): Promise<Tabs> {
    const el = document.createElement('pdx-tabs') as Tabs;
    el.setAttribute('mount', mount);
    if (value) el.setAttribute('value', value);
    el.innerHTML = `
        <div role="tablist">
            <button data-tab="one">One</button>
            <button data-tab="two">Two</button>
            <button data-tab="three">Three<span data-tab-close>×</span></button>
        </div>
        <div data-tab-panel="one"><p data-test="c-one">Content one</p></div>
        <div data-tab-panel="two"><p data-test="c-two">Content two</p></div>
        <div data-tab-panel="three"><p data-test="c-three">Content three</p></div>`;
    document.body.appendChild(el);
    await tick(50);
    return el;
}

const has = (el: Element, v: string) => el.querySelector(`[data-test="c-${v}"]`) !== null;

beforeEach(cleanup);

describe('pdx-tabs mount="lazy"', () => {
    it('puts a panel\'s content in the page when its tab first opens, and keeps it', async () => {
        const el = await createTabs('lazy');
        expect([has(el, 'one'), has(el, 'two'), has(el, 'three')]).toEqual([true, false, false]);
        el.select('two');
        await tick();
        expect(has(el, 'two')).toBe(true);
        el.select('one');
        await tick();
        expect([has(el, 'one'), has(el, 'two'), has(el, 'three')]).toEqual([true, true, false]);
    });

    it('starts from the tab its value names', async () => {
        const el = await createTabs('lazy', 'three');
        expect([has(el, 'one'), has(el, 'two'), has(el, 'three')]).toEqual([false, false, true]);
    });
});

describe('pdx-tabs mount="unmount"', () => {
    it('keeps only the open tab\'s content in the page', async () => {
        const el = await createTabs('unmount');
        el.select('two');
        await tick();
        expect([has(el, 'one'), has(el, 'two'), has(el, 'three')]).toEqual([false, true, false]);
        el.select('one');
        await tick();
        expect([has(el, 'one'), has(el, 'two'), has(el, 'three')]).toEqual([true, false, false]);
    });

    it('destroys the components in a panel it leaves, and mounts them afresh on return', async () => {
        const el = await createTabs('unmount');
        let connected = 0;
        let disconnected = 0;
        class Probe extends HTMLElement {
            connectedCallback() { connected++; }
            disconnectedCallback() { disconnected++; }
        }
        customElements.define('tabs-mount-probe', Probe);
        el.querySelector('[data-tab-panel="one"]')!.appendChild(document.createElement('tabs-mount-probe'));
        expect(connected).toBe(1);
        el.select('two');
        await tick();
        expect(disconnected).toBe(1);
        el.select('one');
        await tick();
        expect(connected).toBe(2);
    });

    it('drops the content of a tab that is closed', async () => {
        const el = await createTabs('unmount');
        (el.querySelector('[data-tab="three"] [data-tab-close]') as HTMLElement).click();
        await tick();
        expect(el.querySelector('[data-tab-panel="three"]')).toBeNull();
        expect(has(el, 'three')).toBe(false);
    });
});

describe('pdx-tabs: the content kept out goes back', () => {
    it('to every panel when the mount turns eager', async () => {
        const el = await createTabs('lazy');
        el.mount = 'eager';
        el.select('two');
        await tick();
        expect([has(el, 'one'), has(el, 'two'), has(el, 'three')]).toEqual([true, true, true]);
    });

    it('to its panel when the tabs are destroyed, so a mount that follows starts from it', async () => {
        const el = await createTabs('unmount');
        el.remove();
        expect([has(el, 'one'), has(el, 'two'), has(el, 'three')]).toEqual([true, true, true]);
    });

    it('the control: eager keeps every panel\'s content in the page', async () => {
        const el = await createTabs('eager');
        el.select('two');
        await tick();
        expect([has(el, 'one'), has(el, 'two'), has(el, 'three')]).toEqual([true, true, true]);
    });
});
