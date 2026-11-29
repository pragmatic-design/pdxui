// A component that draws its own busy look marks what it renders `data-pdx-busy="own"`, so the
// design system's universal aria-busy veil leaves it alone (#1498): a loading button showed a
// pulsing disc in place of its spinner, a loading switch a veil over its spinner.

import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/button/pdx-button.pdx';
import '../../src/switch-toggle/pdx-switch.pdx';
import '../../src/card/pdx-card.pdx';
import '../../src/statistic/pdx-statistic.pdx';
import '../../src/tree/pdx-tree.pdx';

async function mount(tag: string, props: Record<string, unknown>): Promise<HTMLElement> {
    const el = document.createElement(tag);
    Object.assign(el, props);
    document.body.appendChild(el);
    await tick(80);
    return el;
}

describe('components that draw their own busy look', () => {
    beforeEach(cleanup);

    it('pdx-button: the busy root is marked', async () => {
        const el = await mount('pdx-button', { loading: true, label: 'Save' });
        const root = el.querySelector('[data-part="root"]')!;
        expect(root.getAttribute('aria-busy')).toBe('true');
        expect(root.getAttribute('data-pdx-busy')).toBe('own');
    });

    it('pdx-switch: the busy input is marked', async () => {
        const el = await mount('pdx-switch', { loading: true, label: 'Wi-Fi' });
        const busy = el.querySelector('[aria-busy="true"]')!;
        expect(busy).not.toBeNull();
        expect(busy.getAttribute('data-pdx-busy')).toBe('own');
    });

    it('pdx-card: the busy host is marked', async () => {
        const el = await mount('pdx-card', { loading: true });
        expect(el.getAttribute('aria-busy')).toBe('true');
        expect(el.getAttribute('data-pdx-busy')).toBe('own');
    });

    it('pdx-statistic: the busy host is marked', async () => {
        const el = await mount('pdx-statistic', { loading: true, title: 'Revenue' });
        expect(el.getAttribute('aria-busy')).toBe('true');
        expect(el.getAttribute('data-pdx-busy')).toBe('own');
    });

    it('pdx-tree: rows and the tree are marked', async () => {
        const el = await mount('pdx-tree', { nodes: [{ id: 'a', label: 'A', children: [{ id: 'b', label: 'B' }] }] });
        const row = el.querySelector('[role="treeitem"]')!;
        expect(row.getAttribute('data-pdx-busy')).toBe('own');
        expect(el.querySelector('.pdx-tree')!.getAttribute('data-pdx-busy')).toBe('own');
    });
});
