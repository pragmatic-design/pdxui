import { afterEach, expect, it, vi } from 'vitest';
import { cleanup } from './helpers';
import '../../src/empty-state/pdx-empty-state.pdx';
import '../../src/scroll-area/pdx-scroll-area.pdx';
import '../../src/block-ui/pdx-block-ui.pdx';
import '../../src/button/pdx-button.pdx';
import '../../src/copy-button/pdx-copy-button.pdx';
import '../../src/bottom-nav/pdx-bottom-nav.pdx';
import '../../src/breadcrumb/pdx-breadcrumb.pdx';
import '../../src/icon/pdx-icon.pdx';

const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
async function attach(tag: string, props: Record<string, unknown> = {}) {
    const host = Object.assign(document.createElement('pdx-' + tag), props);
    document.body.append(host);
    await frame();
    return host;
}

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

it('keeps actionable nodes when selection or the separator changes', async () => {
    const items = [{ key: 'a', label: 'Alpha', icon: 'home', href: '/a' }, { key: 'b', label: 'Beta', icon: 'user' }];
    const bar = await attach('bottom-nav', { items });
    const crumbs = await attach('breadcrumb', { items });
    const button = bar.querySelector('button')!;
    const link = crumbs.querySelector('a')!;
    expect(link).toBeTruthy();
    bar.activeKey = 'a';
    crumbs.separator = '>';
    await frame();
    expect.soft(bar.querySelector('button') === button).toBe(true);
    expect.soft(crumbs.querySelector('a') === link).toBe(true);
    expect(button.getAttribute('aria-current')).toBe('page');
    expect(crumbs.querySelector('[data-part=separator]')?.textContent).toBe('>');
});

it('changing a label neither restarts an icon request nor replaces its SVG', async () => {
    let finish!: (value: Response) => void;
    const pending = new Promise<Response>(resolve => { finish = resolve; });
    const fetch = vi.fn(() => pending);
    vi.stubGlobal('fetch', fetch);
    const el = await attach('icon', { src: '/test.svg' });
    el.label = 'waiting';
    finish(new Response('<svg viewBox="0 0 10 10"></svg>'));
    await vi.waitFor(() => expect(el.querySelector('svg')).toBeTruthy());
    const svg = el.querySelector('svg');
    el.label = 'ready';
    await frame();
    expect(fetch).toHaveBeenCalledOnce();
    expect(el.querySelector('svg')).toBe(svg);
    expect(el.querySelector('[aria-label=ready]')).toBeTruthy();
});

it('inserts and removes the action and announces a click once', async () => {
    const el = await attach('empty-state');
    const action = vi.fn();
    el.addEventListener('pdx-action', action);
    el.actionLabel = 'Retry';
    await frame();
    el.querySelector('button')!.click();
    expect(action).toHaveBeenCalledOnce();
    el.actionLabel = '';
    await frame();
    expect(el.querySelector('button')).toBeNull();
});

it('reconfigures the same viewport and keeps one scroll listener', async () => {
    const el = await attach('scroll-area', { type: 'never' });
    const vp = el.querySelector<HTMLElement>('[data-part=viewport]')!;
    const scroll = vi.fn();
    el.addEventListener('pdx-scroll', scroll);
    Object.assign(el, { height: '177px', axis: 'horizontal' });
    await frame();
    expect(vp.style.height).toBe('177px');
    expect(vp.style.overflowY).toBe('hidden');
    Object.assign(el, { height: '', axis: 'vertical' });
    await frame();
    expect(vp.style.height).toBe('');
    vp.dispatchEvent(new Event('scroll'));
    expect(scroll).toHaveBeenCalledOnce();
});

it('toggles spinner presence without duplicating live regions', async () => {
    const el = await attach('block-ui', { blocked: true });
    await customElements.whenDefined('pdx-spinner');
    el.variant = 'none';
    await frame();
    expect(el.querySelector('pdx-spinner')).toBeNull();
    el.variant = 'spinner';
    await frame();
    expect(el.querySelectorAll('pdx-spinner')).toHaveLength(1);
    expect(el.querySelector('pdx-spinner')?.getAttribute('aria-hidden')).toBe('true');
    const announced = [...el.querySelectorAll('[role=status]')].filter(node => !node.closest('pdx-spinner[aria-hidden=true]'));
    expect(announced).toEqual([el.querySelector('[data-part=message]')]);
});

it('reports a synchronous action failure locally and still accepts the next click', async () => {
    const failure = new Error('test refusal');
    const execute = vi.fn().mockImplementationOnce(() => { throw failure; }).mockResolvedValue(undefined);
    const el = await attach('button', { action: { execute, pending: () => false } });
    const error = vi.fn();
    el.addEventListener('pdx-action-error', error);
    el.querySelector('button')!.click();
    el.querySelector('button')!.click();
    expect(execute).toHaveBeenCalledTimes(2);
    expect(error).toHaveBeenCalledOnce();
    expect(error.mock.calls[0][0].detail.error).toBe(failure);
});

it('rejects invalid and absent targets without overwriting the clipboard', async () => {
    const copy = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText: copy } });
    const el = await attach('copy-button', { from: '#missing' });
    const error = vi.fn();
    el.addEventListener('pdx-error', error);
    const button = el.querySelector('button')!;
    button.click();
    el.from = '[';
    button.click();
    expect(error).toHaveBeenCalledTimes(2);
    expect(copy).not.toHaveBeenCalled();
    const target = document.createElement('div');
    target.id = 'empty';
    document.body.append(target);
    el.from = '#empty';
    button.click();
    expect(copy).toHaveBeenCalledWith('');
});
