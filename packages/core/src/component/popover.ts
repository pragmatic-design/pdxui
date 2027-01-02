// Popover headless composable — positioning, trigger, dismiss, ARIA.
// Foundation for: Tooltip, Dropdown, Select, Combobox, Menu, DatePicker, ColorPicker.
// Headless: provides logic and ARIA, no UI.

import { signal, effect, computed, onDispose } from '../reactivity/signal';
import { computePosition, offset as mwOffset, flip as mwFlip, shift as mwShift } from './positioning';
import type { Placement } from './positioning';
import type { ReadonlySignal, Dispose } from '../utils/types';

// ─── Types ─────────────────────────────────────────────────────────

export type PopoverPlacement = 'top' | 'bottom' | 'left' | 'right'
    | 'top-start' | 'top-end' | 'bottom-start' | 'bottom-end'
    | 'left-start' | 'left-end' | 'right-start' | 'right-end';

export type PopoverTrigger = 'click' | 'hover' | 'focus' | 'manual';

export interface PopoverOptions {
    /** How to trigger open/close. Default: 'click'. */
    trigger?: PopoverTrigger;
    /** Placement relative to trigger. Default: 'bottom-start'. */
    placement?: PopoverPlacement;
    /** Offset from trigger (px). Default: 8. */
    offset?: number;
    /** Keep the panel at the trigger's layout width while open. */
    matchWidth?: boolean;
    /** Flip if no space. Default: true. */
    flip?: boolean;
    /** Dismiss on click-outside. Default: true. */
    dismissOnOutside?: boolean;
    /** Dismiss on Escape. Default: true. */
    dismissOnEscape?: boolean;
    /** Hover delay (ms). Default: { open: 0, close: 150 }. */
    hoverDelay?: { open?: number; close?: number };
    /** Called when open state changes. */
    onOpenChange?: (open: boolean) => void;
    /**
     * Container element for click-outside detection.
     * Clicks inside this element are NOT considered "outside".
     * Use for light DOM Web Components where trigger and content are siblings
     * inside a host custom element — pass the host element here.
     */
    container?: HTMLElement | (() => HTMLElement | null);
    /**
     * Whether the composable positions the content. Default: always. Return false to leave it where
     * the stylesheet puts it — a bottom sheet below a breakpoint: the inline position this composable
     * wrote is cleared, and nothing is written while it stays false. Asked on every update, so a
     * resize across the breakpoint switches between the two. Two positioning systems on one element
     * would put pdx-date-picker's sheet 8px off a phone screen, and its size observer would chase its
     * own writes.
     */
    positioned?: () => boolean;
}

export interface PopoverReturn {
    /** Whether the popover is open. */
    isOpen: ReadonlySignal<boolean>;
    /** Current computed position { x, y, placement }. */
    position: ReadonlySignal<{ x: number; y: number; placement: PopoverPlacement }>;
    /** Open the popover. */
    open(): void;
    /** Close the popover. */
    close(): void;
    /** Toggle open/close. */
    toggle(): void;
    /** Set the trigger element reference. */
    setTrigger(el: HTMLElement | null): void;
    /** Set the content element reference. */
    setContent(el: HTMLElement | null): void;
    /** ARIA props to spread on the trigger element. */
    triggerProps: {
        'aria-expanded': ReadonlySignal<boolean>;
        'aria-haspopup': 'true';
    };
    /** ARIA props to spread on the content element. */
    contentProps: {
        role: 'dialog' | 'listbox' | 'menu';
    };
    /** Cleanup all listeners. */
    dispose(): void;
}

// The stack of open popovers (in opening order): Escape closes only the top one,
// not every instance with its own independent document listener.
const _openPopoverTokens: object[] = [];

// ─── usePopover() ──────────────────────────────────────────────────

/**
 * Headless popover composable.
 * Provides positioning, trigger handling, dismiss logic, and ARIA attributes.
 * Does NOT render any UI — the consumer provides trigger and content elements.
 *
 * @example
 *   const pop = usePopover({ trigger: 'click', placement: 'bottom-start' });
 *   // In template:
 *   <button :ref="pop.setTrigger" :aria-expanded="pop.isOpen">Open</button>
 *   @show (pop.isOpen) {
 *     <div :ref="pop.setContent" :style="popoverStyle(pop.position)">
 *       Content here
 *     </div>
 *   }
 */
