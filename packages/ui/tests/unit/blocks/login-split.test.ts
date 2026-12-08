// login-split (#1692) is the sign-in form beside a brand panel: it announces the same typed sign-in, and
// nothing while a field breaks its rule. The panel is hidden on a small screen, which the browser
// measures (blocks-auth.spec.ts).

import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, mount, tick } from '../helpers';
import { control, type, send, record } from './auth-helpers';
import '../../../../blocks/login-split/login-split.pdx';

describe('login-split', () => {
    afterEach(cleanup);

    it('announces pdx-submit with the email, the password and remember me', async () => {
        const block = await mount('pdx-login-split');
        await tick();
        const submits = record(block, 'pdx-submit');
        type(block, 'email', 'jane@example.com');
        type(block, 'password', 'hunter22');
        await send(block);
        expect(submits).toEqual([{ email: 'jane@example.com', password: 'hunter22', remember: false }]);
    });

    it('announces nothing without a password', async () => {
        const block = await mount('pdx-login-split');
        await tick();
        const submits = record(block, 'pdx-submit');
        type(block, 'email', 'jane@example.com');
        await send(block);
        expect(submits).toEqual([]);
    });

    it('names the credentials for the browser, and shows the brand beside the form', async () => {
        const block = await mount('pdx-login-split');
        await tick();
        expect(control(block, 'email').getAttribute('autocomplete')).toBe('username');
        expect(control(block, 'password').getAttribute('autocomplete')).toBe('current-password');
        expect(block.querySelector('.login-panel')?.textContent).toContain('Acme');
    });
});
