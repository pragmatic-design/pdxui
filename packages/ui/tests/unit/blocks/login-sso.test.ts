// login-sso (#1692): the providers the app passes, as buttons above the form. A provider's button
// announces pdx-sso with its id; the form announces the typed sign-in, and nothing while a field breaks
// its rule.

import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, mount, tick } from '../helpers';
import { control, type, send, record } from './auth-helpers';
import '../../../../blocks/login-sso/login-sso.pdx';

describe('login-sso', () => {
    afterEach(cleanup);

    it('draws a button per provider, and the one pressed announces pdx-sso with its id', async () => {
        const block = await mount('pdx-login-sso');
        (block as HTMLElement & { providers: unknown }).providers = [
            { id: 'okta', label: 'Continue with Okta', icon: 'key-round' },
            { id: 'azure', label: 'Continue with Azure', icon: 'building' },
        ];
        await tick();
        const choices = record(block, 'pdx-sso');
        const buttons = [...block.querySelectorAll('.login-provider')];
        expect(buttons.map((b) => b.textContent?.trim())).toEqual(['Continue with Okta', 'Continue with Azure']);
        (buttons[1].querySelector('button') ?? buttons[1] as HTMLElement).click();
        await tick();
        expect(choices).toEqual([{ provider: 'azure' }]);
    });

    it('keeps an unknown provider visible by name, in order, even after the featured buttons', async () => {
        const block = await mount('pdx-login-sso');
        (block as HTMLElement & { providers: unknown }).providers = [
            { id: 'github', label: 'GitHub' },
            { id: 'apple', label: 'Apple' },
            { id: 'work', label: 'Work account' },
            { id: 'x', label: 'X' },
        ];
        await tick();
        const choices = record(block, 'pdx-sso');
        const buttons = block.querySelectorAll<HTMLButtonElement>('.login-provider, .login-other');
        expect(buttons[2].textContent?.trim()).toBe('Work account');
        expect(buttons[3].querySelector('svg')).toBeTruthy();
        buttons[2].click();
        expect(choices).toEqual([{ provider: 'work' }]);
    });

    it('announces pdx-submit from the form, and nothing with an empty email', async () => {
        const block = await mount('pdx-login-sso');
        await tick();
        const submits = record(block, 'pdx-submit');
        type(block, 'password', 'hunter22');
        await send(block);
        expect(submits).toEqual([]);
        type(block, 'email', 'jane@example.com');
        await send(block);
        expect(submits).toEqual([{ email: 'jane@example.com', password: 'hunter22', remember: false }]);
        expect(control(block, 'email').getAttribute('autocomplete')).toBe('username');
        expect(control(block, 'password').getAttribute('autocomplete')).toBe('current-password');
    });
});
