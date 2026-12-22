import { afterEach, expect, it, vi } from 'vitest';
import { overlayStack } from '@pdxui/core';
import { cleanup } from './helpers';
import '../../src/affix/pdx-affix.pdx';
import '../../src/dialog/pdx-dialog.pdx';
import '../../src/drawer/pdx-drawer.pdx';
import '../../src/bottom-sheet/pdx-bottom-sheet.pdx';
import '../../src/alert-dialog/pdx-alert-dialog.pdx';

const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

it.each(['dialog', 'drawer', 'bottom-sheet', 'alert-dialog'])('removing an opening %s cannot cover another modal', async tag => {
    const id = 'underneath';
    overlayStack.push(id, { modal: true });
    try {
        const el = document.createElement('pdx-' + tag);
        el.setAttribute('open', '');
        document.body.append(el);
        await Promise.resolve();
        el.remove();
        await frame();
        await frame();
        expect(overlayStack.isTop(id)).toBe(true);
    } finally {
        overlayStack.pop(id);
    }
});

it('owns only the latest affix observer and clears the opposite inset', async () => {
    const observe = vi.spyOn(IntersectionObserver.prototype, 'observe');
    const disconnect = vi.spyOn(IntersectionObserver.prototype, 'disconnect');
    const el = document.createElement('pdx-affix');
    document.body.append(el);
    Object.assign(el, { target: 'body', offsetTop: 19 });
    await frame();
    expect(el.style.top).toBe('19px');
    expect.soft(observe).toHaveBeenCalledTimes(1);
    Object.assign(el, { offsetBottom: 8 });
    await frame();
    expect.soft(el.style.top).toBe('');
    Object.assign(el, { offsetBottom: -1 });
    await frame();
    expect.soft(el.style.bottom).toBe('');
    Object.assign(el, { offsetTop: 6 });
    el.remove();
    await frame();
    expect(disconnect.mock.calls.length).toBe(observe.mock.calls.length);
});
