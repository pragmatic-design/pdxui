import { describe, it, expect, vi } from 'vitest';
import { collectScope, signal } from '../src/reactivity/signal';
import { useContainerSize } from '../src/component/container-size';
import { discoverChildren } from '../src/component/compound';
import { createSlotManager } from '../src/component/typed-slots';
import { useAdaptive, adaptiveValue } from '../src/component/adaptive';
import { showSkeleton } from '../src/component/auto-skeleton';

describe('adaptive container ownership', () => {
    for (const kind of ['adaptive', 'size']) {
        it(kind + ' follows a late signal ref, replacements and removal without retaining old targets', async () => {
            const target = signal<HTMLElement | null>(null);
            const first = document.createElement('section');
            const second = document.createElement('article');
            const observe = vi.spyOn(ResizeObserver.prototype, 'observe');
            const unobserve = vi.spyOn(ResizeObserver.prototype, 'unobserve');
            const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect');
            const [size, dispose] = collectScope(() => kind === 'adaptive'
                ? useAdaptive({ container: target }) : useContainerSize(target));
            try {
                target.set(first);
                await Promise.resolve();
                expect(observe).toHaveBeenCalledWith(first);
                target.set(second);
                await Promise.resolve();
                expect(unobserve).toHaveBeenCalledWith(first);
                expect(observe).toHaveBeenCalledWith(second);
                target.set(null);
                await Promise.resolve();
                expect(unobserve).toHaveBeenCalledWith(second);
                expect(size.width()).toBe(0);
                dispose();
                target.set(first);
                await Promise.resolve();
                expect(observe).toHaveBeenCalledTimes(2);
                expect(disconnect).toHaveBeenCalledOnce();
            } finally {
                dispose();
                if ('dispose' in size) size.dispose();
                observe.mockRestore();
                unobserve.mockRestore();
                disconnect.mockRestore();
            }
        });
    }

    it('disconnects its observer when its owner leaves', () => {
        const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect');
        try {
            const [, dispose] = collectScope(() => useAdaptive({ container: () => document.body }));
            dispose();
            expect(disconnect).toHaveBeenCalledOnce();
        } finally {
            disconnect.mockRestore();
        }
    });

    it('cancels the frame waiting for a container when the owner leaves', () => {
        const cancel = vi.spyOn(window, 'cancelAnimationFrame');
        try {
            const [, dispose] = collectScope(() => useAdaptive({ container: () => null }));
            dispose();
            expect(cancel).toHaveBeenCalledOnce();
        } finally {
            cancel.mockRestore();
        }
    });
});

describe('discoverChildren', () => {
    it('finds children by selector', () => {
        const container = document.createElement('div');
        container.innerHTML = '<span class="item">A</span><span class="item">B</span><div>Not</div>';
        document.body.appendChild(container);
        const result = discoverChildren(() => container, { selector: '.item' });
        expect(result.items().length).toBe(2);
        result.dispose();
        container.remove();
    });
});

describe('SlotManager', () => {
    it('discovers named slots', () => {
        const host = document.createElement('div');
        host.innerHTML = '<div slot="header">H</div><div slot="footer">F</div><div>Default</div>';
        const slots = createSlotManager(host);
        expect(slots.hasSlot('header')).toBe(true);
        expect(slots.hasSlot('footer')).toBe(true);
        expect(slots.hasSlot('default')).toBe(true);
        expect(slots.hasSlot('nonexistent')).toBe(false);
    });

    it('renders fallback when slot is empty', () => {
        const host = document.createElement('div');
        const slots = createSlotManager(host);
        const result = slots.renderSlot('missing', undefined, () => 'Fallback text');
        expect(result).not.toBeNull();
        expect((result as HTMLElement).textContent).toBe('Fallback text');
    });
});

describe('useAdaptive', () => {
    it('returns forced mode', () => {
        const a = useAdaptive({ forceMode: 'mobile' });
        expect(a.mode()).toBe('mobile');
        expect(a.isMobile()).toBe(true);
        expect(a.isDesktop()).toBe(false);
    });

    it('adaptiveValue maps per mode', () => {
        const a = useAdaptive({ forceMode: 'desktop' });
        const val = adaptiveValue(a, { desktop: 'popover', mobile: 'bottomsheet' });
        expect(val()).toBe('popover');

        const m = useAdaptive({ forceMode: 'mobile' });
        const val2 = adaptiveValue(m, { desktop: 'popover', mobile: 'bottomsheet' });
        expect(val2()).toBe('bottomsheet');
    });
});

describe('AutoSkeleton', () => {
    it('shows and hides skeleton', () => {
        const el = document.createElement('div');
        el.innerHTML = '<h3>Title</h3><p>Text content</p>';
        document.body.appendChild(el);
        const dispose = showSkeleton(el);
        expect(el.querySelector('.pdx-skeleton')).not.toBeNull();
        expect(el.hasAttribute('data-pdx-skeleton')).toBe(true);
        dispose();
        expect(el.querySelector('.pdx-skeleton')).toBeNull();
        expect(el.hasAttribute('data-pdx-skeleton')).toBe(false);
        expect(el.innerHTML).toContain('Title');
        el.remove();
    });
});
