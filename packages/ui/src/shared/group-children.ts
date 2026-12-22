import { onDestroy } from '@pdxui/core';

type Disable = (child: Element, disabled: boolean) => void;

/** A click followed by reset or another key before the frame changes the
 * child's model while its attribute can already have the final value. */
export function syncChoice(el: Element, key: 'checked' | 'pressed', value: boolean): void {
    el.toggleAttribute(key, value);
    const child = el as Element & { checked?: boolean; pressed?: boolean };
    if (key in child && child[key] !== value) child[key] = value;
}

/** Project the latest group state after the children mount, including replacements.
 * A group may release only the disabled attributes it added itself. */
export function groupChildren(host: HTMLElement) {
    const owned = new Set<Element>();
    const disable: Disable = (child, disabled) => {
        if (disabled) {
            if (!child.hasAttribute('disabled') && !(child as HTMLElement & { disabled?: boolean }).disabled) {
                child.setAttribute('disabled', '');
                owned.add(child);
            }
        } else if (owned.delete(child)) child.removeAttribute('disabled');
    };
    let frame = 0;
    let draw: (disable: Disable) => void;
    const schedule = () => {
        if (frame) return;
        frame = requestAnimationFrame(() => {
            frame = 0;
            for (const child of owned) if (!host.contains(child)) disable(child, false);
            draw(disable);
        });
    };
    const observer = typeof MutationObserver === 'undefined' ? null : new MutationObserver(schedule);
    observer?.observe(host, { childList: true });
    onDestroy(() => {
        observer?.disconnect();
        if (frame) cancelAnimationFrame(frame);
        for (const child of owned) disable(child, false);
    });
    return (sync: typeof draw) => {
        draw = sync;
        schedule();
    };
}
