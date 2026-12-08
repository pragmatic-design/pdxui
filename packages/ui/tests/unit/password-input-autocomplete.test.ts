// pdx-password-input tells the browser which password it holds (#1692): `current-password` by default,
// the one a sign-in asks for, and `new-password` where the user chooses one — sign up, a reset — so the
// browser offers to generate a password there instead of filling in the saved one.

import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, mount, tick } from './helpers';
import '../../src/password-input/pdx-password-input.pdx';

describe('pdx-password-input autocomplete', () => {
    afterEach(cleanup);

    it('asks for the current password by default', async () => {
        const el = await mount('pdx-password-input');
        await tick();
        expect(el.querySelector('input')!.getAttribute('autocomplete')).toBe('current-password');
    });

    it('asks for a new password when told so', async () => {
        const el = await mount('pdx-password-input', { autocomplete: 'new-password' });
        await tick();
        expect(el.querySelector('input')!.getAttribute('autocomplete')).toBe('new-password');
    });
});
