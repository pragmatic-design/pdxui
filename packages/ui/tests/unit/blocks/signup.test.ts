// signup (#1692) announces the new account with typed values, and nothing while a rule is broken: a
// short password, a confirmation that differs, the terms not accepted. The password is a new one for
// the browser, which then offers to generate it.

import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, mount, tick } from '../helpers';
import { control, type, check, send, record } from './auth-helpers';
import '../../../../blocks/signup/signup.pdx';

async function filled(overrides: Record<string, string> = {}, terms = true) {
    const block = await mount('pdx-signup');
    await tick();
    const submits = record(block, 'pdx-submit');
    const values = { name: 'Jane Doe', email: 'jane@example.com', password: 'correct-horse-9', confirm: 'correct-horse-9', ...overrides };
    for (const [field, value] of Object.entries(values)) type(block, field, value);
    if (terms) check(block, 'terms');
    await send(block);
    return { block, submits };
}

describe('signup', () => {
    afterEach(cleanup);

    it('announces pdx-submit with the name, the email and the password', async () => {
        const { submits } = await filled();
        expect(submits).toEqual([{ name: 'Jane Doe', email: 'jane@example.com', password: 'correct-horse-9' }]);
    });

    it('announces nothing for a password under eight characters', async () => {
        const { submits } = await filled({ password: 'short', confirm: 'short' });
        expect(submits).toEqual([]);
    });

    it('announces nothing when the confirmation differs', async () => {
        const { submits } = await filled({ confirm: 'correct-horse-8' });
        expect(submits).toEqual([]);
    });

    it('announces nothing until the terms are accepted', async () => {
        const { submits } = await filled({}, false);
        expect(submits).toEqual([]);
    });

    it('names every field for the browser: name, email, new-password', async () => {
        const block = await mount('pdx-signup');
        await tick();
        expect(control(block, 'name').getAttribute('autocomplete')).toBe('name');
        expect(control(block, 'email').getAttribute('autocomplete')).toBe('email');
        expect(control(block, 'password').getAttribute('autocomplete')).toBe('new-password');
        expect(control(block, 'confirm').getAttribute('autocomplete')).toBe('new-password');
    });
});
