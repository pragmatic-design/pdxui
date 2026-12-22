import { expect, it, vi } from 'vitest';
import { onDispose } from '@pdxui/core';
import '../../src/nav-menu/pdx-nav-menu.pdx';

const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));

it('releases the bindings owned by each discarded menu snippet', async () => {
    const menu = document.createElement('pdx-nav-menu');
    const dispose = vi.fn();
    const snippet = () => {
        onDispose(dispose);
        return document.createElement('span');
    };
    Object.assign(menu, { item: snippet, itemActions: snippet, items: [{ key: 'one', label: 'One' }] });
    document.body.append(menu);
    await frame();
    expect(menu.querySelectorAll('span').length).toBeGreaterThanOrEqual(2);
    Object.assign(menu, { items: [{ key: 'two', label: 'Two' }] });
    await frame();
    expect.soft(dispose).toHaveBeenCalledTimes(2);
    menu.remove();
    await frame();
    expect(dispose).toHaveBeenCalledTimes(4);
});
