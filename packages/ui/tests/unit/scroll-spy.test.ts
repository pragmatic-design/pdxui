import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/scroll-spy/pdx-scroll-spy.pdx';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

function track() {
    const targets = new Set<Element>();
    vi.stubGlobal('IntersectionObserver', class {
        observed = new Set<Element>();
        observe(el: Element) { targets.add(el); this.observed.add(el); }
        disconnect() { for (const el of this.observed) targets.delete(el); }
    });
    return targets;
}

function mount(id: string) {
    const host = document.createElement('pdx-scroll-spy');
    const link = document.createElement('a');
    link.dataset.spyLink = '';
    link.href = '#' + id;
    const target = document.createElement('section');
    target.dataset.section = id;
    target.id = id;
    host.append(link, target);
    document.body.append(host);
    return { host, target, link };
}

it('only observes its own sections, including later additions', async () => {
    const targets = track();
    const outside = document.createElement('div');
    outside.dataset.section = 'unrelated';
    document.body.append(outside);
    const { host, target } = mount('one');
    await tick(40);
    expect([...targets]).toEqual([target]);
    const second = document.createElement('section');
    second.dataset.section = 'two';
    host.append(second);
    await tick(40);
    expect([...targets]).toEqual([target, second]);
    target.remove();
    await tick(40);
    expect([...targets]).toEqual([second]);
});

it('does not bind a document observer after teardown before the first frame', async () => {
    const targets = track();
    const outside = document.createElement('div');
    outside.dataset.section = 'external';
    document.body.append(outside);
    const { host } = mount('removed');
    host.remove();
    await tick(40);
    expect(targets.size).toBe(0);
});

it('keeps external selectors usable for a stand-alone controller', async () => {
    const targets = track();
    const outside = document.createElement('div');
    outside.id = 'external-section';
    const host = document.createElement('pdx-scroll-spy');
    host.setAttribute('section-selector', '#external-section');
    document.body.append(outside, host);
    await tick(40);
    expect([...targets]).toEqual([outside]);
    host.remove();
    await tick(40);
    expect(targets.size).toBe(0);
});

it('allows a local link to target an external article by selector', async () => {
    const targets = track();
    const outside = document.createElement('article');
    outside.id = 'external';
    const host = document.createElement('pdx-scroll-spy');
    host.setAttribute('section-selector', '#external');
    const link = document.createElement('a');
    link.dataset.spyLink = '';
    link.href = '#external';
    host.append(link);
    document.body.append(outside, host);
    await tick(40);
    expect([...targets]).toEqual([outside]);
});

it('keeps the href fragment ahead of a fallback data target', async () => {
    track();
    const { link, target } = mount('article');
    link.dataset.spyTarget = 'fallback';
    const scroll = vi.fn();
    target.scrollIntoView = scroll;
    await tick(40);
    link.click();
    expect(scroll).toHaveBeenCalledOnce();
});
