// What the auth blocks' tests (#1692) do to a mounted block: type into a field, tick a box, send the
// form, and collect what the block announces. A block is the app's file, from `packages/blocks`; the
// components inside it are the library's.

import { tick } from '../helpers';

/** The native control inside the library field whose `name` is `name`, in `root`. */
export function control(root: Element, name: string): HTMLInputElement {
    const host = root.querySelector(`[name="${name}"]`);
    const input = host?.matches('input') ? host : host?.querySelector('input');
    if (!input) throw new Error(`no field named "${name}"`);
    return input as HTMLInputElement;
}

/** Types `value` into the field named `name`, as the user would: the value, then `input`. */
export function type(root: Element, name: string, value: string): void {
    const input = control(root, name);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
}

/** Ticks the checkbox named `name`. */
export function check(root: Element, name: string): void {
    control(root, name).click();
}

/** Sends the form, as the submit button would, and waits for its validation to settle. */
export async function send(root: Element, form: Element | null = root.querySelector('pdx-form form')): Promise<void> {
    if (!form) throw new Error('no form');
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await tick(10);
    await tick(10);
}

/** Every `event` the block announces from now on, its detail in order. */
export function record<T = unknown>(block: Element, event: string): T[] {
    const seen: T[] = [];
    block.addEventListener(event, (e) => seen.push((e as CustomEvent<T>).detail));
    return seen;
}