export function usePopover(options?: PopoverOptions): PopoverReturn {
    const opts = {
        trigger: options?.trigger ?? 'click' as PopoverTrigger,
        placement: options?.placement ?? 'bottom-start' as PopoverPlacement,
        // Kept as declared, INCLUDING undefined: the token is consulted per open, on the floating
        // element, so collapsing it to a number here would put the fallback in front of the theme.
        offset: options?.offset,
        flip: options?.flip ?? true,
        dismissOnOutside: options?.dismissOnOutside ?? true,
        dismissOnEscape: options?.dismissOnEscape ?? true,
        hoverDelay: { open: 0, close: 150, ...options?.hoverDelay },
        onOpenChange: options?.onOpenChange ?? (() => {}),
        container: options?.container ?? null,
        positioned: options?.positioned ?? (() => true),
    };

    const _isOpen = signal(false);
    const _triggerEl = signal<HTMLElement | null>(null);
    const _contentEl = signal<HTMLElement | null>(null);
    const _position = signal({ x: 0, y: 0, placement: opts.placement });
    let disposed = false;

    let hoverOpenTimer: ReturnType<typeof setTimeout> | null = null;
    let hoverCloseTimer: ReturnType<typeof setTimeout> | null = null;

    // ─── Position updating ──────────────────────────────────

    function updatePosition(): void {
        const trigger = _triggerEl.peek();
        const content = _contentEl.peek();
        if (!trigger || !content || !_isOpen.peek()) return;

        // The stylesheet owns the position (a bottom sheet): take back what was written, write
        // nothing. The size observer below then has no write of ours to chase.
        if (!opts.positioned()) {
            content.style.removeProperty('position');
            content.style.removeProperty('left');
            content.style.removeProperty('top');
            content.removeAttribute('data-placement');
            return;
        }

        const refRect = trigger.getBoundingClientRect();
        if (options?.matchWidth) {
            const width = trigger.offsetWidth + 'px';
            if (content.style.width !== width) content.style.width = width;
        }
        const floatRect = content.getBoundingClientRect();
        const offset = opts.offset ?? readFloatOffset(content);
        const pos = computePositionInline(refRect, floatRect, opts.placement, offset, opts.flip);
        _position.set(pos as never);

        // Apply position CSS directly — composable manages all positioning
        content.style.position = 'fixed';
        content.style.left = `${pos.x}px`;
        content.style.top = `${pos.y}px`;
        // `fixed` counts from the viewport unless an ancestor has a transform, a filter or
        // `contain: layout` (a framed preview, a dialog animating in): then it counts from that
        // ancestor, and the panel lands shifted by the ancestor's position. Where it landed says by
        // how much; the difference is taken off.
        const landed = content.getBoundingClientRect();
        const dx = landed.left - pos.x;
        const dy = landed.top - pos.y;
        if (Math.abs(dx) > 0.5) content.style.left = `${pos.x - dx}px`;
        if (Math.abs(dy) > 0.5) content.style.top = `${pos.y - dy}px`;
        // Expose the RESOLVED placement (after flip) so arrow CSS — e.g.
        // .pdx-tooltip-float[data-placement^="bottom"] .pdx-tooltip-arrow — can position correctly.
        content.setAttribute('data-placement', pos.placement);
    }

    // Effect: reposition when open changes, on scroll/resize, or content resize
    const stopPositioning = effect(() => {
        if (!_isOpen()) return;
        updatePosition();

        let frame = 0;
        const schedule = () => {
            if (frame) return;
            frame = requestAnimationFrame(() => { frame = 0; updatePosition(); });
        };
        const onScroll = (event: Event) => {
            const target = event.target;
            if (target instanceof Element && !target.contains(trigger) && !target.contains(content)) return;
            schedule();
        };
        window.addEventListener('scroll', onScroll, { capture: true, passive: true });
        // A responsive panel can switch to a CSS-only sheet synchronously.
        // Ordinary resizes share one frame with scrolling and size observation.
        const onResize = options?.positioned ? updatePosition : schedule;
        window.addEventListener('resize', onResize, { passive: true });
        schedule();

        // Watch the size of the content (a filtered list shrinks or grows) AND of the trigger: a
        // trigger that grows after the panel opened — a web font arriving late, a row of chips —
        // would otherwise leave the panel over it.
        // TRACKED reads: if either is mounted after the opening (a conditional render on isOpen)
        // the effect re-runs and attaches the observer, which an untracked read would lose.
        let resizeObs: ResizeObserver | null = null;
        const content = _contentEl();
        const trigger = _triggerEl();
        if ((content || trigger) && typeof ResizeObserver !== 'undefined') {
            resizeObs = new ResizeObserver(schedule);
            if (content) resizeObs.observe(content);
            if (trigger) resizeObs.observe(trigger);
        }

        // A layout shift can move an anchor without changing its size. Observe a
        // narrow viewport around it, re-arming only after an actual displacement.
        let movement: IntersectionObserver | undefined;
        function follow(rect: DOMRectReadOnly) {
            if (!trigger || !rect.width || !rect.height) return;
            movement?.disconnect();
            const margins = [-rect.top, rect.right - window.innerWidth, rect.bottom - window.innerHeight, -rect.left];
            movement = new IntersectionObserver(([entry], observer) => {
                if (!entry || observer !== movement) return;
                const current = entry.boundingClientRect;
                if (Math.abs(current.left - rect.left) < 0.5 && Math.abs(current.top - rect.top) < 0.5) return;
                schedule();
                follow(current);
            }, { rootMargin: margins.map(x => Math.ceil(x) + 'px').join(' '), threshold: 1 });
            movement.observe(trigger);
        }
        if (trigger && typeof IntersectionObserver !== 'undefined') follow(trigger.getBoundingClientRect());

        return () => {
            movement?.disconnect();
            movement = undefined;
            if (frame) cancelAnimationFrame(frame);
            window.removeEventListener('scroll', onScroll, { capture: true });
            window.removeEventListener('resize', onResize);
            resizeObs?.disconnect();
        };
    });

    // ─── Open/close logic ──────────────────────────────────

    // This instance's identity token in the stack of open popovers
    const _stackToken = {};

    /**
     * The element that had focus when the popover opened, where Escape gives it back: the trigger
     * after a click, an invoker button (`command="--show"`) that is not the trigger (#288).
     */
    let _returnFocus: HTMLElement | null = null;

    function setOpen(open: boolean): void {
        if (disposed || _isOpen.peek() === open) return;
        bindPanel(open ? _contentEl.peek() : null);
        _isOpen.set(open);
        if (open) {
            const active = typeof document !== 'undefined' ? document.activeElement : null;
            _returnFocus = active instanceof HTMLElement && active !== document.body ? active : null;
            _openPopoverTokens.push(_stackToken);
        } else {
            _returnFocus = null;
            const i = _openPopoverTokens.indexOf(_stackToken);
            if (i >= 0) _openPopoverTokens.splice(i, 1);
        }
        opts.onOpenChange(open);
    }

    // The trigger lives for the mount. The panel and its document listeners
    // are bound only for the duration of an opening.
    function bind(el: HTMLElement, panel: boolean): Dispose {
        const handlers: { event: string; fn: EventListener; target: EventTarget }[] = [];
        function on(target: EventTarget, event: string, fn: EventListener): void {
            target.addEventListener(event, fn);
            handlers.push({ event, fn, target });
        }

        if (opts.trigger === 'hover') {
            on(el, 'mouseenter', () => {
                if (hoverCloseTimer) { clearTimeout(hoverCloseTimer); hoverCloseTimer = null; }
                if (!panel) hoverOpenTimer = setTimeout(() => setOpen(true), opts.hoverDelay.open);
            });
            on(el, 'mouseleave', () => {
                if (hoverOpenTimer) { clearTimeout(hoverOpenTimer); hoverOpenTimer = null; }
                hoverCloseTimer = setTimeout(() => setOpen(false), opts.hoverDelay.close);
            });
        } else if (!panel && opts.trigger === 'click') {
            on(el, 'click', () => setOpen(!_isOpen.peek()));
        } else if (!panel && opts.trigger === 'focus') {
            on(el, 'focusin', () => setOpen(true));
            on(el, 'focusout', (e) => {
                const related = (e as FocusEvent).relatedTarget as Node | null;
                if (related && _contentEl.peek()?.contains(related)) return;
                setOpen(false);
            });
        }

        // Click outside
        if (panel && opts.dismissOnOutside) {
            on(document, 'pointerdown', (e) => {
                if (!_isOpen.peek()) return;
                const target = e.target as Node;
                const trigger = _triggerEl.peek();
                if (trigger?.contains(target) || el.contains(target)) return;
                // Light DOM: check container element (host CE) if provided
                const container = typeof opts.container === 'function' ? opts.container() : opts.container;
                if (container?.contains(target)) return;
                setOpen(false);
            });
        }

        // Escape — stack-aware: it closes only if this instance is the most
        // recently opened popover (nested menus/multiple overlays).
        if (panel && opts.dismissOnEscape) {
            on(document, 'keydown', (e) => {
                if (!_isOpen.peek() || (e as KeyboardEvent).key !== 'Escape') return;
                if (_openPopoverTokens[_openPopoverTokens.length - 1] !== _stackToken) return;
                const back = _returnFocus?.isConnected ? _returnFocus : _triggerEl.peek();
                setOpen(false);
                back?.focus();
            });
        }

        return () => {
            for (const h of handlers) h.target.removeEventListener(h.event, h.fn);
        };
    }

    let triggerDispose: Dispose | null = null;
    let contentDispose: Dispose | null = null;

    function setTrigger(el: HTMLElement | null): void {
        if (disposed) return;
        if (triggerDispose) { triggerDispose(); triggerDispose = null; }
        _triggerEl.set(el as never);
        if (el) triggerDispose = bind(el, false);
    }

    // A select can keep its panel mounted while closed. Only an open panel
    // needs dismissal handlers, including one mounted after open() returns.
    function bindPanel(el: HTMLElement | null): void {
        contentDispose?.();
        contentDispose = el ? bind(el, true) : null;
    }

    function setContent(el: HTMLElement | null): void {
        if (disposed || el === _contentEl.peek()) return;
        if (_isOpen.peek()) bindPanel(el);
        _contentEl.set(el as never);
    }

    const disposeAll = (): void => {
        if (disposed) return;
        disposed = true;
        stopPositioning();
        triggerDispose?.();
        bindPanel(null);
        if (hoverOpenTimer) clearTimeout(hoverOpenTimer);
        if (hoverCloseTimer) clearTimeout(hoverCloseTimer);
        const i = _openPopoverTokens.indexOf(_stackToken);
        if (i >= 0) _openPopoverTokens.splice(i, 1);
    };

    // Auto-teardown with the component's ownership scope: the document listeners
    // (pointerdown/keydown) do not survive the unmount if the consumer
    // forgets dispose(). A no-op outside a scope.
    onDispose(disposeAll);

    return {
        isOpen: computed(() => _isOpen()),
        position: computed(() => _position()),
        open: () => setOpen(true),
        close: () => setOpen(false),
        toggle: () => setOpen(!_isOpen.peek()),
        setTrigger,
        setContent,
        triggerProps: {
            'aria-expanded': computed(() => _isOpen()),
            'aria-haspopup': 'true' as const,
        },
        contentProps: {
            role: 'dialog' as const,
        },
        dispose: disposeAll,
    };
}

