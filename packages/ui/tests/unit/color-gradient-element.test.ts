import { afterEach, expect, it, vi } from 'vitest';
import { parseGradient } from '../../src/color-gradient/gradient';
import { cleanup, tick } from './helpers';
import '../../src/color-gradient/pdx-color-gradient.pdx';

const sample = 'linear-gradient(91deg, #2299339c 6%, #113355 100%)';
const tag = 'pdx-color-gradient';

async function mount(value = sample) {
    const host = Object.assign(document.createElement(tag), { value, disabled: false, readonly: false });
    document.body.append(host);
    await tick(8);
    const live = vi.fn(), commit = vi.fn();
    host.addEventListener('value-change', e => live((e as CustomEvent).detail.value));
    host.addEventListener('change', commit);
    const part = (key: string) => host.querySelector<HTMLInputElement>('[data-part="' + key + '"]')!;
    const pin = (index: number) => host.querySelector<HTMLElement>('[data-stop="' + index + '"]')!;
    const key = (index: number, name: string) => pin(index).dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: name }));
    return { host, live, commit, part, pin, key };
}
afterEach(cleanup);

it('edits the angle and transparency independently and follows an external restore', async () => {
    const { host, part, live } = await mount();
    expect(part('angle').value).toBe('91');
    expect(part('opacity').value).toBe('61');
    part('angle').value = '217';
    part('angle').dispatchEvent(new Event('input', { bubbles: true }));
    await tick(3);
    expect(host.value).toBe('linear-gradient(217deg, #2299339c 6%, #113355 100%)');
    part('opacity').value = '0';
    part('opacity').dispatchEvent(new Event('input', { bubbles: true }));
    await tick(3);
    expect(host.value).toContain('#22993300');
    host.value = sample;
    await tick(3);
    expect(part('angle').value).toBe('91');
    expect(part('opacity').value).toBe('61');
    expect(live).toHaveBeenCalledTimes(2);
});

it('emits only a whole gradient when its nested color picker changes', async () => {
    const { host, live } = await mount();
    const picker = host.querySelector('pdx-color-picker')!;
    picker.dispatchEvent(new CustomEvent('value-change', { detail: { value: '#002244' }, bubbles: true }));
    await tick(4);
    expect(host.value).toBe('linear-gradient(91deg, #0022449c 6%, #113355 100%)');
    expect(live.mock.calls).toEqual([[host.value]]);
});

it('keeps focusable handles stable while moving, adding, mirroring and deleting stops', async () => {
    const { key, part, pin, host, commit } = await mount();
    const first = pin(0);
    key(0, 'ArrowRight');
    await tick(3);
    expect(pin(0)).toBe(first);
    expect(first.getAttribute('aria-valuenow')).toBe('7');
    expect(commit).toHaveBeenCalledOnce();
    part('add').click();
    await tick(3);
    expect(pin(1).getAttribute('aria-valuenow')).toBe('53.5');
    key(1, 'Home');
    await tick(3);
    expect(pin(1).getAttribute('aria-valuenow')).toBe('7');
    part('reverse').click();
    await tick(3);
    expect(host.value).toContain('#113355 0%');
    expect(host.value).toContain('#2299339c 93%');
    key(1, 'Delete');
    await tick(3);
    expect(pin(2)).toBeNull();
    expect(part('remove').disabled).toBe(true);
    key(0, 'Delete');
    await tick(3);
    expect(pin(1)).toBeTruthy();
});

it('clamps the active position and handles shorter replacements', async () => {
    const { key, pin, part, host } = await mount('linear-gradient(0deg, #111 0%, #222 50%, #333 100%)');
    key(2, 'Home');
    await tick(3);
    expect(pin(2).getAttribute('aria-valuenow')).toBe('50');
    host.value = sample;
    await tick(4);
    expect(pin(2)).toBeNull();
    expect(part('position').value).toBe('100');
    part('position').value = '1';
    part('position').dispatchEvent(new Event('change', { bubbles: true }));
    await tick(3);
    expect(host.value).toContain('#113355 6%');
});

it.each(['disabled', 'readonly'] as const)('prevents edits when %s', async mode => {
    const { host, key, part, live } = await mount();
    host[mode] = true;
    await tick(3);
    key(0, 'End');
    part('add').click();
    part('reverse').click();
    part('opacity').dispatchEvent(new Event('input'));
    await tick(3);
    expect(host.value).toBe(sample);
    expect(live).not.toHaveBeenCalled();
});


it('restores a previously edited swatch after inspecting another stop', async () => {
    const { host, pin } = await mount();
    const hex = host.querySelector<HTMLInputElement>('pdx-color-picker [data-part=input]')!;
    hex.value = '#ee2211';
    hex.dispatchEvent(new Event('change', { bubbles: true }));
    await tick(4);
    expect(host.value).toContain('#ee22119c');
    pin(1).focus();
    await tick(4);
    expect(hex.value).toBe('#113355');
    pin(0).focus();
    await tick(4);
    expect(hex.value).toBe('#ee2211');
});

it('offers a separate choice for each side of a hard edge without moving either stop', async () => {
    const { host, live } = await mount('linear-gradient(50deg, #123 50%, #abc 50%)');
    const choices = host.querySelectorAll<HTMLButtonElement>('[data-part=swatch]');
    expect(choices).toHaveLength(2);
    choices[1].click();
    await tick(3);
    expect(choices[1].getAttribute('aria-pressed')).toBe('true');
    expect(host.querySelector<HTMLInputElement>('pdx-color-picker [data-part=input]')!.value).toBe('#aabbcc');
    expect(live).not.toHaveBeenCalled();
});

it('never forwards an unparsed CSS string to a style and allows recovery', async () => {
    const { host, part, live } = await mount(sample + ';background-image:url(untrusted)');
    expect(host.querySelector('[style*="untrusted"]')).toBeNull();
    expect(host.querySelector('[role=alert]')).toBeTruthy();
    expect(live).not.toHaveBeenCalled();
    part('reset').click();
    await tick(4);
    expect(host.querySelector('[role=alert]')).toBeNull();
    expect(parseGradient(host.value)).toBeTruthy();
});
