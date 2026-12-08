// password-reset (#1692) has two steps. Asking for the link announces pdx-request with the email; setting
// the new password announces pdx-reset with it. Neither announces while a rule is broken, and the new
// password is a new one for the browser.

import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, mount, tick } from '../helpers';
import { control, type, send, record } from './auth-helpers';
import '../../../../blocks/password-reset/password-reset.pdx';

describe('password-reset', () => {
    afterEach(cleanup);

    it('the request step announces pdx-request with the email, and nothing for a wrong one', async () => {
        const block = await mount('pdx-password-reset');
        await tick();
        const requests = record(block, 'pdx-request');
        type(block, 'email', 'jane@');
        await send(block);
        expect(requests).toEqual([]);
        type(block, 'email', 'jane@example.com');
        await send(block);
        expect(requests).toEqual([{ email: 'jane@example.com' }]);
        expect(control(block, 'email').getAttribute('autocomplete')).toBe('email');
    });

    it('the set step announces pdx-reset with the new password, and nothing when the two differ', async () => {
        const block = await mount('pdx-password-reset', { step: 'set' });
        await tick();
        const resets = record(block, 'pdx-reset');
        type(block, 'password', 'correct-horse-9');
        type(block, 'confirm', 'correct-horse-8');
        await send(block);
        expect(resets).toEqual([]);
        type(block, 'confirm', 'correct-horse-9');
        await send(block);
        expect(resets).toEqual([{ password: 'correct-horse-9' }]);
        expect(control(block, 'password').getAttribute('autocomplete')).toBe('new-password');
        expect(control(block, 'confirm').getAttribute('autocomplete')).toBe('new-password');
    });

    it('after the request, says where the link went', async () => {
        const block = await mount('pdx-password-reset', { sent: 'jane@example.com' });
        await tick();
        expect(block.textContent).toContain('jane@example.com');
        expect(block.querySelector('pdx-form')).toBeNull();
    });
});
