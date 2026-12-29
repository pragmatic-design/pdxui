import { onDispose, signal } from '../reactivity/signal';
import { generatedId } from '../utils/generated-id';
import type { ReadonlySignal } from '../utils/types';
import { overlayStack } from './overlay-stack';

export interface SpotlightOptions {
    /** Extra space in CSS pixels around the target, clipped to its scrollports. Default 4. */
    padding?: number;
    /** Focus the original control on arrival and return focus on close. Default false. */
    focus?: boolean;
    /** How long to wait for the initial target to mount. Default 1500 ms. */
    waitMs?: number;
    /** Escape or loss of the target. An explicit hide or disposal is silent. */
    onDismiss?: (reason: 'escape' | 'missing') => void;
}

export interface Spotlight {
    /** Includes the wait for a virtualized row. */
    readonly active: ReadonlySignal<boolean>;
    /** Resolve by stable key for recycled rows. Scope bounds the DOM changes to watch. */
    show(target: HTMLElement | (() => HTMLElement | null), scope?: HTMLElement): void;
    /** Remove the highlight and cancel pending work. */
    hide(): void;
}

/**
 * Highlight a live control without intercepting clicks, trapping focus or cloning the control.
 * Resolve on demand after a virtual scroll. While open, a changed identity is checked again
 * before drawing. The owner releases the overlay on disposal.
 */
export function createSpotlight(options: SpotlightOptions = {}): Spotlight {
    const active = signal(false);
    let close: (() => void) | undefined;
    function hide(): void { close?.(); }
    onDispose(hide);

    function show(target: HTMLElement | (() => HTMLElement | null), scope?: HTMLElement): void {
        if (typeof document === 'undefined') return;
        hide();
        const root = scope ?? document.body;
        const opener = document.activeElement;
        const ring = document.createElement('div');
        const id = generatedId('pdx-spotlight');
        ring.setAttribute('data-pdx-spotlight', '');
        ring.setAttribute('aria-hidden', 'true');
        ring.hidden = true;
        Object.assign(ring.style, {
            position: 'fixed', pointerEvents: 'none', boxSizing: 'border-box',
            zIndex: String(overlayStack.push(id)),
            borderRadius: 'var(--pdx-spotlight-radius, var(--pdx-radius-md, 6px))',
            outline: '2px solid var(--pdx-spotlight-color, var(--pdx-color-primary, Highlight))',
            boxShadow: '0 0 0 100vmax var(--pdx-spotlight-shade, var(--pdx-color-backdrop, #0006))',
        });
        document.body.append(ring);

        const padding = Math.max(0, options.padding ?? 4);
        let current: HTMLElement | null = null;
        let frame = 0;
        let ownsFocus = false;
        const size = new ResizeObserver(schedule);
        const changes = new MutationObserver(records => {
            if (records.some(({ target }) => !(target instanceof Element && target.hasAttribute('data-pdx-spotlight')))) schedule();
        });
        function schedule(): void {
            if (close === stop && !frame) frame = requestAnimationFrame(update);
        }
        function update(): void {
            frame = 0;
            if (close !== stop) return;
            let next: HTMLElement | null;
            try {
                next = typeof target === 'function' ? target() : target;
            } catch (error) {
                if (close === stop) stop();
                throw error;
            }
            if (close !== stop) return;
            if (!next?.isConnected || !root.contains(next)) {
                if (current) dismiss('missing');
                return;
            }
            if (next !== current) {
                clearTimeout(timeout);
                const focus = options.focus && (!current ? document.activeElement === opener :
                    ownsFocus && document.activeElement === document.body);
                current = next;
                size.disconnect();
                for (let node: HTMLElement | null = next; node; node = node.parentElement) size.observe(node);
                if (focus) reveal(next);
                if (close !== stop) return;
                ownsFocus = document.activeElement === next;
            }
            place(next, ring, padding);
        }
        function stop(): void {
            clearTimeout(timeout);
            cancelAnimationFrame(frame);
            size.disconnect();
            changes.disconnect();
            window.removeEventListener('scroll', schedule, true);
            window.removeEventListener('resize', schedule);
            overlayStack.pop(id);
            ring.remove();
            close = undefined;
            active.set(false);
            if (options.focus && ownsFocus && opener instanceof HTMLElement && opener.isConnected &&
                (document.activeElement === current || document.activeElement === document.body)) {
                reveal(opener);
            }
        }
        function dismiss(reason: 'escape' | 'missing'): void {
            if (close !== stop) return;
            stop();
            options.onDismiss?.(reason);
        }

        close = stop;
        overlayStack.onDismiss(id, () => dismiss('escape'));
        window.addEventListener('scroll', schedule, { capture: true, passive: true });
        window.addEventListener('resize', schedule, { passive: true });
        changes.observe(root, { subtree: true, childList: true, attributes: true });
        const timeout = setTimeout(() => dismiss('missing'), options.waitMs ?? 1500);
        active.set(true);
        update();
    }
    return { active, show, hide };
}

// A host page can enable smooth scrolling. Finish this focus move before the
// next key is handled, including an Escape that immediately reverses the jump.
function reveal(control: HTMLElement): void {
    control.focus({ preventScroll: true });
    if (document.activeElement === control) {
        control.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    }
}

// A portalled outline must not reveal neighbours underneath a clipped row.
function place(target: HTMLElement, ring: HTMLElement, padding: number): void {
    const box = target.getBoundingClientRect();
    let left = 0, top = 0, right = innerWidth, bottom = innerHeight;
    for (let parent = target.parentElement; parent; parent = parent.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(parent);
        if (overflowX === 'visible' && overflowY === 'visible') continue;
        const bounds = parent.getBoundingClientRect();
        if (overflowX !== 'visible') {
            const x = bounds.left + parent.clientLeft;
            left = Math.max(left, x);
            right = Math.min(right, x + parent.clientWidth);
        }
        if (overflowY !== 'visible') {
            const y = bounds.top + parent.clientTop;
            top = Math.max(top, y);
            bottom = Math.min(bottom, y + parent.clientHeight);
        }
    }
    ring.hidden = !box.width || !box.height || box.left >= right || box.top >= bottom ||
        box.right <= left || box.bottom <= top || getComputedStyle(target).visibility !== 'visible';
    if (ring.hidden) return;
    const x = Math.max(left, box.left - padding);
    const y = Math.max(top, box.top - padding);
    Object.assign(ring.style, {
        left: x + 'px', top: y + 'px',
        width: Math.min(right, box.right + padding) - x + 'px',
        height: Math.min(bottom, box.bottom + padding) - y + 'px',
    });
}