// ─── Positioning delegated to the shared engine (positioning.ts) ──
// No second inline engine here: there is no circular dependency to avoid, and two
// implementations would have to be kept in step.
// offset+flip+shift with a padding of 8.

/** The composable's own default, used when neither the caller nor the theme says otherwise. */
const DEFAULT_FLOAT_OFFSET = 8;
// Match: a plain length in px, as `4px`, `-2px` or `.5px`; nothing with a function or another unit. Groups: none
const PX_LENGTH = /^-?(?:\d+\.?\d*|\.\d+)px$/i;

/**
 * The gap between a trigger and its floating element, in px, from `--pdx-float-offset`.
 *
 * The token is not a CSS property of anything, it is a number the positioning code applies, so
 * nothing reads it unless the code does. Read here because this is where the floating element
 * is in hand, and read PER OPEN so a theme switch takes effect without remounting.
 *
 * Resolved through a temporary declaration rather than by parsing the text: the token may be any
 * CSS length — `1rem`, `0.5em`, `calc(…)` — and treating the string as a number yields NaN, which
 * positions the element at the top left of the screen.
 */
function readFloatOffset(floating: HTMLElement): number {
    if (typeof getComputedStyle !== 'function') return DEFAULT_FLOAT_OFFSET;
    const declared = getComputedStyle(floating).getPropertyValue('--pdx-float-offset').trim();
    if (!declared) return DEFAULT_FLOAT_OFFSET;
    // A length in px is its own number, and the shipped token is one. The probe below is for the
    // units that need the engine: adding and removing it dirties the layout the caller reads next,
    // on every opening and on every frame an open panel follows a scroll.
    if (PX_LENGTH.test(declared)) return parseFloat(declared);

    // A custom property's computed value is its text, unresolved. Assigning it to a property that
    // takes a length makes the engine resolve the unit; an invalid value is refused and leaves the
    // property empty, which is the "cannot make sense of it" case.
    const probe = document.createElement('div');
    probe.style.position = 'absolute';
    probe.style.visibility = 'hidden';
    probe.style.height = declared;
    floating.appendChild(probe);
    const px = parseFloat(getComputedStyle(probe).height);
    probe.remove();

    return Number.isFinite(px) ? px : DEFAULT_FLOAT_OFFSET;
}

function computePositionInline(
    ref: DOMRect, float: DOMRect, placement: PopoverPlacement, offset: number, flip: boolean,
): { x: number; y: number; placement: PopoverPlacement } {
    const middleware = [mwOffset(offset)];
    if (flip) middleware.push(mwFlip({ padding: 8 }));
    middleware.push(mwShift({ padding: 8 }));

    const result = computePosition(
        { getBoundingClientRect: () => ref },
        { getBoundingClientRect: () => float } as unknown as HTMLElement,
        { placement: placement as Placement, middleware },
    );
    return { x: result.x, y: result.y, placement: result.placement as PopoverPlacement };
}
