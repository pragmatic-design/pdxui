// login-centered (#1692) announces the sign-in with typed values, and nothing while a field breaks its
// rule; every credential field tells the browser what it holds.

import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, mount, tick } from '../helpers';
import { control, type, check, send, record } from './auth-helpers';
import '../../../../blocks/login-centered/login-centered.pdx';

describe('login-centered', () => {
    afterEach(cleanup);

    it('announces pdx-submit with the email, the password and remember me', async () => {
        const block = await mount('pdx-login-centered');
        await tick();
        const submits = record(block, 'pdx-submit');
        type(block, 'email', 'jane@example.com');
        type(block, 'password', 'hunter22');
        check(block, 'remember');
        await send(block);
        expect(submits).toEqual([{ email: 'jane@example.com', password: 'hunter22', remember: true }]);
    });

    it('announces nothing while the email is not an email', async () => {
        const block = await mount('pdx-login-centered');
        await tick();
        const submits = record(block, 'pdx-submit');
        type(block, 'email', 'jane');
        type(block, 'password', 'hunter22');
        await send(block);
        expect(submits).toEqual([]);
    });

    it('names the credentials for the browser: username and current-password', async () => {
        const block = await mount('pdx-login-centered');
        await tick();
        expect(control(block, 'email').getAttribute('autocomplete')).toBe('username');
        expect(control(block, 'password').getAttribute('autocomplete')).toBe('current-password');
    });

    it('shows the server\'s refusal above the form', async () => {
        const block = await mount('pdx-login-centered', { error: 'Wrong email or password.' });
        await tick();
        expect(block.querySelector('pdx-banner')?.textContent).toContain('Wrong email or password.');
    });
});
