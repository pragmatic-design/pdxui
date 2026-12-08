// login-otp (#1692), the second step of a sign-in: the code from the message announces pdx-verify, an
// incomplete code announces nothing, and "resend" waits out its countdown before it announces
// pdx-resend and starts the countdown again.

import { describe, it, expect, afterEach, vi } from 'vitest';
import { cleanup, mount, tick } from '../helpers';
import { send, record } from './auth-helpers';
import '../../../../blocks/login-otp/login-otp.pdx';

/** Types `code` into the code cells, one digit a cell. */
function typeCode(block: Element, code: string): void {
    const cells = [...block.querySelectorAll('pdx-otp-input input')] as HTMLInputElement[];
    expect(cells.length).toBe(6);
    [...code].forEach((digit, i) => {
        cells[i].value = digit;
        cells[i].dispatchEvent(new Event('input', { bubbles: true }));
    });
}

const resend = (block: Element) => block.querySelector('.login-resend') as HTMLButtonElement;

describe('login-otp', () => {
    afterEach(cleanup);

    it('announces pdx-verify with the whole code', async () => {
        const block = await mount('pdx-login-otp');
        await tick();
        const verifies = record(block, 'pdx-verify');
        typeCode(block, '482913');
        await tick();
        await send(block);
        expect(verifies).toEqual([{ code: '482913' }]);
    });

    it('announces nothing for a code with a cell left empty', async () => {
        const block = await mount('pdx-login-otp');
        await tick();
        const verifies = record(block, 'pdx-verify');
        typeCode(block, '4829');
        await tick();
        await send(block);
        expect(verifies).toEqual([]);
    });

    it('asks the browser for the one-time code', async () => {
        const block = await mount('pdx-login-otp');
        await tick();
        const cells = [...block.querySelectorAll('pdx-otp-input input')];
        expect(cells.some((c) => c.getAttribute('autocomplete') === 'one-time-code')).toBe(true);
    });

    it('holds resend through its countdown', async () => {
        const block = await mount('pdx-login-otp', { 'resend-after': '30' });
        await tick();
        expect(resend(block).disabled).toBe(true);
        expect(block.querySelector('[role="timer"]')?.textContent).toMatch(/30/);
    });

    it('counts down a second at a time, and lets resend go at zero', async () => {
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
        try {
            const block = await mount('pdx-login-otp', { 'resend-after': '3' });
            await tick();
            vi.advanceTimersByTime(1000);
            await tick();
            expect(block.querySelector('[role="timer"]')?.textContent).toMatch(/2/);
            expect(resend(block).disabled).toBe(true);
            vi.advanceTimersByTime(2000);
            await tick();
            expect(resend(block).disabled).toBe(false);
            expect(block.querySelector('[role="timer"]')).toBeNull();
        } finally {
            vi.useRealTimers();
        }
    });

    it('resends once the countdown is over, and starts it again', async () => {
        const block = await mount('pdx-login-otp', { 'resend-after': '0' });
        await tick();
        const resends = record(block, 'pdx-resend');
        expect(resend(block).disabled).toBe(false);
        (block as HTMLElement & { resendAfter: number }).resendAfter = 30;
        resend(block).click();
        await tick();
        expect(resends).toHaveLength(1);
        expect(resend(block).disabled).toBe(true);
    });
});
