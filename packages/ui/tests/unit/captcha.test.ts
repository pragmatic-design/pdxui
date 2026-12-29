import { afterEach, expect, it, vi } from 'vitest';
import type { CaptchaContext, CaptchaProvider } from '@pdxui/core';
import { cleanup, tick } from './helpers';
import '../../src/captcha/pdx-captcha.pdx';

function provider(label: string) {
    const release = vi.fn();
    const mount = vi.fn((el: HTMLElement, _context: CaptchaContext) => {
        el.append(document.createElement('button'));
        return release;
    });
    return { label, mount, release, context() { return mount.mock.calls.at(-1)![1]; } };
}

async function setup() {
    const primary = provider('River'), other = provider('Email');
    // happy-dom has no ElementInternals. Install the two browser callbacks on this instance
    // before it connects so the actual form-model wiring, reset and restoration run.
    const element = document.createElement('pdx-captcha');
    const setFormValue = vi.fn(), setValidity = vi.fn();
    Object.defineProperty(element, '_internals', { value: { setFormValue, setValidity } });
    const host = Object.assign(element, {
        provider: primary as CaptchaProvider | null, alternative: other as CaptchaProvider | null, disabled: false,
    }) as HTMLElement & {
        state: string; provider: CaptchaProvider | null; alternative: CaptchaProvider | null; disabled: boolean;
        getResponse(): string | null; reset(): void; formResetCallback(): void; formStateRestoreCallback(state: string): void;
    };
    document.body.append(host);
    await tick(6);
    const part = (key: string) => host.querySelector<HTMLButtonElement>('[data-part="' + key + '"]')!;
    return { host, primary, other, part, setFormValue, setValidity };
}

afterEach(cleanup);

it('names both routes up front without contacting either, and keeps the response out of the DOM and state events', async () => {
    const { host, primary, other, part } = await setup();
    expect(part('primary').textContent).toContain('River');
    expect(part('alternative').textContent).toContain('Email');
    expect(primary.mount).not.toHaveBeenCalled();
    expect(other.mount).not.toHaveBeenCalled();
    const events: unknown[] = [];
    host.addEventListener('state-change', e => events.push((e as CustomEvent).detail));
    part('primary').click();
    await tick(2);
    expect(host.state).toBe('pending');
    primary.context().complete('sensitive', 60000);
    await tick(3);
    expect(host.getResponse()).toBe('sensitive');
    expect(host.state).toBe('ready');
    expect(events.length).toBeGreaterThan(0);
    expect(JSON.stringify(events)).not.toContain('sensitive');
    expect(host.outerHTML).not.toContain('sensitive');
    host.reset();
    expect(host.getResponse()).toBeNull();
    expect(primary.release).toHaveBeenCalledOnce();
});

it('publishes the token only as form data and restores missing validity when it expires', async () => {
    const { primary, part, setFormValue, setValidity } = await setup();
    expect(setValidity).toHaveBeenLastCalledWith({ valueMissing: true }, expect.any(String), undefined);
    part('primary').click();
    primary.context().complete('sensitive', 2500);
    await tick(2);
    expect(setFormValue).toHaveBeenLastCalledWith('sensitive', JSON.stringify('ready'));
    expect(setValidity).toHaveBeenLastCalledWith({});
    primary.context().expire();
    await tick(2);
    expect(setFormValue).toHaveBeenLastCalledWith(null, JSON.stringify('expired'));
    expect(setValidity).toHaveBeenLastCalledWith({ valueMissing: true }, expect.any(String), undefined);
});

it('switches routes, ignores stale success, expires and accepts a fresh retry', async () => {
    const { host, primary, other, part } = await setup();
    part('primary').click();
    await tick(3);
    part('alternative').click();
    await tick(3);
    primary.context().complete('old', 1000);
    expect(primary.context().signal.aborted).toBe(true);
    expect(host.getResponse()).toBeNull();
    other.context().complete('current', 1000);
    expect(host.getResponse()).toBe('current');
    other.context().expire();
    await tick(2);
    expect(host.state).toBe('expired');
    expect(host.getResponse()).toBeNull();
    part('primary').click();
    primary.context().fail();
    await tick(3);
    expect(host.state).toBe('failed');
    part('primary').click();
    primary.context().complete('replacement', 2000);
    expect(host.getResponse()).toBe('replacement');
});

it.each(['disabled', 'provider', 'native reset', 'remove'])('revokes a response on %s', async mode => {
    const { host, primary, other, part } = await setup();
    part('primary').click();
    primary.context().complete('short', 1000);
    await tick(3);
    if (mode === 'disabled') host.disabled = true;
    if (mode === 'provider') host.provider = other;
    if (mode === 'native reset') host.formResetCallback();
    if (mode === 'remove') host.remove();
    await tick(6);
    expect(primary.release).toHaveBeenCalledOnce();
    expect(primary.context().signal.aborted).toBe(true);
    if (mode !== 'remove') expect(host.getResponse()).toBeNull();
    if (mode === 'disabled') expect(part('primary').disabled).toBe(true);
    expect(other.mount).not.toHaveBeenCalled();
});

it('never restores a completed response from history', async () => {
    const { host, primary } = await setup();
    host.formStateRestoreCallback(JSON.stringify('ready'));
    await tick(4);
    expect(host.getResponse()).toBeNull();
    expect(host.state).toBe('idle');
    expect(primary.mount).not.toHaveBeenCalled();
});

it('lets Escape cancel a pending widget and restore the initiating button', async () => {
    const { host, primary, part } = await setup();
    part('primary').click();
    await tick(4);
    const widget = part('surface').querySelector('button')!;
    widget.focus();
    widget.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' }));
    await tick(3);
    expect(host.state).toBe('idle');
    expect(primary.release).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(part('primary'));
});

it('offers the alternative by itself and disables provider access when none are supplied', async () => {
    const { host, other, part } = await setup();
    host.provider = null;
    await tick(3);
    expect(part('primary')).toBeNull();
    part('alternative').click();
    expect(other.mount).toHaveBeenCalledOnce();
    host.alternative = null;
    await tick(3);
    expect(part('alternative')).toBeNull();
    expect(part('status').textContent?.trim().length).toBeGreaterThan(0);
    expect(other.release).toHaveBeenCalledOnce();
});
