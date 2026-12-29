// Exercise the two literal JavaScript modules published in the guide, without a network or secret.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { createCaptcha, type CaptchaProvider } from '../src/index';

const guide = readFileSync(join(__dirname, '../../site/content/docs/permissions.md'), 'utf8').replace(/\r\n/g, '\n');

async function example(name: string) {
    const source = guide.split('```js\n// ' + name + '\n')[1]?.split('```')[0];
    if (!source) throw new Error('Missing example ' + name);
    return import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
}

type Verify = (body: FormData, secret: string, hostname: string) => Promise<boolean>;
async function verify() {
    const { verifySupport } = await example('verify-support.server.js');
    return verifySupport as Verify;
}
const post = (proof: string) => {
    const data = new FormData();
    data.append('proof', proof);
    return data;
};

afterEach(() => vi.unstubAllGlobals());

it('passes only the response to the fixed verification endpoint and refuses a replay', async () => {
    const check = await verify();
    const request = vi.fn()
        .mockResolvedValueOnce(Response.json({ success: true, hostname: 'help.example', action: 'support' }))
        .mockResolvedValueOnce(Response.json({ success: false, 'error-codes': ['timeout-or-duplicate'] }));
    vi.stubGlobal('fetch', request);
    const data = post('ticket-proof');
    data.set('subject', 'Private text');
    expect(await check(data, 'server-only', 'help.example')).toBe(true);
    const [url, options] = request.mock.calls[0]!;
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    expect(options).toMatchObject({ method: 'POST', redirect: 'error' });
    expect(Object.fromEntries(options.body)).toEqual({ response: 'ticket-proof', secret: 'server-only' });
    expect(await check(data, 'server-only', 'help.example')).toBe(false);
    expect(request).toHaveBeenCalledTimes(2);
});

it('refuses missing, ambiguous or oversized fields and absent configuration before any network call', async () => {
    const check = await verify();
    const request = vi.fn();
    vi.stubGlobal('fetch', request);
    const twice = post('first');
    twice.append('proof', 'second');
    const file = new FormData();
    file.append('proof', new File(['secret'], 'secret.txt'));
    for (const data of [new FormData(), post(' '), twice, file, post('x'.repeat(2049))]) {
        expect(await check(data, 'test', 'help.example')).toBe(false);
    }
    expect(await check(post('ok'), '', 'help.example')).toBe(false);
    expect(await check(post('ok'), 'test', '')).toBe(false);
    expect(request).not.toHaveBeenCalled();
});

it('refuses another hostname, action, malformed response, HTTP errors and network failures', async () => {
    const check = await verify();
    const valid = { success: true, hostname: 'help.example', action: 'support' };
    const request = vi.fn().mockResolvedValueOnce(Response.json({ ...valid, hostname: 'other.example' }))
        .mockResolvedValueOnce(Response.json({ ...valid, action: 'login' }))
        .mockResolvedValueOnce(Response.json({ ...valid, success: 'false' }))
        .mockResolvedValueOnce(Response.json(valid, { status: 500 }))
        .mockResolvedValueOnce(new Response('not json'))
        .mockRejectedValueOnce(new Error('network'));
    vi.stubGlobal('fetch', request);
    for (let i = 0; i < 6; i++) expect(await check(post('ok'), 'test', 'help.example')).toBe(false);
    expect(request).toHaveBeenCalledTimes(6);
});

it('mounts the explicit widget once on demand, prevents a duplicate response field and removes it on expiry', async () => {
    const { turnstileProvider } = await example('turnstile.client.js');
    const render = vi.fn().mockReturnValue('instance');
    const remove = vi.fn();
    const load = vi.fn().mockResolvedValue({ render, remove });
    const adapter: CaptchaProvider = turnstileProvider('public-key', load);
    const captcha = createCaptcha();
    expect(load).not.toHaveBeenCalled();
    const target = document.createElement('div');
    captcha.start(target, adapter);
    await vi.waitFor(() => expect(render).toHaveBeenCalledOnce());
    const [surface, opts] = render.mock.calls[0]!;
    expect(surface.parentElement).toBe(target);
    expect(opts).toMatchObject({ sitekey: 'public-key', action: 'support', 'response-field': false });
    opts.callback('response');
    expect(captcha.getResponse()).toBe('response');
    opts['expired-callback']();
    expect(captcha.getResponse()).toBeNull();
    expect(remove).toHaveBeenCalledWith('instance');
    captcha.start(target, adapter);
    captcha.reset();
    await Promise.resolve();
    expect(render).toHaveBeenCalledOnce();
});
